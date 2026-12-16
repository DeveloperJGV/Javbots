import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  GUIA_BRILLO,
  GUIA_FRANJA,
  GUIA_LENTES,
  GUIA_OJO,
  GUIA_PELO,
  PUENTE,
  type TonoTubo,
  TUBO,
  TUBO_ABIERTO,
} from '../constants.js';
import type { BocaCanto, Canto } from './canta.js';
import { hash, Lienzo } from './lienzo.js';

/**
 * El guía del HQ: una cara dentro de un tubo de luz, con el afro grande que se sale del vidrio y lentes negros.
 * Letras de la cara: A/a afro, S piel, s orilla, G/g lentes y su brillo, M boca, C hombros, d/E/e ojos.
 */

/** 24 de ancho: el afro se sale 2 pixeles de cada lado del vidrio. */
export const FACE: readonly string[] = [
  '.......AAAAAAAAAA.......',
  '....AAAAAAAAAAAAAAAA....',
  '..AAAAaAAAAAAAAAaAAAAA..',
  '.AAAAAAAAAAaAAAAAAAAAAA.',
  '.AAaAAAAAAAAAAAAAAAaAAA.',
  'AAAAAAAAAAAAAAAAAAAAAAAA',
  'AAAAAaAAAAAAAAAAAaAAAAAA',
  'AAAAAAAssssssssssAAAAAAA',
  'AAAAAsSSSSSSSSSSSSsAAAAA',
  'AAAAASSSSSSSSSSSSSSAAAAA',
  '.AAAAGGGGGGGGGGGGGGAAAA.',
  '.AAAsGgGGGGSSGgGGGGsAAA.',
  '.AAAsSGGGGSSSSGGGGSsAAA.',
  '..AAsSSSSSSSSSSSSSSsAA..',
  '..AAsSSSSSSssSSSSSSsAA..',
  '...AsSSSSSSSSSSSSSSsA...',
  '....sSSSSSMMMMSSSSSs....',
  '.....sSSSSSSSSSSSSs.....',
  '......sSSSSSSSSSSs......',
  '.......ssSSSSSSss.......',
  '..........ssss..........',
  '..CCCCCCCCssssCCCCCCCC..',
  '.CCCCCCCCCCssCCCCCCCCCC.',
  'CCCCCCCCCCCCCCCCCCCCCCCC',
];

/** Abierto: los lentes bajan a la punta de la nariz y se ven los ojos (filas que cambian). */
export const FACE_OPEN: Readonly<Record<number, string>> = {
  9: 'AAAAASddddSSSSddddSAAAAA',
  10: '.AAAASSSSSSSSSSSSSSAAAA.',
  11: '.AAAsSSEESSSSSSEESSsAAA.',
  12: '.AAAsSSEeSSSSSSEeSSsAAA.',
  13: '..AAsGGGGGGGGGGGGGGsAA..',
  14: '..AAsGgGGGGSSGgGGGGsAA..',
  15: '...AsSGGGGSSSSGGGGSsA...',
  16: '....sSSSSMMMMMMSSSSs....',
};

export const FACE_W = 24;
/** La boca en la cara: a media anchura, en la orilla de arriba de su fila. */
const BOCA = { x: 12, y: 16 };
/** Las bocas de cantar, desde la fila de la boca (6 de ancho; un punto deja la piel; D son los dientes). */
const BOCAS: Readonly<Record<BocaCanto, readonly string[]>> = {
  cerrada: ['.MMMM.'],
  chica: ['.MMMM.', '..MM..'],
  media: ['.MMMM.', '.MddM.', '..MM..'],
  abierta: ['MMMMMM', 'MDDDDM', 'MddddM', '.MMMM.'],
  abiertaVibra: ['MMMMMM', 'MDDDDM', '.MMMM.'],
  redonda: ['..MM..', '.MddM.', '..MM..'],
  redondaGrande: ['.MMMM.', 'MddddM', 'MddddM', '.MMMM.'],
  redondaVibra: ['.MMMM.', 'MddddM', '.MMMM.'],
};
const BOCAS_X = 9;
/** Las cejas levantadas, sobre los lentes, al sostener una nota. */
const CEJAS = { fila: 8, dibujo: 'AAAAAsddddSSSSddddsAAAAA' };
/** Las partes de la cara que se mueven por su lado al cantar: hasta qué fila llega el afro y cuál es el cuello. */
const FILA_AFRO = 7;
const FILA_CUELLO = 20;
/** La nota del silbido: dónde nace en la cara, cuántos cuadros vuela y cada cuántos sale otra. */
const NOTA_SILBIDO = { x: 14, y: 14, vuelo: 10, cuadros: 14 };

/** Cómo está el guía en un cuadro. */
export interface GuiaEstado {
  /** Cuadro de la animación (uno cada 80 ms). */
  t: number;
  /** Lentes bajados, tubo magenta. */
  open?: boolean;
  /** Mueve la boca. */
  talk?: boolean;
  /** Canta (si además habla, gana hablar). */
  sing?: Canto | null;
  /** Silba: boca chiquita y una nota que sale flotando. */
  whistle?: boolean;
  /** Parpadeo (solo se nota con los ojos a la vista). */
  blink?: boolean;
  /** El tubo resaltado (cursor encima). */
  hi?: boolean;
  /** Las chispas que suben por el tubo (sin ellas con las partículas de la oficina apagadas). */
  chispas?: boolean;
  /** Dibujo suelto (hoja de estados): todo el contorno del afro se ilumina. */
  sheet?: boolean;
}

function faceAt(r: number, c: number): string {
  const row = FACE[r];
  return row && c >= 0 && c < FACE_W ? row[c] : '.';
}

/** La cara (24 x 24) con su esquina en (x, y). */
export function drawFace(c: Lienzo, x: number, y: number, T: TonoTubo, st: GuiaEstado): void {
  const canto = st.talk ? null : (st.sing ?? null);
  for (let r = 0; r < FACE.length; r++) {
    let row = FACE[r];
    if (st.open && FACE_OPEN[r]) row = FACE_OPEN[r];
    if (st.talk && r === 16 && !st.open)
      row = '....sSSSSSMMMMSSSSSs....'.replace('MMMM', (st.t >> 1) & 1 ? 'MMMM' : 'MddM');
    if (st.talk && r === 17 && (st.t >> 1) & 1) row = '.....sSSSSMMMMSSSSs.....';
    if (st.whistle && !st.talk && r === 16) row = row.replace(/M+/, (m) => silbido(m.length, 'MM'));
    if (st.whistle && !st.talk && r === 17 && (st.t >> 2) & 1) row = '.....sSSSSSMMSSSSSs.....';
    if (canto) row = filaCantando(row, r, canto, !!st.open);
    if ((st.blink || canto?.sostiene) && st.open && (r === 11 || (canto?.sostiene && r === 12)))
      row = row.replace(/[Ee]/g, r === 11 ? 'S' : 'd');
    const [dx, dy] = canto ? corrimiento(r, canto) : [0, 0];
    for (let i = 0; i < FACE_W; i++) {
      const ch = row[i];
      if (ch === '.') continue;
      let col = '';
      if (ch === 'A' || ch === 'a') {
        const edge =
          faceAt(r - 1, i) === '.' ||
          faceAt(r, i - 1) === '.' ||
          faceAt(r, i + 1) === '.' ||
          r === 0;
        const out = st.sheet || i < 2 || i > 21;
        col = edge && out ? T.light : ch === 'a' || hash(i * 3, r * 7) < 0.2 ? T.dark : GUIA_PELO;
      } else if (ch === 'S') col = (r + ((st.t / 2) | 0)) % 9 === 0 ? T.edge : T.core;
      else if (ch === 's') col = T.light;
      else if (ch === 'G') col = GUIA_LENTES;
      else if (ch === 'g') col = (st.t >> 3) % 6 === 0 ? T.core : GUIA_BRILLO;
      else if (ch === 'M') col = T.dark;
      else if (ch === 'd') col = T.deep;
      else if (ch === 'D') col = T.core;
      else if (ch === 'E') col = T.deep;
      else if (ch === 'e') col = GUIA_OJO;
      else if (ch === 'C') col = i === 0 || i === 23 || r === 21 ? T.light : T.dark;
      c.p(x + i + dx, y + r + dy, col);
      // Con la cabeza en alto, el cuello se estira para no despegarse
      if (dy < 0 && r === FILA_CUELLO) c.p(x + i, y + r, col);
    }
  }
  if (st.whistle && !st.talk) drawNota(c, x, y, T, st.t);
}

/** Una fila de la cara al cantar: la boca de ese momento y, al sostener la nota, las cejas arriba. */
function filaCantando(row: string, r: number, canto: Canto, abierto: boolean): string {
  if (canto.sostiene && !abierto && r === CEJAS.fila) return CEJAS.dibujo;
  if (r < BOCA.y || r >= FILA_CUELLO) return row;
  const boca = BOCAS[canto.boca][r - BOCA.y] ?? '......';
  return [...row]
    .map((ch, i) => {
      const b = boca[i - BOCAS_X] ?? '.';
      return b !== '.' ? b : ch === 'M' ? 'S' : ch;
    })
    .join('');
}

/** Cuánto se corre una fila de la cara al cantar: el afro se mece más que la cara, y los hombros suben al golpe. */
function corrimiento(r: number, canto: Canto): [number, number] {
  if (r > FILA_CUELLO) return [0, canto.golpe ? -1 : 0];
  const dx = r <= FILA_AFRO ? canto.mece : Math.sign(canto.mece);
  return [dx, canto.sostiene ? -1 : 0];
}

/** La boca de silbar: `boca` al centro de un hueco de `n` pixeles de piel. */
function silbido(n: number, boca: string): string {
  const lado = (n - boca.length) >> 1;
  return 'S'.repeat(lado) + boca + 'S'.repeat(n - boca.length - lado);
}

/** La nota del silbido: sale de la boca y sube hacia la derecha; al llegar al borde descansa un momento. */
function drawNota(c: Lienzo, x: number, y: number, T: TonoTubo, t: number): void {
  const paso = t % NOTA_SILBIDO.cuadros;
  if (paso >= NOTA_SILBIDO.vuelo) return;
  const nx = x + NOTA_SILBIDO.x + (((paso * 7) / 10) | 0);
  const ny = y + NOTA_SILBIDO.y - (((paso * 4) / 10) | 0);
  c.p(nx + 1, ny, T.deep);
  c.p(nx + 2, ny, T.deep);
  c.p(nx + 1, ny + 1, T.deep);
  c.p(nx + 1, ny + 2, T.deep);
  c.p(nx, ny + 2, T.deep);
}

/** El tubo: tapa, vidrio con barrido y partículas, la cara dentro y la base. `cx` es su centro. */
export function drawTube(c: Lienzo, cx: number, top: number, bot: number, st: GuiaEstado): void {
  const t = st.t;
  const T = st.open ? TUBO_ABIERTO : TUBO;
  const p = PUENTE;
  const L = cx - 10;
  for (let y = top + 4; y < bot; y++) {
    if (((y + t) & 1) === 0) {
      c.p(L - 1, y, T.dark);
      c.p(L + 20, y, T.dark);
    }
    if ((y + t) % 4 === 0) {
      c.p(L - 2, y, T.dark);
      c.p(L + 21, y, T.dark);
    }
  }
  c.r(cx - 12, top, 24, 1, p.metalL);
  c.r(cx - 13, top + 1, 26, 2, p.metal);
  c.r(cx - 12, top + 3, 24, 1, p.metalD);
  for (let i = 0; i < 6; i++)
    c.p(cx - 10 + i * 4, top + 1, (i + (t >> 2)) % 6 === 0 ? T.core : p.metalL);
  const cols = [
    T.edge,
    T.light,
    T.glow,
    T.light,
    ...new Array<string>(12).fill(T.glow),
    T.dark,
    T.glow,
    T.light,
    T.edge,
  ];
  for (let i = 0; i < 20; i++) c.r(L + i, top + 4, 1, bot - top - 4, cols[i]);
  const sy = top + 4 + (((t * 1.5) | 0) % (bot - top - 4));
  c.r(L + 1, sy, 18, 1, T.light);
  for (let k = 0; k < (st.chispas === false ? 0 : 11); k++) {
    const px = L + 2 + ((k * 5 + 3) % 16);
    const h = bot - top - 6;
    const py = bot - 2 - ((t * (1 + (k % 3)) + k * 11) % h);
    c.p(px, py, T.core);
  }
  if (st.hi) {
    c.r(L - 1, top + 4, 1, bot - top - 4, T.core);
    c.r(L + 20, top + 4, 1, bot - top - 4, T.core);
  }
  drawFace(c, cx + CARA_DX, top + CARA_DY, T, st);
  c.r(cx - 14, bot, 28, 2, p.metalL);
  c.r(cx - 14, bot + 2, 28, 3, p.metal);
  c.r(cx - 13, bot + 5, 26, 1, p.metalD);
  for (let i = 0; i < 9; i++) c.p(cx - 12 + i * 3, bot + 3, i === (t >> 1) % 9 ? T.core : T.glow);
}

/** La plataforma: un anillo de puntos que gira bajo el tubo. */
export function drawPlatform(c: Lienzo, cx: number, cy: number, t: number, open: boolean): void {
  const T = open ? TUBO_ABIERTO : TUBO;
  for (let y = -5; y <= 5; y++)
    for (let x = -22; x <= 22; x++) {
      const d = (x * x) / 484 + (y * y) / 25;
      if (d <= 1 && d > 0.45 && ((x + y + (t >> 2)) & 1) === 0)
        c.p(cx + x, cy + y, d > 0.8 ? T.dark : T.glow);
    }
}

/** El sprite del guía en el piso: 48 de ancho, el tubo de 56 de alto sobre su plataforma (70 en total). */
export const GUIA_W = 48;
export const GUIA_H = 70;
/** El tubo y la plataforma dentro del sprite (en la maqueta: tubo de 22 a 78 y plataforma en 86, centro 75). */
const GUIA_CX = 24;
const GUIA_TOP = 0;
const GUIA_BOT = 56;
const GUIA_PLAT_Y = 64;
/** La cara dentro del tubo, desde su centro y su tapa. */
const CARA_DX = -FACE_W / 2;
const CARA_DY = 6;
/** De la boca a la orilla de la cara: hasta ahí llega el piquito del globo de la letra. */
export const GUIA_MEJILLA = 8;
/** La boca dentro del sprite del guía: de ahí sale la letra (features/musica). */
export const GUIA_BOCA = { x: GUIA_CX + CARA_DX + BOCA.x, y: GUIA_TOP + CARA_DY + BOCA.y };

/** El guía completo en un cuadro: plataforma y tubo con la cara. */
export function guiaSprite(st: GuiaEstado): SpriteData {
  const c = new Lienzo(GUIA_W, GUIA_H);
  drawPlatform(c, GUIA_CX, GUIA_PLAT_Y, st.t, !!st.open);
  drawTube(c, GUIA_CX, GUIA_TOP, GUIA_BOT, st);
  return c.sprite();
}

/** Solo la cara sobre su franja de luz, como en la hoja de estados de la maqueta (32 x 36). */
export function caraSprite(st: GuiaEstado): SpriteData {
  const c = new Lienzo(32, 36);
  for (let y = 0; y < 36; y++)
    c.r(4, y, 24, 1, GUIA_FRANJA[st.open ? 'abierto' : 'discreto'][y % 2]);
  drawFace(c, 4, 6, st.open ? TUBO_ABIERTO : TUBO, { ...st, sheet: true });
  return c.sprite();
}
