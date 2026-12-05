import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { drawFlotante, drawRodante } from './ayudantes.js';
import type { HelperId } from './estados.js';
import { Lienzo } from './lienzo.js';

/**
 * Los ayudantes del HQ fuera de su piso: en «Las dos máquinas» (features/conexiones) cada uno se para junto a su
 * computadora y enseña cómo va la conexión con su ánimo.
 * - contento: todo conectado;
 * - señala: a su lado falta algo y apunta hacia el cable (el alto con un rayo, el bajito con la lupa);
 * - atento: algo falta del otro lado, o se está revisando; mira hacia el cable;
 * - dormido: su máquina no contesta.
 */
export type AnimoMaquina = 'contento' | 'senala' | 'atento' | 'dormido';

/** El lienzo de un ayudante junto a su máquina; sus pies van abajo al centro. */
export const MAQUINA_AYUDANTE_W = 34;
export const MAQUINA_AYUDANTE_H = 32;
const PIES_X = 17;
const PIES_Y = 30;

/**
 * Un cuadro del ayudante `quien` ('a' el alto que flota, 'b' el bajito con ruedas) con su ánimo, mirando hacia el
 * cable: `haciaDerecha` cuando el cable queda a su derecha.
 */
export function ayudanteMaquinaSprite(
  quien: HelperId,
  animo: AnimoMaquina,
  t: number,
  haciaDerecha: boolean,
): SpriteData {
  const c = new Lienzo(MAQUINA_AYUDANTE_W, MAQUINA_AYUDANTE_H);
  const d: 1 | -1 = haciaDerecha ? 1 : -1;
  if (quien === 'a') {
    if (animo === 'contento')
      drawFlotante(c, PIES_X, PIES_Y, { t, mood: 'calm', orbit: 2, docked: 2, happy: true });
    else if (animo === 'senala')
      drawFlotante(c, PIES_X, PIES_Y, {
        t,
        mood: 'wait',
        alert: true,
        docked: 4,
        tilt: d,
        beam: [haciaDerecha ? MAQUINA_AYUDANTE_W - 1 : 0, PIES_Y - 12],
      });
    else if (animo === 'dormido')
      drawFlotante(c, PIES_X, PIES_Y, {
        t,
        mood: 'calm',
        dip: 4,
        still: true,
        docked: 4,
        sleep: true,
      });
    else drawFlotante(c, PIES_X, PIES_Y, { t, mood: 'calm', breathe: true, docked: 4, tilt: d });
  } else if (animo === 'contento') drawRodante(c, PIES_X, PIES_Y, { t, screen: 'happy' });
  else if (animo === 'senala')
    drawRodante(c, PIES_X, PIES_Y, {
      t,
      screen: 'talk',
      look: [d, 0],
      blink: true,
      lupa: 6,
      dir: d,
    });
  else if (animo === 'dormido') drawRodante(c, PIES_X, PIES_Y, { t, screen: 'sleep' });
  else drawRodante(c, PIES_X, PIES_Y, { t, screen: 'eyes', look: [d, 0] });
  return c.sprite();
}
