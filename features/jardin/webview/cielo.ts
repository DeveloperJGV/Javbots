import {
  type Ambient,
  ambientFor,
  hexToRgb,
  type Rgb,
} from '../../../webview-ui/src/office/effects/dayNight.js';
import { getDayNightMode } from '../../../webview-ui/src/office/effects/effectsSettings.js';
import type { FurnitureInstance } from '../../../webview-ui/src/office/types.js';
import { TILE_SIZE, TileType } from '../../../webview-ui/src/office/types.js';
import { HUMO_TELESCOPIO } from '../../humo/webview/constants.js';
import { constelacionDelCielo } from '../../humo/webview/constelacion.js';
import { seeded } from './ambiente/azar.js';
import { fondoNoche, haloAntena, nubesNoche } from './ambiente/cieloNoche.js';
import {
  ROOF_SKY_TYPE,
  SHOOTING_STAR_FIRST_MAX_SEC,
  SHOOTING_STAR_FIRST_MIN_SEC,
  SHOOTING_STAR_FROM_NIGHT,
  SHOOTING_STAR_MAX_WAIT_SEC,
  SHOOTING_STAR_MIN_WAIT_SEC,
  SHOOTING_STAR_SEC,
  SHOOTING_STAR_SOON_SEC,
  SHOOTING_STAR_SPEED_PX,
  SHOOTING_STAR_TAIL_PX,
  SKY_ANTENNA_DAY,
  SKY_ANTENNA_LIGHT,
  SKY_ANTENNA_NIGHT,
  SKY_BUILDING_DAY,
  SKY_BUILDING_NIGHT,
  SKY_CLOUD,
  SKY_CLOUD_SPEED_PX,
  SKY_DAY_BOTTOM,
  SKY_DAY_TOP,
  SKY_MOON,
  SKY_NIGHT_BOTTOM,
  SKY_NIGHT_TOP,
  SKY_STAR,
  SKY_STARS_FROM_NIGHT,
  SKY_STARS_PER_100PX,
  SKY_TWINKLE_MAX_SEC,
  SKY_TWINKLE_MIN_SEC,
  SKY_WINDOW_DAY,
  SKY_WINDOW_NIGHT,
  skyCss,
} from './constants.js';

/**
 * The roof's sky («Humo y Estrellas»): drawn behind the parapet, in the empty rows above it, before the tiles. By day a
 * blue sky with slow clouds; at night stars that breathe slowly, a crescent moon, lit windows in the buildings behind,
 * the antenna's red light and, now and then, a shooting star. It follows the office's day and night (the ambient
 * `lights`: 0 by day, 1 at night). The lighting leaves empty tiles untouched, so the sky keeps its own colors.
 */

/** Rows of sky: the empty rows above the first row that has a wall (the parapet). 0 = no room for a sky. */
export function skyRowsOf(tileMap: ReadonlyArray<ReadonlyArray<number>>): number {
  for (let r = 0; r < tileMap.length; r++) {
    const row = tileMap[r];
    if (row.some((t) => t === TileType.WALL)) return r;
    if (row.some((t) => t !== TileType.VOID)) return 0;
  }
  return 0;
}

/** Whether this floor has the roof's sky: its water tank says it's a roof. */
export function hasRoofSky(furniture: ReadonlyArray<Pick<FurnitureInstance, 'type'>>): boolean {
  return furniture.some((f) => f.type === ROOF_SKY_TYPE);
}

export { seeded };

export interface Star {
  x: number;
  y: number;
  /** 0 dim, 1 bright, 2 bright with a little cross. */
  kind: 0 | 1 | 2;
  /** Seconds per breath (bright ones only) and its phase. */
  period: number;
  phase: number;
}

export interface Building {
  x: number;
  w: number;
  /** Height above the bottom of the sky. */
  h: number;
  /** Lit windows at night: [x, y] from the building's top-left, 2×2 each. */
  lit: Array<[number, number]>;
  windows: Array<[number, number]>;
}

export interface SkyScene {
  width: number;
  height: number;
  stars: Star[];
  buildings: Building[];
  antennaX: number;
  moon: { x: number; y: number };
}

/** The fixed parts of a sky this size (always the same for the same size). */
export function skyScene(width: number, height: number): SkyScene {
  const rnd = seeded(width * 131 + height);
  const buildings: Building[] = [];
  for (let x = 0; x < width;) {
    const w = 10 + Math.floor(rnd() * 18);
    const h = Math.round(height * (0.3 + rnd() * 0.42));
    const windows: Array<[number, number]> = [];
    const lit: Array<[number, number]> = [];
    for (let wy = 4; wy < h - 4; wy += 5)
      for (let wx = 3; wx < w - 3; wx += 4) {
        windows.push([wx, wy]);
        if (rnd() < 0.3) lit.push([wx, wy]);
      }
    buildings.push({ x, w, h, windows, lit });
    x += w + Math.floor(rnd() * 5);
  }
  const stars: Star[] = [];
  const count = Math.round((width / 100) * SKY_STARS_PER_100PX);
  for (let i = 0; i < count; i++) {
    const roll = rnd();
    stars.push({
      x: Math.floor(rnd() * width),
      y: Math.floor(rnd() * height * 0.62),
      kind: roll < 0.06 ? 2 : roll < 0.3 ? 1 : 0,
      period: SKY_TWINKLE_MIN_SEC + rnd() * (SKY_TWINKLE_MAX_SEC - SKY_TWINKLE_MIN_SEC),
      phase: rnd() * Math.PI * 2,
    });
  }
  return {
    width,
    height,
    stars,
    buildings,
    antennaX: Math.min(width - 8, 5 * TILE_SIZE),
    moon: { x: Math.max(10, width - 4 * TILE_SIZE), y: 9 },
  };
}

export interface ShootingStar {
  start: number;
  x: number;
  y: number;
}

let fugazPedida = false;
/** Una estrella fugaz en cuanto sea de noche en la azotea (features/humo: llegó algo de 5 estrellas). */
export const pedirFugaz = (): void => {
  fugazPedida = true;
};

/** When the next shooting star falls, and the one falling now. Kept between frames. */
export class ShootingStars {
  private nextAt: number | null = null;
  current: ShootingStar | null = null;
  private readonly rnd: () => number;
  constructor(rnd: () => number = Math.random) {
    this.rnd = rnd;
  }

  /** One more falls in a moment, with time to look up. */
  soon(now: number): void {
    this.nextAt = now + SHOOTING_STAR_SOON_SEC * 1000;
  }

  private wait(min: number, max: number): number {
    return (min + this.rnd() * (max - min)) * 1000;
  }

  /** Advance to `now` (ms). Only falls when it's dark enough; by day the wait starts over at dusk. */
  update(now: number, night: number, width: number, height: number): ShootingStar | null {
    if (this.current && now - this.current.start > SHOOTING_STAR_SEC * 1000) this.current = null;
    if (night < SHOOTING_STAR_FROM_NIGHT) {
      this.nextAt = null;
      return this.current;
    }
    this.nextAt ??= now + this.wait(SHOOTING_STAR_FIRST_MIN_SEC, SHOOTING_STAR_FIRST_MAX_SEC);
    if (!this.current && now >= this.nextAt) {
      this.current = {
        start: now,
        x: width * (0.3 + this.rnd() * 0.65),
        y: 2 + this.rnd() * height * 0.3,
      };
      this.nextAt = now + this.wait(SHOOTING_STAR_MIN_WAIT_SEC, SHOOTING_STAR_MAX_WAIT_SEC);
    }
    return this.current;
  }
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}
const css = skyCss;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const C = {
  dayTop: hexToRgb(SKY_DAY_TOP),
  dayBottom: hexToRgb(SKY_DAY_BOTTOM),
  nightTop: hexToRgb(SKY_NIGHT_TOP),
  nightBottom: hexToRgb(SKY_NIGHT_BOTTOM),
  star: hexToRgb(SKY_STAR),
  moon: hexToRgb(SKY_MOON),
  cloud: hexToRgb(SKY_CLOUD),
  bDay: hexToRgb(SKY_BUILDING_DAY),
  bNight: hexToRgb(SKY_BUILDING_NIGHT),
  wDay: hexToRgb(SKY_WINDOW_DAY),
  wNight: hexToRgb(SKY_WINDOW_NIGHT),
  aDay: hexToRgb(SKY_ANTENNA_DAY),
  aNight: hexToRgb(SKY_ANTENNA_NIGHT),
  aLight: hexToRgb(SKY_ANTENNA_LIGHT),
};

/** Sky gradient colors for an ambient: day blue → night navy, with the dusk/dawn tint low on the horizon. */
export function skyColors(ambient: Ambient): { top: Rgb; bottom: Rgb } {
  const night = clamp01(ambient.lights);
  const top = mixRgb(C.dayTop, C.nightTop, night);
  let bottom = mixRgb(C.dayBottom, C.nightBottom, night);
  if (night < 1 && ambient.alpha > 0)
    bottom = mixRgb(bottom, ambient.color, clamp01(ambient.alpha * (1 - night) * 2));
  return { top, bottom };
}

let sceneCache: SkyScene | null = null;
const shooting = new ShootingStars();

/** Draws the sky, in world px scaled by `zoom`, over the map's empty rows above the parapet. */
export function renderRoofSky(
  ctx: CanvasRenderingContext2D,
  tileMap: ReadonlyArray<ReadonlyArray<number>>,
  furniture: ReadonlyArray<Pick<FurnitureInstance, 'type'>>,
  cols: number,
  offsetX: number,
  offsetY: number,
  zoom: number,
  now: number = performance.now(),
  ambient: Ambient = ambientFor(getDayNightMode(), new Date()),
): void {
  if (!hasRoofSky(furniture)) return;
  const rows = skyRowsOf(tileMap);
  if (rows <= 0) return;
  const width = cols * TILE_SIZE;
  const height = rows * TILE_SIZE;
  if (!sceneCache || sceneCache.width !== width || sceneCache.height !== height)
    sceneCache = skyScene(width, height);
  const scene = sceneCache;
  const night = clamp01(ambient.lights);
  // El telescopio enseña la constelación del mes (features/humo); sin él o sin registros, van las de siempre
  const conTelescopio = furniture.some((f) => f.type?.split(':')[0] === HUMO_TELESCOPIO);
  const px = (x: number, y: number, w: number, h: number) =>
    ctx.fillRect(
      offsetX + Math.round(x) * zoom,
      offsetY + Math.round(y) * zoom,
      w * zoom,
      h * zoom,
    );

  ctx.save();
  ctx.beginPath();
  ctx.rect(offsetX, offsetY, width * zoom, height * zoom);
  ctx.clip();
  // Gradient, in 2 px bands
  const { top, bottom } = skyColors(ambient);
  for (let y = 0; y < height; y += 2) {
    ctx.fillStyle = css(mixRgb(top, bottom, y / height));
    px(0, y, width, 2);
  }
  const t = now / 1000;
  // Stars and the moon, fading in at dusk
  const starAlpha = clamp01((night - SKY_STARS_FROM_NIGHT) / (1 - SKY_STARS_FROM_NIGHT));
  if (starAlpha > 0) {
    const at = { x: offsetX, y: offsetY, zoom };
    fondoNoche(
      ctx,
      px,
      at,
      width,
      height,
      scene.moon,
      t,
      starAlpha,
      conTelescopio ? constelacionDelCielo() : null,
    );
    for (const s of scene.stars) {
      const breath =
        s.kind === 0 ? 0.5 : 0.75 + 0.25 * Math.sin((t / s.period) * Math.PI * 2 + s.phase);
      ctx.fillStyle = css(C.star, starAlpha * breath);
      px(s.x, s.y, 1, 1);
      if (s.kind === 2) {
        ctx.fillStyle = css(C.star, starAlpha * breath * 0.45);
        px(s.x - 1, s.y, 1, 1);
        px(s.x + 1, s.y, 1, 1);
        px(s.x, s.y - 1, 1, 1);
        px(s.x, s.y + 1, 1, 1);
      }
    }
    // Crescent: a disc minus a shifted disc
    ctx.fillStyle = css(C.moon, starAlpha);
    const { x: mx, y: my } = scene.moon;
    for (let dy = -6; dy <= 6; dy++)
      for (let dx = -6; dx <= 6; dx++) {
        const inMoon = dx * dx + dy * dy <= 36;
        const inShadow = (dx - 3) * (dx - 3) + (dy + 2) * (dy + 2) <= 30;
        if (inMoon && !inShadow) px(mx + dx, my + dy, 1, 1);
      }
  }
  if (starAlpha > 0) nubesNoche(ctx, px, width, t, starAlpha);
  // Clouds by day, drifting slowly
  if (night < 0.9) {
    ctx.fillStyle = css(C.cloud, 0.85 * (1 - night));
    const span = width + 40;
    for (let i = 0; i < 3; i++) {
      const cx = (((i * span) / 3 + t * SKY_CLOUD_SPEED_PX * (1 + i * 0.3)) % span) - 20;
      const cy = 6 + i * 7;
      px(cx, cy, 14, 3);
      px(cx + 3, cy - 2, 7, 2);
      px(cx + 2, cy + 3, 10, 1);
    }
  }
  // Shooting star, now and then at night (and when the log got a 5-star record: only where the telescope is)
  if (fugazPedida && conTelescopio && night >= SHOOTING_STAR_FROM_NIGHT) {
    fugazPedida = false;
    shooting.soon(now);
  }
  const star = shooting.update(now, night, width, height);
  if (star) {
    const k = (now - star.start) / 1000;
    const fade = 1 - k / SHOOTING_STAR_SEC;
    const hx = star.x - k * SHOOTING_STAR_SPEED_PX;
    const hy = star.y + k * SHOOTING_STAR_SPEED_PX * 0.45;
    for (let i = 0; i < SHOOTING_STAR_TAIL_PX; i++) {
      ctx.fillStyle = css(C.star, fade * (1 - i / SHOOTING_STAR_TAIL_PX));
      px(hx + i, hy - i * 0.45, 1, 1);
    }
  }
  // Antenna on a roof behind, with a red light that glows softly at night
  const antenna = mixRgb(C.aDay, C.aNight, night);
  ctx.fillStyle = css(antenna);
  const ax = scene.antennaX;
  const aTop = 4;
  px(ax, aTop, 1, height - aTop);
  px(ax - 4, aTop + 8, 9, 1);
  px(ax - 3, aTop + 14, 7, 1);
  px(ax - 2, aTop + 20, 5, 1);
  if (night > 0) {
    const pulse = night * (0.6 + 0.4 * Math.sin(t * 1.3));
    haloAntena(ctx, px, ax, aTop - 1, pulse);
    ctx.fillStyle = css(C.aLight, pulse);
    px(ax, aTop - 1, 1, 1);
  }
  // City skyline, its windows lit at night
  const bColor = css(mixRgb(C.bDay, C.bNight, night));
  for (const b of scene.buildings) {
    const by = height - b.h;
    ctx.fillStyle = bColor;
    px(b.x, by, b.w, b.h);
    ctx.fillStyle = css(C.wDay, 0.5 * (1 - night));
    if (night < 1) for (const [wx, wy] of b.windows) px(b.x + wx, by + wy, 2, 2);
    if (night > 0) {
      ctx.fillStyle = css(C.wNight, night);
      for (const [wx, wy] of b.lit) px(b.x + wx, by + wy, 2, 2);
    }
  }
  ctx.restore();
}
