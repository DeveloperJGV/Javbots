// Free time (fork, Fase 5.1): what an agent does once it has really had nothing
// to do for a while — sit on the couch, read, meditate, walk the gallery, get a
// coffee, play Pac-Man, look at the stars. Spots come from the furniture in the
// layout (by type), so they follow the furniture when it moves in the editor.
// A private pack can add activities of its own (WebviewPack.leisure).

import { LEISURE_SEAT_REACH_TILES } from '../../constants.js';
import { packLeisureDef } from '../../packs/registry.js';
import { getCatalogEntry } from '../layout/furnitureCatalog.js';
import { isWalkable } from '../layout/tileMap.js';
import type { Character, OfficeLayout, Seat, TileType as TileTypeVal } from '../types.js';
import { CharacterState, Direction } from '../types.js';

export const LeisureActivity = {
  TV: 'tv',
  CONSOLE: 'console',
  READ: 'read',
  MEDITATE: 'meditate',
  GALLERY: 'gallery',
  COFFEE: 'coffee',
  PACMAN: 'pacman',
  STARS: 'stars',
  ROOF_REST: 'roofRest',
  ROOF_SOFA: 'roofSofa',
} as const;
type BuiltinLeisure = (typeof LeisureActivity)[keyof typeof LeisureActivity];
/** One of the built-in activities above, or one a pack adds (WebviewPack.leisure). */
export type LeisureActivity = string;

/**
 * How the agent looks once there: typing/playing, reading, still, or asleep — not drawn at all: the piece it
 * lies in shows its on-state (the same bed with someone in it) while it's there.
 */
export type LeisurePose = 'type' | 'read' | 'still' | 'sleep';

export interface LeisureSpot {
  col: number;
  row: number;
  /** Direction the agent faces there. */
  dir: Direction;
  /** Seat uid when the spot is a chair; null = standing. */
  seatUid: string | null;
  /** The piece a spot belongs to, when it isn't a chair (the bed a sleeper gets into, a hammock). */
  piece?: { uid: string; col: number; row: number; type: string };
  /** Lies back there: where its middle goes, from the tile's anchor (sprite px). */
  lying?: { x: number; y: number };
}

/** Where someone settles in a piece that isn't a chair. */
export interface RestPlace {
  dCol: number;
  dRow: number;
  lying?: LeisureSpot['lying'];
}

export interface LeisureState {
  activity: LeisureActivity;
  /** Places still to visit, current one first (several only for the gallery). */
  stops: LeisureSpot[];
  /** Time left at the current stop; counts down only once there. */
  sec: number;
  /** Time each later stop gets. */
  stopSec: number;
  /** Reached the current stop. */
  arrived: boolean;
  /** The current stop turned out unreachable. */
  failed: boolean;
}

export interface SeatSource {
  type: string;
  /** Only seats within reach of one of these furniture types. */
  near?: readonly string[];
}

export interface LeisureActivityDef {
  /** What the agent's label says while it's on it ("Viendo la tele"). */
  label: string;
  pose: LeisurePose;
  /** Sit on one of these chairs… */
  seats?: readonly SeatSource[];
  /** …or settle into one of these (not a chair: nobody is seated there by default), at this tile of the piece… */
  restIn?: Readonly<Record<string, RestPlace>>;
  /** …or stand next to one of these. */
  standBy?: readonly string[];
  /** Walk from one `standBy` piece to the next instead of staying at one. */
  tour?: boolean;
  nightOnly?: boolean;
  /** One agent per piece (a bed): a single spot next to each. */
  onePerPiece?: boolean;
}

const GALLERY_PIECES = [
  'STATUE_RANMA',
  'STATUE_LINK',
  'STATUE_MARIO',
  'STATUE_KIRBY',
  'STATUE_CHIEF',
  'RING_PEDESTAL',
] as const;

export const LEISURE_ACTIVITIES: Readonly<Record<BuiltinLeisure, LeisureActivityDef>> = {
  tv: {
    label: 'Viendo la tele',
    pose: 'still',
    seats: [{ type: 'SOFA_SIMPSON' }, { type: 'SOFA_ORANGE' }],
  },
  console: { label: 'Jugando en la consola', pose: 'type', seats: [{ type: 'BEANBAG' }] },
  read: {
    label: 'Leyendo',
    pose: 'read',
    seats: [{ type: 'JEDI_CUSHION', near: ['JEDI_STUDY_TABLE'] }, { type: 'SENKU_STUMP' }],
  },
  meditate: {
    label: 'Meditando',
    pose: 'still',
    seats: [{ type: 'JEDI_CUSHION', near: ['HOLO_TABLE'] }],
  },
  gallery: { label: 'Paseando por la galería', pose: 'still', standBy: GALLERY_PIECES, tour: true },
  coffee: { label: 'Por un café', pose: 'still', standBy: ['COFFEE_MAKER'] },
  pacman: { label: 'Jugando Pac-Man', pose: 'type', standBy: ['ARCADE'] },
  stars: {
    label: 'Viendo las estrellas',
    pose: 'still',
    standBy: ['SENKU_TELESCOPE'],
    nightOnly: true,
  },
  // The rooftop lounge (features/jardin): the owner only
  roofRest: {
    label: 'Descansando en la azotea',
    pose: 'still',
    restIn: {
      JARDIN_LOUNGER: { dCol: 0, dRow: 1, lying: { x: 8, y: -12 } },
      AZOTEA_HAMACA: { dCol: 1, dRow: 1 },
    },
  },
  roofSofa: {
    label: 'En la sala de la azotea',
    pose: 'still',
    seats: [{ type: 'AZOTEA_SOFA' }, { type: 'AZOTEA_PUF' }],
  },
};

/** Everything an agent may do in its free time. */
export const ALL_LEISURE: readonly LeisureActivity[] = [
  LeisureActivity.TV,
  LeisureActivity.CONSOLE,
  LeisureActivity.READ,
  LeisureActivity.MEDITATE,
  LeisureActivity.GALLERY,
  LeisureActivity.COFFEE,
  LeisureActivity.PACMAN,
  LeisureActivity.STARS,
];

/** An agent's free time: the break room only (TV, beanbags, arcade), so the rest of the office stays calm. */
export const AGENT_LEISURE: readonly LeisureActivity[] = [
  LeisureActivity.TV,
  LeisureActivity.CONSOLE,
  LeisureActivity.PACMAN,
];

/** Only the owner: the rooftop's lounger, hammock and sofa. */
export const OWNER_LEISURE: readonly LeisureActivity[] = [
  LeisureActivity.ROOF_REST,
  LeisureActivity.ROOF_SOFA,
];

/** What an intern does in the interns' room before going home. */
export const INTERN_LEISURE: readonly LeisureActivity[] = [
  LeisureActivity.TV,
  LeisureActivity.CONSOLE,
  LeisureActivity.PACMAN,
];

const IDLE_DEF: LeisureActivityDef = { label: '', pose: 'still' };

/** A built-in activity's definition, else a pack's; an unknown id has no spots. */
export function leisureDef(activity: LeisureActivity): LeisureActivityDef {
  return (
    (LEISURE_ACTIVITIES as Readonly<Record<string, LeisureActivityDef>>)[activity] ??
    packLeisureDef(activity) ??
    IDLE_DEF
  );
}

export function leisureLabel(activity: LeisureActivity): string {
  return leisureDef(activity).label;
}

/** The stop the agent is heading to or at, or null. */
export function leisureStop(ch: Character): LeisureSpot | null {
  return ch.leisure?.stops[0] ?? null;
}

/** Standing or sitting at its free-time spot right now. */
export function atLeisureStop(ch: Character): boolean {
  const stop = leisureStop(ch);
  return !!stop && !!ch.leisure?.arrived && ch.tileCol === stop.col && ch.tileRow === stop.row;
}

/** Pose to draw while at the spot, or null when not there. */
export function leisurePose(ch: Character): LeisurePose | null {
  return ch.leisure && atLeisureStop(ch) ? leisureDef(ch.leisure.activity).pose : null;
}

/** Where the middle of someone lying back goes, or null when it isn't lying back. */
export function lyingAt(ch: Character): { x: number; y: number } | null {
  return atLeisureStop(ch) ? (leisureStop(ch)?.lying ?? null) : null;
}

/** Arrive at the stop: face it, and sit down (or play standing) when the activity says so. */
export function settleAtLeisure(ch: Character): void {
  const stop = leisureStop(ch);
  if (!ch.leisure || !stop) return;
  ch.leisure.arrived = true;
  ch.dir = stop.dir;
  ch.frame = 0;
  ch.frameTimer = 0;
  const pose = leisureDef(ch.leisure.activity).pose;
  ch.state = stop.seatUid !== null || pose !== 'still' ? CharacterState.TYPE : CharacterState.IDLE;
}

function footprintOf(type: string): { w: number; h: number } {
  const entry = getCatalogEntry(type);
  return { w: entry?.footprintW ?? 1, h: entry?.footprintH ?? 1 };
}

/** Chebyshev distance from a tile to a piece's footprint (0 = on it). */
function distanceTo(
  col: number,
  row: number,
  item: { col: number; row: number; type: string },
): number {
  const { w, h } = footprintOf(item.type);
  const dc = col < item.col ? item.col - col : col >= item.col + w ? col - (item.col + w - 1) : 0;
  const dr = row < item.row ? item.row - row : row >= item.row + h ? row - (item.row + h - 1) : 0;
  return Math.max(dc, dr);
}

/** Standing place next to a piece: below it first (facing it, back to the viewer), then sides, then above. */
const STAND_SIDES: Array<{ dCol: number; dRow: number; dir: Direction }> = [
  { dCol: 0, dRow: 1, dir: Direction.UP },
  { dCol: -1, dRow: 0, dir: Direction.RIGHT },
  { dCol: 1, dRow: 0, dir: Direction.LEFT },
  { dCol: 0, dRow: -1, dir: Direction.DOWN },
];

function standSpotsBy(
  item: { uid: string; col: number; row: number; type: string },
  seatTiles: Set<string>,
  tileMap: TileTypeVal[][],
  blockedTiles: Set<string>,
): LeisureSpot[] {
  const { w, h } = footprintOf(item.type);
  const solid: Array<{ col: number; row: number }> = [];
  for (let r = item.row; r < item.row + h; r++) {
    for (let c = item.col; c < item.col + w; c++) {
      if (blockedTiles.has(`${c},${r}`)) solid.push({ col: c, row: r });
    }
  }
  for (const side of STAND_SIDES) {
    const spots: LeisureSpot[] = [];
    const seen = new Set<string>();
    for (const t of solid) {
      const col = t.col + side.dCol;
      const row = t.row + side.dRow;
      const key = `${col},${row}`;
      if (seen.has(key) || seatTiles.has(key)) continue;
      if (!isWalkable(col, row, tileMap, blockedTiles)) continue;
      seen.add(key);
      spots.push({
        col,
        row,
        dir: side.dir,
        seatUid: null,
        piece: { uid: item.uid, col: item.col, row: item.row, type: item.type },
      });
    }
    if (spots.length > 0) return spots;
  }
  return [];
}

/**
 * Places for an activity, grouped by the piece they belong to (one group per
 * statue for the gallery; all chairs in one group for the seated ones).
 * Someone's own desk chair is never offered.
 */
export function findLeisureSpots(
  activity: LeisureActivity,
  layout: OfficeLayout,
  seats: Map<string, Seat>,
  tileMap: TileTypeVal[][],
  blockedTiles: Set<string>,
): LeisureSpot[][] {
  const def = leisureDef(activity);
  const groups: LeisureSpot[][] = [];
  if (def.seats) {
    const chairs: LeisureSpot[] = [];
    for (const [uid, seat] of seats) {
      if (seat.assigned) continue;
      const item = layout.furniture.find((f) => uid === f.uid || uid.startsWith(`${f.uid}:`));
      if (!item) continue;
      const fits = def.seats.some((src) => {
        if (src.type !== item.type) return false;
        if (!src.near) return true;
        return layout.furniture.some(
          (f) =>
            src.near!.includes(f.type) &&
            distanceTo(seat.seatCol, seat.seatRow, f) <= LEISURE_SEAT_REACH_TILES,
        );
      });
      if (fits) {
        chairs.push({ col: seat.seatCol, row: seat.seatRow, dir: seat.facingDir, seatUid: uid });
      }
    }
    if (chairs.length > 0) groups.push(chairs);
  }
  if (def.restIn) {
    for (const item of layout.furniture) {
      const at = def.restIn[item.type];
      if (!at) continue;
      const { uid, type } = item;
      groups.push([
        {
          col: item.col + at.dCol,
          row: item.row + at.dRow,
          dir: Direction.DOWN,
          // Like a chair's: that tile opens up for whoever rests there, and they draw seated
          seatUid: `${uid}:rest`,
          piece: { uid, col: item.col, row: item.row, type },
          lying: at.lying,
        },
      ]);
    }
  }
  if (def.standBy) {
    const seatTiles = new Set<string>();
    for (const seat of seats.values()) seatTiles.add(`${seat.seatCol},${seat.seatRow}`);
    for (const item of layout.furniture) {
      if (!def.standBy.includes(item.type)) continue;
      const spots = standSpotsBy(item, seatTiles, tileMap, blockedTiles);
      if (spots.length > 0) groups.push(def.onePerPiece ? spots.slice(0, 1) : spots);
    }
  }
  return groups;
}

export function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Pick where to go for one activity, or null when every place is taken.
 * `taken` holds "col,row" keys. A tour returns `tourStops` stops at different
 * pieces (fewer if fewer are free); anything else returns one stop.
 */
export function pickLeisureStops(
  activity: LeisureActivity,
  groups: LeisureSpot[][],
  taken: Set<string>,
  tourStops: number,
  from?: { col: number; row: number },
  rand: () => number = Math.random,
): LeisureSpot[] | null {
  const free = groups
    .map((g) => g.filter((s) => !taken.has(`${s.col},${s.row}`)))
    .filter((g) => g.length > 0);
  if (free.length === 0) return null;
  const pickOne = (g: LeisureSpot[]): LeisureSpot => g[Math.floor(rand() * g.length)];
  if (leisureDef(activity).tour) {
    // Walk the hall in one direction, starting from the end nearer to the agent
    const stops = shuffled(free, rand)
      .slice(0, Math.max(1, tourStops))
      .map(pickOne)
      .sort((a, b) => a.col - b.col || a.row - b.row);
    const first = stops[0];
    const last = stops[stops.length - 1];
    if (from && Math.abs(from.col - last.col) < Math.abs(from.col - first.col)) stops.reverse();
    return stops;
  }
  return [pickOne(free.flat())];
}

export function isNightOnly(activity: LeisureActivity): boolean {
  return leisureDef(activity).nightOnly === true;
}

/** Uid of the piece this agent is asleep in right now (pose 'sleep'), or null. */
export function sleepingIn(ch: Character): string | null {
  return leisurePose(ch) === 'sleep' ? (leisureStop(ch)?.piece?.uid ?? null) : null;
}
