import type { SpriteData } from '../../../webview-ui/src/office/types.js';
import {
  VENTANA_CIELO,
  VENTANA_ESTRELLA,
  VENTANA_LETRERO,
  VENTANA_PASO_SEC,
  VENTANA_VIDRIO,
} from './constants.js';

/** El cielo de afuera: el mismo día, atardecer o noche con que la oficina pinta su luz (effects/dayNight.ts). */
export type CieloVentana = keyof typeof VENTANA_CIELO;

/** Cuántas estrellas hay en el cielo más estrellado (la noche); el día y el atardecer muestran las primeras. */
const MAX_ESTRELLAS = Math.max(...Object.values(VENTANA_CIELO).map((c) => c.estrellas));

/** Un número entre 0 y 1 fijo para cada (a, b): las estrellas salen siempre en el mismo lugar. */
function azar(a: number, b: number): number {
  let n = (a * 374761393 + b * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}

/**
 * Las estrellas de una ventana (cada ventana, su `semilla`, tiene las suyas): lugar dentro del vidrio, qué tan lejos
 * (las lejanas van a la mitad de rápido) y brillo.
 */
const estrellasDe = (semilla: number) =>
  Array.from({ length: MAX_ESTRELLAS }, (_, i) => ({
    x: Math.floor(azar(i + semilla * 97, 1) * VENTANA_VIDRIO.w),
    y: Math.floor(azar(i + semilla * 97, 2) * VENTANA_VIDRIO.h),
    lejos: azar(i + semilla * 97, 3) < 0.5,
    brillo: i % 4 === 0 ? 2 : i % 2,
  }));
const estrellas = new Map<number, ReturnType<typeof estrellasDe>>();

/** El letrero de una ventana: cómo está el cielo de afuera. */
export const letreroVentana = (cielo: CieloVentana): string => VENTANA_LETRERO[cielo];

const cache = new WeakMap<SpriteData, Map<number, { clave: string; sprite: SpriteData }>>();

/**
 * Una ventana del Puente en este instante: su vidrio con el cielo de afuera (un degradado de arriba abajo) y las
 * estrellas corriéndose despacio a la izquierda, las lejanas a la mitad. La que brilla titila de vez en cuando.
 * El marco queda como está en el PNG. `semilla` (por ejemplo, la columna de la ventana) le da a cada una su cielo.
 */
export function ventanaSprite(
  sprite: SpriteData,
  timeSec: number,
  cielo: CieloVentana,
  semilla = 0,
): SpriteData {
  const paso = Math.floor(timeSec / VENTANA_PASO_SEC);
  const titila = paso % 7 === 0;
  const clave = `${paso}|${cielo}`;
  let porVentana = cache.get(sprite);
  if (!porVentana) {
    porVentana = new Map();
    cache.set(sprite, porVentana);
  }
  const hit = porVentana.get(semilla);
  if (hit?.clave === clave) return hit.sprite;
  let suyas = estrellas.get(semilla);
  if (!suyas) {
    suyas = estrellasDe(semilla);
    estrellas.set(semilla, suyas);
  }

  const { x: x0, y: y0, w, h } = VENTANA_VIDRIO;
  const tono = VENTANA_CIELO[cielo];
  const out = sprite.map((row) => row.slice());
  const pon = (x: number, y: number, color: string) => {
    if (out[y0 + y]?.[x0 + x] !== undefined) out[y0 + y][x0 + x] = color;
  };
  for (let y = 0; y < h; y++) {
    const color = y < h / 2 ? tono.arriba : tono.abajo;
    for (let x = 0; x < w; x++) pon(x, y, color);
  }
  for (const e of suyas.slice(0, tono.estrellas)) {
    const corre = e.lejos ? Math.floor(paso / 2) : paso;
    const x = (((e.x - corre) % w) + w) % w;
    const brillo = e.brillo === 2 && titila ? 1 : e.brillo;
    pon(x, e.y, VENTANA_ESTRELLA[brillo]);
  }
  porVentana.set(semilla, { clave, sprite: out });
  return out;
}
