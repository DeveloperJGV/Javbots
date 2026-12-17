import { PET_BED_FURNITURE } from '../../constants.js';
import type { PetSpriteFrames } from '../sprites/petSpriteData.js';
import type { Pet, PetBedSpot, PlacedFurniture, SpriteData } from '../types.js';
import { TILE_SIZE } from '../types.js';

/** Places to lie down on this floor: one per spot of every piece of furniture listed in PET_BED_FURNITURE. */
export function buildPetBedSpots(
  furniture: ReadonlyArray<PlacedFurniture>,
  footprintHOf: (type: string) => number | undefined,
  beds: typeof PET_BED_FURNITURE = PET_BED_FURNITURE,
): PetBedSpot[] {
  const spots: PetBedSpot[] = [];
  for (const f of furniture) {
    const defs = beds[f.type];
    const h = footprintHOf(f.type);
    if (!defs || h === undefined) continue;
    defs.forEach((d, n) => {
      spots.push({
        key: `${f.uid}#${n}`,
        col: f.col + d.dCol,
        row: f.row + d.dRow,
        offX: d.offX,
        offY: d.offY,
        zY: (f.row + h) * TILE_SIZE,
      });
    });
  }
  return spots;
}

/** Spots already taken (a pet walks to it or lies on it). */
export function claimedBedKeys(pets: ReadonlyArray<Pet>): Set<string> {
  const keys = new Set<string>();
  for (const p of pets) if (p.bed) keys.add(p.bed.key);
  return keys;
}

/** The pet stops using its bed (it gets up, is called, or leaves the floor). Idempotent. */
export function releaseBed(pet: Pet): void {
  if (!pet.bed && pet.state !== 'bed') return;
  if (pet.bed) {
    // Back to the tile center it stands on, so walking on starts from the grid
    pet.x = pet.tileCol * TILE_SIZE + TILE_SIZE / 2;
    pet.y = pet.tileRow * TILE_SIZE + TILE_SIZE / 2;
  }
  pet.bed = null;
  pet.restTimer = 0;
  if (pet.state === 'bed') pet.state = 'idle';
}

/**
 * A lying-down pose made from the pet's own side drawing (no pet has one): the body squashed to about
 * two thirds of its height, anchored at the feet. `inhale` stretches it a row taller (a breath).
 * Cached per sprite so it is built once.
 */
const lyingCache = new WeakMap<SpriteData, { out: SpriteData; inn: SpriteData }>();
export function getLyingSprite(
  frames: PetSpriteFrames,
  dirLeft: boolean,
  inhale: boolean,
): SpriteData {
  const src = dirLeft ? frames.walkLeft[0] : frames.walkRight[0];
  let hit = lyingCache.get(src);
  if (!hit) {
    hit = { out: squash(src, false), inn: squash(src, true) };
    lyingCache.set(src, hit);
  }
  return inhale ? hit.inn : hit.out;
}

function squash(src: SpriteData, taller: boolean): SpriteData {
  const h = src.length;
  // Rows kept: about 2/3 of them, spread over the whole height (drops every third row)
  const kept: string[][] = [];
  for (let i = 0; i < h; i++) if (i % 3 !== 1) kept.push(src[i]);
  // Keep the sprite height so it still anchors at the feet: blank rows on top
  const width = src[0]?.length ?? 0;
  const blank = (): string[] => new Array<string>(width).fill('');
  // Exhale drops one more row from the middle (not the top: ears, head)
  const body = taller ? kept : kept.filter((_, i) => i !== Math.floor(kept.length / 2));
  const rows: string[][] = [];
  for (let i = 0; i < h - body.length; i++) rows.push(blank());
  return [...rows, ...body.map((r) => [...r])];
}
