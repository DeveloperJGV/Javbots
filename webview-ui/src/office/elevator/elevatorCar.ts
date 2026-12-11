import {
  ELEVATOR_CABIN_FEET_PX,
  ELEVATOR_CABIN_FLOOR,
  ELEVATOR_CABIN_LIGHT,
  ELEVATOR_CABIN_RAIL,
  ELEVATOR_CABIN_SHADE,
  ELEVATOR_CABIN_SLOTS_PX,
  ELEVATOR_CABIN_WALL,
  ELEVATOR_DISPLAY,
  ELEVATOR_DOOR_SEC,
  ELEVATOR_DOORWAY,
  ELEVATOR_DWELL_SEC,
  ELEVATOR_FLOOR_SEC,
  ELEVATOR_LED_ARROW,
  ELEVATOR_LED_ON,
  OWNER_EXIT_TYPE_PREFIXES,
  TILE_SIZE,
} from '../../constants.js';
import { getCatalogEntry } from '../layout/furnitureCatalog.js';
import type { FurnitureInstance, OfficeLayout, SpriteData } from '../types.js';

/**
 * The elevator of a floor: the first piece of the layout whose type starts with ELEVATOR (wherever the layout puts
 * it). Its doors slide open and shut, the cabin behind them holds whoever rides, and the digital display over the
 * doors shows the floor the car is at, with an arrow while it moves. Who rides (the owner, the pets, the HQ helpers)
 * walks on their own; the car only opens, closes and travels:
 * - `hold(id)` asks for the doors open here (the car first comes to this floor); `release(id)` lets them close.
 * - `sendTo(path, then)`: once the doors are shut and nobody holds them, the car leaves along `path` (the buttons it
 *   passes, from here) and `then` runs when it got there.
 * - `comeFrom(path)`: the car is somewhere else (the floor a rider comes from); the next `hold` brings it along.
 * Without the piece there is no car and everyone comes and goes as before (a fade by the corner).
 */

interface Tile {
  col: number;
  row: number;
}

export interface ElevatorSpot {
  /** Top-left tile of the piece (its top rows may hang above the map). */
  col: number;
  row: number;
  w: number;
  h: number;
  type: string;
  sprite: SpriteData;
}

/** The elevator piece of a layout, or null. */
export function findElevator(layout: OfficeLayout): ElevatorSpot | null {
  for (const item of layout.furniture) {
    if (!OWNER_EXIT_TYPE_PREFIXES.some((p) => item.type.startsWith(p))) continue;
    const entry = getCatalogEntry(item.type);
    if (!entry) continue;
    return {
      col: item.col,
      row: item.row,
      w: entry.footprintW,
      h: entry.footprintH,
      type: item.type,
      sprite: entry.sprite,
    };
  }
  return null;
}

/** Where a rider stands inside the cabin (world px, feet): slot 0 in the middle, the next ones to the sides. */
export function cabinPoint(spot: ElevatorSpot, slot = 0): { x: number; y: number } {
  const dx = ELEVATOR_CABIN_SLOTS_PX[slot % ELEVATOR_CABIN_SLOTS_PX.length] ?? 0;
  return {
    x: spot.col * TILE_SIZE + (spot.w * TILE_SIZE) / 2 + dx,
    y: (spot.row + spot.h) * TILE_SIZE - ELEVATOR_CABIN_FEET_PX,
  };
}

/** The tile right in front of the doors (it may be a wall or blocked: callers look for the closest walkable one). */
export function frontOf(spot: ElevatorSpot): Tile {
  return { col: spot.col + Math.floor(spot.w / 2), row: spot.row + spot.h };
}

// ── Digital display: 3x5 LED glyphs ────────────────────────────────────────
const GLYPHS: Record<string, readonly string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  B: ['110', '101', '110', '101', '110'],
  H: ['101', '101', '111', '101', '101'],
  P: ['111', '101', '111', '100', '100'],
  Q: ['111', '101', '101', '111', '011'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
};
const ARROW_UP = ['010', '111', '000', '000', '000'];
const ARROW_DOWN = ['000', '000', '000', '111', '010'];

export type ElevatorArrow = 'up' | 'down' | null;

function paintGlyph(
  out: SpriteData,
  glyph: readonly string[],
  x: number,
  y: number,
  color: string,
): void {
  glyph.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '1' && out[y + j]?.[x + i] !== undefined) out[y + j][x + i] = color;
    }
  });
}

/** The display's text and arrow painted into a copy of the piece (the box itself is part of the art). */
function paintDisplay(out: SpriteData, text: string, arrow: ElevatorArrow): void {
  const d = ELEVATOR_DISPLAY;
  const glyphs = [...text.toUpperCase()].map((c) => GLYPHS[c]).filter((g) => g !== undefined);
  const innerX0 = d.x0 + 1;
  const innerW = d.x1 - d.x0 - 1;
  const y = d.y0 + 1;
  const textW = glyphs.length * 4 - 1;
  const arrowW = arrow ? 4 : 0;
  let x = innerX0 + Math.max(0, Math.floor((innerW - textW - arrowW) / 2));
  if (arrow) {
    paintGlyph(out, arrow === 'up' ? ARROW_UP : ARROW_DOWN, x, y, ELEVATOR_LED_ARROW);
    x += arrowW;
  }
  for (const g of glyphs) {
    paintGlyph(out, g, x, y, ELEVATOR_LED_ON);
    x += 4;
  }
}

/** The piece with its doors `shift` px open (each leaf slides into the frame) and the display lit. */
function frontSprite(
  base: SpriteData,
  shift: number,
  text: string,
  arrow: ElevatorArrow,
): SpriteData {
  const out = base.map((row) => [...row]);
  const d = ELEVATOR_DOORWAY;
  const mid = Math.floor((d.x0 + d.x1) / 2);
  for (let y = d.y0; y <= d.y1 && y < out.length; y++) {
    const row = base[y];
    for (let x = d.x0; x <= mid; x++) {
      const src = x + shift;
      out[y][x] = src <= mid ? row[src] : '';
    }
    for (let x = mid + 1; x <= d.x1; x++) {
      const src = x - shift;
      out[y][x] = src > mid ? row[src] : '';
    }
  }
  paintDisplay(out, text, arrow);
  return out;
}

/** The inside of the cabin, as big as the doorway: back wall, a rail, the floor and a ceiling light. */
function cabinSprite(): SpriteData {
  const d = ELEVATOR_DOORWAY;
  const w = d.x1 - d.x0 + 1;
  const h = d.y1 - d.y0 + 1;
  const out: SpriteData = [];
  for (let y = 0; y < h; y++) {
    const row: string[] = [];
    for (let x = 0; x < w; x++) {
      let c = ELEVATOR_CABIN_WALL;
      if (x === 0 || x === w - 1 || y === 0) c = ELEVATOR_CABIN_SHADE;
      if (y === Math.floor(h * 0.55) && x > 0 && x < w - 1) c = ELEVATOR_CABIN_RAIL;
      if (y >= h - 3) c = ELEVATOR_CABIN_FLOOR;
      if (y === 1 && x >= w / 2 - 3 && x < w / 2 + 3) c = ELEVATOR_CABIN_LIGHT;
      row.push(c);
    }
    out.push(row);
  }
  return out;
}

const CABIN = cabinSprite();
const frontCache = new Map<string, SpriteData>();

export class ElevatorCar {
  /** 0 shut … 1 open. */
  door = 0;
  /** The button the car is at (what the display shows). */
  at: string;
  arrow: ElevatorArrow = null;
  private holds = new Set<string>();
  private dwell = 0;
  /** The buttons still to pass, and what runs at the end. */
  private route: string[] = [];
  private routeSec = 0;
  private routeDone: (() => void) | null = null;
  /** A trip waiting for the doors to shut. */
  private pending: { path: string[]; then: () => void } | null = null;

  readonly spot: ElevatorSpot;
  /** This floor's button ('' until the page knows its building). */
  here: string;

  constructor(spot: ElevatorSpot, here: string) {
    this.spot = spot;
    this.here = here;
    this.at = here;
  }

  /** The page learned which floor it shows: a car standing here moves its display along. */
  setHere(button: string): void {
    if (button === this.here) return;
    if (this.at === this.here) this.at = button;
    this.here = button;
  }

  isOpen(): boolean {
    return this.door >= 1;
  }

  isShut(): boolean {
    return this.door <= 0;
  }

  /** Whether it is on its way somewhere. */
  moving(): boolean {
    return this.route.length > 0;
  }

  /** Someone needs the doors open here: the car comes (if away) and opens. */
  hold(id: string): void {
    if (this.departing) return;
    this.holds.add(id);
    this.dwell = 0;
    if (this.at !== this.here && !this.moving() && !this.pending) {
      this.travel(this.pathTo(this.here), () => {});
    }
  }

  release(id: string): void {
    if (!this.holds.delete(id)) return;
    if (this.holds.size === 0) this.dwell = ELEVATOR_DWELL_SEC;
  }

  holding(id: string): boolean {
    return this.holds.has(id);
  }

  /** The car is at another floor: `path` runs from there to here (what the display counts on the way). */
  comeFrom(path: string[]): void {
    if (this.moving() || this.holds.size > 0 || !this.isShut() || path.length === 0) return;
    this.at = path[0];
    this.travel(path, () => {});
  }

  /** Leaves along `path` (from here) once the doors are shut and nobody holds them; `then` runs at the end. */
  sendTo(path: string[], then: () => void): void {
    this.pending = { path, then };
  }

  /** The floor the page is about to show (its button), set when leaving. */
  destination: string | null = null;
  /** Gone for good: whoever comes to the doors now has missed it. */
  private departing = false;

  /**
   * The riders are aboard: the doors shut and the car sets off for `destination`; `then` runs one floor on (the
   * next page counts the rest), or as soon as the doors are shut without a destination.
   */
  depart(then: () => void): void {
    this.departing = true;
    this.dwell = 0;
    // Nobody else holds it up: a helper on its way in just missed it
    this.holds.clear();
    const path = this.destination ? buttonPath(this.buttons(), this.at, this.destination) : [];
    this.sendTo(path.slice(0, 2), then);
  }

  update(dt: number): void {
    if (this.moving()) {
      this.door = Math.max(0, this.door - dt / ELEVATOR_DOOR_SEC);
      if (this.door > 0) return;
      this.routeSec += dt;
      if (this.routeSec < ELEVATOR_FLOOR_SEC) return;
      this.routeSec = 0;
      this.at = this.route.shift() ?? this.at;
      if (this.route.length === 0) {
        this.arrow = null;
        const done = this.routeDone;
        this.routeDone = null;
        done?.();
      }
      return;
    }
    const wantOpen = this.holds.size > 0 && this.at === this.here;
    if (wantOpen) {
      this.door = Math.min(1, this.door + dt / ELEVATOR_DOOR_SEC);
      return;
    }
    if (this.dwell > 0) {
      this.dwell -= dt;
      return;
    }
    this.door = Math.max(0, this.door - dt / ELEVATOR_DOOR_SEC);
    if (this.door > 0) return;
    if (this.pending) {
      const { path, then } = this.pending;
      this.pending = null;
      this.travel(path, then);
    } else if (this.holds.size > 0 && this.at !== this.here) {
      this.travel(this.pathTo(this.here), () => {});
    }
  }

  /** The two live sprites: the cabin (behind whoever rides) and the doors with the display (in front of them). */
  instances(): FurnitureInstance[] {
    const s = this.spot;
    const x = s.col * TILE_SIZE;
    const y = (s.row + s.h) * TILE_SIZE - s.sprite.length;
    const bottom = (s.row + s.h) * TILE_SIZE;
    const half = Math.floor((ELEVATOR_DOORWAY.x1 - ELEVATOR_DOORWAY.x0 + 1) / 2);
    const shift = Math.round(this.door * half);
    const key = `${s.type}|${shift}|${this.at}|${this.arrow ?? ''}`;
    let front = frontCache.get(key);
    if (!front) {
      front = frontSprite(s.sprite, shift, this.at, this.arrow);
      frontCache.set(key, front);
    }
    return [
      // Right over the piece, under a rider's feet in the cabin (their sort line is a few px lower)
      {
        sprite: CABIN,
        x: x + ELEVATOR_DOORWAY.x0,
        y: y + ELEVATOR_DOORWAY.y0,
        zY: bottom + 1,
        type: `${s.type}:cabin`,
      },
      // Over whoever stands in the cabin, under whoever stands in front of the doors
      { sprite: front, x, y, zY: bottom + 6, type: `${s.type}:doors` },
    ];
  }

  private travel(path: string[], then: () => void): void {
    const rest = path[0] === this.at ? path.slice(1) : path;
    if (rest.length === 0) {
      then();
      return;
    }
    const order = this.order;
    this.arrow = order ? (order(rest[0]) < order(this.at) ? 'up' : 'down') : null;
    this.route = rest;
    this.routeSec = 0;
    this.routeDone = then;
  }

  /** The building's buttons, top floor first (set by whoever knows the building; without it no arrow nor count). */
  buttons: () => readonly string[] = () => [];

  private get order(): ((button: string) => number) | null {
    const all = this.buttons();
    return all.length > 0 ? (b) => all.indexOf(b) : null;
  }

  /** The buttons from where the car is to `button`, both included. */
  private pathTo(button: string): string[] {
    return buttonPath(this.buttons(), this.at, button);
  }
}

/** The buttons passed going from one to another, both included (just `to` when either is not in the list). */
export function buttonPath(all: readonly string[], from: string, to: string): string[] {
  const a = all.indexOf(from);
  const b = all.indexOf(to);
  if (a === -1 || b === -1) return [to];
  const step = a <= b ? 1 : -1;
  const out: string[] = [];
  for (let i = a; i !== b + step; i += step) out.push(all[i]);
  return out;
}
