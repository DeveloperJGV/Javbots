import { type Ambient, ambientFor } from '../../../webview-ui/src/office/effects/dayNight.js';
import {
  areParticlesEnabled,
  getDayNightMode,
} from '../../../webview-ui/src/office/effects/effectsSettings.js';
import type { SpriteData } from '../../../webview-ui/src/office/types.js';
import { TILE_SIZE, TileType } from '../../../webview-ui/src/office/types.js';
import { renderRoofSky } from '../../jardin/webview/cielo.js';
import { ROOF_SKY_TYPE } from '../../jardin/webview/constants.js';
import {
  MONITOR_BARRIDO,
  MONITOR_CAMARAS,
  MONITOR_CIELO,
  MONITOR_ESCALA,
  MONITOR_FPS,
  MONITOR_ROTULO,
  MONITOR_VIDRIO,
  MONITOR_VIVO,
  VENTANA_LETRERO,
} from './constants.js';
import { hayGpu } from './luces/pintar.js';

/**
 * Las ventanas del HQ son monitores: es un sótano, así que muestran en vivo el cielo de la azotea (el de verdad, el de
 * features/jardin), cada uno con su cámara. La azotea va con la hora de la oficina, y aquí se ve lo mismo.
 */

/** El cielo de afuera, para el letrero. */
export type CieloVentana = keyof typeof VENTANA_LETRERO;
export const letreroVentana = (cielo: CieloVentana): string => VENTANA_LETRERO[cielo];

/** El cielo completo, como lo pinta la azotea: pixeles RGBA de `ancho` de ancho. */
export interface Panorama {
  datos: Uint8ClampedArray;
  ancho: number;
}

/** Letras de 3x5 para el rótulo. */
const LETRAS: Readonly<Record<string, readonly string[]>> = {
  C: ['111', '100', '100', '100', '111'],
  A: ['010', '101', '111', '101', '101'],
  M: ['101', '111', '111', '101', '101'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  ' ': ['0', '0', '0', '0', '0'],
};

const hex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b].map((v) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0')).join('');

/**
 * El tramo de una cámara, encogido para caber en la pantalla. De cada cuadrito gana el pixel que más resalta (así no
 * se pierden las estrellas ni las ventanas de los edificios); donde el cielo es parejo, el promedio.
 */
export function tramoCamara(p: Panorama, cam: number): number[][][] {
  const { x: x0, y: y0 } = MONITOR_CAMARAS[cam % MONITOR_CAMARAS.length];
  const n = MONITOR_ESCALA;
  return Array.from({ length: MONITOR_VIDRIO.h }, (_, y) =>
    Array.from({ length: MONITOR_VIDRIO.w }, (_, x) => {
      const bloque: number[][] = [];
      for (let dy = 0; dy < n; dy++)
        for (let dx = 0; dx < n; dx++) {
          const i = ((y0 + y * n + dy) * p.ancho + x0 + x * n + dx) * 4;
          bloque.push([p.datos[i] ?? 0, p.datos[i + 1] ?? 0, p.datos[i + 2] ?? 0]);
        }
      const medio = [0, 1, 2].map((c) => bloque.reduce((s, px) => s + px[c], 0) / bloque.length);
      const lejos = (px: number[]) => px.reduce((s, v, c) => s + Math.abs(v - medio[c]), 0);
      const resalta = bloque.reduce((a, b) => (lejos(b) > lejos(a) ? b : a));
      return lejos(resalta) > 30 ? resalta : medio;
    }),
  );
}

/**
 * El monitor en este instante: su pantalla con el tramo de la cámara, las líneas de barrido, «CAM n» y el puntito de en
 * vivo. El marco queda como está en el PNG. `seg` null: imagen quieta (sin banda ni parpadeo).
 */
export function monitorSprite(
  base: SpriteData,
  panorama: Panorama | null,
  cam: number,
  seg: number | null,
): SpriteData {
  const { x: x0, y: y0, w, h } = MONITOR_VIDRIO;
  const out = base.map((fila) => fila.slice());
  const pon = (x: number, y: number, color: string) => {
    if (out[y0 + y]?.[x0 + x] !== undefined) out[y0 + y][x0 + x] = color;
  };
  if (panorama) {
    const { linea, banda, filasPorSeg, pausaFilas } = MONITOR_BARRIDO;
    const enBanda = seg === null ? -1 : Math.floor(seg * filasPorSeg + cam * 9) % (h + pausaFilas);
    tramoCamara(panorama, cam).forEach((fila, y) => {
      const k = y === enBanda ? banda : y % 2 ? linea : 1;
      fila.forEach(([r, g, b], x) => pon(x, y, hex(r * k, g * k, b * k)));
    });
  }
  // «CAM n» abajo a la izquierda, sobre su placa: arriba queda el cielo libre
  const arriba = h - 7;
  for (let y = arriba; y < h; y++) for (let x = 0; x < 20; x++) pon(x, y, MONITOR_ROTULO.placa);
  let cx = 1;
  for (const letra of `CAM ${cam + 1}`) {
    const filas = LETRAS[letra];
    filas.forEach((fila, y) =>
      [...fila].forEach((bit, x) => {
        if (bit === '1') pon(cx + x, arriba + 1 + y, MONITOR_ROTULO.letra);
      }),
    );
    cx += filas[0].length + 1;
  }
  const prendido = seg === null || Math.floor(seg / MONITOR_VIVO.seg) % 2 === 0;
  for (const [x, y] of [
    [w - 4, 2],
    [w - 3, 2],
    [w - 4, 3],
    [w - 3, 3],
  ])
    pon(x, y, prendido ? MONITOR_VIVO.si : MONITOR_VIVO.no);
  return out;
}

/** Quieto: efectos apagados, movimiento reducido del sistema o sin tarjeta de video. */
function quieto(): boolean {
  return (
    // Sin documento no hay lienzo donde mirar el cielo: no hay nada que animar
    typeof document === 'undefined' ||
    !areParticlesEnabled() ||
    !hayGpu() ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

let lienzo: CanvasRenderingContext2D | null = null;
let visto: { clave: string; panorama: Panorama } | null = null;

/** El cielo de la azotea en un lienzo aparte: el mismo dibujo, pedido para una azotea de este tamaño. */
function mirarAzotea(clave: string, ahora: number, ambient: Ambient): Panorama | null {
  if (visto?.clave === clave) return visto.panorama;
  if (typeof document === 'undefined') return null;
  const { cols, rows } = MONITOR_CIELO;
  if (!lienzo) {
    const canvas = document.createElement('canvas');
    canvas.width = cols * TILE_SIZE;
    canvas.height = rows * TILE_SIZE;
    lienzo = canvas.getContext('2d', { willReadFrequently: true });
    if (!lienzo) return null;
  }
  const mapa = [...Array.from({ length: rows }, () => [TileType.VOID]), [TileType.WALL]];
  renderRoofSky(lienzo, mapa, [{ type: ROOF_SKY_TYPE }], cols, 0, 0, 1, ahora, ambient);
  const { data, width } = lienzo.getImageData(0, 0, cols * TILE_SIZE, rows * TILE_SIZE);
  visto = { clave, panorama: { datos: data, ancho: width } };
  return visto.panorama;
}

const hechos = new WeakMap<SpriteData, Map<number, { clave: string; sprite: SpriteData }>>();

/** El monitor `cam` en este instante; se vuelve a dibujar pocas veces por segundo. */
export function monitorVivo(base: SpriteData, cam: number): SpriteData {
  const ambient = ambientFor(getDayNightMode(), new Date());
  const parado = quieto();
  const ahora = parado ? 0 : performance.now();
  const cuadro = parado ? 'quieto' : Math.floor((ahora * MONITOR_FPS) / 1000);
  const clave = `${cuadro}|${JSON.stringify(ambient)}`;
  let porCamara = hechos.get(base);
  if (!porCamara) hechos.set(base, (porCamara = new Map()));
  const hecho = porCamara.get(cam);
  if (hecho?.clave === clave) return hecho.sprite;
  const sprite = monitorSprite(
    base,
    mirarAzotea(clave, ahora, ambient),
    cam,
    parado ? null : ahora / 1000,
  );
  porCamara.set(cam, { clave, sprite });
  return sprite;
}
