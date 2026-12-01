// Value medals and rarity marks drawn in pixels, the same shapes as the phone app (piece/Medals.kt and
// piece/RarityMarks.kt): 7 × 7 art pixels with one pixel of ink around every filled one, so they read on any cover.
// Plain functions that return SVG text (no DOM), so they can be tested without a browser.
import type { MedalTier, RarityLevel, ValueMedal } from '../core/index.js';
import { moneyText } from './coleccionText.js';
import {
  COL_INK,
  MEDAL_COLORS,
  MEDAL_LIGHT,
  MEDAL_RIBBON,
  MEDAL_SHADE,
  MEDAL_SHINE,
  RARITY_COLORS,
  RARITY_LIGHT,
  RARITY_SHADE,
  RIBBON_SHADE,
} from './constants.js';

/** `#` metal, `o` its light, `x` its shade, `r`/`R` the ribbon and its shade; `.` empty. */
export const MEDAL_SHAPES: Readonly<Record<MedalTier, readonly string[]>> = {
  // A coin
  bronce: ['..###..', '.#oo##.', '#o####x', '#o####x', '#####xx', '.##xxx.', '..xxx..'],
  // A round medal hanging from a V ribbon
  plata: ['rR...rR', '.rR.rR.', '..o#x..', '.o###x.', '.o###x.', '.###xx.', '..xxx..'],
  // A five-pointed star
  oro: ['...o...', '..o##..', 'oo####x', '.o###x.', '..###..', '.##.#x.', '.#...x.'],
  // A cut gem
  diamante: ['.......', '.oo##x.', 'o#o#x#x', '.o##xx.', '..#xx..', '...x...', '.......'],
};

/** Rarity levels that carry a mark, and their shapes: `*` a fixed white sparkle. */
export type MarkedRarity = 'raro' | 'muy_raro' | 'especial' | 'limitada' | 'escasa';
export const RARITY_SHAPES: Readonly<Record<MarkedRarity, readonly string[]>> = {
  // A four-leaf clover
  raro: ['.......', '.o#.o#.', '.##x##.', '..xxx..', '.##x##.', '.#x.#x.', '....x..'],
  // The same clover with four sparkles in the corners
  muy_raro: ['*.....*', '.o#.o#.', '.##x##.', '..xxx..', '.##x##.', '.#x.#x.', '*...x.*'],
  // A special edition's hanging ribbon
  especial: ['.#####.', '.#ooo#.', '.##o##.', '.#####.', '.#####x', '.##.##x', '.#...#.'],
  // The ribbon with its numbered white band
  limitada: ['.#####.', '.#ooo#.', '.*****.', '.#####.', '.#####x', '.##.##x', '.#...#.'],
  // A crown with three jewels
  escasa: ['#..#..#', '##.#.##', '#######', '#*#*#*#', '#######', 'xxxxxxx', '.......'],
};

export const isMarkedRarity = (level: RarityLevel): level is MarkedRarity => level in RARITY_SHAPES;

/** Two #rrggbb colors mixed: `t` = 0 is `a`, 1 is `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x
    .map((v, i) => Math.round(v + (y[i] - v) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

type Cells = Map<string, { cx: number; cy: number; ch: string }>;

function cellsOf(shape: readonly string[]): Cells {
  const out: Cells = new Map();
  shape.forEach((row, cy) =>
    [...row].forEach((ch, cx) => {
      if (ch !== '.') out.set(`${cx},${cy}`, { cx, cy, ch });
    }),
  );
  return out;
}

const isEdge = (cells: Cells, cx: number, cy: number): boolean =>
  [
    [cx - 1, cy],
    [cx + 1, cy],
    [cx, cy - 1],
    [cx, cy + 1],
  ].some(([x, y]) => !cells.has(`${x},${y}`));

/** An SVG of 9 × 9 art pixels: the ink first (one pixel around each filled one), then the colors. */
function svgOf(
  cells: Cells,
  colorOf: (c: { cx: number; cy: number; ch: string }) => string | null,
): string {
  const rects: string[] = [];
  for (const { cx, cy } of cells.values())
    rects.push(`<rect x="${cx}" y="${cy}" width="3" height="3" fill="${COL_INK}"/>`);
  for (const c of cells.values()) {
    const fill = colorOf(c);
    if (fill)
      rects.push(`<rect x="${c.cx + 1}" y="${c.cy + 1}" width="1" height="1" fill="${fill}"/>`);
  }
  return `<svg viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}

/** The color of one letter of a medal: the metal, its light and shade, or the ribbon. */
export function medalTone(tier: MedalTier, ch: string): string {
  const metal = MEDAL_COLORS[tier];
  if (ch === 'o') return mixHex(metal, MEDAL_SHINE, MEDAL_LIGHT);
  if (ch === 'x') return mixHex(metal, COL_INK, MEDAL_SHADE);
  if (ch === 'r') return MEDAL_RIBBON;
  if (ch === 'R') return mixHex(MEDAL_RIBBON, COL_INK, RIBBON_SHADE);
  return metal;
}

/**
 * A medal as SVG. Hollow (`asking`: the value is an asking price): only the edge of the shape in the plain metal (the
 * ribbon in its color), the middle in ink.
 */
export function medalSvg(tier: MedalTier, asking: boolean): string {
  const cells = cellsOf(MEDAL_SHAPES[tier]);
  return svgOf(cells, ({ cx, cy, ch }) => {
    if (!asking) return medalTone(tier, ch);
    if (ch === 'r' || ch === 'R') return MEDAL_RIBBON;
    return isEdge(cells, cx, cy) ? MEDAL_COLORS[tier] : null;
  });
}

/** A rarity mark as SVG. */
export function raritySvg(level: MarkedRarity): string {
  const base = RARITY_COLORS[level];
  return svgOf(cellsOf(RARITY_SHAPES[level]), ({ ch }) =>
    ch === 'o'
      ? mixHex(base, MEDAL_SHINE, RARITY_LIGHT)
      : ch === 'x'
        ? mixHex(base, COL_INK, RARITY_SHADE)
        : ch === 's'
          ? COL_INK
          : ch === '*'
            ? MEDAL_SHINE
            : base,
  );
}

/**
 * The sparkle's turn: one in `SPARKLE_EVERY` turns of `SPARKLE_TURN_MS` belongs to each piece (by its seed), so a few
 * pieces sparkle at a time and never all together, as in the phone app (4 steps of 150 ms, every 16 turns: 9.6 s).
 */
export const SPARKLE_TURN_MS = 600;
export const SPARKLE_EVERY = 16;
export const sparkleDelayMs = (seed: number): number => -(seed % SPARKLE_EVERY) * SPARKLE_TURN_MS;

/** Names, as the sheet says them. */
export const MEDAL_NAME: Readonly<Record<MedalTier, string>> = {
  bronce: 'bronce',
  plata: 'plata',
  oro: 'oro',
  diamante: 'diamante',
};
export const RARITY_NAME: Readonly<Record<RarityLevel, string>> = {
  comun: 'Común',
  poco_comun: 'Poco común',
  raro: 'Juego raro',
  muy_raro: 'Juego muy raro',
  serie: 'De serie',
  especial: 'Edición especial',
  limitada: 'Edición limitada',
  escasa: 'Escasa',
};

/** "Medalla de oro" plus what kind of value it rests on. */
export function medalLabel(m: ValueMedal): string {
  const name = `Medalla de ${MEDAL_NAME[m.tier]}`;
  return m.asking ? `${name} sin confirmar` : m.own ? `${name} según tu valor` : name;
}

const dollars = (n: number) => `$${Math.round(n).toLocaleString('es-MX')} USD`;

/** What the medal says in words: "vale $300 USD, unos $5,514 MXN" (or "en anuncios piden…", "tú dijiste…"). */
export function medalSentence(m: ValueMedal): string {
  const pesos = m.mxn > 0 ? `, unos ${moneyText(Math.round(m.mxn))}` : '';
  const amount = `${dollars(m.usd)}${pesos}`;
  return m.asking
    ? `En anuncios piden ${amount}`
    : m.own
      ? `Tú dijiste que vale ${amount}`
      : `Vale ${amount}`;
}
