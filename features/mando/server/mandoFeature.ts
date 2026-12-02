import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type { MandoAyudantes, MandoStatus } from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import type { GoogleSession } from '../../google/server/googleFeature.js';
import { mismoTitulo } from '../core/proyectos.js';
import {
  FRASCO_FILE,
  LOG_PREFIX,
  MANDO_DATA_FILE,
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_DEFAULT_HELPER_A,
  MANDO_DEFAULT_HELPER_B,
  MANDO_FIRST_SYNC_MS,
  MANDO_FLOOR_BUTTON,
  MANDO_FLOOR_ID,
  MANDO_FLOOR_LABEL,
  MANDO_FLOOR_LEVEL,
  MANDO_GUIDE_NAME_MAX,
  MANDO_SIMULATED_ENV,
  MANDO_SYNC_MS,
  MANDO_UPCOMING_MS,
} from './constants.js';
import { createMandoLista } from './mandoLista.js';
import { createMandoProyectos } from './proyectos.js';
import { createMandoQueViene } from './queViene.js';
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
] as const;

export interface MandoFeatureOptions {
  /** The floor's starting layout (features/mando/planos/piso.json); none = an empty room. */
  floorLayout?: () => Record<string, unknown> | null;
  /** ~/.pixel-agents/mando.json (tests point it at a temp folder). */
  dataFile?: string;
  /** ~/.pixel-agents/frasco.json (only its notices' times are read); next to dataFile by default. */
  frascoFile?: string;
  /** The office's Google session (features/google): the real list. */
  google?: GoogleSession;
  /** Where the list comes from, over `google` and `simulado` (tests). */
  fuente?: MandoFuente;
  /** MANDO_SIMULATED_ENV's value: a file for a simulated Google Tasks, or "1" for one in memory. */
  simulado?: string;
  /** false: no reads on a timer (tests). */
  timers?: boolean;
  now?: () => number;
  random?: () => number;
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
 * every few minutes; the office never sends notices of its own.
 */
export function createMandoFeature(opts: MandoFeatureOptions = {}): ServerFeature & {
  lista: ReturnType<typeof createMandoLista>;
  queViene: ReturnType<typeof createMandoQueViene>;
  proyectos: ReturnType<typeof createMandoProyectos>;
} {
  const dataFile = opts.dataFile ?? path.join(os.homedir(), '.pixel-agents', MANDO_DATA_FILE);
  const fuente = elegirFuente(opts);
  const clients = new Set<FeatureClient>();

  const status = (): MandoStatus => ({
    type: 'mandoStatus',
    guia: readGuideName(dataFile),
    ayudantes: readHelpers(dataFile),
    lista: lista.estado(),
    queViene: queViene.estado(),
    proyectos: proyectos.estado((origen, titulo) =>
      lista.tareas().some((t) => t.marca?.o === origen && mismoTitulo(t.titulo, titulo)),
    ),
  });
  const send = (c: FeatureClient) => c.send(status() as unknown as Record<string, unknown>);
  const broadcast = () => {
    for (const c of clients) send(c);
  };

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
  });
  // Read from disk only when asked (its tab opens, or "Actualizar"): nothing watches the disk
  const proyectos = createMandoProyectos({ archivo: dataFile, now: opts.now, onCambio: broadcast });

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
  let first: ReturnType<typeof setTimeout> | undefined;
  const offFuente = fuente?.onChange?.(() => {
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
    timer = setInterval(() => void lista.sincronizar(), MANDO_SYNC_MS);
    timer.unref?.();
    timerQueViene = setInterval(() => void queViene.leer(), MANDO_UPCOMING_MS);
    timerQueViene.unref?.();
  }

  return {
    name: 'mando',
    lista,
    queViene,
    proyectos,

    floors() {
      return [
        {
          id: MANDO_FLOOR_ID,
          level: MANDO_FLOOR_LEVEL,
          button: MANDO_FLOOR_BUTTON,
          label: MANDO_FLOOR_LABEL,
          defaultLayout: opts.floorLayout?.() ?? null,
        },
      ];
    },

    connect(client) {
      if (!client.privileged) return () => {};
      clients.add(client);
      return () => clients.delete(client);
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
        case 'borrarMandoTarea':
          if (str(msg.taskId)) void lista.borrar(str(msg.taskId), str(msg.updated));
          break;
      }
      return true;
    },

    dispose() {
      if (timer) clearInterval(timer);
      if (timerQueViene) clearInterval(timerQueViene);
      if (first) clearTimeout(first);
      offFuente?.();
    },
  };
}
