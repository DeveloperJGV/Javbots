import type { MandoProyectos, MandoQueViene } from '../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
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
  MANDO_CLOCK,
  MANDO_GUIDE,
  MANDO_PLAN_TABLE,
  MANDO_UPCOMING_BOARD,
  PLAN_GRID,
  PLAN_PIN,
  PLAN_PIN_HEAD,
  PLAN_PIN_SPOTS,
  PLAN_SAMPLE_PIN,
} from './constants.js';
import { relojSprite } from './personajes/reloj.js';
import { anclarGuia } from './personajes/vivo.js';
import { columnasTablero } from './queVieneTexto.js';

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

/**
 * The HQ floor follows its parts: the wall board shows the next days, the plan table a pin per project with pending
 * items. A part that hasn't been read yet stays as drawn. The guide's piece only marks where the guide stands: the
 * guide and its helpers are drawn live, every frame (personajes/vivo.ts); on its floor the wall clock is a dot matrix.
 */
export function applyMandoFurniture(
  instances: FurnitureInstance[],
  qv: MandoQueViene | undefined,
  proyectos?: MandoProyectos,
  opts: { ahora?: Date; abierto?: boolean } = {},
): FurnitureInstance[] {
  const guia = instances.find((f) => baseType(f.type) === MANDO_GUIDE);
  anclarGuia(guia ? { x: guia.x, y: guia.y, zY: guia.zY } : null);
  if (!guia && !qv && !proyectos) return instances;
  const out: FurnitureInstance[] = [];
  for (const f of instances) {
    const base = baseType(f.type);
    if (base === MANDO_GUIDE) continue;
    let sprite = f.sprite;
    if (qv && base === MANDO_UPCOMING_BOARD) sprite = tableroSprite(f.sprite, qv);
    else if (proyectos?.estado === 'ok' && base === MANDO_PLAN_TABLE)
      sprite = mesaSprite(f.sprite, proyectosConPendientes(proyectos));
    else if (guia && base === MANDO_CLOCK)
      sprite = relojSprite(opts.ahora ?? new Date(), { abierto: opts.abierto });
    out.push(sprite === f.sprite ? f : { ...f, sprite });
  }
  return out;
}
