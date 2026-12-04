import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';

import type { ConnectionState } from '../../../core/src/messages.js';
import { areHooksInstalled } from '../../../server/src/providers/hook/claude/claudeHookInstaller.js';
import { AUTOSTART_ENV, CHECK_TIMEOUT_MS, SALUD_ROUTE } from './constants.js';
import { type Encendido, type ObjetivoOtra, revisarEncendido } from './encendido.js';

/** What one check found: its light, one line about it and, when something is missing, the guide's step to do now. */
export interface Resultado {
  estado: ConnectionState;
  detalle: string;
  paso?: number;
}

/** Where the other office is (mando.json → ajustes.otraOficina); empty host = not set up. */
export interface DireccionOtra {
  host: string;
  puerto: number;
}

/** What the other office says about itself: its server answered, and its herdr if it tells. */
export interface SaludOtra {
  red: Resultado;
  oficina: Resultado;
  herdr: Resultado;
}

/**
 * The checks of the connections board that aren't a feature's own report. Cheap, with a time limit, never writing:
 * tests pass their own to fake a piece that is down.
 */
export interface Comprobador {
  /** Whether something starts the office with the computer, and who started this one. */
  arranque(manual: boolean): Resultado;
  /** Whether the office's hooks are in Claude Code's settings (only read). */
  hooks(): Resultado;
  /** The other machine: reachable on the network, its office answering, its herdr. */
  otra(dir: DireccionOtra | null): Promise<SaludOtra>;
  /**
   * The walk to the other machine (Tailscale, SSH, herdr, the shared keyboard). Optional: without it those rows
   * stay unchecked (tests that don't fake it never run real commands).
   */
  encendido?(o: ObjetivoOtra): Promise<Encendido>;
}

const HOST_OK = /^[a-zA-Z0-9.\-[\]:]{1,253}$/;

/** A host and port the owner wrote, or null when they can't be used as they are. */
export function direccionValida(host: unknown, puerto: unknown): DireccionOtra | null {
  const h = typeof host === 'string' ? host.trim() : '';
  const p = typeof puerto === 'number' ? puerto : Number(puerto);
  if (!h || !HOST_OK.test(h) || !Number.isInteger(p) || p < 1 || p > 65535) return null;
  return { host: h, puerto: p };
}

/** The other office's page (never with a token). IPv6 goes in brackets. */
export const urlDe = (d: DireccionOtra): string =>
  `http://${d.host.includes(':') && !d.host.startsWith('[') ? `[${d.host}]` : d.host}:${d.puerto}/`;

/** A TCP connection that opens and closes, or the reason it didn't. */
function tocarPuerto(d: DireccionOtra, ms: number): Promise<string | null> {
  return new Promise((resolve) => {
    const s = net.connect({ host: d.host.replace(/^\[|\]$/g, ''), port: d.puerto });
    const fin = (err: string | null) => {
      s.removeAllListeners();
      s.destroy();
      resolve(err);
    };
    s.setTimeout(ms, () => fin('no contestó a tiempo'));
    s.once('connect', () => fin(null));
    s.once('error', (e: NodeJS.ErrnoException) =>
      fin(
        e.code === 'ECONNREFUSED'
          ? 'la máquina contesta pero nada escucha en ese puerto'
          : e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN'
            ? 'no encuentro ese nombre en la red'
            : 'no se pudo llegar',
      ),
    );
  });
}

async function leerJson(url: string, ms: number): Promise<{ status: number; body: unknown }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'error' });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
}

const estadoDe = (v: unknown): ConnectionState | null =>
  v === 'ok' || v === 'warn' || v === 'off' ? v : null;

/** The autostart entries this system has for the office (their file names only), read from the usual folders. */
export function entradasDeArranque(home = os.homedir(), env = process.env): string[] {
  const dirs =
    process.platform === 'win32'
      ? [
          path.join(
            env.APPDATA ?? path.join(home, 'AppData', 'Roaming'),
            'Microsoft',
            'Windows',
            'Start Menu',
            'Programs',
            'Startup',
          ),
        ]
      : process.platform === 'darwin'
        ? [path.join(home, 'Library', 'LaunchAgents')]
        : [path.join(home, '.config', 'autostart')];
  const out: string[] = [];
  for (const d of dirs) {
    let names: string[] = [];
    try {
      names = fs.readdirSync(d);
    } catch {
      continue;
    }
    out.push(...names.filter((n) => /javbots|pixel[-_ .]?agents/i.test(n)));
  }
  return out;
}

/** The real checks. */
export function createComprobador(
  opts: { timeoutMs?: number; settingsPath?: string; home?: string } = {},
): Comprobador {
  const ms = opts.timeoutMs ?? CHECK_TIMEOUT_MS;
  return {
    encendido: (o) => revisarEncendido(o),
    arranque(manual) {
      const quien = process.env[AUTOSTART_ENV]?.trim();
      const entradas = entradasDeArranque(opts.home);
      if (entradas.length)
        return {
          estado: 'ok',
          detalle: `Arranca con la computadora (${entradas[0]})${quien ? `; esta vez la abrió: ${quien}` : ''}`,
        };
      if (manual)
        return {
          estado: 'ok',
          detalle: 'Se abre a mano, como está decidido en los ajustes',
        };
      return {
        estado: 'warn',
        detalle: quien
          ? `No arranca sola; esta vez la abrió: ${quien}`
          : 'No arranca sola: alguien la abrió a mano (no se sabe si con el acceso directo o una terminal)',
        paso: 0,
      };
    },

    hooks() {
      try {
        return areHooksInstalled(opts.settingsPath)
          ? { estado: 'ok', detalle: 'Puestos en la configuración de Claude Code' }
          : {
              estado: 'off',
              detalle: 'No están: los personajes no se mueven con tus agentes',
              paso: 0,
            };
      } catch {
        return {
          estado: 'warn',
          detalle: 'No pude leer la configuración de Claude Code',
          paso: 1,
        };
      }
    },

    async otra(dir) {
      if (!dir) {
        const sin: Resultado = { estado: 'off', detalle: 'Sin configurar', paso: 0 };
        return {
          red: sin,
          oficina: { ...sin },
          herdr: { estado: 'off', detalle: 'Sin configurar', paso: 0 },
        };
      }
      const error = await tocarPuerto(dir, ms);
      if (error) {
        const no: Resultado = { estado: 'off', detalle: 'Esperando a la red', paso: 0 };
        return {
          red: { estado: 'off', detalle: `No llego: ${error}`, paso: 1 },
          oficina: no,
          herdr: { ...no },
        };
      }
      const red: Resultado = { estado: 'ok', detalle: 'La máquina contesta en ese puerto' };
      const base = urlDe(dir);
      try {
        const salud = await leerJson(`${base}${SALUD_ROUTE.slice(1)}`, ms);
        const body = (salud.body ?? {}) as Record<string, unknown>;
        if (salud.status === 200 && body.status === 'ok') {
          const h = estadoDe(body.herdr);
          return {
            red,
            oficina: { estado: 'ok', detalle: 'Contesta' },
            herdr: h
              ? {
                  estado: h,
                  detalle:
                    h === 'ok'
                      ? 'Corre allá'
                      : h === 'warn'
                        ? 'Allá dejó de contestar'
                        : 'Allá no está abierto',
                  ...(h === 'ok' ? {} : { paso: 0 }),
                }
              : { estado: 'warn', detalle: 'La otra oficina no lo dice', paso: 1 },
          };
        }
        // An office without this board still has its health check
        const health = await leerJson(`${base}api/health`, ms);
        if (health.status === 200 && (health.body as { status?: unknown } | null)?.status === 'ok')
          return {
            red,
            oficina: { estado: 'ok', detalle: 'Contesta (con una versión sin este tablero)' },
            herdr: {
              estado: 'warn',
              detalle: 'No se puede saber: actualiza la otra oficina',
              paso: 1,
            },
          };
        return {
          red,
          oficina: { estado: 'off', detalle: 'En ese puerto contesta otra cosa', paso: 1 },
          herdr: { estado: 'off', detalle: 'Esperando a la otra oficina', paso: 0 },
        };
      } catch {
        return {
          red,
          oficina: { estado: 'off', detalle: 'No contestó a tiempo', paso: 1 },
          herdr: { estado: 'off', detalle: 'Esperando a la otra oficina', paso: 0 },
        };
      }
    },
  };
}
