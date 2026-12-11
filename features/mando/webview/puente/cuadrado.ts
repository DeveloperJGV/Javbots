import { PUENTE } from '../constants.js';
import { hash, Lienzo } from '../personajes/lienzo.js';

/**
 * El Puente cuadrado: un cuarto con muros de la oficina. Su piso lo dibuja esta capa (la cuadrícula, el anillo y el
 * octágono dibujados en el piso, el enchufe del cable); las consolas, la consola grande, el rótulo del Taller y la puerta
 * del vestíbulo son piezas aparte (capa.ts). Coordenadas de la capa: su esquina es la pieza MANDO_BRIDGE del plano, la
 * primera loseta de adentro del cuarto (features/mando/arte/plano.cjs).
 */

const p = PUENTE;
const TILE = 16;

/** Lo que mide el piso del Puente: 11 x 12 losetas (la última queda tras la cara del muro de abajo). */
export const CW = 11 * TILE;
export const CH = 12 * TILE;
/** El centro del cuarto: ahí va el guía, rodeado por el anillo y el octágono. */
export const CENTRO = { x: 88, y: 96 } as const;
/** El octágono dibujado en el piso: medio ancho, medio alto y lo que se corta de cada esquina. */
export const OCTAGONO = { a: 86, b: 62, e: 24 } as const;
/** El anillo: distancia al centro (con el alto aplastado) entre `d0` y `d1`. */
export const ANILLO = { d0: 66, d1: 67.5, aplasta: 1.6 } as const;

/** Las seis consolas: tres a la izquierda del guía y tres a la derecha, en el orden de CONSOLAS (datos.ts). */
export const CONS_CUADRADO: readonly { x: number; y: number }[] = [
  { x: 22, y: 40 },
  { x: 12, y: 72 },
  { x: 22, y: 104 },
  { x: 136, y: 40 },
  { x: 146, y: 72 },
  { x: 136, y: 104 },
];
/** La consola grande con la hora, abajo del guía. */
export const MAIN_CUADRADO = { x: 74, y: 138 } as const;
/** El guía en su tubo, al centro: dónde empieza su sprite (48 de ancho) y la profundidad de su plataforma. */
export const GUIA_CUADRADO = { x: CENTRO.x - 24, y: CENTRO.y - 64, z: CENTRO.y + 2 } as const;
/** Dónde se para cada ayudante (sus pies): junto a la consola de en medio de cada lado; y el enchufe del de ruedas. */
export const PARK_CUADRADO = { a: { x: 39, y: 88 }, b: { x: 137, y: 88 } } as const;
export const SOCKET_CUADRADO = { x: 123, y: 83 } as const;
/** La caja del cable del ayudante de ruedas (del enchufe a su espalda). */
export const CABLE_CAJA = { x: 112, y: 76, w: 40, h: 24 } as const;
/** El rótulo del piso del Taller (fuera del Puente, a la derecha). */
export const ROTULO_TALLER = { x: 196, y: 118 } as const;
/** La puerta del vestíbulo (en el muro de abajo del Puente, columna 12 del plano) y el letrero «HQ» a su derecha. */
export const PUERTA_VESTIBULO = { x: 80, y: 176, w: 16, h: 32 } as const;
export const LETRERO_HQ = { x: 100, y: 182, w: 20, h: 11 } as const;

/** Las esquinas del octágono, en orden (cerrado). */
function esquinas(): [number, number][] {
  const { a, b, e } = OCTAGONO;
  const { x: cx, y: cy } = CENTRO;
  return [
    [cx - a + e, cy - b],
    [cx + a - e, cy - b],
    [cx + a, cy - b + e],
    [cx + a, cy + b - e],
    [cx + a - e, cy + b],
    [cx - a + e, cy + b],
    [cx - a, cy + b - e],
    [cx - a, cy - b + e],
    [cx - a + e, cy - b],
  ];
}

/** El piso del Puente: cuadrícula, anillo, el octágono dibujado (con su sombra un pixel abajo) y el enchufe. */
export function fondoCuadrado(): Lienzo {
  const c = new Lienzo(CW, CH);
  for (let y = 0; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      const d = Math.sqrt((x - CENTRO.x) ** 2 + ((y - CENTRO.y) * ANILLO.aplasta) ** 2);
      let col: string;
      if (d >= ANILLO.d0 && d < ANILLO.d1 && (x + y) & 1) col = p.ring;
      else if (x % 8 === 3 || y % 8 === 3) col = p.floorLine;
      else col = hash(x, y) < 0.08 ? p.floor2 : p.floor;
      c.p(x, y, col);
    }
  const pts = esquinas();
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    c.line(x0, y0 + 1, x1, y1 + 1, p.label);
  }
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    c.line(x0, y0, x1, y1, p.wallEdge);
  }
  c.r(SOCKET_CUADRADO.x - 1, SOCKET_CUADRADO.y - 1, 3, 2, p.metalD);
  c.p(SOCKET_CUADRADO.x, SOCKET_CUADRADO.y - 1, p.on);
  return c;
}

/** El rótulo «TALLER» pintado en el piso del Taller. */
export function drawRotuloTaller(c: Lienzo): void {
  c.txt('TALLER', ROTULO_TALLER.x, ROTULO_TALLER.y, p.label);
}

/** La puerta del vestíbulo: marco de metal con su luz arriba (abierta: se pasa por en medio). */
export function drawPuertaVestibulo(c: Lienzo, t: number): void {
  const { x, y, w, h } = PUERTA_VESTIBULO;
  c.r(x - 2, y + 2, 2, h - 2, p.metalD);
  c.r(x + w, y + 2, 2, h - 2, p.metalD);
  c.r(x - 1, y + 3, 1, h - 3, p.metal);
  c.r(x + w, y + 3, 1, h - 3, p.metal);
  c.r(x - 2, y, w + 4, 3, p.metalD);
  c.r(x - 1, y + 1, w + 2, 1, p.metal);
  // La luz del marco: se recorre despacio
  const k = (t >> 2) % w;
  c.r(x + 2, y + 1, w - 4, 1, p.dim);
  c.p(x + Math.min(w - 3, Math.max(2, k)), y + 1, p.on);
}

/** El letrero «HQ» del vestíbulo: una placa oscura con la letra encendida. */
export function drawLetreroHQ(c: Lienzo, t: number): void {
  const { x, y, w, h } = LETRERO_HQ;
  c.r(x, y, w, h, p.metalD);
  c.r(x + 1, y + 1, w - 2, h - 2, p.screen);
  const col = (t >> 3) % 12 === 0 ? p.dim : p.on;
  c.txt('HQ', x + 6, y + 3, col);
}
