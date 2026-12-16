import { hexToRgb } from '../../../../webview-ui/src/office/effects/dayNight.js';
import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { parpadeo } from '../../../mando/webview/luces/fuentes.js';
import { AZ_LETRERO, skyCss } from '../constants.js';

/**
 * El letrero de neón «Humo y Estrellas». Su sprite trae los tubos apagados (arte/azotea_humo.py) y de noche la página
 * lo prende: el tubo encendido y su resplandor, que se derrama hacia afuera. De día no se pinta nada encima.
 */

const prendidos = new WeakMap<SpriteData, SpriteData>();

/** El letrero encendido: solo sus tubos y el halo alrededor (lo demás, transparente). */
export function letreroPrendido(sprite: SpriteData): SpriteData {
  const ya = prendidos.get(sprite);
  if (ya) return ya;
  const { tubos, tubo, nucleo, halo, alcance, alfa } = AZ_LETRERO;
  const color = hexToRgb(halo);
  const es = (x: number, y: number) =>
    tubos.includes((sprite[y]?.[x] ?? '').slice(0, 7).toLowerCase());
  const out = sprite.map((fila, y) =>
    fila.map((_, x) => {
      if (es(x, y)) {
        // El centro del trazo es casi blanco; la orilla lleva el color del gas
        const dentro = [es(x - 1, y), es(x + 1, y), es(x, y - 1), es(x, y + 1)];
        return dentro.filter(Boolean).length >= 3 ? nucleo : tubo;
      }
      let cerca = alcance + 1;
      for (let dy = -alcance; dy <= alcance; dy++)
        for (let dx = -alcance; dx <= alcance; dx++)
          if (es(x + dx, y + dy)) cerca = Math.min(cerca, Math.hypot(dx, dy));
      if (cerca > alcance) return '';
      return skyCss(color, alfa * (1 - (cerca - 1) / alcance) ** 2);
    }),
  );
  prendidos.set(sprite, out);
  return out;
}

/**
 * Qué tan encendido está (0 a 1): respira apenas y, de vez en cuando, da un titubeo corto, como el neón de verdad.
 * Nunca se apaga ni destella. Con el movimiento reducido `t` no avanza, y se queda quieto.
 */
export function brilloLetrero(t: number): number {
  const { respiro, baja, titubeo } = AZ_LETRERO;
  const calma = 1 - baja * (0.5 + 0.5 * Math.sin((t / respiro) * Math.PI * 2));
  const en = t % titubeo.cada;
  if (en >= titubeo.dura) return calma;
  const orilla = Math.sin((en / titubeo.dura) * Math.PI);
  return calma * (1 - titubeo.baja * orilla * (0.5 + 0.5 * parpadeo(t * 6, 7)));
}
