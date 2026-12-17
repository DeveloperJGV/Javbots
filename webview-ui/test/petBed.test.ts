/**
 * Pets lying down in a bed (engine/petBed.ts + the BED state of petEntity).
 * Run with: npm test
 */

import assert from 'node:assert/strict';

import { afterEach, beforeEach, test } from 'vitest';

import { PET_BED_REST_MAX_SEC } from '../src/constants.js';
import {
  buildPetBedSpots,
  claimedBedKeys,
  getLyingSprite,
  releaseBed,
} from '../src/office/engine/petBed.js';
import { createPet, getPetSpriteData, updatePet } from '../src/office/engine/petEntity.js';
import type { PetSpriteFrames } from '../src/office/sprites/petSpriteData.js';
import type { SpriteData, TileType as TileTypeVal } from '../src/office/types.js';
import { Direction, PetState, TileType } from '../src/office/types.js';

const BEDS = {
  PIECE: [
    { dCol: 0, dRow: 1, offX: 3, offY: 4 },
    { dCol: 2, dRow: 1, offX: -3, offY: 4 },
  ],
};

function openMap(cols: number, rows: number): TileTypeVal[][] {
  return Array.from({ length: rows }, () => Array(cols).fill(TileType.FLOOR_1) as TileTypeVal[]);
}
function allTiles(cols: number, rows: number) {
  const t: Array<{ col: number; row: number }> = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) t.push({ col: c, row: r });
  return t;
}
function sprite(h: number, w: number): SpriteData {
  return Array.from({ length: h }, (_, r) =>
    Array.from({ length: w }, (_, c) => (r === 0 ? '' : `#00${r}${c}00`)),
  );
}
function frames(): PetSpriteFrames {
  const s = sprite(12, 14);
  const t: [SpriteData, SpriteData, SpriteData] = [s, s, s];
  return {
    walkDown: t,
    idleDown: t,
    walkUp: t,
    idleUp: t,
    walkRight: t,
    walkLeft: t,
    idleRight: t,
    idleLeft: t,
  };
}

let q: number[] = [];
const realRandom = Math.random;
beforeEach(() => {
  q = [];
  Math.random = () => (q.length > 0 ? q.shift()! : 0.5);
});
afterEach(() => {
  Math.random = realRandom;
});

const spots = buildPetBedSpots([{ uid: 'u', type: 'PIECE', col: 4, row: 2 }], () => 3, BEDS);

test('buildPetBedSpots: one spot per place, only for marked furniture, with the depth of the piece', () => {
  assert.equal(spots.length, 2);
  assert.deepEqual([spots[0].col, spots[0].row, spots[0].zY], [4, 3, 80]);
  assert.deepEqual([spots[1].col, spots[1].row], [6, 3]);
  assert.notEqual(spots[0].key, spots[1].key);
  assert.deepEqual(
    buildPetBedSpots([{ uid: 'x', type: 'OTHER', col: 0, row: 0 }], () => 1, BEDS),
    [],
  );
});

test('without beds a pet decides exactly as before (no bed roll)', () => {
  const pet = createPet('p', 0, 1, 1);
  pet.wanderTimer = 0.0001;
  q = [0.99, 0.0];
  updatePet(pet, 0.1, allTiles(8, 8), new Map(), openMap(8, 8), new Set());
  assert.equal(pet.state, PetState.WALK);
  assert.equal(pet.bed, undefined);
});

function toBed(pet = createPet('p', 0, 1, 1), claimed = new Set<string>()) {
  pet.wanderTimer = 0.0001;
  q = [0.0, 0.0]; // bed roll succeeds, first free spot
  const map = openMap(10, 10);
  updatePet(pet, 0.1, allTiles(10, 10), new Map(), map, new Set(), { spots, claimed });
  return { pet, claimed, map };
}

test('IDLE → WALK to a free bed place, claiming it', () => {
  const { pet, claimed } = toBed();
  assert.equal(pet.state, PetState.WALK);
  assert.equal(pet.bed?.key, spots[0].key);
  assert.ok(pet.path.length > 0);
  assert.ok(claimed.has(spots[0].key));
});

test('arriving lies down at the place (offset, facing the middle), breathes and gets up by itself', () => {
  const { pet, claimed, map } = toBed();
  for (let i = 0; i < 400 && pet.state !== PetState.BED; i++) {
    updatePet(pet, 0.1, allTiles(10, 10), new Map(), map, new Set(), { spots, claimed });
  }
  assert.equal(pet.state, PetState.BED);
  assert.equal(pet.x, 4 * 16 + 8 + 3); // BEDS: offX 3, offY 4
  assert.equal(pet.y, 3 * 16 + 8 + 4);
  assert.equal(pet.dir, Direction.RIGHT);
  assert.ok((pet.restTimer ?? 0) > 0);
  const f0 = pet.frame;
  for (let i = 0; i < 8; i++)
    updatePet(pet, 0.1, allTiles(10, 10), new Map(), map, new Set(), { spots, claimed });
  assert.notEqual(pet.frame, f0, 'breath changes the frame');
  for (let t = 0; t < PET_BED_REST_MAX_SEC + 2 && pet.state === PetState.BED; t += 0.1) {
    updatePet(pet, 0.1, allTiles(10, 10), new Map(), map, new Set(), { spots, claimed });
  }
  assert.equal(pet.state, PetState.IDLE);
  assert.equal(pet.bed, null);
  assert.equal(pet.x, 4 * 16 + 8, 'back on the tile center');
});

test('two pets never take the same place: the second one uses the other', () => {
  const claimed = new Set<string>();
  const a = toBed(createPet('a', 0, 1, 1), claimed).pet;
  const b = toBed(createPet('b', 1, 2, 1), claimed).pet;
  assert.equal(a.bed?.key, spots[0].key);
  assert.equal(b.bed?.key, spots[1].key);
  assert.deepEqual(claimedBedKeys([a, b]), new Set([spots[0].key, spots[1].key]));
});

test('with every place taken the pet wanders as usual', () => {
  const claimed = new Set(spots.map((s) => s.key));
  const pet = createPet('p', 0, 1, 1);
  pet.wanderTimer = 0.0001;
  q = [0.0, 0.99, 0.0];
  updatePet(pet, 0.1, allTiles(10, 10), new Map(), openMap(10, 10), new Set(), { spots, claimed });
  assert.equal(pet.bed ?? null, null);
  assert.equal(pet.state, PetState.WALK);
});

test('releaseBed (petting, calling) gets it up at once and frees the place', () => {
  const { pet, claimed, map } = toBed();
  for (let i = 0; i < 400 && pet.state !== PetState.BED; i++) {
    updatePet(pet, 0.1, allTiles(10, 10), new Map(), map, new Set(), { spots, claimed });
  }
  releaseBed(pet);
  assert.equal(pet.state, PetState.IDLE);
  assert.equal(claimedBedKeys([pet]).size, 0);
  releaseBed(pet); // idempotent
});

test('lying pose is made from the pet own drawing: lower, same size, breathing differs', () => {
  const f = frames();
  const out = getLyingSprite(f, false, false);
  const inn = getLyingSprite(f, false, true);
  assert.equal(out.length, 12);
  assert.equal(out[0].length, 14);
  const filled = (s: SpriteData) => s.filter((r) => r.some((p) => p !== '')).length;
  assert.ok(filled(out) < 11 && filled(out) > 4, 'squashed');
  assert.equal(filled(inn), filled(out) + 1);
  const pet = createPet('p', 0, 1, 1);
  pet.state = PetState.BED;
  assert.equal(getPetSpriteData(pet, f), getLyingSprite(f, false, false));
});
