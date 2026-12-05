export const LOG_PREFIX = '[Conexiones]';

/** How often the board asks every feature for the state of its connections. */
export const CONNECTIONS_POLL_MS = 30_000;

/** Longest a check of the board waits (a network call, a port). */
export const CHECK_TIMEOUT_MS = 2_500;

/**
 * Public and without a token: whether this office is up and how its herdr is, for the other office's board. Says
 * nothing else (no names, paths or accounts).
 */
export const SALUD_ROUTE = '/api/conexiones/salud';

/** The start-up walk to the other machine runs commands (ssh, tailscale…): on the timer, at most this often. */
export const ENCENDIDO_MIN_MS = 120_000;

/** The walk's rows (features/conexiones/server/encendido.ts), in the order they turn on. */
export const ENCENDIDO_FILAS = {
  tailscale: 'otra-tailscale',
  ssh: 'otra-ssh',
  herdr: 'otra-enlace',
  herdrVuelta: 'otra-enlace-vuelta',
  teclado: 'otra-teclado',
} as const;
export const ENCENDIDO_IDS: ReadonlySet<string> = new Set(Object.values(ENCENDIDO_FILAS));

/** Set by whatever starts the office (a shortcut, a login item) to say so on the board: its value is shown as is. */
export const AUTOSTART_ENV = 'PIXEL_AGENTS_ARRANQUE';

/** The HQ's file whose `ajustes` name the offices and say where the other one is (features/mando). */
export const MANDO_SETTINGS_FILE = 'mando.json';
export const DEFAULT_THIS_OFFICE = 'Esta oficina';
export const DEFAULT_OTHER_OFFICE = 'La otra oficina';
/** Longest office name shown. */
export const OFFICE_NAME_MAX = 24;
