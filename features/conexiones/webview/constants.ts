import type { ConnectionState } from '../../../core/src/messages.js';

/** The rack in the office: a click opens the connections panel. */
export const CONNECTIONS_RACK_TYPE = 'CONNECTIONS_RACK';

/** Top-left pixel of each 2×2 light, in connection order (must match features/conexiones/arte/armar.py). */
export const RACK_LEDS: ReadonlyArray<{ x: number; y: number }> = [3, 11].flatMap((x) =>
  [8, 11, 14, 17, 20, 23].map((y) => ({ x, y })),
);
export const RACK_LED_SIZE = 2;

/** Light color per state: green working, amber expiring / failing, red no key or not connected, blue planned. */
export const STATE_COLORS: Record<ConnectionState, string> = {
  ok: '#4ade80',
  warn: '#fbbf24',
  off: '#ef4444',
  idea: '#60a5fa',
};
/** The top-right pixel of each light, a shade lighter (so it reads as a lit bulb). */
export const STATE_SHINE: Record<ConnectionState, string> = {
  ok: '#bbf7d0',
  warn: '#fde68a',
  off: '#fca5a5',
  idea: '#bfdbfe',
};

export const STATE_LABELS: Record<ConnectionState, string> = {
  ok: 'Funcionando',
  warn: 'Atención',
  off: 'Sin conectar',
  idea: 'Idea',
};
/** Panel order: what needs attention first. */
export const STATE_ORDER: readonly ConnectionState[] = ['warn', 'off', 'ok', 'idea'];

/** A light that needs attention blinks: on this long, then off as long. */
export const RACK_BLINK_SEC = 0.6;

/**
 * The HQ's connections console (arte/armar.py consola()): a screen with how many pieces are red and yellow, and two
 * buttons, this office (lit: you are here) and the other one (its light; a click opens it when it answers).
 */
export const CONNECTIONS_CONSOLE_TYPE = 'CONNECTIONS_CONSOLE';
/** Top-left pixel of the two-digit counters (3x5 digits, one pixel apart): red, then yellow. */
export const CONSOLE_COUNT_RED: readonly [number, number] = [5, 8];
export const CONSOLE_COUNT_YELLOW: readonly [number, number] = [19, 8];
/** The counters' background (the screen), what is wiped before drawing. */
export const CONSOLE_SCREEN = '#0a141c';
/** A counter at zero is drawn dim, so the screen reads "all good" at a glance. */
export const CONSOLE_DIGIT_DIM = '#25404c';
/** The two buttons: [x0, y0, x1, y1] inclusive, in the sprite's pixels. */
export const CONSOLE_BUTTON_HERE: readonly [number, number, number, number] = [5, 21, 12, 24];
export const CONSOLE_BUTTON_OTHER: readonly [number, number, number, number] = [19, 21, 26, 24];
/** "You are here", and the other office when it isn't set up. */
export const CONSOLE_HERE = '#3fd8f0';
export const CONSOLE_UNSET = '#4a5361';

/** A usage bar's mark: past this share of the hour's allowance the light turns amber (musica's SPOTIFY_BUDGET_WARN_AT). */
export const USO_AVISO = 0.7;

/** The two machines' scene: a line nobody has checked yet, and the computers (the office's own PC sprite). */
export const ENLACE_PENDIENTE = '#4a4a6a';
export const PC_APAGADA = './assets/furniture/PC/PC_FRONT_OFF.png';
export const PC_PRENDIDA: readonly string[] = [1, 2, 3].map(
  (n) => `./assets/furniture/PC/PC_FRONT_ON_${n}.png`,
);
/** Sprite pixels to screen pixels (whole, so the pixels stay square). */
export const PC_ESCALA = 4;
/** The helpers by each computer: sprite pixels to screen pixels (under the computer, a bit smaller than it). */
export const AYUDANTE_ESCALA = 3;
