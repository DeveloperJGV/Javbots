import type {
  MandoLista,
  MandoListaEstado,
  MandoTarea,
  MandoTareaEntrada,
} from '../../../core/src/messages.js';
import { GoogleApiError, GoogleReconnectNeeded } from '../../google/server/googleAccount.js';
import {
  claveDe,
  escribirNotas,
  esHora,
  esOrigen,
  esRepeticion,
  type MandoMarca,
  marcaDeAdopcion,
  nuevoId,
} from '../core/marca.js';
import { mismoTitulo } from '../core/proyectos.js';
import { esDia, hoyDe, siguienteDia } from '../core/repeticion.js';
import {
  CAMPOS,
  camposDe,
  type CamposTarea,
  duplicadosABorrar,
  esMasNuevo,
  fusionar,
  leerTarea,
  sinMarca,
  type TareaMando,
} from '../core/tareas.js';
import {
  LOG_PREFIX,
  MANDO_DATA_VERSION,
  MANDO_DONE_DAYS,
  MANDO_DONE_MAX,
  MANDO_LIST_NAME,
  MANDO_NEXT_ROUND_DAYS,
  MANDO_NOTES_MAX,
  MANDO_TITLE_MAX,
} from './constants.js';
import {
  escribirArchivo,
  type EstadoArchivo,
  leerArchivo,
  type MandoArchivo,
} from './mandoArchivo.js';
import type { CambiosTarea, MandoFuente } from './tasksCliente.js';

const DAY_MS = 86_400_000;

/** A change the panel asked for that can't be done as asked (bad input). */
export class Rechazo extends Error {}

/** How a field is called when Google won it. */
const NOMBRE_CAMPO: Record<keyof CamposTarea, string> = {
  titulo: 'el título',
  texto: 'las notas',
  due: 'la fecha',
  h: 'la hora',
  r: 'la repetición',
  hecha: 'si está hecha',
};

const lista = (xs: string[]): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;

export interface MandoListaOptions {
  fuente: MandoFuente | null;
  /** ~/.pixel-agents/mando.json */
  archivo: string;
  now?: () => number;
  random?: () => number;
  /** Something changed that the page should see. */
  onCambio?: () => void;
}

/** A task as the panel wrote it, checked: what the office writes, or a Rechazo. */
export function validarEntrada(e: unknown): {
  titulo: string;
  texto: string;
  due: string | null;
  h: string | null;
  r: string | null;
} {
  const raw = (typeof e === 'object' && e !== null ? e : {}) as Record<string, unknown>;
  const titulo = typeof raw.titulo === 'string' ? raw.titulo.replace(/\s+/g, ' ').trim() : '';
  if (!titulo) throw new Rechazo('La tarea necesita un título.');
  if (titulo.length > MANDO_TITLE_MAX) throw new Rechazo('El título es demasiado largo.');
  const texto = typeof raw.notas === 'string' ? raw.notas.replace(/\r\n/g, '\n').trimEnd() : '';
  if (texto.length > MANDO_NOTES_MAX) throw new Rechazo('Las notas son demasiado largas.');
  // A line that looks like a mark would be read as one: it can't be written as text.
  if (/^\s*\[mando:/m.test(texto))
    throw new Rechazo('Las notas no pueden tener una línea que empiece con [mando:');
  const opcional = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() ? v.trim() : null;
  const due = opcional(raw.due);
  if (due !== null && !esDia(due)) throw new Rechazo('La fecha no es válida.');
  const h = opcional(raw.h);
  if (h !== null && !esHora(h)) throw new Rechazo('La hora va como HH:MM, de 00:00 a 23:59.');
  const r = opcional(raw.r);
  if (r !== null && !esRepeticion(r)) throw new Rechazo('La repetición no es válida.');
  // An hour belongs to a day: without a date it isn't kept.
  return { titulo, texto, due, h: due ? h : null, r };
}

/**
 * The HQ list (FORMATO-MANDO v1): reads the Google Tasks list "Mando", marks tasks written by hand, clears repeated
 * rounds, and writes the owner's changes after reading the task again (Google wins what changed there). mando.json is
 * only a cache. One thing at a time: calls wait in a queue.
 */
export function createMandoLista(opts: MandoListaOptions) {
  const now = opts.now ?? Date.now;
  const random = opts.random ?? Math.random;
  const fuente = opts.fuente;

  let archivo: MandoArchivo;
  let estadoArchivo: EstadoArchivo;
  ({ data: archivo, estado: estadoArchivo } = leerArchivo(opts.archivo));
  if (estadoArchivo === 'roto')
    console.warn(`${LOG_PREFIX} mando.json no se puede leer; no lo toco y trabajo sin caché.`);

  let listId: string | undefined =
    typeof archivo.lista?.id === 'string' ? archivo.lista.id : undefined;
  let tareas: TareaMando[] = [];
  let estado: MandoListaEstado = 'cargando';
  let detalle: string | undefined;
  let aviso: string | undefined;
  let sincronizada: string | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  /** `id#n` → the `updated` this office last saw (from the cache, kept in memory too when it can't be written). */
  const vistas = new Map<string, string>(
    Object.entries(archivo.tareas ?? {}).flatMap(([k, v]) =>
      typeof v?.updated === 'string' ? [[k, v.updated] as [string, string]] : [],
    ),
  );

  const iso = () => new Date(now()).toISOString();
  const hoy = () => hoyDe(now());
  const cliente = () => {
    if (!fuente) throw new Error('sin fuente');
    return fuente.cliente;
  };
  const cambio = () => opts.onCambio?.();

  function enCola<T>(fn: () => Promise<T>): Promise<T> {
    const run = queue.then(fn, fn);
    queue = run.catch(() => undefined);
    return run;
  }

  const describir = (err: unknown): string => {
    if (err instanceof GoogleReconnectNeeded)
      return 'La sesión de Google venció: vuelve a conectarla.';
    if (err instanceof GoogleApiError && err.status === 403)
      return 'Google no dio permiso para tus tareas: vuelve a conectar y acepta el permiso de Tasks.';
    return `No pude hablar con Google Tasks (${(err as Error).message}).`;
  };

  const es404 = (err: unknown): boolean =>
    (err as { status?: unknown } | null)?.status === 404 ||
    (err instanceof GoogleApiError && (err.status === 404 || err.status === 410));

  function guardarCache(): void {
    if (estadoArchivo === 'roto' || estadoArchivo === 'versionMayor') return;
    const cache: MandoArchivo['tareas'] = {};
    for (const t of tareas)
      if (t.marca) cache[claveDe(t.marca)] = { taskId: t.taskId, updated: t.updated, visto: true };
    archivo = {
      ...archivo,
      version: MANDO_DATA_VERSION,
      lista: { id: listId, leida: sincronizada },
      tareas: cache,
    };
    try {
      escribirArchivo(opts.archivo, archivo);
      estadoArchivo = 'ok';
    } catch (err) {
      console.warn(`${LOG_PREFIX} No pude guardar mando.json:`, (err as Error).message);
    }
  }

  async function asegurarLista(): Promise<string> {
    if (listId) return listId;
    const l = await cliente().buscarOCrearLista(MANDO_LIST_NAME, listId);
    listId = l.id;
    if (l.creada) console.log(`${LOG_PREFIX} Creé la lista "${MANDO_LIST_NAME}" en Google Tasks.`);
    return l.id;
  }

  /** The list's id, found again if the known one is gone (deleted in Google). */
  async function leerLista(): Promise<TareaMando[]> {
    const id = await asegurarLista();
    try {
      return (await cliente().listar(id)).map(leerTarea);
    } catch (err) {
      if (!es404(err)) throw err;
      listId = undefined;
      const otra = await asegurarLista();
      return (await cliente().listar(otra)).map(leerTarea);
    }
  }

  /** A task written by hand gets its mark (`o=suelta n=1`); read again first, in case it changed. */
  async function adoptar(t: TareaMando): Promise<TareaMando | null> {
    const id = listId as string;
    const ahora = await cliente().leer(id, t.taskId);
    if (!ahora) return null;
    const r = leerTarea(ahora);
    if (!sinMarca(r)) return r;
    const hecha = await cliente().actualizar(id, t.taskId, {
      notes: escribirNotas(r.texto, marcaDeAdopcion(random)),
    });
    return hecha ? leerTarea(hecha) : null;
  }

  async function sincronizarAhora(): Promise<void> {
    const ef = fuente?.estado() ?? 'sinLlaves';
    if (!fuente || ef !== 'ok') {
      estado = ef === 'ok' ? 'sinLlaves' : ef;
      detalle = undefined;
      tareas = [];
      cambio();
      return;
    }
    try {
      let leidas = await leerLista();
      const adoptadas: TareaMando[] = [];
      for (const t of leidas) {
        if (!sinMarca(t)) {
          adoptadas.push(t);
          continue;
        }
        const a = await adoptar(t);
        if (a) adoptadas.push(a);
      }
      leidas = adoptadas;
      const sobran = new Set(duplicadosABorrar(leidas));
      for (const taskId of sobran) await cliente().borrar(listId as string, taskId);
      tareas = leidas.filter((t) => !sobran.has(t.taskId));
      tareas = [...tareas, ...(await vueltasFaltantes(tareas))];
      for (const t of tareas) if (t.marca) vistas.set(claveDe(t.marca), t.updated);
      estado = 'ok';
      detalle = undefined;
      sincronizada = iso();
      guardarCache();
    } catch (err) {
      if (err instanceof GoogleReconnectNeeded) {
        estado = 'sinSesion';
        detalle = undefined;
      } else {
        estado = 'error';
        detalle = describir(err);
      }
      console.warn(`${LOG_PREFIX} No pude leer la lista:`, (err as Error).message);
    }
    cambio();
  }

  /** The task as the panel last saw it (to know what changed in Google since). */
  const vista = (taskId: string, updated: string): TareaMando | undefined =>
    tareas.find((t) => t.taskId === taskId && t.updated === updated);

  /** Writes `nuevo` over what Google has (`remoto`): only the fields that differ. */
  async function escribir(remoto: TareaMando, nuevo: CamposTarea): Promise<void> {
    const c: CambiosTarea = {};
    const antes = camposDe(remoto);
    if (nuevo.titulo !== antes.titulo) c.title = nuevo.titulo;
    if (nuevo.due !== antes.due) c.due = nuevo.due;
    if (nuevo.hecha !== antes.hecha) c.status = nuevo.hecha ? 'completed' : 'needsAction';
    let marca: MandoMarca | undefined = remoto.marca;
    if (!marca && !remoto.ajena) marca = marcaDeAdopcion(random);
    if (marca) {
      marca = { id: marca.id, n: marca.n, o: marca.o };
      if (nuevo.r) marca.r = nuevo.r;
      if (nuevo.h) marca.h = nuevo.h;
    }
    const notas = escribirNotas(nuevo.texto, marca, remoto.ajena);
    if (notas !== escribirNotas(remoto.texto, remoto.marca, remoto.ajena)) c.notes = notas;
    if (Object.keys(c).length === 0) return;
    await cliente().actualizar(listId as string, remoto.taskId, c);
  }

  /** Reads the task again before a change; null (and a note) when it is gone. */
  async function releer(taskId: string): Promise<TareaMando | null> {
    await asegurarLista();
    const t = await cliente().leer(listId as string, taskId);
    if (!t) {
      aviso = 'Esa tarea ya no existe en Google: la borraron en otro lado.';
      return null;
    }
    return leerTarea(t);
  }

  /**
   * What Google has, the owner's change and what the panel showed: Google wins the fields changed there since
   * (§5). Without the version the panel showed, every field changed there is Google's.
   */
  function resolver(
    remoto: TareaMando,
    visto: string,
    local: CamposTarea,
  ): { resultado: CamposTarea; descartados: (keyof CamposTarea)[] } {
    if (!esMasNuevo(remoto.updated, visto)) return { resultado: local, descartados: [] };
    const base = vista(remoto.taskId, visto);
    if (base) return fusionar(camposDe(base), camposDe(remoto), local);
    const r = camposDe(remoto);
    return { resultado: r, descartados: CAMPOS.filter((k) => local[k] !== r[k]) };
  }

  const avisoConflicto = (descartados: (keyof CamposTarea)[]) =>
    `Esta tarea cambió en Google mientras tanto: se quedó lo de allá en ${lista(descartados.map((k) => NOMBRE_CAMPO[k]))}.`;

  /** The round after a checked repeating task, unless someone already made it. */
  async function siguienteVuelta(t: TareaMando): Promise<void> {
    const m = t.marca;
    if (!m?.r) return;
    const sig: MandoMarca = { ...m, n: m.n + 1 };
    const todas = await leerLista();
    if (todas.some((x) => x.marca?.id === sig.id && x.marca.n === sig.n)) return;
    await cliente().crear(listId as string, {
      title: t.titulo,
      notes: escribirNotas(t.texto, sig),
      due: siguienteDia(t.due, m.r, hoy()),
    });
  }

  /**
   * Repeating tasks checked somewhere else (the Google Tasks app, a phone) whose next round nobody made: the office
   * makes it when it reads the list. Only a check that is news here (this office hasn't seen that version of the
   * task), of a recent one, on the highest round of its series, and only if the list still has no `id#(n+1)` when
   * read again right before (FORMATO-MANDO §5). A next round deleted by hand is not made again: the office has
   * already seen that check. Returns the tasks it made.
   */
  async function vueltasFaltantes(leidas: TareaMando[]): Promise<TareaMando[]> {
    const limite = now() - MANDO_NEXT_ROUND_DAYS * DAY_MS;
    const mayor = new Map<string, number>();
    for (const t of leidas)
      if (t.marca) mayor.set(t.marca.id, Math.max(mayor.get(t.marca.id) ?? 0, t.marca.n));
    const candidatas = leidas.filter(
      (t) =>
        t.hecha &&
        t.marca?.r &&
        !t.ajena &&
        mayor.get(t.marca.id) === t.marca.n &&
        vistas.get(claveDe(t.marca)) !== t.updated &&
        Date.parse(t.completada ?? t.updated) >= limite,
    );
    if (candidatas.length === 0) return [];
    const ahora = await leerLista();
    const hechas: TareaMando[] = [];
    for (const t of candidatas) {
      const m = t.marca as MandoMarca;
      const sig: MandoMarca = { ...m, n: m.n + 1 };
      if (ahora.some((x) => x.marca?.id === sig.id && x.marca.n === sig.n)) continue;
      const nueva = await cliente().crear(listId as string, {
        title: t.titulo,
        notes: escribirNotas(t.texto, sig),
        due: siguienteDia(t.due, m.r as string, hoy()),
      });
      hechas.push(leerTarea(nueva));
      console.log(`${LOG_PREFIX} Hice la vuelta ${sig.n} de una tarea palomeada en otro lado.`);
    }
    return hechas;
  }

  /** Runs a change of the owner's, then reads the list again. Not reachable: nothing happens. */
  const cambiar = (fn: () => Promise<void>) =>
    enCola(async () => {
      if (!fuente || fuente.estado() !== 'ok') {
        await sincronizarAhora();
        return;
      }
      aviso = undefined;
      try {
        await fn();
      } catch (err) {
        if (err instanceof Rechazo) aviso = err.message;
        else {
          aviso = describir(err);
          console.warn(`${LOG_PREFIX} No pude guardar el cambio:`, (err as Error).message);
        }
      }
      await sincronizarAhora();
    });

  return {
    /** Reads the list again (panel opened, or the timer); a note about an earlier change is dropped. */
    sincronizar: () =>
      enCola(async () => {
        aviso = undefined;
        await sincronizarAhora();
      }),

    crear: (entrada: MandoTareaEntrada) =>
      cambiar(async () => {
        const e = validarEntrada(entrada);
        const marca: MandoMarca = { id: nuevoId(random), n: 1, o: 'suelta' };
        if (e.r) marca.r = e.r;
        if (e.h) marca.h = e.h;
        await asegurarLista();
        await cliente().crear(listId as string, {
          title: e.titulo,
          notes: escribirNotas(e.texto, marca),
          ...(e.due ? { due: e.due } : {}),
        });
      }),

    /**
     * Adds an item brought from elsewhere (a project's plan, a pending note) with its origin, unless the list already
     * has one with that origin and title, done or not: the list is read again first, so it is never added twice.
     */
    subir: (s: { titulo: string; texto: string; origen: string }) =>
      enCola(async (): Promise<'creada' | 'yaEstaba' | 'sinLista' | 'error'> => {
        if (!fuente || fuente.estado() !== 'ok') {
          await sincronizarAhora();
          return 'sinLista';
        }
        aviso = undefined;
        let r: 'creada' | 'yaEstaba' | 'error';
        try {
          const e = validarEntrada({ titulo: s.titulo, notas: s.texto });
          if (!esOrigen(s.origen)) throw new Rechazo('El origen no es válido.');
          const actuales = await leerLista();
          if (actuales.some((t) => t.marca?.o === s.origen && mismoTitulo(t.titulo, e.titulo)))
            r = 'yaEstaba';
          else {
            await cliente().crear(listId as string, {
              title: e.titulo,
              notes: escribirNotas(e.texto, { id: nuevoId(random), n: 1, o: s.origen }),
            });
            r = 'creada';
          }
        } catch (err) {
          aviso = err instanceof Rechazo ? err.message : describir(err);
          console.warn(`${LOG_PREFIX} No pude subir a la lista:`, (err as Error).message);
          r = 'error';
        }
        await sincronizarAhora();
        return r;
      }),

    editar: (taskId: string, visto: string, entrada: MandoTareaEntrada) =>
      cambiar(async () => {
        const e = validarEntrada(entrada);
        const remoto = await releer(taskId);
        if (!remoto) return;
        const base = vista(taskId, visto) ?? remoto;
        const local: CamposTarea = {
          ...camposDe(base),
          titulo: e.titulo,
          texto: e.texto,
          due: e.due,
          h: e.h,
          r: e.r,
        };
        if (remoto.ajena) {
          local.h = camposDe(base).h;
          local.r = camposDe(base).r;
        }
        const { resultado, descartados } = resolver(remoto, visto, local);
        await escribir(remoto, resultado);
        if (descartados.length) aviso = avisoConflicto(descartados);
      }),

    palomear: (taskId: string, visto: string, hecha: boolean) =>
      cambiar(async () => {
        const remoto = await releer(taskId);
        if (!remoto) return;
        const base = vista(taskId, visto) ?? remoto;
        const { resultado, descartados } = resolver(remoto, visto, { ...camposDe(base), hecha });
        if (descartados.includes('hecha')) {
          aviso = avisoConflicto(['hecha']);
          return;
        }
        await escribir(remoto, { ...camposDe(remoto), hecha: resultado.hecha });
        if (hecha && remoto.marca?.r) await siguienteVuelta({ ...remoto, hecha: true });
      }),

    borrar: (taskId: string, visto: string) =>
      cambiar(async () => {
        const remoto = await releer(taskId);
        if (!remoto) {
          aviso = undefined; // gone already: what was asked
          return;
        }
        if (esMasNuevo(remoto.updated, visto)) {
          aviso =
            'Esta tarea cambió en Google antes de borrarla: revísala y, si quieres, bórrala otra vez.';
          return;
        }
        await cliente().borrar(listId as string, taskId);
      }),

    /** Waits for whatever is queued. */
    idle: () => queue.then(() => undefined),

    estado(): MandoLista {
      const limite = now() - MANDO_DONE_DAYS * DAY_MS;
      const pendientes = tareas.filter((t) => !t.hecha);
      const hechas = tareas
        .filter((t) => t.hecha && t.completada && Date.parse(t.completada) >= limite)
        .sort((a, b) => (b.completada ?? '').localeCompare(a.completada ?? ''))
        .slice(0, MANDO_DONE_MAX);
      const out: MandoLista = {
        estado,
        simulado: fuente?.simulado ?? false,
        hoy: hoy(),
        tareas: [...pendientes, ...hechas].map(aProtocolo),
      };
      if (sincronizada) out.sincronizada = sincronizada;
      if (detalle) out.detalle = detalle;
      if (aviso) out.aviso = aviso;
      if (estadoArchivo === 'roto')
        out.archivo =
          'mando.json no se puede leer: no lo toco. La lista funciona igual, sin caché.';
      else if (estadoArchivo === 'versionMayor')
        out.archivo =
          'mando.json es de una versión más nueva de la oficina: solo lo leo, no lo escribo.';
      return out;
    },

    /** Every task as last read (tests). */
    tareas: () => tareas,
  };
}

function aProtocolo(t: TareaMando): MandoTarea {
  const out: MandoTarea = {
    taskId: t.taskId,
    titulo: t.titulo,
    notas: t.texto,
    hecha: t.hecha,
    updated: t.updated,
  };
  if (t.due) out.due = t.due;
  if (t.marca?.h) out.h = t.marca.h;
  if (t.marca?.r) out.r = t.marca.r;
  if (t.marca) {
    out.n = t.marca.n;
    out.origen = t.marca.o;
  }
  if (t.completada) out.completada = t.completada;
  if (t.ajena) out.ajena = true;
  return out;
}

export type MandoListaMotor = ReturnType<typeof createMandoLista>;
