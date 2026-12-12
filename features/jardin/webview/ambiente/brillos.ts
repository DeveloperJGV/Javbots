import { hexToRgb } from '../../../../webview-ui/src/office/effects/dayNight.js';
import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { parpadeo } from '../../../mando/webview/luces/fuentes.js';
import { AZ_TITILA } from '../constants.js';

/** Lo que brilla solo en un sprite: sus pixeles encendidos, y los focos de una guirnalda uno por uno. */

const mascaras = new WeakMap<SpriteData, { clave: string; sprite: SpriteData; hay: boolean }>();

/** El sprite con solo sus pixeles claros y de color (los demás, transparentes). `hay`: si quedó alguno. */
export function encendidos(
  sprite: SpriteData,
  claro: number,
  satura: number,
): { sprite: SpriteData; hay: boolean } {
  const clave = `${claro}|${satura}`;
  const ya = mascaras.get(sprite);
  if (ya?.clave === clave) return ya;
  let hay = false;
  const out = sprite.map((fila) =>
    fila.map((p) => {
      if (!p) return '';
      const c = hexToRgb(p);
      const max = Math.max(...c);
      if (max < claro || (max - Math.min(...c)) / max < satura) return '';
      hay = true;
      return p;
    }),
  );
  const r = { clave, sprite: out, hay };
  mascaras.set(sprite, r);
  return r;
}

export interface Foco {
  x: number;
  y: number;
}
const focosDe = new WeakMap<SpriteData, Foco[]>();

/** El centro de cada foco de una guirnalda: los grupos de pixeles cálidos y claros que se tocan. */
export function focos(sprite: SpriteData): Foco[] {
  const ya = focosDe.get(sprite);
  if (ya) return ya;
  const { sprite: luz } = encendidos(sprite, 225, 0.1);
  const visto = new Set<string>();
  const out: Foco[] = [];
  luz.forEach((fila, y0) =>
    fila.forEach((p, x0) => {
      if (!p || visto.has(`${x0},${y0}`)) return;
      const grupo = [[x0, y0]];
      visto.add(`${x0},${y0}`);
      for (let i = 0; i < grupo.length; i++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const x = grupo[i][0] + dx;
            const y = grupo[i][1] + dy;
            if (!luz[y]?.[x] || visto.has(`${x},${y}`)) continue;
            visto.add(`${x},${y}`);
            grupo.push([x, y]);
          }
      const medio = (n: number) => Math.round(grupo.reduce((s, q) => s + q[n], 0) / grupo.length);
      out.push({ x: medio(0), y: medio(1) });
    }),
  );
  focosDe.set(sprite, out);
  return out;
}

/** El brillo de un foco: cada uno a su paso, y apenas. Nunca se apaga del todo. */
export function titila(t: number, semilla: number): number {
  return 1 - AZ_TITILA.baja * parpadeo(t / AZ_TITILA.sec + semilla * 0.37, semilla);
}
