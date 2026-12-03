import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { RELOJ } from '../constants.js';
import { F3, Lienzo } from './lienzo.js';

/**
 * El reloj de matriz de puntos del HQ: la hora real (HH:MM) con la letra de 3x5, cada pixel de la letra es un punto
 * con un hueco entre puntos; los apagados se ven tenues, como en un tablero de leds. Los dos puntos parpadean cada
 * segundo. Cabe en una pieza de pared de 32 x 16 (la del reloj de la sala).
 */
export const RELOJ_W = 32;
export const RELOJ_H = 16;

/** Separación entre puntos (1 punto + 1 hueco). */
const PASO = 2;
/** Ancho en puntos de un dígito (5 = 3 puntos con sus huecos) y de los dos puntos (1). */
const DIGITO_W = 3 * PASO - 1;
const COLON_W = 1;

/** El texto «HH:MM» de una fecha, en hora local. */
export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export interface RelojOpts {
  /** Magenta en vez de cian (el HQ abierto). */
  abierto?: boolean;
}

/** El reloj dibujado: marco, pantalla y los puntos de la hora de `fecha`. */
export function relojSprite(fecha: Date, opts: RelojOpts = {}): SpriteData {
  const c = new Lienzo(RELOJ_W, RELOJ_H);
  // Marco y pantalla
  c.r(0, 2, RELOJ_W, 13, RELOJ.marco);
  c.r(0, 2, RELOJ_W, 1, RELOJ.marcoLuz);
  c.r(1, 3, RELOJ_W - 2, 11, RELOJ.pantalla);
  const on = opts.abierto ? RELOJ.onAbierto : RELOJ.on;
  const colonOn = fecha.getSeconds() % 2 === 1;
  const s = hhmm(fecha);
  // 5 caracteres: d d : d d; dos pixeles de hueco entre dígitos y uno a cada lado de los dos puntos (27 de ancho)
  let x = 2;
  const y = 4;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const g = F3[ch];
    const colon = ch === ':';
    for (let r = 0; r < 5; r++)
      for (let q = 0; q < 3; q++) {
        if (colon && q !== 1) continue;
        const lit = g[r * 3 + q] === '1';
        const col = lit ? (colon && !colonOn ? RELOJ.colonOff : on) : RELOJ.off;
        c.p(x + (colon ? 0 : q * PASO), y + r * PASO, col);
      }
    x += colon ? COLON_W + 1 : DIGITO_W + (s[i + 1] === ':' ? 1 : 2);
  }
  return c.sprite();
}
