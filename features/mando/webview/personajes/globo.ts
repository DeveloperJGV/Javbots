import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { GLOBO_COLORES as C, GLOBO_EN_ORDEN, GLOBO_PENDIENTE } from '../constants.js';
import type { HelperEstado, HelperId } from './estados.js';
import { Lienzo } from './lienzo.js';

/**
 * El globito de un ayudante de visita (la azotea): un clic lo pide y el siguiente cuadro lo abre por unos segundos.
 * Solo dice si tiene algo pendiente, nunca qué es.
 */

let pedido: HelperId | null = null;
const hasta: Record<HelperId, number> = { a: -1, b: -1 };

/** Un clic en un ayudante de visita: que diga cómo está. */
export function pedirGlobo(id: HelperId): void {
  pedido = id;
}

/** En cada cuadro: abre el globo pedido y dice cuál se ve ahora. */
export function globosEn(timeSec: number, duraSec: number): Record<HelperId, boolean> {
  if (pedido) {
    hasta[pedido] = timeSec + duraSec;
    pedido = null;
  }
  return { a: timeSec < hasta.a, b: timeSec < hasta.b };
}

/** Sin globos (las pruebas). */
export function olvidarGlobos(): void {
  pedido = null;
  hasta.a = -1;
  hasta.b = -1;
}

/** Lo que dice: con algo que avisar, que tiene algo pendiente; si no, que todo está en orden. */
export const fraseGlobo = (estado: HelperEstado): string =>
  estado === 'avisando' ? GLOBO_PENDIENTE : GLOBO_EN_ORDEN;

/** Alto del globo con su colita. */
export const GLOBO_H = 11;

/** El globo: caja clara con orilla, la frase en la letra de 3x5 y una colita al centro, hacia abajo. */
export function globoSprite(frase: string): SpriteData {
  const w = frase.length * 4 + 5;
  const c = new Lienzo(w, GLOBO_H);
  c.r(1, 0, w - 2, 1, C.borde);
  c.r(1, 8, w - 2, 1, C.borde);
  c.r(0, 1, 1, 7, C.borde);
  c.r(w - 1, 1, 1, 7, C.borde);
  c.r(1, 1, w - 2, 7, C.fondo);
  c.txt(frase, 3, 2, C.texto);
  const m = w >> 1;
  c.r(m - 2, 8, 4, 1, C.fondo);
  c.p(m - 3, 8, C.borde);
  c.p(m + 2, 8, C.borde);
  c.r(m - 1, 9, 2, 1, C.fondo);
  c.p(m - 2, 9, C.borde);
  c.p(m + 1, 9, C.borde);
  c.r(m - 1, 10, 2, 1, C.borde);
  return c.sprite();
}
