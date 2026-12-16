import type { HumoIcon } from '../../../core/src/messages.js';

/** Las piezas de la azotea que abren la bitácora, y en qué pestaña (arte: features/jardin/arte/azotea_humo.py). */
export const HUMO_TENDEDERO = 'AZOTEA_TENDEDERO';
export const HUMO_FRASQUITOS = 'AZOTEA_FRASQUITOS';
export const HUMO_TELESCOPIO = 'SENKU_TELESCOPE';
export type HumoVista = 'registros' | 'frascos' | 'mes';
export const HUMO_PIEZAS: Readonly<Record<string, HumoVista>> = {
  [HUMO_TENDEDERO]: 'registros',
  [HUMO_FRASQUITOS]: 'frascos',
  [HUMO_TELESCOPIO]: 'mes',
};
export const HUMO_LETRERITO: Readonly<Record<HumoVista, string>> = {
  registros: 'Bitácora: postales',
  frascos: 'Bitácora: frasquitos',
  mes: 'El cielo del mes',
};

export const HUMO_FOTO_PATH = '/api/humo/fotos/';
/** Un registro de 5 estrellas de hace menos de esto todavía trae su estrella fugaz al abrir la oficina. */
export const FUGAZ_RECIENTE_MS = 24 * 60 * 60 * 1000;
/** Registros por tanda en la lista del panel. */
export const LISTA_TANDA = 60;

// ── El tendedero y la repisa, en pixeles de su sprite ──
/** Las pinzas del tendedero (ver `tendedero()` en el arte): la x de cada una y de qué y cuelga su postal. */
export const PINZAS: readonly { x: number; y: number }[] = [
  { x: 13, y: 10 },
  { x: 31, y: 12 },
  { x: 49, y: 12 },
  { x: 67, y: 10 },
];
/** La postal: su tamaño y el de su foto, con un pixel de orilla blanca. */
export const POSTAL = { w: 15, h: 14, fotoW: 13, fotoH: 9 } as const;
/** Los frasquitos: cuántos por entrepaño, la x del primero, el paso y el piso de cada entrepaño. */
export const FRASCOS = { porFila: 5, x0: 5, paso: 8, w: 6, h: 9, pisos: [15, 28] } as const;

// ── La constelación del mes, en pixeles del cielo ──
/** Dónde va (columnas 12 a 21: entre la antena y el letrero, en el lugar de la Osa Mayor) y cuántas estrellas caben. */
export const CONSTELACION = { x: 196, w: 146, y: 5, h: 22, max: 31, junta: 15 } as const;

// ── Colores (solo aquí: regla no-inline-colors) ──
export const COLOR_ICONO: Readonly<Record<HumoIcon, string>> = {
  hoja: '#7fcf6b',
  nube: '#9cc4ff',
  flama: '#e09a55',
  gota: '#f4a9c8',
  taco: '#ffc45c',
  generico: '#bda9ea',
};
/** Lo que hay dentro del frasco: base, luz y pizcas. */
export const COLOR_FRASCO = {
  flor: [
    ['#4f8f45', '#86c96a', '#e8934a'],
    ['#5b7f3c', '#9bbf5d', '#8a5fb8'],
    ['#3f8058', '#74c08c', '#f0b45c'],
  ],
  tabaco: [
    ['#6f4425', '#9c683a', '#c98f52'],
    ['#5a3720', '#85552f', '#b57b45'],
  ],
  vidrio: '#b9dbe0',
  brillo: '#f2ffff',
  tapa: '#c9a56a',
  /** La tapa de un registro de 5 estrellas. */
  tapaOro: '#ffd85c',
  orilla: '#1a1410',
} as const;
export const COLOR_POSTAL = {
  papel: '#f6ecd4',
  sombra: '#cbbd9c',
  estrella: '#e0912c',
  pinza: '#d2945a',
  pinzaSombra: '#8a5a32',
  /** El fondo de una postal sin foto, detrás de su dibujo. */
  fondo: '#2c2740',
} as const;
export const COLOR_CIELO = {
  fondo: '#0b1030',
  linea: '#5d74b8',
  estrella: '#fff3d0',
  halo: '#9db8ff',
  mejor: '#ffd85c',
} as const;

/** Los dibujitos de cada categoría, de 9 x 9. */
export const DIBUJO: Readonly<Record<HumoIcon, readonly string[]>> = {
  hoja: [
    '....#....',
    '....#....',
    '.#..#..#.',
    '.##.#.##.',
    '..#####..',
    '#.#####.#',
    '.#######.',
    '...###...',
    '....#....',
  ],
  nube: [
    '.........',
    '...###...',
    '..#####..',
    '.######..',
    '########.',
    '#########',
    '.#######.',
    '.........',
    '.........',
  ],
  flama: [
    '....#....',
    '...##....',
    '...###...',
    '..####.#.',
    '.#####.#.',
    '.#######.',
    '.###.###.',
    '..#...#..',
    '...###...',
  ],
  gota: [
    '....#....',
    '....#....',
    '...###...',
    '...###...',
    '..#####..',
    '.##.####.',
    '.#.#####.',
    '.#######.',
    '..#####..',
  ],
  taco: [
    '.........',
    '..#.#.#..',
    '.#######.',
    '##.###.##',
    '#.#####.#',
    '#.#####.#',
    '#########',
    '#########',
    '.........',
  ],
  generico: [
    '....#....',
    '....#....',
    '...###...',
    '#########',
    '.#######.',
    '..#####..',
    '..#####..',
    '.##...##.',
    '.#.....#.',
  ],
};
