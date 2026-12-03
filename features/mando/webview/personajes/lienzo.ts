import type { SpriteData } from '../../../../webview-ui/src/office/types.js';

/**
 * Un lienzo de pixeles para el arte del HQ: una cuadrícula de colores ('' = transparente) que se vuelve un sprite de
 * la oficina. Lo que se sale de la orilla se ignora, como en un canvas.
 */
export class Lienzo {
  readonly px: string[][];
  readonly w: number;
  readonly h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = Array.from({ length: h }, () => new Array<string>(w).fill(''));
  }

  /** Un pixel. */
  p(x: number, y: number, col: string): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y][x] = col;
  }

  /** Un rectángulo lleno. */
  r(x: number, y: number, w: number, h: number, col: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    for (let yy = y0; yy < y0 + Math.round(h); yy++)
      for (let xx = x0; xx < x0 + Math.round(w); xx++) this.p(xx, yy, col);
  }

  /** Una línea (Bresenham); con `dash`, solo uno de cada `dash` pixeles, corrido `off`. */
  line(x0: number, y0: number, x1: number, y1: number, col: string, dash = 0, off = 0): void {
    x0 |= 0;
    y0 |= 0;
    x1 |= 0;
    y1 |= 0;
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let i = 0; ; i++) {
      if (!dash || (i + off) % dash === 0) this.p(x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y0 += sy;
      }
    }
  }

  /** Texto con la letra de 3x5 (sin acentos, en mayúsculas), 4 pixeles por letra. */
  txt(s: string, x: number, y: number, col: string): void {
    s = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    for (const ch of s) {
      const g = F3[ch] ?? F3[' '];
      for (let i = 0; i < 15; i++) if (g[i] === '1') this.p(x + (i % 3), y + ((i / 3) | 0), col);
      x += 4;
    }
  }

  /** El sprite que dibuja la oficina. */
  sprite(): SpriteData {
    return this.px;
  }
}

/** Ruido fijo por posición (0..1): las mismas manchas en cada cuadro. */
export function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

/** Mezcla dos colores #rrggbb (k = 0: a, k = 1: b). */
export function mix(a: string, b: string, k: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
  const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
  const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

/** La letra de 3x5 del HQ: 15 pixeles por carácter, fila por fila. */
export const F3: Readonly<Record<string, string>> = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '011100101101011',
  H: '101101111101101',
  I: '111010010010111',
  J: '001001001101010',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111111101101',
  N: '110101101101101',
  O: '010101101101010',
  P: '110101110100100',
  Q: '010101101110011',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101111111101',
  X: '101101010101101',
  Y: '101101010010010',
  Z: '111001010100111',
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '110001010100111',
  '3': '110001010001110',
  '4': '101101111001001',
  '5': '111100110001110',
  '6': '011100111101111',
  '7': '111001010010010',
  '8': '111101111101111',
  '9': '111101111001110',
  ':': '000010000010000',
  '-': '000000111000000',
  '.': '000000000000010',
  '!': '010010010000010',
  ' ': '000000000000000',
};
