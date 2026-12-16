import { timingSafeEqual } from 'crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type { ConnectionInfo, MandoAyudantes, MandoStatus } from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import type { GoogleSession } from '../../google/server/googleFeature.js';
import { mismoTitulo } from '../core/proyectos.js';
import type { AvisoFarmaciaHQ } from '../core/queViene.js';
import { createAvisoGoogle } from './avisoGoogle.js';
import { createCanal } from './canal.js';
import { createCandado } from './candado.js';
import {
  AVISO_GOOGLE_FILE,
  CANAL_FILE,
  CANAL_MS,
  CANDADO_FILE,
  FRASCO_FILE,
  LOG_PREFIX,
  MANDO_DATA_FILE,
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_DEFAULT_HELPER_A,
  MANDO_DEFAULT_HELPER_B,
  MANDO_FIRST_SYNC_MS,
  MANDO_FLOOR_BUTTON,
  MANDO_FLOOR_BUTTON_LEVEL,
  MANDO_FLOOR_ID,
  MANDO_FLOOR_LABEL,
  MANDO_FLOOR_LEVEL,
  MANDO_GUIDE_NAME_MAX,
  MANDO_SIMULATED_ENV,
  MANDO_SYNC_MS,
  MANDO_UPCOMING_MS,
  TALLER_PHOTO_BYTES_MAX,
  TALLER_PHOTO_ROUTE,
  TALLER_PHOTOS_DIR,
} from './constants.js';
import { createMandoLista } from './mandoLista.js';
import { createMandoProyectos } from './proyectos.js';
import { createMandoQueViene } from './queViene.js';
import { archivoDelTaller, CONTENT_TYPE, createMandoTaller, RechazoTaller } from './taller.js';
import type { MandoFuente } from './tasksCliente.js';
import { fuenteGoogle } from './tasksGoogle.js';
import { createMandoTasksSimulado } from './tasksSimulado.js';

/** The messages of the HQ list (core/asyncapi.yaml). */
const MESSAGES = [
  'refreshMando',
  'refreshMandoQueViene',
  'crearMandoTarea',
  'editarMandoTarea',
  'palomearMandoTarea',
  'borrarMandoTarea',
  'refreshMandoProyectos',
  'subirMandoPendiente',
  'refreshMandoTaller',
  'guardarMandoAparato',
  'borrarMandoAparato',
  'guardarMandoIdea',
  'borrarMandoIdea',
  'quitarMandoFoto',
  'subirMandoIdea',
  'ponerClaveMando',
  'abrirCandadoMando',
  'cerrarCandadoMando',
  'seguirMandoAvisoGoogle',
  'ocultarMandoCanal',
] as const;

/** Photo uploads: the raw image body (the bytes are checked, never this header alone). */
const PHOTO_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const sameToken = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The office token, in the address (?token=, for an <img>) or as a Bearer (an upload). */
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

export interface MandoFeatureOptions {
  /** The floor's starting layout (features/mando/planos/piso.json); none = an empty room. */
  floorLayout?: () => Record<string, unknown> | null;
  /** ~/.pixel-agents/mando.json (tests point it at a temp folder). */
  dataFile?: string;
  /** ~/.pixel-agents/frasco.json (only its notices' times are read); next to dataFile by default. */
  frascoFile?: string;
  /** The pharmacy room's notices for "what's coming" (features/farmacia); null: the room isn't read. */
  farmacia?: () => readonly AvisoFarmaciaHQ[] | null;
  /** The office's Google session (features/google): the real list. */
  google?: GoogleSession;
  /** Where the list comes from, over `google` and `simulado` (tests). */
  fuente?: MandoFuente;
  /** MANDO_SIMULATED_ENV's value: a file for a simulated Google Tasks, or "1" for one in memory. */
  simulado?: string;
  /** The workshop's file (archivoDelTaller) and its photos folder; next to dataFile by default. */
  tallerFile?: string;
  tallerFotos?: string;
  /** A seed file imported once when the feature starts (devices already there, by id, are skipped). */
  tallerSemilla?: string;
  /** The Google reminder's file (only dates); next to dataFile by default. */
  avisoGoogleFile?: string;
  /** The HQ lock's file (only a salted hash of its code); next to dataFile by default. */
  candadoFile?: string;
  /** Cheaper hashing for tests. */
  candadoScrypt?: { N: number; r: number; p: number };
  /** The helpers' channel folder (~/.canal-pix-pixel): only read. Without it the channel isn't read at all. */
  canalCarpeta?: string;
  /** The channel's "hide texts" switch; next to dataFile by default. */
  canalFile?: string;
  /** The office token: the photo routes need it (none: they always answer 401). */
  officeToken?: () => string | null;
  /** false: no reads on a timer (tests). */
  timers?: boolean;
  now?: () => number;
  random?: () => number;
}

/**
 * The HQ's elevator button from mando.json (ajustes.botonPiso): undefined when it should say its level ("S"), the
 * floor's own "HQ" otherwise. Only reads.
 */
export function readFloorButton(dataFile: string): string | undefined {
  try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as unknown;
    const ajustes = (data as { ajustes?: unknown } | null)?.ajustes;
    const boton = (ajustes as { botonPiso?: unknown } | null | undefined)?.botonPiso;
    if (typeof boton === 'string' && boton.trim().toUpperCase() === MANDO_FLOOR_BUTTON_LEVEL)
      return undefined;
  } catch {
    // No file yet, or one that doesn't parse: "HQ"
  }
  return MANDO_FLOOR_BUTTON;
}

/** The guide's name from mando.json (ajustes.guia), or the default. Only reads: a missing or broken file is no error. */
export function readGuideName(dataFile: string): string {
  try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as unknown;
    const ajustes = (data as { ajustes?: unknown } | null)?.ajustes;
    const guia = (ajustes as { guia?: unknown } | null | undefined)?.guia;
    if (typeof guia === 'string' && guia.trim()) return guia.trim().slice(0, MANDO_GUIDE_NAME_MAX);
  } catch {
    // No file yet, or one that doesn't parse: the default name
  }
  return MANDO_DEFAULT_GUIDE_NAME;
}

/**
 * The helpers' names and which one is this machine's, from mando.json (ajustes.ayudantes: { a, b, local }). Without
 * `local`, the floating one (a) stands for a Mac and the one on wheels (b) for any other machine.
 */
export function readHelpers(dataFile: string, platform: string = process.platform): MandoAyudantes {
  const out: MandoAyudantes = {
    a: MANDO_DEFAULT_HELPER_A,
    b: MANDO_DEFAULT_HELPER_B,
    local: platform === 'darwin' ? 'a' : 'b',
  };
  try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8')) as unknown;
    const ajustes = (data as { ajustes?: unknown } | null)?.ajustes;
    const ay = (ajustes as { ayudantes?: unknown } | null | undefined)?.ayudantes;
    if (ay && typeof ay === 'object') {
      const { a, b, local } = ay as { a?: unknown; b?: unknown; local?: unknown };
      if (typeof a === 'string' && a.trim()) out.a = a.trim().slice(0, MANDO_GUIDE_NAME_MAX);
      if (typeof b === 'string' && b.trim()) out.b = b.trim().slice(0, MANDO_GUIDE_NAME_MAX);
      if (local === 'a' || local === 'b') out.local = local;
    }
  } catch {
    // No file yet, or one that doesn't parse: the defaults
  }
  return out;
}

/** The list's source: the given one, a simulated Google Tasks when asked for, or the office's Google session. */
export function elegirFuente(opts: MandoFeatureOptions): MandoFuente | null {
  if (opts.fuente) return opts.fuente;
  const sim = opts.simulado?.trim();
  if (sim) {
    const cliente = createMandoTasksSimulado(sim === '1' ? {} : { archivo: path.resolve(sim) });
    console.log(`${LOG_PREFIX} Lista con Google Tasks simulado (${MANDO_SIMULATED_ENV}).`);
    return { cliente, lectura: cliente.lectura, simulado: true, estado: () => 'ok' };
  }
  return opts.google ? fuenteGoogle(opts.google) : null;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * The HQ floor (features/mando): a floor of its own with the guide in the middle and the rooms its parts fill. The
 * list part keeps the Google Tasks list "Mando" (FORMATO-MANDO v1): read when the panel opens, after each change and
 * every few minutes; the office never sends notices of its own (the Google reminder is only the guide's bubble).
 */
export function createMandoFeature(opts: MandoFeatureOptions = {}): ServerFeature & {
  lista: ReturnType<typeof createMandoLista>;
  queViene: ReturnType<typeof createMandoQueViene>;
  proyectos: ReturnType<typeof createMandoProyectos>;
  taller: ReturnType<typeof createMandoTaller>;
  candado: ReturnType<typeof createCandado>;
  canal: ReturnType<typeof createCanal>;
  refrescar: () => void;
} {
  const dataFile = opts.dataFile ?? path.join(os.homedir(), '.pixel-agents', MANDO_DATA_FILE);
  const fuente = elegirFuente(opts);
  const clients = new Set<FeatureClient>();

  /** What one page gets: with the lock open for it (and only then), the discreet rows' full texts. */
  const status = (c?: FeatureClient): MandoStatus => {
    const abierto = c ? candado.abiertoPara(c) : false;
    const revelar = abierto ? new Map<string, string>() : undefined;
    const qv = queViene.estado(revelar);
    const avisoDeGoogle = avisoGoogle.pendiente();
    const platica = canal.estado(abierto);
    return {
      ...statusBase(),
      ...(avisoDeGoogle ? { avisoGoogle: avisoDeGoogle } : {}),
      queViene: qv,
      ...(platica ? { canal: platica } : {}),
      ...(c ? { candado: candado.estado(c) } : {}),
      ...(revelar ? { revelados: [...revelar].map(([clave, titulo]) => ({ clave, titulo })) } : {}),
    };
  };
  const statusBase = (): MandoStatus => ({
    type: 'mandoStatus',
    guia: readGuideName(dataFile),
    ayudantes: readHelpers(dataFile),
    lista: lista.estado(),
    proyectos: proyectos.estado((origen, titulo) =>
      lista.tareas().some((t) => t.marca?.o === origen && mismoTitulo(t.titulo, titulo)),
    ),
    taller: taller.estado((origen, texto) =>
      lista.tareas().some((t) => t.marca?.o === origen && mismoTitulo(t.titulo, texto)),
    ),
  });
  const send = (c: FeatureClient) => c.send(status(c) as unknown as Record<string, unknown>);
  const broadcast = () => {
    for (const c of clients) send(c);
  };

  const avisoGoogle = createAvisoGoogle({
    archivo: opts.avisoGoogleFile ?? path.join(path.dirname(dataFile), AVISO_GOOGLE_FILE),
    fuente,
    now: opts.now,
  });
  const lista = createMandoLista({
    fuente,
    archivo: dataFile,
    now: opts.now,
    random: opts.random,
    onCambio: broadcast,
  });
  const queViene = createMandoQueViene({
    fuente,
    archivo: dataFile,
    frasco: opts.frascoFile ?? path.join(path.dirname(dataFile), FRASCO_FILE),
    mando: () => lista.tareas(),
    now: opts.now,
    onCambio: broadcast,
    farmacia: opts.farmacia,
  });
  // Read from disk only when asked (its tab opens, or "Actualizar"): nothing watches the disk
  const proyectos = createMandoProyectos({ archivo: dataFile, now: opts.now, onCambio: broadcast });
  const taller = createMandoTaller({
    archivo: opts.tallerFile ?? archivoDelTaller(path.dirname(dataFile)),
    fotos: opts.tallerFotos ?? path.join(path.dirname(dataFile), TALLER_PHOTOS_DIR),
    onCambio: broadcast,
  });
  const candado = createCandado({
    archivo: opts.candadoFile ?? path.join(path.dirname(dataFile), CANDADO_FILE),
    now: opts.now,
    scrypt: opts.candadoScrypt,
    // Time ran out: that page hears it closed (and its texts are gone)
    onCierre: (quien) => {
      const c = quien as FeatureClient;
      if (clients.has(c)) send(c);
    },
  });
  const canal = createCanal({
    carpeta: opts.canalCarpeta,
    archivo: opts.canalFile ?? path.join(path.dirname(dataFile), CANAL_FILE),
    // Without a code on the lock the channel's texts never leave the server
    hayClave: () => candado.configurado(),
    onCambio: broadcast,
  });
  if (opts.tallerSemilla) {
    try {
      const r = taller.importar(path.resolve(opts.tallerSemilla));
      console.log(
        `${LOG_PREFIX} Semilla del taller: ${r.agregados} aparatos nuevos, ${r.repetidos} ya estaban.`,
      );
    } catch (err) {
      console.warn(`${LOG_PREFIX} No pude importar la semilla del taller:`, (err as Error).message);
    }
  }

  /** Uploads one of a device's ideas to the list, and says what happened on the workshop tab. */
  async function subirIdea(aparatoId: string, ideaId: string): Promise<void> {
    const s = taller.subida(aparatoId, ideaId);
    if (!s) {
      taller.avisar('Esa idea ya no está: vuelve a abrir el aparato.');
      return;
    }
    const r = await lista.subir(s);
    taller.avisar(
      r === 'creada'
        ? `Subí «${s.titulo}» a la Lista.`
        : r === 'yaEstaba'
          ? `«${s.titulo}» ya estaba en la Lista.`
          : r === 'sinLista'
            ? 'La Lista no está disponible ahora: revisa la conexión con Google en la pestaña Lista.'
            : (lista.estado().aviso ?? 'No pude subirla a la Lista.'),
    );
  }

  // ── HTTP: the devices' photos, office token required ──
  const guard = (request: FastifyRequest, reply: FastifyReply): boolean => {
    if (authorized(request, opts.officeToken?.() ?? null)) return true;
    void reply.code(401).send({ error: 'unauthorized' });
    return false;
  };
  const imageHeaders = (reply: FastifyReply): FastifyReply =>
    reply
      .header('Cache-Control', 'private, max-age=86400')
      .header('X-Content-Type-Options', 'nosniff')
      .header('Content-Security-Policy', "default-src 'none'; sandbox")
      .header('Cross-Origin-Resource-Policy', 'same-origin');
  const idDe = (request: FastifyRequest): string =>
    String((request.params as Record<string, unknown>).id ?? '');

  function registerRoutes(app: FastifyInstance): void {
    app.get(TALLER_PHOTO_ROUTE, async (request, reply) => {
      if (!guard(request, reply)) return reply;
      const foto = taller.foto(idDe(request));
      if (!foto) return reply.code(404).send({ error: 'not found' });
      return imageHeaders(reply).type(CONTENT_TYPE[foto.tipo]).send(foto.bytes);
    });
    // The upload: its own scope, so the raw image parser and the size cap apply to this route only
    app.register(async (scope) => {
      scope.addContentTypeParser(
        PHOTO_CONTENT_TYPES,
        { parseAs: 'buffer', bodyLimit: TALLER_PHOTO_BYTES_MAX },
        (_request, body, done) => done(null, body),
      );
      scope.post(
        TALLER_PHOTO_ROUTE,
        {
          bodyLimit: TALLER_PHOTO_BYTES_MAX,
          // The token is checked before the body is read
          onRequest: async (request, reply) => {
            if (!guard(request, reply)) return reply;
          },
        },
        async (request, reply) => {
          const body = request.body;
          if (!Buffer.isBuffer(body))
            return reply.code(415).send({ error: 'unsupported media type' });
          try {
            if (!taller.ponerFoto(idDe(request), body))
              return reply.code(400).send({ ok: false, error: taller.estado().aviso ?? 'no' });
            return reply.send({ ok: true });
          } catch (err) {
            if (err instanceof RechazoTaller)
              return reply.code(400).send({ ok: false, error: err.message });
            return reply.code(500).send({ ok: false, error: 'no se pudo guardar' });
          }
        },
      );
    });
  }

  /** Uploads a project's item or a pending note to the list, and says what happened on the projects tab. */
  async function subir(clave: string): Promise<void> {
    const s = proyectos.subida(clave);
    if (!s) {
      proyectos.avisar(
        'Ese pendiente cambió desde la última lectura: actualiza y vuelve a intentarlo.',
      );
      return;
    }
    const r = await lista.subir(s);
    proyectos.avisar(
      r === 'creada'
        ? `Subí «${s.titulo}» a la Lista.`
        : r === 'yaEstaba'
          ? `«${s.titulo}» ya estaba en la Lista.`
          : r === 'sinLista'
            ? 'La Lista no está disponible ahora: revisa la conexión con Google en la pestaña Lista.'
            : (lista.estado().aviso ?? 'No pude subirlo a la Lista.'),
    );
  }

  let timer: ReturnType<typeof setInterval> | undefined;
  let timerQueViene: ReturnType<typeof setInterval> | undefined;
  let timerCanal: ReturnType<typeof setInterval> | undefined;
  let first: ReturnType<typeof setTimeout> | undefined;
  // The day can turn with a page open: tell the pages when the reminder starts or stops being due
  let avisoVisto: string | undefined;
  const mirarAviso = () => {
    if (!clients.size) return;
    const desde = avisoGoogle.pendiente()?.desde;
    if (desde === avisoVisto) return;
    avisoVisto = desde;
    broadcast();
  };
  const offFuente = fuente?.onChange?.(() => {
    broadcast();
    void lista.sincronizar();
    void queViene.leer();
  });
  if (opts.timers !== false) {
    first = setTimeout(() => {
      void lista.sincronizar();
      void queViene.leer();
      // Once at start, so the plan table shows something; then only when asked
      void proyectos.leer();
    }, MANDO_FIRST_SYNC_MS);
    first.unref?.();
    timer = setInterval(() => {
      void lista.sincronizar();
      mirarAviso();
    }, MANDO_SYNC_MS);
    timer.unref?.();
    timerQueViene = setInterval(() => void queViene.leer(), MANDO_UPCOMING_MS);
    timerQueViene.unref?.();
    if (opts.canalCarpeta) {
      void canal.leer();
      timerCanal = setInterval(() => void canal.leer(), CANAL_MS);
      timerCanal.unref?.();
    }
  }

  return {
    name: 'mando',
    lista,
    /** Something "what's coming" shows changed outside the HQ (the pharmacy): tell the pages again. */
    refrescar: broadcast,
    queViene,
    proyectos,
    taller,
    candado,
    canal,
    registerRoutes,

    /** The HQ list on the connections board (features/conexiones). */
    connections(): ConnectionInfo[] {
      const e = lista.estado();
      const state: ConnectionInfo['state'] =
        e.estado === 'ok' ? 'ok' : e.estado === 'cargando' || e.estado === 'error' ? 'warn' : 'off';
      const detail =
        e.estado === 'ok'
          ? fuente?.simulado
            ? 'Al día (Google simulado)'
            : 'Al día'
          : e.estado === 'cargando'
            ? 'Todavía no se lee'
            : e.estado === 'sinLlaves'
              ? 'Faltan las llaves de Google'
              : e.estado === 'sinSesion'
                ? 'Google sin conectar'
                : e.estado === 'sinPermiso'
                  ? 'Falta el permiso de tareas'
                  : 'Google falló al leerla';
      return [
        {
          id: 'mando-lista',
          name: 'Lista del HQ',
          feature: 'HQ',
          purpose: 'Los pendientes del HQ, en una lista de Google Tasks',
          auth: 'La sesión de Google de la oficina (permiso tasks)',
          state,
          detail,
        },
      ];
    },

    floors() {
      const boton = readFloorButton(dataFile);
      return [
        {
          id: MANDO_FLOOR_ID,
          level: MANDO_FLOOR_LEVEL,
          ...(boton ? { button: boton } : {}),
          label: MANDO_FLOOR_LABEL,
          defaultLayout: opts.floorLayout?.() ?? null,
        },
      ];
    },

    connect(client) {
      if (!client.privileged) return () => {};
      clients.add(client);
      return () => {
        clients.delete(client);
        // A page that leaves closes its lock
        candado.olvidar(client);
      };
    },

    handleClientMessage(msg, client) {
      if (msg.type === 'webviewReady') {
        if (client.privileged) send(client);
        return false; // webviewReady is everyone's
      }
      if (!(MESSAGES as readonly string[]).includes(str(msg.type))) return false;
      if (!client.privileged) {
        console.warn(`${LOG_PREFIX} Ignorando ${str(msg.type)} de un cliente sin token.`);
        return true;
      }
      const tarea = msg.tarea as Parameters<typeof lista.crear>[0];
      const aparatoId = str(msg.aparatoId);
      switch (msg.type) {
        case 'refreshMando':
          void lista.sincronizar();
          break;
        case 'refreshMandoQueViene':
          // The HQ list's dated tasks are part of it: both are read
          void lista.sincronizar();
          void queViene.leer();
          break;
        case 'crearMandoTarea':
          void lista.crear(tarea);
          break;
        case 'editarMandoTarea':
          if (str(msg.taskId)) void lista.editar(str(msg.taskId), str(msg.updated), tarea);
          break;
        case 'palomearMandoTarea':
          if (str(msg.taskId))
            void lista.palomear(str(msg.taskId), str(msg.updated), msg.hecha === true);
          break;
        case 'refreshMandoProyectos':
          proyectos.avisar(undefined);
          void proyectos.leer();
          // Whether an item is already in the list depends on the list too
          void lista.sincronizar();
          break;
        case 'subirMandoPendiente':
          if (str(msg.clave)) void subir(str(msg.clave));
          break;
        case 'refreshMandoTaller':
          // An edit by hand shows up; whether an idea is in the list depends on the list too
          taller.avisar(undefined);
          void lista.sincronizar();
          break;
        case 'guardarMandoAparato':
          taller.guardarAparato((msg.aparato ?? {}) as Parameters<typeof taller.guardarAparato>[0]);
          break;
        case 'borrarMandoAparato':
          if (str(msg.id)) taller.borrarAparato(str(msg.id));
          break;
        case 'guardarMandoIdea':
          if (aparatoId) taller.guardarIdea(aparatoId, str(msg.ideaId), msg.texto);
          break;
        case 'borrarMandoIdea':
          if (aparatoId && str(msg.ideaId)) taller.borrarIdea(aparatoId, str(msg.ideaId));
          break;
        case 'quitarMandoFoto':
          if (str(msg.id)) taller.quitarFoto(str(msg.id));
          break;
        case 'subirMandoIdea':
          if (aparatoId && str(msg.ideaId)) void subirIdea(aparatoId, str(msg.ideaId));
          break;
        case 'ponerClaveMando':
          // A first code never finds «ocultar textos» already off
          canal.revisarClave();
          candado.poner(client, msg.clave, msg.anterior);
          // Every page hears there is a code now
          broadcast();
          break;
        case 'abrirCandadoMando':
          candado.abrir(client, msg.clave);
          send(client);
          break;
        case 'cerrarCandadoMando':
          candado.cerrar(client);
          send(client);
          break;
        case 'seguirMandoAvisoGoogle':
          avisoGoogle.seguir();
          broadcast();
          break;
        case 'ocultarMandoCanal':
          // Hiding is for anyone; showing needs the lock open on this very page. Anything but a plain false hides
          if (msg.ocultar !== false) canal.ocultarTextos(true);
          else if (candado.abiertoPara(client)) canal.ocultarTextos(false);
          broadcast();
          break;
        case 'borrarMandoTarea':
          if (str(msg.taskId)) void lista.borrar(str(msg.taskId), str(msg.updated));
          break;
      }
      return true;
    },

    dispose() {
      if (timer) clearInterval(timer);
      if (timerQueViene) clearInterval(timerQueViene);
      if (timerCanal) clearInterval(timerCanal);
      if (first) clearTimeout(first);
      offFuente?.();
      candado.dispose();
    },
  };
}
