import type {
  FurnitureInstance,
  PlacedFurniture,
  SpriteData,
} from '../../../webview-ui/src/office/types.js';
import {
  ALBUM_FRAME_TYPE,
  JUKEBOX_SCREEN,
  LYRIC_BUBBLE_GAP_PX,
  LYRIC_SIDE_TAIL_INSET_PX,
  LYRIC_SIDE_TAIL_PX,
  MUSIC_COVER_SIZE,
  MUSIC_COVER_X,
  MUSIC_COVER_Y,
  MUSIC_NOTE_COLORS,
  MUSIC_NOTE_LIFE_SEC,
  MUSIC_NOTE_ORIGIN,
  MUSIC_NOTE_PIXELS,
  MUSIC_NOTE_RISE_PX_PER_SEC,
  MUSIC_NOTE_SPAWN_SEC,
  TURNTABLE_GLINT,
  TURNTABLE_GLINT_DIM,
  TURNTABLE_RECORD,
  TURNTABLE_RECORD_MAX_LUMA,
  TURNTABLE_SPIN_STEP_SEC,
  TURNTABLE_SPIN_STEPS,
  TURNTABLE_TYPE,
} from './constants.js';
import { isMusicPlaying, type MusicState } from './musicStore.js';
import { isPlayerShown, isPlayerType } from './playerFloors.js';

/** Minimal slice of ParticleSystem the notes need (keeps this module free of the engine). */
export interface NoteSink {
  add(p: {
    kind: 'note';
    x: number;
    y: number;
    vx: number;
    vy: number;
    ay: number;
    age: number;
    life: number;
    color: string;
    w: number;
    phase: number;
    pattern: readonly (readonly [number, number])[];
  }): void;
}

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

function luma(color: string): number {
  if (!color || color.length < 7) return 255;
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000;
}

/** Point `step` of the glint's lap around the record (sprite px). */
export function glintPoint(step: number): [number, number] {
  const a = (step / TURNTABLE_SPIN_STEPS) * Math.PI * 2;
  return [
    Math.round(TURNTABLE_RECORD.cx + TURNTABLE_RECORD.rx * Math.cos(a)),
    Math.round(TURNTABLE_RECORD.cy + TURNTABLE_RECORD.ry * Math.sin(a)),
  ];
}

const spinCache = new WeakMap<SpriteData, SpriteData[]>();

/** The turntable with a light glint at `step` (and a dim one opposite) on the black of the record. */
export function spinSprite(sprite: SpriteData, step: number): SpriteData {
  let frames = spinCache.get(sprite);
  if (!frames) {
    frames = [];
    spinCache.set(sprite, frames);
  }
  const k = ((step % TURNTABLE_SPIN_STEPS) + TURNTABLE_SPIN_STEPS) % TURNTABLE_SPIN_STEPS;
  const hit = frames[k];
  if (hit) return hit;
  const out = sprite.map((row) => row.slice());
  const paint = ([x, y]: [number, number], color: string) => {
    const px = out[y]?.[x];
    if (px && luma(px) <= TURNTABLE_RECORD_MAX_LUMA) out[y][x] = color;
  };
  paint(glintPoint(k), TURNTABLE_GLINT);
  paint(glintPoint(k + TURNTABLE_SPIN_STEPS / 2), TURNTABLE_GLINT_DIM);
  frames[k] = out;
  return out;
}

const coverCache = new WeakMap<SpriteData, WeakMap<SpriteData, SpriteData>>();

/** The album frame with the cover painted into its hole. */
export function framedCover(frame: SpriteData, cover: SpriteData): SpriteData {
  let byCover = coverCache.get(frame);
  if (!byCover) {
    byCover = new WeakMap();
    coverCache.set(frame, byCover);
  }
  const hit = byCover.get(cover);
  if (hit) return hit;
  const out = frame.map((row) => row.slice());
  for (let y = 0; y < MUSIC_COVER_SIZE; y++) {
    for (let x = 0; x < MUSIC_COVER_SIZE; x++) {
      const color = cover[y]?.[x];
      if (color && out[MUSIC_COVER_Y + y]) out[MUSIC_COVER_Y + y][MUSIC_COVER_X + x] = color;
    }
  }
  byCover.set(cover, out);
  return out;
}

const screenCache = new WeakMap<SpriteData, WeakMap<SpriteData, SpriteData>>();

/** The digital jukebox with the cover, shrunk to its screen (nearest pixel: stays pixel art). */
export function screenCover(jukebox: SpriteData, cover: SpriteData): SpriteData {
  let byCover = screenCache.get(jukebox);
  if (!byCover) {
    byCover = new WeakMap();
    screenCache.set(jukebox, byCover);
  }
  const hit = byCover.get(cover);
  if (hit) return hit;
  const out = jukebox.map((row) => row.slice());
  const { x: sx, y: sy, size } = JUKEBOX_SCREEN;
  const src = cover.length;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const color =
        cover[Math.floor(((y + 0.5) * src) / size)]?.[Math.floor(((x + 0.5) * src) / size)];
      if (color && out[sy + y]) out[sy + y][sx + x] = color;
    }
  }
  byCover.set(cover, out);
  return out;
}

/** Whether a furniture instance is the music player (any style): a click opens the style menu. */
export function isMusicPlayer(f: FurnitureInstance): boolean {
  return isPlayerType(f.type);
}

/**
 * The layout's furniture as this floor draws and walks it: without its music players when the floor has them turned
 * off (never while editing the layout). The layout itself is not touched.
 */
export function visibleFurniture(
  furniture: PlacedFurniture[],
  office: string,
  floor: string,
  editing = false,
): PlacedFurniture[] {
  if (editing || isPlayerShown(office, floor)) return furniture;
  return furniture.filter((f) => !isPlayerType(f.type));
}

/** Whether a furniture instance is the album frame. */
export function isAlbumFrame(f: FurnitureInstance): boolean {
  return baseType(f.type) === ALBUM_FRAME_TYPE;
}

/**
 * Top of the turntable, or of the album frame hanging right above it, so the
 * lyric bubble floats over both instead of covering the cover (world px).
 */
export function lyricAnchorY(turntable: FurnitureInstance, furniture: FurnitureInstance[]): number {
  const width = turntable.sprite[0]?.length ?? 0;
  let top = turntable.y;
  for (const f of furniture) {
    if (!isAlbumFrame(f)) continue;
    const fw = f.sprite[0]?.length ?? 0;
    const overlaps = f.x < turntable.x + width && f.x + fw > turntable.x;
    const justAbove = f.y < turntable.y && turntable.y - (f.y + f.sprite.length) <= width;
    if (overlaps && justAbove) top = Math.min(top, f.y);
  }
  return top;
}

/**
 * Where the lyric bubble's tail points, in world px: the singer's mouth on a floor that has one (null while it isn't
 * drawn: the bubble pins to the top), else a little above the floor's player (null without one).
 */
export function lyricAnchor(
  furniture: FurnitureInstance[],
  singer: { boca: { x: number; y: number } | null } | null,
): { x: number; y: number } | null {
  if (singer) return singer.boca;
  const player = furniture.find(isMusicPlayer);
  if (!player) return null;
  return {
    x: player.x + (player.sprite[0]?.length ?? 0) / 2,
    y: lyricAnchorY(player, furniture) - LYRIC_BUBBLE_GAP_PX,
  };
}

/**
 * The bubble beside a singer's face, so it never covers it: to its right, else to its left, with the tail level with
 * the mouth. `tips` are where the tail points on each side (CSS px). Pinned when the mouth is out of view or neither
 * side has room. `top` is the bubble's; `tailY` the mouth, measured from it.
 */
export function lyricBubbleBeside(
  tips: { left: number; right: number; y: number },
  view: { width: number; height: number },
  bubble: { width: number; height: number },
  margin: number,
):
  | { kind: 'pin' }
  | { kind: 'side'; side: 'left' | 'right'; left: number; top: number; tailY: number } {
  const { y } = tips;
  if (y < 0 || y > view.height) return { kind: 'pin' };
  const room = LYRIC_SIDE_TAIL_PX + bubble.width + margin;
  const side =
    tips.right >= 0 && tips.right + room <= view.width
      ? 'right'
      : tips.left <= view.width && tips.left - room >= 0
        ? 'left'
        : null;
  if (!side) return { kind: 'pin' };
  const within = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);
  const top = within(y - bubble.height / 2, margin, view.height - bubble.height - margin);
  return {
    kind: 'side',
    side,
    left:
      side === 'right'
        ? tips.right + LYRIC_SIDE_TAIL_PX
        : tips.left - LYRIC_SIDE_TAIL_PX - bubble.width,
    top,
    tailY: within(y - top, LYRIC_SIDE_TAIL_INSET_PX, bubble.height - LYRIC_SIDE_TAIL_INSET_PX),
  };
}

/** Turntable spinning while music plays; album frame showing the current cover. */
export function applyMusicFurniture(
  instances: FurnitureInstance[],
  timeSec: number,
  state: MusicState,
): FurnitureInstance[] {
  const playing = isMusicPlaying(state);
  const cover = state.status?.enabled === false ? null : state.coverSprite;
  if (!playing && !cover) return instances;
  const step = Math.floor(timeSec / TURNTABLE_SPIN_STEP_SEC);
  return instances.map((f) => {
    const type = baseType(f.type);
    if (playing && type === TURNTABLE_TYPE) return { ...f, sprite: spinSprite(f.sprite, step) };
    if (cover && type === ALBUM_FRAME_TYPE) return { ...f, sprite: framedCover(f.sprite, cover) };
    if (playing && cover && type === JUKEBOX_SCREEN.type)
      return { ...f, sprite: screenCover(f.sprite, cover) };
    return f;
  });
}

/** Rising notes off every turntable while music plays. */
export class MusicNotes {
  private timers = new Map<string, number>();

  private readonly rand: () => number;

  constructor(rand: () => number = Math.random) {
    this.rand = rand;
  }

  update(dt: number, furniture: FurnitureInstance[], state: MusicState, sink: NoteSink): void {
    if (!isMusicPlaying(state)) {
      this.timers.clear();
      return;
    }
    for (const f of furniture) {
      if (!isMusicPlayer(f)) continue;
      const key = `${f.x},${f.y}`;
      const t = (this.timers.get(key) ?? this.rand() * MUSIC_NOTE_SPAWN_SEC) - dt;
      if (t > 0) {
        this.timers.set(key, t);
        continue;
      }
      this.timers.set(key, MUSIC_NOTE_SPAWN_SEC * (0.7 + this.rand() * 0.6));
      sink.add({
        kind: 'note',
        x: f.x + MUSIC_NOTE_ORIGIN.x + Math.floor(this.rand() * 9) - 4,
        y: f.y + MUSIC_NOTE_ORIGIN.y - 6,
        vx: (this.rand() - 0.5) * 3,
        vy: -MUSIC_NOTE_RISE_PX_PER_SEC * (0.8 + this.rand() * 0.4),
        ay: 0,
        age: 0,
        life: MUSIC_NOTE_LIFE_SEC * (0.8 + this.rand() * 0.4),
        color:
          MUSIC_NOTE_COLORS[
            Math.floor(this.rand() * MUSIC_NOTE_COLORS.length) % MUSIC_NOTE_COLORS.length
          ],
        w: 1,
        phase: this.rand() * Math.PI * 2,
        pattern: MUSIC_NOTE_PIXELS,
      });
    }
  }
}

/**
 * Where the lyric bubble goes, in CSS px inside the office: over the floor's player while it is on screen, else
 * pinned at the top center ("pin"). `anchor` is the middle of the player's top edge (null when the floor has none);
 * `bubble` is the bubble's last measured size. Over the player, the bubble slides sideways to stay inside the office.
 */
export function lyricBubblePlacement(
  anchor: { x: number; y: number } | null,
  view: { width: number; height: number },
  bubble: { width: number; height: number },
  margin: number,
): { kind: 'pin' } | { kind: 'player'; left: number; top: number } {
  if (!anchor) return { kind: 'pin' };
  const onScreen =
    anchor.x >= 0 &&
    anchor.x <= view.width &&
    anchor.y <= view.height &&
    anchor.y - bubble.height >= margin;
  if (!onScreen) return { kind: 'pin' };
  const half = bubble.width / 2;
  const left = Math.min(Math.max(anchor.x, margin + half), view.width - margin - half);
  return { kind: 'player', left, top: anchor.y };
}
