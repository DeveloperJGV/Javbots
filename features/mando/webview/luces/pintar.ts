import type { FurnitureInstance, TileType } from '../../../../webview-ui/src/office/types.js';
import { LUCES_FPS } from '../constants.js';
import type { Animo } from './animo.js';
import { type EscenaLuces, escenaLuces } from './fuentes.js';
import { type PlanoLuces, planoLuces } from './plano.js';
import { luzCpu } from './respaldo.js';
import { crearLuzGpu, type LuzGpu, type LuzPareja } from './shader.js';

/**
 * La luz del HQ sobre la escena ya dibujada. Toma el lugar de la luz de día y noche de la oficina solo en el piso que
 * tiene el Puente: el HQ es un sótano y se alumbra solo, igual a cualquier hora.
 */

interface Cuarto {
  o: { x: number; y: number };
  animo: Animo;
  abierto: boolean;
  alerta: string;
}
let cuarto: Cuarto | null = null;

/** El cuarto que se ve en este cuadro (null: el piso no tiene el Puente y la oficina se alumbra como siempre). */
export function ponerLuces(c: Cuarto | null): void {
  cuarto = c;
}

let planoDe: { mapa: TileType[][]; x: number; y: number; plano: PlanoLuces } | null = null;
export function planoEnCache(mapa: TileType[][], o: { x: number; y: number }): PlanoLuces {
  if (planoDe?.mapa !== mapa || planoDe.x !== o.x || planoDe.y !== o.y)
    planoDe = { mapa, x: o.x, y: o.y, plano: planoLuces(mapa, o) };
  return planoDe.plano;
}

let gpu: LuzGpu | null | undefined;
let hecho: { ms: number; plano: PlanoLuces; lienzo: HTMLCanvasElement } | null = null;
let quieto: { clave: string; plano: PlanoLuces; lienzo: HTMLCanvasElement } | null = null;

/** Lo que hace falta para alumbrar un piso: el HQ arma la suya aquí y la azotea en features/jardin. */
export interface PisoConLuz {
  plano: PlanoLuces;
  /** La luz pareja; sin ella, la del HQ. */
  base?: LuzPareja;
  /** Las luces de este instante. */
  escena: () => EscenaLuces;
  /** Sin tarjeta de video: las luces quietas, y la clave que dice cuándo hay que volver a calcularlas. */
  quieta: () => EscenaLuces;
  clave: string;
}

/** Sin tarjeta de video: una luz fija por estado del cuarto. */
function fija({ plano, base, quieta, clave }: PisoConLuz): HTMLCanvasElement {
  if (quieto?.clave !== clave || quieto.plano !== plano) {
    const lienzo = document.createElement('canvas');
    lienzo.width = plano.ancho;
    lienzo.height = plano.alto * 2;
    lienzo
      .getContext('2d')!
      .putImageData(
        new ImageData(luzCpu(plano, quieta(), base), plano.ancho, plano.alto * 2),
        0,
        0,
      );
    quieto = { clave, plano, lienzo };
  }
  return quieto.lienzo;
}

/** Pone la luz de un piso sobre la escena ya dibujada: primero lo que multiplica y luego el resplandor. */
export function pintarPiso(
  ctx: CanvasRenderingContext2D,
  piso: PisoConLuz,
  offsetX: number,
  offsetY: number,
  zoom: number,
): void {
  const { plano } = piso;
  gpu ??= gpu === null ? null : crearLuzGpu();
  let lienzo: HTMLCanvasElement | null = null;
  if (gpu) {
    const ahora = performance.now();
    if (hecho && hecho.plano === plano && ahora - hecho.ms < 1000 / LUCES_FPS)
      lienzo = hecho.lienzo;
    else {
      lienzo = gpu.dibujar(plano, piso.escena(), piso.base);
      hecho = lienzo ? { ms: ahora, plano, lienzo } : null;
    }
  }
  lienzo ??= fija(piso);
  const { ancho, alto, origenY } = plano;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (const [modo, fila] of [
    ['multiply', 0],
    ['lighter', alto],
  ] as const) {
    ctx.globalCompositeOperation = modo;
    ctx.drawImage(
      lienzo,
      0,
      fila,
      ancho,
      alto,
      offsetX,
      offsetY + origenY * zoom,
      ancho * zoom,
      alto * zoom,
    );
  }
  ctx.restore();
}

/** Pinta la luz del HQ. Devuelve false si el piso no es el HQ: entonces va la de la oficina. */
export function pintarLuces(
  ctx: CanvasRenderingContext2D,
  muebles: readonly FurnitureInstance[],
  mapa: TileType[][],
  offsetX: number,
  offsetY: number,
  zoom: number,
): boolean {
  const c = cuarto;
  if (!c) return false;
  const plano = planoEnCache(mapa, c.o);
  const piso: PisoConLuz = {
    plano,
    clave: `${c.alerta}|${c.abierto}`,
    escena: () => escenaLuces(plano, c.o, muebles, c.animo, c.abierto),
    quieta: () =>
      escenaLuces(
        plano,
        c.o,
        muebles,
        {
          ...c.animo,
          trabajo: 0,
          musica: 0,
          latido: 0.6,
          onda: 0,
          t: 0,
          marcha: 0,
          alerta: c.alerta === 'no' ? 0 : 1,
        },
        c.abierto,
      ),
  };
  pintarPiso(ctx, piso, offsetX, offsetY, zoom);
  return true;
}
