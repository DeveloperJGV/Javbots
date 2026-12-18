import {
  getAnimationFrames,
  getCatalogEntry,
  getOnStateType,
} from '../../../webview-ui/src/office/layout/furnitureCatalog.js';
import { findPath, isWalkable } from '../../../webview-ui/src/office/layout/tileMap.js';
import type {
  FurnitureInstance,
  OfficeLayout,
  PlacedFurniture,
  SpriteData,
  TileType,
} from '../../../webview-ui/src/office/types.js';
import { TILE_SIZE } from '../../../webview-ui/src/office/types.js';
import {
  type Botarga,
  crearBotarga,
  cuadroBotarga,
  escogerPista,
  type Losa,
  losaDe,
  pasoBotarga,
  piesDe,
  type Punto,
} from './botarga.js';
import {
  BOTARGA_PISTA_ALCANCE,
  FARMACIA_BOTARGA,
  FARMACIA_PELUCHES,
  PELUCHE_BRINCO_SEC,
} from './constants.js';

/**
 * La botarga y los peluches de la farmacia en la oficina. Su arte es opcional (una carpeta de assets externa): sin
 * él, el catálogo no conoce sus tipos, la pieza no se dibuja ni estorba y aquí no pasa nada.
 * - La botarga se dibuja en cada cuadro (como los personajes del HQ): la pieza colocada es su rincón y la mano del
 *   editor; la fija se quita de los muebles (`applyBotargaFurniture`).
 * - Los peluches van sobre el mostrador; con música dan un brinquito.
 */

const baseType = (type: string | undefined) => (type ?? '').split(':')[0];

/** La pieza de la botarga, guardada o en cualquiera de sus cuadros («on», si alguien la prendió en el editor). */
export function esBotarga(type: string | undefined): boolean {
  const t = baseType(type);
  return t === FARMACIA_BOTARGA || /^FARMACIA_BOTARGA_\d+$/.test(t);
}

/** Lo que botargaVivos necesita del piso que se ve. */
export interface MundoBotarga {
  bloqueadas: Set<string>;
  layout: Pick<OfficeLayout, 'cols' | 'furniture' | 'areaTiles'>;
}

interface Viva {
  b: Botarga;
  antes: number;
}

/** Cada botarga colocada, por su uid (sobrevive a que se rehaga el plano; se olvida si la quitan). */
const vivas = new Map<string, Viva>();

/** Para pruebas: olvida todas. */
export function olvidarBotargas(): void {
  vivas.clear();
}

/** Las losetas que bloquea la pieza misma (sin sus filas de fondo). */
function losasPropias(p: PlacedFurniture, fw: number, fh: number, fondo: number): string[] {
  const out: string[] = [];
  for (let dr = fondo; dr < fh; dr++)
    for (let dc = 0; dc < fw; dc++) out.push(`${p.col + dc},${p.row + dr}`);
  return out;
}

/** Sus cuadros: los del estado «on» de la pieza, en el orden del arte. */
function cuadros(): SpriteData[] {
  const ids = getAnimationFrames(getOnStateType(FARMACIA_BOTARGA)) ?? [];
  return ids.map((id) => getCatalogEntry(id)?.sprite).filter((s): s is SpriteData => !!s);
}

/** Las botargas del piso que se ve, en este instante (nada si no hay pieza o falta su arte). */
export function botargaVivos(
  t: number,
  mapa: TileType[][] | undefined,
  mundo: MundoBotarga,
  musica: boolean,
): FurnitureInstance[] {
  const entry = getCatalogEntry(FARMACIA_BOTARGA);
  const piezas = mundo.layout.furniture.filter((f) => esBotarga(f.type));
  for (const uid of [...vivas.keys()]) if (!piezas.some((p) => p.uid === uid)) vivas.delete(uid);
  if (!entry || !mapa || piezas.length === 0) return [];

  const base = entry.sprite;
  const w = base[0]?.length ?? 0;
  const h = base.length;
  const frames = cuadros();
  const { cols, areaTiles } = mundo.layout;
  const areaDe = (c: number, r: number) => areaTiles?.[r * cols + c] ?? null;
  const out: FurnitureInstance[] = [];

  for (const pieza of piezas) {
    const casa: Punto = { x: pieza.col * TILE_SIZE + w / 2, y: pieza.row * TILE_SIZE + h };
    const casaLosa = losaDe(casa, TILE_SIZE);
    // Para caminar, su propia pieza no le estorba
    const propias = new Set(
      losasPropias(pieza, entry.footprintW, entry.footprintH, entry.backgroundTiles ?? 0),
    );
    // (se arma solo cuando hace falta una ruta: casi nunca)
    let sinPropias: Set<string> | null = null;
    const bloqueadas = () =>
      (sinPropias ??= new Set([...mundo.bloqueadas].filter((k) => !propias.has(k))));
    const area = areaDe(casaLosa.col, casaLosa.row);
    const libre = (c: number, r: number) =>
      isWalkable(c, r, mapa, bloqueadas()) && (area === null || areaDe(c, r) === area);
    const ruta = (desde: Punto, a: Losa | null): Punto[] => {
      if (!a) return [];
      const d = losaDe(desde, TILE_SIZE);
      return findPath(d.col, d.row, a.col, a.row, mapa, bloqueadas()).map((l) =>
        piesDe(l, TILE_SIZE),
      );
    };

    let viva = vivas.get(pieza.uid);
    if (!viva) {
      viva = { b: crearBotarga(casa, t), antes: t };
      vivas.set(pieza.uid, viva);
    }
    const dt = Math.max(0, t - viva.antes);
    viva.antes = t;
    pasoBotarga(viva.b, {
      t,
      dt,
      musica,
      casa,
      rutaPista: (desde) => ruta(desde, escogerPista(casaLosa, libre, BOTARGA_PISTA_ALCANCE)),
      rutaCasa: (desde) => [...ruta(desde, casaLosa), casa],
    });

    const i = cuadroBotarga(viva.b, t);
    const sprite = i === null ? base : (frames[i] ?? base);
    const { x, y } = viva.b.pies;
    out.push({
      sprite,
      x: Math.round(x - w / 2),
      y: Math.round(y - h),
      zY: y,
      type: FARMACIA_BOTARGA,
      castsShadow: true,
    });
  }
  return out;
}

/**
 * Los muebles fijos con la botarga y los peluches resueltos: la botarga fija sale (la dibuja botargaVivos) y los
 * peluches se centran en su loseta (su arte es un poco más ancho) y, con música, brincan un pixel por turnos.
 */
export function applyBotargaFurniture(
  instances: FurnitureInstance[],
  timeSec: number,
  musica: boolean,
): FurnitureInstance[] {
  const out: FurnitureInstance[] = [];
  for (const f of instances) {
    if (esBotarga(f.type)) continue;
    const n = FARMACIA_PELUCHES.indexOf(baseType(f.type) as (typeof FARMACIA_PELUCHES)[number]);
    if (n < 0) {
      out.push(f);
      continue;
    }
    const ancho = f.sprite[0]?.length ?? TILE_SIZE;
    const brinca = musica && (Math.floor(timeSec / PELUCHE_BRINCO_SEC) + n) % 2 === 0;
    out.push({ ...f, x: f.x - Math.floor((ancho - TILE_SIZE) / 2), y: f.y - (brinca ? 1 : 0) });
  }
  return out;
}
