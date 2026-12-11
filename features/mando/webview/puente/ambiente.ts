/**
 * El ambiente de base del HQ: una sola capa transparente sobre los cuartos que no son el Puente (muros de concreto,
 * luz baja y charcos de luz cálida). No cambia el plano ni recibe clics. Se apaga con `AMBIENTE_BASE`.
 */
import { type FurnitureInstance, TileType } from '../../../../webview-ui/src/office/types.js';
import { AMBIENTE, AMBIENTE_LAMPARAS, MANDO_BRIDGE_AMBIENTE } from '../constants.js';
import { Lienzo } from '../personajes/lienzo.js';

const TILE = 16;
/** El tamaño de la pieza del Puente, en pixeles (12 x 9 losetas). */
const PUENTE_W = 12 * TILE;
const PUENTE_H = 9 * TILE;
/** Por delante de todo lo del piso. */
const Z_AMBIENTE = 1_000_000;

/** Tramado ordenado de 4 x 4, para que la luz se desvanezca en pixeles y no en aros. */
const TRAMA = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** 0 junto a una lámpara, 1 en la penumbra, 2 lejos. */
function sombra(x: number, y: number): number {
  const { cada, plena, media, difuso } = AMBIENTE_LAMPARAS;
  const trama = (TRAMA[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * difuso;
  const d = Math.hypot((x % cada) - cada / 2, (y % cada) - cada / 2) + trama;
  return d < plena ? 0 : d < media ? 1 : 2;
}

let ultima: { mapa: TileType[][]; clave: string; capa: FurnitureInstance } | null = null;

export function ambienteBase(
  mapa: TileType[][],
  puente: { x: number; y: number },
): FurnitureInstance | null {
  const rows = mapa.length;
  const cols = mapa[0]?.length ?? 0;
  if (!rows || !cols) return null;
  const clave = `${puente.x},${puente.y}`;
  if (ultima?.mapa === mapa && ultima.clave === clave) return ultima.capa;
  const c = new Lienzo(cols * TILE, rows * TILE);
  const enPuente = (x: number, y: number) =>
    x >= puente.x && x < puente.x + PUENTE_W && y >= puente.y && y < puente.y + PUENTE_H;
  const pinta = (x: number, y: number, color: string) => {
    if (y >= 0 && !enPuente(x, y)) c.p(x, y, color);
  };
  // De arriba abajo: la cara de un muro (una loseta más alta que su casilla) tapa al suelo de atrás
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const loseta = mapa[r][k];
      if (loseta === TileType.VOID) continue;
      const muro = loseta === TileType.WALL;
      for (let y = muro ? -TILE : 0; y < TILE; y++)
        for (let x = 0; x < TILE; x++) {
          const X = k * TILE + x;
          const Y = r * TILE + y;
          if (!muro) pinta(X, Y, AMBIENTE.piso[sombra(X, Y)]);
          else {
            // Las juntas de los bloques de concreto, trabadas hilada por hilada
            const hilada = Math.floor(Y / 8);
            const junta = Y % 8 === 0 || (X + (hilada % 2) * 8) % 16 === 0;
            pinta(X, Y, junta ? AMBIENTE.junta : AMBIENTE.muro);
          }
        }
    }
  const capa = { type: MANDO_BRIDGE_AMBIENTE, sprite: c.sprite(), x: 0, y: 0, zY: Z_AMBIENTE };
  ultima = { mapa, clave, capa };
  return capa;
}
