import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type {
  ConnectionInfo,
  ConnectionsStatus,
  ConnectionState,
} from '../../../core/src/messages.js';
import { createPollingFeature } from '../../../server/src/pollingFeature.js';
import type { ServerFeature } from '../../../server/src/serverFeature.js';
import { SIN_REVISAR } from '../guia/guias.js';
import {
  type Comprobador,
  createComprobador,
  type DireccionOtra,
  direccionValida,
  type SaludOtra,
} from './comprobaciones.js';
import {
  CONNECTIONS_POLL_MS,
  DEFAULT_OTHER_OFFICE,
  DEFAULT_THIS_OFFICE,
  ENCENDIDO_IDS,
  ENCENDIDO_MIN_MS,
  LOG_PREFIX,
  MANDO_SETTINGS_FILE,
  OFFICE_NAME_MAX,
  SALUD_ROUTE,
} from './constants.js';
import { type Encendido, nombreSeguro, type ObjetivoOtra } from './encendido.js';
import { armarTablero, type GoogleVista, type Revisado } from './tablero.js';

/** Every feature's connections, in feature order; a feature that throws is skipped (the board must not die with it). */
export function collectConnections(features: Iterable<ServerFeature>): ConnectionInfo[] {
  const out: ConnectionInfo[] = [];
  const seen = new Set<string>();
  for (const feature of features) {
    let list: ConnectionInfo[] = [];
    try {
      list = feature.connections?.() ?? [];
    } catch (err) {
      console.warn(`${LOG_PREFIX} ${feature.name} falló al reportar:`, err);
    }
    for (const c of list) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

/** The board's settings in mando.json → ajustes: the offices' names and where the other one is. Only read. */
export interface AjustesTablero {
  esta: string;
  otra: string;
  direccion: DireccionOtra | null;
  /** ajustes.arranque === 'manual': the office is opened by hand on purpose (no autostart is fine). */
  arranqueManual: boolean;
  /** The other machine for the start-up walk (otraOficina.ssh / .maquina; the host when unset). */
  objetivo: ObjetivoOtra;
}

const nombre = (v: unknown, def: string): string =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, OFFICE_NAME_MAX) : def;

export function leerAjustesTablero(file: string): AjustesTablero {
  let ajustes: Record<string, unknown> = {};
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8')) as { ajustes?: unknown } | null;
    if (data?.ajustes && typeof data.ajustes === 'object')
      ajustes = data.ajustes as Record<string, unknown>;
  } catch {
    // No file yet, or a broken one: the defaults
  }
  const otra = (
    ajustes.otraOficina && typeof ajustes.otraOficina === 'object' ? ajustes.otraOficina : {}
  ) as Record<string, unknown>;
  const texto = (v: unknown): string | null =>
    typeof v === 'string' && v.trim() ? v.trim() : null;
  const host = nombreSeguro(texto(otra.host));
  const ssh = nombreSeguro(texto(otra.ssh)) ?? host;
  const esta = nombre(ajustes.estaOficina, DEFAULT_THIS_OFFICE);
  const otraNombre = nombre(otra.nombre, DEFAULT_OTHER_OFFICE);
  return {
    esta,
    otra: otraNombre,
    direccion: direccionValida(otra.host, otra.puerto),
    arranqueManual: ajustes.arranque === 'manual',
    objetivo: {
      nombre: otraNombre,
      host,
      ssh,
      maquina: nombreSeguro(texto(otra.maquina)) ?? ssh,
      esta,
    },
  };
}

export interface ConnectionsFeatureOptions {
  features: () => Iterable<ServerFeature>;
  pollMs?: number;
  /** The board's own checks (tests fake a piece that is down). */
  comprobador?: Comprobador;
  /** ~/.pixel-agents/mando.json, where the board's settings live. */
  settingsFile?: string;
  now?: () => number;
  /** false: no timer (tests call poll()). */
  timers?: boolean;
}

/** The office's Google session as the board sees it (features/google), or null without that feature. */
function googleDe(features: Iterable<ServerFeature>): GoogleVista | null {
  for (const f of features) if (f.name === 'google') return f as unknown as GoogleVista;
  return null;
}

/** herdr's light on this machine, from its feature's own report (features/herdr). */
function herdrDe(features: Iterable<ServerFeature>): ConnectionState {
  for (const f of features) {
    if (f.name !== 'herdr') continue;
    try {
      return f.connections?.()[0]?.state ?? 'off';
    } catch {
      return 'warn';
    }
  }
  return 'off';
}

/**
 * The connections board (features/conexiones): which outside services the office talks to and how each one is
 * doing, as the features report it, plus the HQ's board of pieces checked for real (this office, the other machine,
 * the accounts). Privileged pages only; sent when a page opens, on every poll while pages are open, and after
 * "Revisar ahora".
 */
export function createConnectionsFeature(opts: ConnectionsFeatureOptions): ServerFeature & {
  poll(): Promise<void>;
  revisar(id?: string): Promise<void>;
} {
  const now = opts.now ?? Date.now;
  const comprobador = opts.comprobador ?? createComprobador();
  const settingsFile =
    opts.settingsFile ?? path.join(os.homedir(), '.pixel-agents', MANDO_SETTINGS_FILE);
  const iso = () => new Date(now()).toISOString();
  const started = now();
  const pendiente: Revisado = {
    estado: 'warn',
    detalle: SIN_REVISAR,
    revisada: iso(),
  };
  let arranque: Revisado = pendiente;
  let hooks: Revisado = pendiente;
  let otra: { [K in keyof SaludOtra]: Revisado } = {
    red: pendiente,
    oficina: pendiente,
    herdr: pendiente,
  };
  let encendido: { [K in keyof Encendido]: Revisado } | null = comprobador.encendido
    ? {
        tailscale: pendiente,
        ssh: pendiente,
        herdr: pendiente,
        herdrVuelta: pendiente,
        teclado: pendiente,
      }
    : null;
  let encendidoAt = 0;
  let otraAt = 0;
  let revisadoAlguna = false;

  /** The walk runs commands (ssh, tailscale…): on the timer at most every ENCENDIDO_MIN_MS, always when asked. */
  async function revisarEncendido(o: ObjetivoOtra, forzar: boolean): Promise<void> {
    if (!comprobador.encendido) return;
    if (!forzar && encendidoAt && now() - encendidoAt < ENCENDIDO_MIN_MS) return;
    encendidoAt = now();
    try {
      const e = await comprobador.encendido(o);
      const t = iso();
      encendido = {
        tailscale: { ...e.tailscale, revisada: t },
        ssh: { ...e.ssh, revisada: t },
        herdr: { ...e.herdr, revisada: t },
        herdrVuelta: { ...e.herdrVuelta, revisada: t },
        teclado: { ...e.teclado, revisada: t },
      };
    } catch (err) {
      console.warn(`${LOG_PREFIX} Falló la revisión del encendido:`, err);
    }
  }

  async function revisar(id?: string, forzar = id !== undefined): Promise<void> {
    const ajustes = leerAjustesTablero(settingsFile);
    const t = iso();
    const delEncendido = !!id && ENCENDIDO_IDS.has(id);
    if (!id || id === 'arranque')
      arranque = { ...comprobador.arranque(ajustes.arranqueManual), revisada: t };
    if (!id || id === 'hooks') hooks = { ...comprobador.hooks(), revisada: t };
    const paraleo: Promise<void>[] = [];
    if (!id || delEncendido) paraleo.push(revisarEncendido(ajustes.objetivo, forzar));
    // An office that had to be asked over SSH is asked as seldom as the walk, unless someone asks
    const reciente = !forzar && otra.red.porSsh && now() - otraAt < ENCENDIDO_MIN_MS;
    if ((!id && !reciente) || (id?.startsWith('otra-') && !delEncendido)) {
      otraAt = now();
      const s = await comprobador.otra(ajustes.direccion, ajustes.objetivo.ssh);
      const t2 = iso();
      otra = {
        red: { ...s.red, revisada: t2 },
        oficina: { ...s.oficina, revisada: t2 },
        herdr: { ...s.herdr, revisada: t2 },
      };
    }
    await Promise.all(paraleo);
    revisadoAlguna = true;
  }

  const status = (): ConnectionsStatus => {
    const features = opts.features();
    const connections = collectConnections(features);
    const ajustes = leerAjustesTablero(settingsFile);
    const min = Math.max(0, Math.round((now() - started) / 60_000));
    return {
      type: 'connectionsStatus',
      connections,
      tablero: armarTablero({
        ahora: iso(),
        conexiones: connections,
        servidor: {
          estado: 'ok',
          detalle: min < 1 ? 'Contesta (recién prendida)' : `Contesta (prendida hace ${min} min)`,
          revisada: iso(),
        },
        arranque,
        hooks,
        otra,
        ...(encendido ? { encendido } : {}),
        google: googleDe(opts.features()),
        nombres: { esta: ajustes.esta, otra: ajustes.otra },
        direccion: ajustes.direccion,
      }),
    };
  };

  let feature: ReturnType<typeof createPollingFeature<ConnectionsStatus>> | null = null;
  feature = createPollingFeature({
    name: 'conexiones',
    everyMs: opts.pollMs ?? CONNECTIONS_POLL_MS,
    enabled: opts.timers !== false,
    read: async () => {
      if (!feature?.listeners) return null;
      // Every poll checks again and tells the pages: each row says when it was checked
      await revisar(undefined, false);
      return status();
    },
    snapshot: () => {
      // A page opened before the first check: the checks run now and the pages hear when they finish
      if (!revisadoAlguna) void feature?.poll();
      return status();
    },
    logPrefix: LOG_PREFIX,
  });
  const base = feature;

  /** One check (or all) right now, then every page hears. */
  async function revisarYAvisar(id?: string): Promise<void> {
    await revisar(id, true);
    const msg = status() as unknown as Record<string, unknown>;
    for (const c of clientes) c.send(msg);
  }
  const clientes = new Set<Parameters<NonNullable<ServerFeature['connect']>>[0]>();

  return {
    ...base,
    name: 'conexiones',
    poll: () => base.poll(),
    revisar: revisarYAvisar,
    connect(client) {
      const off = base.connect?.(client) ?? (() => {});
      if (!client.privileged) return off;
      clientes.add(client);
      return () => {
        clientes.delete(client);
        off();
      };
    },
    handleClientMessage(msg, client) {
      if (msg.type === 'revisarConexiones') {
        if (!client.privileged) {
          console.warn(`${LOG_PREFIX} Ignorando revisarConexiones de un cliente sin token.`);
          return true;
        }
        const id = typeof msg.id === 'string' && msg.id ? msg.id : undefined;
        void revisarYAvisar(id).catch((err: unknown) =>
          console.warn(`${LOG_PREFIX} Falló la revisión:`, err),
        );
        return true;
      }
      return base.handleClientMessage?.(msg, client) ?? false;
    },
    registerRoutes(app) {
      // For the other office's board: up, and how its herdr is. Nothing else.
      app.get(SALUD_ROUTE, async () => ({
        status: 'ok',
        herdr: herdrDe(opts.features()),
      }));
    },
  };
}
