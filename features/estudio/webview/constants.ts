/**
 * The video studio of the ground floor (features/estudio): its furniture types and the pixel zones its art leaves
 * for the page to paint (see arte/armar.py: change both together).
 */

export const ESTUDIO_ROTULO = 'ESTUDIO_ROTULO';
export const ESTUDIO_EDICION = 'ESTUDIO_EDICION';
export const ESTUDIO_CAMARA = 'ESTUDIO_CAMARA';
export const ESTUDIO_LUZ = 'ESTUDIO_LUZ';
export const ESTUDIO_LUZ_APAGADA = 'ESTUDIO_LUZ_APAGADA';
export const ESTUDIO_MICRO = 'ESTUDIO_MICRO';

export const ESTUDIO_TYPES: readonly string[] = [
  ESTUDIO_ROTULO,
  ESTUDIO_EDICION,
  ESTUDIO_CAMARA,
  ESTUDIO_LUZ,
  ESTUDIO_LUZ_APAGADA,
  ESTUDIO_MICRO,
];

export interface Zona {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The neon text box of the sign (the text scrolls when it doesn't fit) and its counter's screen. */
export const ROTULO_TEXTO: Zona = { x: 2, y: 4, w: 28, h: 5 };
export const ROTULO_CUENTA: Zona = { x: 10, y: 15, w: 13, h: 5 };
/** The editing monitor's timeline: one bar per stage (in progress, asked for, done). */
export const EDICION_PANTALLA: Zona = { x: 5, y: 4, w: 22, h: 10 };
/** The camera's little screen and its recording light. */
export const CAMARA_CUENTA: Zona = { x: 5, y: 7, w: 7, h: 5 };
export const CAMARA_REC = { x: 12, y: 3 };
/** The microphone's plate and its light ring. */
export const MICRO_CUENTA: Zona = { x: 3, y: 18, w: 10, h: 5 };
export const MICRO_ARO: Zona = { x: 5, y: 10, w: 6, h: 1 };

// Colors the page paints with (the drawing's own palette is in arte/armar.py)
export const NEON = '#FF5A4E';
export const NEON_TENUE = '#7A2E2A';
export const LCD = '#10161C';
/** The neon box behind the sign's text. */
export const ROTULO_FONDO = '#0D0E12';
/** The panel's warm tone while the ring light is on. */
export const LUZ_TIBIA = '#FFD98A';
export const DIGITO = '#FFB347';
export const DIGITO_APAGADO = '#3A3326';
export const PANTALLA = '#0B1420';
export const REC = '#E0342B';
export const REC_APAGADO = '#5A2A2A';
export const ARO_PRENDIDO = '#FFB347';
/** The timeline's bars: in progress, asked for, done; and the playhead. */
export const BARRA_EN_CURSO = '#FF5A4E';
export const BARRA_PEDIDO = '#FFB347';
export const BARRA_LISTO = '#4ED39A';
export const BARRA_VACIA = '#1C2633';
export const CABEZAL = '#E8F1FF';

/** Seconds per scroll step of a long sign, and per blink of the recording light and the playhead. */
export const ROTULO_PASO_SEC = 0.25;
export const PARPADEO_SEC = 0.6;

/** A 3x5 pixel font for the sign and the counters (only what is drawn: letters, digits and a few signs). */
export const FUENTE: Readonly<Record<string, readonly string[]>> = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  Ñ: ['111', '000', '110', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '110', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '-': ['000', '000', '111', '000', '000'],
  '+': ['000', '010', '111', '010', '000'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['110', '001', '010', '000', '010'],
  '.': ['000', '000', '000', '000', '010'],
  ' ': ['000', '000', '000', '000', '000'],
};
export const FUENTE_W = 3;
export const FUENTE_GAP = 1;

/** The catalog's routes as the page asks for them (server/constants.ts has the same ones, with their `:id`). */
export const ROUTE_CATALOGO_PAGE = '/api/estudio/catalogo';
export const ROUTE_MINIATURA_PAGE = '/api/estudio/miniatura/';
export const ROUTE_VIDEO_PAGE = '/api/estudio/video/';
