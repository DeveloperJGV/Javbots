import type { FurnitureInstance } from '../../../../webview-ui/src/office/types.js';
import { DATOS_VIAJE, LUCES, MANDO_BRIDGE_FLOOR } from '../constants.js';
import { ANILLO, CENTRO } from '../puente/cuadrado.js';
import type { Animo } from './animo.js';
import {
  colorOnda,
  colorTira,
  colorTubo,
  datosEnCable,
  fuerzaTira,
  mezcla,
  type Rgb,
} from './fuentes.js';
import { CABLES, OCTAGONO_PX, type PlanoLuces, type Punto } from './plano.js';

/**
 * El neón que se ve en el piso del HQ: las tiras de la orilla de cada cuarto, el octágono con su tren de luz, el
 * anillo y los cables de datos. Va al ras del piso (los muebles y los personajes lo tapan); su resplandor lo pone la
 * luz del cuarto (pintar.ts).
 */

/** Encima del fondo del Puente y de su cable, debajo de todo lo demás. */
const Z_NEON = -999_999;
const SIN_SPRITE = [['']];
/** Cuántos pixeles mide cada tren de luz del octágono, y su velocidad (pixeles por segundo de marcha). */
const TREN = { largo: 26, pxSec: 26 } as const;

const css = (c: Rgb, alfa = 1) =>
  `#${[...c, alfa]
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255 + 256)
        .toString(16)
        .slice(1),
    )
    .join('')}`;
const BLANCO: Rgb = [1, 1, 1];
const NEGRO: Rgb = [0, 0, 0];

/** El anillo alrededor del guía, en el orden en que da la vuelta (punteado, como el del piso). */
const ANILLO_PX: readonly Punto[] = (() => {
  const r = (ANILLO.d0 + ANILLO.d1) / 2;
  const vistos = new Set<string>();
  const out: Punto[] = [];
  for (let i = 0; i < 720; i++) {
    const an = (i / 720) * Math.PI * 2;
    const x = Math.round(CENTRO.x + Math.cos(an) * r);
    const y = Math.round(CENTRO.y + (Math.sin(an) * r) / ANILLO.aplasta);
    if ((x + y) % 2 === 0 || vistos.has(`${x},${y}`)) continue;
    vistos.add(`${x},${y}`);
    out.push([x, y]);
  }
  return out;
})();

const blanco = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const HIELO = blanco(LUCES.hielo);

export function neonPiso(
  plano: PlanoLuces,
  o: { x: number; y: number },
  a: Animo,
  abierto: boolean,
): FurnitureInstance {
  return {
    type: MANDO_BRIDGE_FLOOR,
    sprite: SIN_SPRITE,
    x: 0,
    y: 0,
    zY: Z_NEON,
    draw: (ctx, x0, y0, zoom) => {
      const px = (x: number, y: number, w = 1, h = 1) =>
        ctx.fillRect(x0 + x * zoom, y0 + y * zoom, w * zoom, h * zoom);
      const k = fuerzaTira(a);
      ctx.save();
      for (const t of plano.tiras) {
        const c = colorTira(t.tono, a);
        const w = t.x1 - t.x0 + 1;
        const h = t.y1 - t.y0 + 1;
        ctx.fillStyle = css(mezcla(c, BLANCO, 0.04 + 0.26 * k));
        px(t.x0, t.y0, w, h);
      }
      const azul = colorTira('azul', a);
      ctx.fillStyle = css(mezcla(NEGRO, azul, 0.45 + 0.45 * k));
      for (const [x, y] of OCTAGONO_PX) px(o.x + x, o.y + y);
      // Dos trenes de luz, uno frente al otro, dando la vuelta
      const n = OCTAGONO_PX.length;
      const cabeza = Math.floor(a.marcha * TREN.pxSec);
      for (const salida of [0, Math.floor(n / 2)])
        for (let i = 0; i < TREN.largo; i++) {
          const [x, y] = OCTAGONO_PX[(((cabeza + salida - i) % n) + n) % n];
          ctx.fillStyle = css(HIELO, 1 - i / TREN.largo);
          px(o.x + x, o.y + y);
        }
      // El anillo late con el tubo
      ctx.fillStyle = css(colorOnda(a, abierto), 0.3 + 0.6 * a.latido);
      for (const [x, y] of ANILLO_PX) px(o.x + x, o.y + y);
      CABLES.forEach((linea, i) => {
        ctx.fillStyle = css(colorTubo(abierto), 0.2);
        for (const [x, y] of linea) px(o.x + x, o.y + y);
        for (const d of datosEnCable(i, a))
          for (let j = 0; j < DATOS_VIAJE.largo && d - j >= 0; j++) {
            const [x, y] = linea[d - j];
            ctx.fillStyle = css(HIELO, 1 - j / DATOS_VIAJE.largo);
            px(o.x + x, o.y + y);
          }
      });
      ctx.restore();
    },
  };
}
