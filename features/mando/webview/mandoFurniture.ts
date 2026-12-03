import type { MandoProyectos, MandoQueViene, MandoTaller } from '../../../core/src/messages.js';
import { TILE_SIZE } from '../../../webview-ui/src/constants.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import { repartirMuebles } from '../core/taller.js';
import {
  BOARD_AREA_H,
  BOARD_AREA_Y,
  BOARD_COL_STEP,
  BOARD_COL_W,
  BOARD_COL_X,
  BOARD_DAYS,
  BOARD_PILL_H,
  BOARD_PILL_STEP,
  BOARD_PILL_Y,
  BOARD_PILLS,
  BOARD_SCREEN,
  BOARD_TODAY_LINE,
  MANDO_BRIDGE,
  MANDO_CLOCK,
  MANDO_GUIDE,
  MANDO_PLAN_TABLE,
  MANDO_SHELF,
  MANDO_SHOP_BENCH,
  MANDO_SHOP_SHELF,
  MANDO_SPACE_WINDOW,
  MANDO_UPCOMING_BOARD,
  MANDO_WORKBENCH,
  PLAN_GRID,
  PLAN_PIN,
  PLAN_PIN_HEAD,
  PLAN_PIN_SPOTS,
  PLAN_SAMPLE_PIN,
  TALLER_BENCH_SLOTS,
  TALLER_SHELF_SLOTS,
} from './constants.js';
import { relojSprite } from './personajes/reloj.js';
import { anclarGuia, anclarPuente } from './personajes/vivo.js';
import { aparatoEnPuente, BANCO_CAJA, ESTANTE_CAJA } from './puente/capa.js';
import { columnasTablero } from './queVieneTexto.js';
import { iconoSprite } from './tallerArte.js';
import { ICONO_LADO } from './tallerIconos.js';
import { type CieloVentana, ventanaSprite } from './ventanaEspacio.js';

const baseType = (type: string | undefined) => (type ?? '').split(':')[0];

const boardCache = new WeakMap<SpriteData, { key: string; sprite: SpriteData }>();

/**
 * The wall board of "what's coming": today and the next four days, a pill per thing in the color of where it comes
 * from (the date jar's are plain grey, like any other). The drawn sample pills are wiped first.
 */
export function tableroSprite(sprite: SpriteData, qv: MandoQueViene): SpriteData {
  const cols = columnasTablero(qv.renglones, qv.origenes, qv.hoy, BOARD_DAYS, BOARD_PILLS);
  const key = JSON.stringify(cols);
  const hit = boardCache.get(sprite);
  if (hit?.key === key) return hit.sprite;

  const out = sprite.map((row) => row.slice());
  const set = (x: number, y: number, color: string) => {
    if (out[y]?.[x] !== undefined) out[y][x] = color;
  };
  cols.forEach((pildoras, d) => {
    const x0 = BOARD_COL_X + d * BOARD_COL_STEP;
    for (let y = BOARD_AREA_Y; y < BOARD_AREA_Y + BOARD_AREA_H; y++)
      for (let x = x0; x < x0 + BOARD_COL_W; x++) set(x, y, BOARD_SCREEN);
    pildoras.forEach(({ color, ancho }, i) => {
      const y0 = BOARD_PILL_Y + i * BOARD_PILL_STEP;
      for (let dy = 0; dy < BOARD_PILL_H; dy++)
        for (let dx = 0; dx < Math.min(ancho, BOARD_COL_W); dx++) set(x0 + dx, y0 + dy, color);
    });
  });
  // Today's line, over today's column
  for (let y = BOARD_AREA_Y; y < BOARD_AREA_Y + BOARD_AREA_H; y++)
    set(BOARD_COL_X, y, BOARD_TODAY_LINE);
  boardCache.set(sprite, { key, sprite: out });
  return out;
}

const tableCache = new WeakMap<SpriteData, { pins: number; sprite: SpriteData }>();

/** How many projects have pending items (each one is a pin on the plan table). */
export const proyectosConPendientes = (p: MandoProyectos | undefined): number =>
  p?.proyectos.filter((x) => x.total > 0).length ?? 0;

/** The plan table: a pin on its blueprint per project with pending items (as many as fit); none, a bare one. */
export function mesaSprite(sprite: SpriteData, pins: number): SpriteData {
  const n = Math.max(0, Math.min(pins, PLAN_PIN_SPOTS.length));
  const hit = tableCache.get(sprite);
  if (hit?.pins === n) return hit.sprite;
  const out = sprite.map((row) => row.slice());
  const set = (x: number, y: number, color: string) => {
    if (out[y]?.[x] !== undefined) out[y][x] = color;
  };
  set(PLAN_SAMPLE_PIN[0], PLAN_SAMPLE_PIN[1], PLAN_GRID);
  for (const [x, y] of PLAN_PIN_SPOTS.slice(0, n)) {
    set(x, y, PLAN_PIN);
    set(x, y - 1, PLAN_PIN_HEAD);
  }
  tableCache.set(sprite, { pins: n, sprite: out });
  return out;
}

/** The workshop's devices on its bench and shelf, as many as fit (core/taller.ts, repartirMuebles). */
export function muebleDelTaller(taller: MandoTaller): { banco: string[]; estante: string[] } {
  return repartirMuebles(taller.aparatos, TALLER_BENCH_SLOTS.length, TALLER_SHELF_SLOTS.length);
}

const slotsDe = (base: string): readonly (readonly [number, number])[] | undefined =>
  base === MANDO_WORKBENCH
    ? TALLER_BENCH_SLOTS
    : base === MANDO_SHELF
      ? TALLER_SHELF_SLOTS
      : undefined;

const shelfCache = new WeakMap<SpriteData, { key: string; sprite: SpriteData }>();

/** A bench or shelf with the drawings of the devices it holds (their kinds, in its slots' order). */
export function tallerSprite(
  sprite: SpriteData,
  base: string,
  tipos: readonly string[],
): SpriteData {
  const slots = slotsDe(base) ?? [];
  const key = tipos.join(',');
  const hit = shelfCache.get(sprite);
  if (hit?.key === key) return hit.sprite;
  const out = sprite.map((row) => row.slice());
  tipos.slice(0, slots.length).forEach((tipo, i) => {
    const [x0, y0] = slots[i];
    iconoSprite(tipo).forEach((fila, y) =>
      fila.forEach((color, x) => {
        if (color && out[y0 + y]?.[x0 + x] !== undefined) out[y0 + y][x0 + x] = color;
      }),
    );
  });
  shelfCache.set(sprite, { key, sprite: out });
  return out;
}

/**
 * The device standing at a pixel of a bench or shelf (the piece's own pixels, from its top-left), or null: what a
 * click in the room opens.
 */
export function aparatoEn(
  type: string | undefined,
  px: number,
  py: number,
  taller: MandoTaller | undefined,
): string | null {
  const base = baseType(type);
  if (base === MANDO_SHOP_SHELF || base === MANDO_SHOP_BENCH) {
    // The bridge's workshop: the piece's pixel back to the mock-up's layer (its box starts there)
    const caja = base === MANDO_SHOP_SHELF ? ESTANTE_CAJA : BANCO_CAJA;
    return aparatoEnPuente(base, px + caja.x, py + caja.y, taller);
  }
  const slots = slotsDe(base);
  if (!slots || !taller) return null;
  const { banco, estante } = muebleDelTaller(taller);
  const ids = base === MANDO_WORKBENCH ? banco : estante;
  const i = slots.findIndex(
    ([x, y]) => px >= x && px < x + ICONO_LADO && py >= y && py < y + ICONO_LADO,
  );
  return i >= 0 && i < ids.length ? ids[i] : null;
}

/**
 * The HQ floor follows its parts: the wall board shows the next days, the plan table a pin per project with pending
 * items, the workshop's bench and shelf its devices. A part that hasn't been read yet stays as drawn. The guide's piece
 * only marks where the guide stands: the guide and its helpers are drawn live, every frame (personajes/vivo.ts); on its
 * floor the wall clock is a dot matrix. The bridge's windows show the sky outside (`cielo`, the office's day and night)
 * with its stars drifting as `t` (seconds) goes by.
 */
export function applyMandoFurniture(
  instances: FurnitureInstance[],
  qv: MandoQueViene | undefined,
  proyectos?: MandoProyectos,
  taller?: MandoTaller,
  opts: { ahora?: Date; abierto?: boolean; t?: number; cielo?: CieloVentana } = {},
): FurnitureInstance[] {
  const guia = instances.find((f) => baseType(f.type) === MANDO_GUIDE);
  anclarGuia(guia ? { x: guia.x, y: guia.y, zY: guia.zY } : null);
  // The bridge's marker only says where the mock-up's layer starts (personajes/vivo.ts draws it)
  const marca = instances.find((f) => baseType(f.type) === MANDO_BRIDGE);
  anclarPuente(marca ? { x: marca.x, y: marca.y } : null);
  if (marca) instances = instances.filter((f) => f !== marca);
  const ventanas = instances.some((f) => baseType(f.type) === MANDO_SPACE_WINDOW);
  if (!guia && !ventanas && !qv && !proyectos && !taller) return instances;
  const puestos = taller ? muebleDelTaller(taller) : undefined;
  const tipoDe = new Map(taller?.aparatos.map((a) => [a.id, a.tipo]) ?? []);
  const out: FurnitureInstance[] = [];
  for (const f of instances) {
    const base = baseType(f.type);
    if (base === MANDO_GUIDE) continue;
    let sprite = f.sprite;
    if (qv && base === MANDO_UPCOMING_BOARD) sprite = tableroSprite(f.sprite, qv);
    else if (proyectos?.estado === 'ok' && base === MANDO_PLAN_TABLE)
      sprite = mesaSprite(f.sprite, proyectosConPendientes(proyectos));
    else if (puestos && (base === MANDO_WORKBENCH || base === MANDO_SHELF)) {
      const ids = base === MANDO_WORKBENCH ? puestos.banco : puestos.estante;
      sprite = tallerSprite(
        f.sprite,
        base,
        ids.map((id) => tipoDe.get(id) ?? 'otro'),
      );
    } else if (guia && base === MANDO_CLOCK)
      sprite = relojSprite(opts.ahora ?? new Date(), { abierto: opts.abierto });
    else if (base === MANDO_SPACE_WINDOW)
      sprite = ventanaSprite(
        f.sprite,
        opts.t ?? 0,
        opts.cielo ?? 'day',
        Math.round(f.x / TILE_SIZE),
      );
    out.push(sprite === f.sprite ? f : { ...f, sprite });
  }
  return out;
}
