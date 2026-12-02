import type { MandoQueViene } from '../../../core/src/messages.js';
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
  MANDO_UPCOMING_BOARD,
} from './constants.js';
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

/** The HQ floor follows "what's coming": its wall board shows the next days. Without it, as drawn. */
export function applyMandoFurniture(
  instances: FurnitureInstance[],
  qv: MandoQueViene | undefined,
): FurnitureInstance[] {
  if (!qv) return instances;
  return instances.map((f) => {
    if (baseType(f.type) !== MANDO_UPCOMING_BOARD) return f;
    const sprite = tableroSprite(f.sprite, qv);
    return sprite === f.sprite ? f : { ...f, sprite };
  });
}
