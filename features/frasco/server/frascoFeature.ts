import { randomBytes, timingSafeEqual } from 'crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import * as fs from 'fs';
import * as path from 'path';

import type {
  ConnectionInfo,
  FrascoAviso,
  FrascoCita,
  FrascoSalidaPreview,
  FrascoStatus,
} from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import { GOOGLE_CALENDAR_SCOPE } from '../../google/server/constants.js';
import { GoogleApiError, GoogleReconnectNeeded } from '../../google/server/googleAccount.js';
import type { GoogleSession } from '../../google/server/googleFeature.js';
import {
  AVISOS_CHECK_MS,
  FECHAS_LOOKAHEAD_DAYS,
  FRASCO_FIRST_SYNC_MS,
  LOG_PREFIX,
  MAX_PHOTO_BYTES,
  PHOTO_ROUTE,
  PHOTO_UPLOAD_ROUTE,
  UPLOAD_CONTENT_TYPES,
} from './constants.js';
import {
  brilla,
  calcularAvisos,
  juntarAvisos,
  nivelFrasco,
  pareceFecha,
  proximaCita,
  proximaFecha,
  sacarPapelito,
  type SalidaCalendario,
  tocaCalcular,
  zoned,
} from './frascoAvisos.js';
import {
  type FrascoArchivo,
  frascoDataPath,
  frascoDir,
  frascoPhotosDir,
  isPhotoName,
  newId,
  readAjustes,
  readCita,
  readFecha,
  readFrascoData,
  readIdea,
  readRecuerdo,
  type Stored,
  toProtocol,
  writeFrascoData,
} from './frascoData.js';
import { CalendarNotFound, createFrascoGoogle } from './frascoGoogle.js';

export interface FrascoFeatureOptions {
  /** The shared Google session (features/google); tests pass a double. */
  google: GoogleSession;
  /** The office's own token: the photos are only served to (and taken from) pages that have it. */
  officeToken: () => string | null;
  now?: () => number;
  /** For the papelitos and new ids (tests make it predictable). */
  random?: () => number;
  /** ~/.pixel-agents/frasco.json and ~/.pixel-agents/frasco/ (tests point them at a temp folder). */
  dataFile?: string;
  dir?: string;
  /** Check the notices' hour on a timer (tests call tick() themselves). */
  timers?: boolean;
}

/** A request the owner can fix: its message goes to the panel as is. */
class Rechazo extends Error {}

const RECONNECT = 'La conexión con Google caducó: vuelve a conectar.';
const DAY_MS = 86_400_000;
/** How far ahead the shared calendar is read for dates with the prefix (the countdown). */
const SALIDAS_LOOKAHEAD_DAYS = 90;

const sameToken = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** `?token=` or `Authorization: Bearer`, against the office token. */
function authorized(request: FastifyRequest, officeToken: string | null): boolean {
  if (!officeToken) return false;
  const query = String((request.query as Record<string, unknown> | undefined)?.token ?? '');
  const header = String(request.headers.authorization ?? '');
  const bearer = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  return (
    (query !== '' && sameToken(query, officeToken)) ||
    (bearer !== '' && sameToken(bearer, officeToken))
  );
}

const PHOTO_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/** What the bytes really are (the declared type is not trusted). */
export function imageKind(b: Buffer): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return 'png';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP')
    return 'webp';
  if (b.length >= 6 && /^GIF8[79]a$/.test(b.toString('latin1', 0, 6))) return 'gif';
  return null;
}

/** An image answer: never sniffed into something else, never a document that runs anything. */
const imageHeaders = (reply: FastifyReply): FastifyReply =>
  reply
    .header('Cache-Control', 'private, max-age=86400')
    .header('X-Content-Type-Options', 'nosniff')
    .header('Content-Security-Policy', "default-src 'none'; sandbox")
    .header('Cross-Origin-Resource-Policy', 'same-origin');

const MESSAGES = [
  'refreshFrasco',
  'saveFrascoIdea',
  'drawFrascoPapelito',
  'saveFrascoCita',
  'previewFrascoSalida',
  'createFrascoSalida',
  'saveFrascoFecha',
  'deleteFrascoFecha',
  'saveFrascoRecuerdo',
  'deleteFrascoRecuerdo',
  'seenFrascoAviso',
  'saveFrascoAjustes',
] as const;

/** The title of a date's event: the prefix and the date's title. */
export const textoSalida = (prefijo: string, cita: Pick<FrascoCita, 'titulo'>): string =>
  `${prefijo} ${cita.titulo}`;

/**
 * The date jar (features/frasco): ideas for dates, the dates themselves, important days, the cork board and the
 * owner's notices, kept in ~/.pixel-agents/frasco.json. Google is read for the important days and the dates already
 * planned; the only thing it ever writes there is a date's event, after the owner saw its exact text. Privileged
 * pages only.
 */
export function createFrascoFeature(opts: FrascoFeatureOptions): ServerFeature & {
  /** Read the calendars now (important days and planned dates). */
  sync(): Promise<void>;
  /** Work out today's notices if it's past their hour and they weren't yet (the timer calls it; tests too). */
  tick(): Promise<void>;
  /** Waits for the queued work. */
  idle(): Promise<void>;
  archivo(): FrascoArchivo;
  status(): FrascoStatus;
} {
  const now = opts.now ?? Date.now;
  const random = opts.random ?? Math.random;
  const google = opts.google;
  const file = opts.dataFile ?? frascoDataPath();
  const dir = opts.dir ?? frascoDir();
  const photosDir = frascoPhotosDir(dir);
  const g = createFrascoGoogle((url, init) => google.api(url, init));
  const clients = new Set<FeatureClient>();

  let data: FrascoArchivo;
  let existe = false;
  let roto = false;
  let mtime = -1;
  let error: string | undefined;
  let preview: FrascoSalidaPreview | undefined;
  let salidas: SalidaCalendario[] = [];
  let googleProblema: string | undefined;
  let syncedAt: number | undefined;
  /** The day today's notices were worked out (in memory: doing it again the same day makes nothing new). */
  let ultimoDia: string | null = null;
  let queue: Promise<void> = Promise.resolve();

  const iso = () => new Date(now()).toISOString();
  const hoy = () => zoned(now(), data.ajustes.zonaHoraria).day;

  const fileTime = () => {
    try {
      return fs.statSync(file).mtimeMs;
    } catch {
      return 0;
    }
  };
  const load = () => {
    const r = readFrascoData(file);
    data = r.data;
    existe = r.existe;
    roto = r.roto;
    mtime = fileTime();
  };
  load();
  /** The file may be edited by hand (or by the phone's sync): pick it up before every change. */
  const fresh = () => {
    if (fileTime() !== mtime) load();
  };
  /**
   * Writes the file. What the office works out by itself (notices, days read from the calendar) never creates it:
   * it stays in memory until the owner's first change.
   */
  const save = (auto = false) => {
    if (roto) {
      if (!auto)
        throw new Rechazo(
          'No puedo leer frasco.json, así que no lo toco: arréglalo o recupera frasco.json.bak.',
        );
      return;
    }
    if (auto && !existe) return;
    writeFrascoData(data, file);
    existe = true;
    mtime = fileTime();
  };

  const googleOk = () => google.connected && google.hasScope(GOOGLE_CALENDAR_SCOPE);

  function status(): FrascoStatus {
    const t = hoy();
    const msg: FrascoStatus = {
      type: 'frascoStatus',
      data: toProtocol(data),
      hoy: t,
      frasco: nivelFrasco(data.ideas),
      brilla: brilla(data.avisos),
      google: {
        conectado: googleOk(),
        ...(googleProblema ? { problema: googleProblema } : {}),
      },
    };
    const pc = proximaCita(data.citas, salidas, t);
    if (pc) msg.proximaCita = pc;
    const pf = proximaFecha(data.fechas, t);
    if (pf) msg.proximaFecha = pf;
    if (preview) msg.salidaPreview = preview;
    if (roto)
      msg.error =
        'No puedo leer frasco.json (¿quedó a medias?). No lo toco: arréglalo o recupera frasco.json.bak.';
    else if (error) msg.error = error;
    return msg;
  }

  const send = (client: FeatureClient, extra: Partial<FrascoStatus> = {}) =>
    client.send({ ...status(), ...extra } as unknown as Record<string, unknown>);
  const broadcast = () => {
    for (const c of clients) send(c);
  };

  const describe = (err: unknown): string =>
    err instanceof GoogleReconnectNeeded
      ? RECONNECT
      : err instanceof GoogleApiError && err.status === 403
        ? 'Google no dio permiso para ese calendario.'
        : 'Google no respondió; lo intento otra vez al rato.';

  /** One thing at a time; the status goes out after each. */
  function run(what: string, job: () => Promise<void> | void): Promise<void> {
    queue = queue.then(async () => {
      fresh();
      error = undefined;
      try {
        await job();
      } catch (err) {
        if (err instanceof Rechazo) error = err.message;
        else if (err instanceof GoogleReconnectNeeded) error = RECONNECT;
        else {
          error = `No pude ${what}.`;
          console.warn(`${LOG_PREFIX} ${what}:`, (err as Error).message);
        }
      } finally {
        broadcast();
      }
    });
    return queue;
  }

  // ── Google: read only, except a date's event ──

  /** The dates with the prefix in the shared calendar, and the important days of the other calendars. */
  async function readCalendars(): Promise<void> {
    if (!google.connected) {
      googleProblema = 'Sin conectar Google';
      return;
    }
    if (!google.hasScope(GOOGLE_CALENDAR_SCOPE)) {
      googleProblema = 'Falta el permiso de Calendar: vuelve a conectar Google.';
      return;
    }
    const problemas: string[] = [];
    const a = data.ajustes;
    const from = new Date(now() - DAY_MS);
    const prefijo = a.prefijoCita.toLowerCase();
    try {
      const cal = await g.findCalendar(a.calendarioCitas);
      const evs = await g.listEvents(cal, from, new Date(now() + SALIDAS_LOOKAHEAD_DAYS * DAY_MS));
      salidas = evs
        .filter((e) => e.titulo.toLowerCase().startsWith(prefijo))
        .map((e) => ({ titulo: e.titulo.slice(a.prefijoCita.length).trim(), fecha: e.fecha }));
    } catch (err) {
      if (err instanceof GoogleReconnectNeeded) throw err;
      problemas.push(
        err instanceof CalendarNotFound
          ? `No existe el calendario "${a.calendarioCitas}"`
          : describe(err),
      );
    }
    let nuevas = 0;
    const vistos = new Set([
      ...data.fechas.map((f) => f.eventoId).filter((x): x is string => !!x),
      ...data.fechasIgnoradas,
    ]);
    const ids = new Set(data.fechas.map((f) => f.id));
    for (const name of a.calendariosFechas) {
      try {
        const cal = await g.findCalendar(name);
        const evs = await g.listEvents(
          cal,
          from,
          new Date(now() + FECHAS_LOOKAHEAD_DAYS * DAY_MS),
        );
        for (const e of evs) {
          const key = e.serieId ?? e.id;
          if (vistos.has(key) || e.titulo.toLowerCase().startsWith(prefijo)) continue;
          if (!pareceFecha(e.titulo)) continue;
          vistos.add(key);
          const id = newId('f', ids, random);
          ids.add(id);
          data.fechas.push({
            id,
            que: e.titulo.slice(0, 120),
            fecha: e.fecha,
            repite: e.serieId ? 'anual' : 'no',
            confirmada: false,
            origen: 'calendario',
            eventoId: key,
            nota: null,
            actualizado: iso(),
          });
          nuevas++;
        }
      } catch (err) {
        if (err instanceof GoogleReconnectNeeded) throw err;
        problemas.push(
          err instanceof CalendarNotFound ? `No existe el calendario "${name}"` : describe(err),
        );
      }
    }
    googleProblema = problemas.length ? problemas.join('; ') : undefined;
    syncedAt = now();
    if (nuevas) save(true);
  }

  function sync(): Promise<void> {
    return run('leer los calendarios', async () => {
      try {
        await readCalendars();
      } catch (err) {
        googleProblema = describe(err);
        throw err;
      }
    });
  }

  function tick(): Promise<void> {
    fresh();
    if (!tocaCalcular(now(), data.ajustes, ultimoDia)) return queue;
    const dia = hoy();
    ultimoDia = dia;
    return run('calcular los avisos', async () => {
      try {
        await readCalendars();
      } catch (err) {
        // Without the calendar the notices still go out, from what the jar knows.
        googleProblema = describe(err);
      }
      const nuevos = calcularAvisos({
        ajustes: data.ajustes,
        ideas: data.ideas,
        citas: data.citas,
        fechas: data.fechas,
        avisos: data.avisos,
        hoy: dia,
        ahora: iso(),
        salidas,
        random,
      });
      if (nuevos.length) {
        data.avisos = juntarAvisos(data.avisos, nuevos as Stored<FrascoAviso>[]);
        save(true);
      }
    });
  }

  // ── The panel's changes ──

  const msgId = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

  function saveIdea(raw: unknown) {
    return run('guardar la idea', () => {
      const input = readIdea(raw, true);
      if (!input) throw new Rechazo('A la idea le falta algo (título, si es cita o su estado).');
      const i = data.ideas.findIndex((x) => x.id === input.id);
      if (i < 0 && input.link && data.ideas.some((x) => x.link === input.link))
        throw new Rechazo('Esa idea ya está en el frasco (mismo link).');
      const merged = { ...(i >= 0 ? data.ideas[i] : {}), ...input, actualizado: iso() };
      if (i >= 0) data.ideas[i] = merged;
      else data.ideas.push(merged);
      save();
    });
  }

  function saveCita(raw: unknown) {
    return run('guardar la cita', () => {
      const input = readCita(raw, true);
      if (!input) throw new Rechazo('A la cita le falta algo (título, estado, fecha u hora válidas).');
      const i = data.citas.findIndex((x) => x.id === input.id);
      const old = i >= 0 ? data.citas[i] : undefined;
      const t = iso();
      const pasos = { ...input.pasos, ...(old?.pasos ?? {}) };
      if (!old || old.estado !== input.estado) pasos[input.estado] = t;
      const merged: Stored<FrascoCita> = {
        ...(old ?? {}),
        ...input,
        // The event id is the office's: only creating the event sets it.
        eventoId: old ? (old.eventoId ?? null) : (input.eventoId ?? null),
        pasos,
        actualizado: t,
      };
      if (i >= 0) data.citas[i] = merged;
      else data.citas.push(merged);
      // A date that happened uses up its idea.
      if ((merged.estado === 'hecha' || merged.estado === 'calificada') && merged.ideaId) {
        const idea = data.ideas.find((x) => x.id === merged.ideaId);
        if (idea && idea.estado !== 'usada') {
          idea.estado = 'usada';
          idea.actualizado = t;
        }
      }
      if (preview?.citaId === merged.id) preview = undefined;
      save();
    });
  }

  /** Why a date can't get its event yet; null when it can. */
  function salidaNo(cita: FrascoCita | undefined): string | null {
    if (!cita) return 'No encontré esa cita.';
    if (cita.estado !== 'aprobada') return 'Primero aprueba la cita.';
    if (!cita.fecha) return 'Ponle fecha a la cita.';
    if (cita.eventoId) return 'Esa cita ya está en el calendario.';
    return null;
  }

  function previewSalida(citaId: string) {
    return run('armar la Salida', () => {
      const cita = data.citas.find((c) => c.id === citaId);
      const no = salidaNo(cita);
      if (no || !cita) throw new Rechazo(no ?? 'No encontré esa cita.');
      preview = {
        citaId,
        calendario: data.ajustes.calendarioCitas,
        texto: textoSalida(data.ajustes.prefijoCita, cita),
        fecha: cita.fecha as string,
        ...(cita.hora ? { hora: cita.hora } : {}),
      };
    });
  }

  function createSalida(citaId: string, texto: string) {
    return run('crear la Salida en el calendario', async () => {
      const cita = data.citas.find((c) => c.id === citaId);
      const no = salidaNo(cita);
      if (no || !cita) throw new Rechazo(no ?? 'No encontré esa cita.');
      const esperado = textoSalida(data.ajustes.prefijoCita, cita);
      if (
        !preview ||
        preview.citaId !== citaId ||
        preview.texto !== texto ||
        texto !== esperado ||
        preview.fecha !== cita.fecha ||
        (preview.hora ?? null) !== (cita.hora ?? null) ||
        preview.calendario !== data.ajustes.calendarioCitas
      )
        throw new Rechazo('El texto cambió desde que lo viste: revísalo otra vez antes de crearla.');
      if (!googleOk()) throw new Rechazo('Conecta Google (con permiso de Calendar) para crearla.');
      let cal: string;
      try {
        cal = await g.findCalendar(data.ajustes.calendarioCitas, true);
      } catch (err) {
        if (err instanceof CalendarNotFound)
          throw new Rechazo(
            `No encontré el calendario "${data.ajustes.calendarioCitas}" (o no puedes escribir en él).`,
          );
        throw err;
      }
      const fecha = cita.fecha as string;
      const dia = Date.parse(`${fecha}T00:00:00Z`);
      const id = await g.createSalida(
        cal,
        {
          citaId,
          titulo: texto,
          fecha,
          hora: cita.hora ?? null,
          zonaHoraria: data.ajustes.zonaHoraria,
        },
        new Date(dia - 2 * DAY_MS),
        new Date(dia + 3 * DAY_MS),
      );
      cita.eventoId = id;
      cita.actualizado = iso();
      preview = undefined;
      salidas = [...salidas, { titulo: cita.titulo, fecha }];
      save();
    });
  }

  function saveFecha(raw: unknown) {
    return run('guardar la fecha', () => {
      const input = readFecha(raw, true);
      if (!input) throw new Rechazo('A la fecha le falta algo (qué es y el día).');
      const i = data.fechas.findIndex((x) => x.id === input.id);
      const merged = { ...(i >= 0 ? data.fechas[i] : {}), ...input, actualizado: iso() };
      if (i >= 0) data.fechas[i] = merged;
      else data.fechas.push(merged);
      save();
    });
  }

  function deleteFecha(id: string) {
    return run('borrar la fecha', () => {
      const f = data.fechas.find((x) => x.id === id);
      if (!f) return;
      data.fechas = data.fechas.filter((x) => x.id !== id);
      // One read from a calendar is not read in again.
      if (f.eventoId && !data.fechasIgnoradas.includes(f.eventoId))
        data.fechasIgnoradas.push(f.eventoId);
      save();
    });
  }

  function saveRecuerdo(raw: unknown) {
    return run('guardar el recuerdo', () => {
      const input = readRecuerdo(raw, true);
      if (!input) throw new Rechazo('Al recuerdo le falta algo (el día, o la foto no es válida).');
      const i = data.recuerdos.findIndex((x) => x.id === input.id);
      const merged = { ...(i >= 0 ? data.recuerdos[i] : {}), ...input, actualizado: iso() };
      if (i >= 0) data.recuerdos[i] = merged;
      else data.recuerdos.push(merged);
      save();
    });
  }

  function deleteRecuerdo(id: string) {
    return run('borrar el recuerdo', () => {
      if (!data.recuerdos.some((x) => x.id === id)) return;
      // Its photo stays in fotos/: the office never deletes a photo.
      data.recuerdos = data.recuerdos.filter((x) => x.id !== id);
      save();
    });
  }

  function seenAviso(id: string) {
    return run('marcar el aviso', () => {
      const a = data.avisos.find((x) => x.id === id);
      if (!a || a.visto) return;
      a.visto = iso();
      save();
    });
  }

  function saveAjustes(raw: unknown) {
    return run('guardar los ajustes', () => {
      data.ajustes = readAjustes(raw, data.ajustes);
      save();
    });
  }

  function papelito(sinId: string | undefined, client: FeatureClient) {
    queue = queue.then(() => {
      try {
        fresh();
        const p = sacarPapelito(data.ideas, sinId, random);
        send(
          client,
          p
            ? { papelito: p.id }
            : { error: 'No hay papelitos en el frasco: agrega ideas de cita vigentes.' },
        );
      } catch (err) {
        console.warn(`${LOG_PREFIX} sacar papelito:`, (err as Error).message);
      }
    });
    return queue;
  }

  // ── Photos ──

  function savePhoto(bytes: Buffer): string {
    const ext = imageKind(bytes);
    if (!ext) throw new Rechazo('Eso no es una foto (jpg, png, webp o gif).');
    fs.mkdirSync(photosDir, { recursive: true });
    const day = hoy();
    let name: string;
    do name = `${day}-${randomBytes(4).toString('hex')}.${ext}`;
    while (fs.existsSync(path.join(photosDir, name)));
    fs.writeFileSync(path.join(photosDir, name), bytes, { mode: 0o600 });
    return name;
  }

  let timer: ReturnType<typeof setInterval> | undefined;
  let first: ReturnType<typeof setTimeout> | undefined;
  const offGoogle = google.onChange(() => void sync());
  if (opts.timers !== false) {
    first = setTimeout(() => void sync().then(tick), FRASCO_FIRST_SYNC_MS);
    first.unref?.();
    timer = setInterval(() => void tick(), AVISOS_CHECK_MS);
    timer.unref?.();
  }

  return {
    name: 'frasco',
    sync,
    tick,
    idle: () => queue,
    archivo: () => data,
    status,

    registerRoutes(app: FastifyInstance) {
      app.get(PHOTO_ROUTE, async (request, reply) => {
        if (!authorized(request, opts.officeToken()))
          return reply.code(401).send({ error: 'unauthorized' });
        const name = String((request.params as Record<string, unknown>).nombre ?? '');
        if (!isPhotoName(name)) return reply.code(404).send({ error: 'not found' });
        const full = path.join(photosDir, name);
        if (!fs.existsSync(full)) return reply.code(404).send({ error: 'not found' });
        const ext = name.split('.').pop()?.toLowerCase() ?? '';
        return imageHeaders(reply)
          .type(PHOTO_TYPES[ext] ?? 'application/octet-stream')
          .send(fs.readFileSync(full));
      });

      // The upload: its own scope, so the raw image parser and the size limit apply to this route only.
      app.register(async (scope) => {
        scope.addContentTypeParser(
          UPLOAD_CONTENT_TYPES,
          { parseAs: 'buffer', bodyLimit: MAX_PHOTO_BYTES },
          (_request, body, done) => done(null, body),
        );
        scope.post(
          PHOTO_UPLOAD_ROUTE,
          {
            bodyLimit: MAX_PHOTO_BYTES,
            // The token is checked before the body is read.
            onRequest: async (request, reply) => {
              if (!authorized(request, opts.officeToken()))
                return reply.code(401).send({ error: 'unauthorized' });
            },
          },
          async (request, reply) => {
            const body = request.body;
            if (!Buffer.isBuffer(body))
              return reply.code(415).send({ ok: false, error: 'unsupported media type' });
            try {
              return reply.send({ ok: true, foto: savePhoto(body) });
            } catch (err) {
              if (err instanceof Rechazo)
                return reply.code(415).send({ ok: false, error: err.message });
              console.warn(`${LOG_PREFIX} No pude guardar la foto:`, (err as Error).message);
              return reply.code(500).send({ ok: false, error: 'no se pudo guardar' });
            }
          },
        );
      });
    },

    connect(client) {
      if (!client.privileged) return () => {};
      clients.add(client);
      return () => clients.delete(client);
    },

    handleClientMessage(msg, client) {
      if (msg.type === 'webviewReady') {
        if (client.privileged) {
          fresh();
          send(client);
        }
        return false; // the core handler still runs
      }
      if (!(MESSAGES as readonly string[]).includes(String(msg.type))) return false;
      if (!client.privileged) {
        console.warn(`${LOG_PREFIX} Ignorando ${String(msg.type)} de un cliente sin token.`);
        return true;
      }
      switch (msg.type) {
        case 'refreshFrasco':
          mtime = -1; // read the file again, whatever its time says
          void sync();
          break;
        case 'saveFrascoIdea':
          void saveIdea(msg.idea);
          break;
        case 'drawFrascoPapelito':
          void papelito(msgId(msg.sinId) ?? undefined, client);
          break;
        case 'saveFrascoCita':
          void saveCita(msg.cita);
          break;
        case 'previewFrascoSalida':
          if (msgId(msg.citaId)) void previewSalida(msg.citaId as string);
          break;
        case 'createFrascoSalida':
          if (msgId(msg.citaId) && typeof msg.texto === 'string')
            void createSalida(msg.citaId as string, msg.texto);
          break;
        case 'saveFrascoFecha':
          void saveFecha(msg.fecha);
          break;
        case 'deleteFrascoFecha':
          if (msgId(msg.id)) void deleteFecha(msg.id as string);
          break;
        case 'saveFrascoRecuerdo':
          void saveRecuerdo(msg.recuerdo);
          break;
        case 'deleteFrascoRecuerdo':
          if (msgId(msg.id)) void deleteRecuerdo(msg.id as string);
          break;
        case 'seenFrascoAviso':
          if (msgId(msg.id)) void seenAviso(msg.id as string);
          break;
        case 'saveFrascoAjustes':
          void saveAjustes(msg.ajustes);
          break;
      }
      return true;
    },

    /** For the connections board (features/conexiones). The Google light itself is features/google's. */
    connections(): ConnectionInfo[] {
      return [
        {
          id: 'frasco',
          name: 'Frasco de citas (calendario)',
          feature: 'Frasco',
          purpose:
            'Lee las fechas importantes y las citas ya agendadas; crea el evento de una cita solo cuando la apruebas',
          auth: 'La sesión de Google (features/google), permiso calendar',
          state: !googleOk() ? 'off' : googleProblema ? 'warn' : 'ok',
          detail: !google.connected ? 'Sin conectar Google' : (googleProblema ?? 'Funcionando'),
          ...(syncedAt ? { lastUsedAt: new Date(syncedAt).toISOString() } : {}),
        },
      ];
    },

    dispose() {
      offGoogle();
      if (timer) clearInterval(timer);
      if (first) clearTimeout(first);
      timer = undefined;
    },
  };
}
