/** The date jar room (features/frasco): the pieces the page paints and the ones that open the panel. */

/** The jar, one type per look: the page shows the one that matches how full it is. */
export const FRASCO_JAR_LLENO = 'FRASCO_JAR_LLENO';
export const FRASCO_JAR_MEDIO = 'FRASCO_JAR_MEDIO';
export const FRASCO_JAR_VACIO = 'FRASCO_JAR_VACIO';
/** Full with a soft golden halo: shown in turns with the normal look while there is an unseen date reminder. */
export const FRASCO_JAR_BRILLA = 'FRASCO_JAR_BRILLA';
export const FRASCO_JAR_TYPES: readonly string[] = [
  FRASCO_JAR_LLENO,
  FRASCO_JAR_MEDIO,
  FRASCO_JAR_VACIO,
  FRASCO_JAR_BRILLA,
];
/** The cork board with the polaroids of the dates. */
export const FRASCO_CORCHO = 'FRASCO_CORCHO';
/** The digital countdown calendar (days to the next date and to the next special day). */
export const FRASCO_CUENTA = 'FRASCO_CUENTA';

/** Seconds the halo stays on, then off, in a loop (slow: nothing blinks fast). */
export const FRASCO_BRILLA_SEC = 2;

export type FrascoTab = 'ideas' | 'citas' | 'fechas' | 'corcho' | 'avisos';
export const FRASCO_TABS: ReadonlyArray<{ id: FrascoTab; label: string }> = [
  { id: 'ideas', label: 'Ideas' },
  { id: 'citas', label: 'Citas' },
  { id: 'fechas', label: 'Fechas' },
  { id: 'corcho', label: 'Corcho' },
  { id: 'avisos', label: 'Avisos' },
];
/** The tab each piece opens the panel on. */
export const FRASCO_TAB_OF: Record<string, FrascoTab> = {
  [FRASCO_JAR_LLENO]: 'ideas',
  [FRASCO_JAR_MEDIO]: 'ideas',
  [FRASCO_JAR_VACIO]: 'ideas',
  [FRASCO_JAR_BRILLA]: 'ideas',
  [FRASCO_CORCHO]: 'corcho',
  [FRASCO_CUENTA]: 'citas',
};

// ── Cork board ─────────────────────────────────────────────────
// Every number here is in sprite px of FRASCO_CORCHO / FRASCO_CUENTA, as drawn in features/frasco/arte (LEEME-arte.md).

/** A rectangle in sprite px. */
export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The 4 polaroids on the cork board (the whole card, 1 px border): top left, top right, bottom left, bottom right. */
export const CORCHO_SLOTS: readonly SpriteRect[] = [
  { x: 4, y: 5, w: 10, h: 11 },
  { x: 18, y: 5, w: 10, h: 11 },
  { x: 4, y: 18, w: 10, h: 11 },
  { x: 18, y: 18, w: 10, h: 11 },
];
/** The photo inside each polaroid, relative to its corner (3 px of card left below it). */
export const POLAROID_FOTO: SpriteRect = { x: 1, y: 1, w: 8, h: 7 };
export const POLAROID_FRAME = '#FFFAF0';
export const POLAROID_BORDER = '#D8CBB0';
/** A memory with a photo: a warm color of its own (picked by its id), always the same one. A memory without a photo
 *  keeps the polaroid as drawn (it already carries the "no photo" heart). */
export const POLAROID_PHOTO_COLORS: readonly string[] = [
  '#E9A178',
  '#D9776B',
  '#F2C46D',
  '#C98C6B',
  '#E58FA0',
  '#B9735A',
];

// ── Countdown calendar ─────────────────────────────────────────
/** The dark screen behind the digits. */
export const CUENTA_SCREEN = '#1A0A12';
/** Each row: its top in sprite px and its digit color. Row 1 = days to the next date, row 2 = to the next special day. */
export const CUENTA_ROWS: ReadonlyArray<{ y: number; color: string }> = [
  { y: 8, color: '#FFCF6B' },
  { y: 17, color: '#F4A6B8' },
];
/** Where the digits go, right-aligned (the icons at x=6..10 are left alone). */
export const CUENTA_ZONE_X = 12;
export const CUENTA_ZONE_W = 15;
export const CUENTA_DIGITS = 3;
export const CUENTA_DIGIT_W = 4;
export const CUENTA_DIGIT_H = 7;
export const CUENTA_DIGIT_GAP = 1;
/** The 4x7 font of the art, rows of bits ("-" is the 4x1 bar of "--", 3 px below the row's top). */
export const CUENTA_FONT: Readonly<Record<string, readonly string[]>> = {
  '0': ['1111', '1001', '1001', '1001', '1001', '1001', '1111'],
  '1': ['0010', '0110', '0010', '0010', '0010', '0010', '0111'],
  '2': ['1111', '0001', '0001', '1111', '1000', '1000', '1111'],
  '3': ['1111', '0001', '0001', '0111', '0001', '0001', '1111'],
  '4': ['1001', '1001', '1001', '1111', '0001', '0001', '0001'],
  '5': ['1111', '1000', '1000', '1111', '0001', '0001', '1111'],
  '6': ['1111', '1000', '1000', '1111', '1001', '1001', '1111'],
  '7': ['1111', '0001', '0001', '0010', '0100', '0100', '0100'],
  '8': ['1111', '1001', '1001', '1111', '1001', '1001', '1111'],
  '9': ['1111', '1001', '1001', '1111', '0001', '0001', '1111'],
  '-': ['0000', '0000', '0000', '1111', '0000', '0000', '0000'],
};

// ── Panel ──────────────────────────────────────────────────────
export const FOTO_PATH = '/api/frasco/fotos/';
export const FOTO_UPLOAD_PATH = '/api/frasco/fotos';
export const FOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
export const FOTO_MAX_BYTES = 8 * 1024 * 1024;
export const TEXTO_MAX = 200;
export const NOTA_MAX = 1000;
export const PRECIOS: readonly string[] = ['gratis', '$', '$$', '$$$'];
export const ESTRELLAS_MAX = 5;
