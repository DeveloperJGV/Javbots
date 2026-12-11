/**
 * Unit tests for the pets that ride the elevator (office/pets): visitors from the ground floor join a floor without
 * being saved into its layout, every pet comes out of the elevator one by one (trotting to the owner when he is
 * there), and on a floor change they run to the elevator, wait for the owner and fade out before the page goes.
 */

import assert from 'node:assert/strict';

import { afterEach, beforeEach, test } from 'vitest';

import {
  PET_ARRIVE_FIRST_DELAY_SEC,
  PET_ARRIVE_STAGGER_SEC,
  PET_TRIP_FADE_SEC,
} from '../src/constants.js';
import { OfficeState } from '../src/office/engine/officeState.js';
import { setOwnerCover } from '../src/office/owner/ownerCover.js';
import { ownerExitTile } from '../src/office/owner/ownerPresence.js';
import { ownerStore } from '../src/office/owner/ownerStore.js';
import { PetTripPhase, PetTrips } from '../src/office/pets/petTrips.js';
import { setPetTemplates } from '../src/office/sprites/petSpriteData.js';
import { setCharacterTemplates } from '../src/office/sprites/spriteData.js';
import type { OfficeLayout, PlacedPet } from '../src/office/types.js';
import { Direction, PetState, TileType } from '../src/office/types.js';

const PET_FRAMES = Array.from({ length: 3 }, () => [['']]);
const PET_SHEET = {
  walkDown: PET_FRAMES,
  idleDown: PET_FRAMES,
  walkUp: PET_FRAMES,
  idleUp: PET_FRAMES,
  walkRight: PET_FRAMES,
};
const FRAMES = Array.from({ length: 8 }, () => [['']]);
const SHEET = { down: FRAMES, up: FRAMES, right: FRAMES };
const SHEETS = 8;

function office(cols: number, rows: number, pets?: PlacedPet[]): OfficeLayout {
  const tiles: TileType[] = new Array(cols * rows).fill(TileType.FLOOR_1);
  return { version: 1, cols, rows, tiles, furniture: [], ...(pets ? { pets } : {}) };
}

const DOGS: PlacedPet[] = [
  { id: 'dog-a', petType: 0 },
  { id: 'dog-b', petType: 1 },
];

function run(os: OfficeState, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds - 1e-9; t += 0.1) {
    os.update(0.1);
    each?.();
  }
}

const door = (os: OfficeState) =>
  ownerExitTile({ layout: os.getLayout(), walkableTiles: os.walkableTiles })!;

beforeEach(() => {
  setOwnerCover(() => false);
  setPetTemplates([PET_SHEET, PET_SHEET]);
  setCharacterTemplates(new Array(SHEETS).fill(SHEET));
  ownerStore.setSheet(undefined);
  ownerStore.setEnabled(true);
});

afterEach(() => {
  setOwnerCover(null);
  ownerStore.setSheet(undefined);
  setPetTemplates([]);
});

test('visitors join the floor but never its layout, nor the pets toolbar', () => {
  const os = new OfficeState(office(12, 8));
  os.petsArrive(DOGS, true);
  assert.equal(os.pets.length, 2);
  assert.ok(os.pets.every((p) => p.visitor));
  assert.deepEqual(os.getLayout().pets ?? [], [], 'nothing saved into this floor');
  assert.deepEqual(os.getActivePetTypes(), []);

  // A layout update (editor, another window) keeps them and still saves nothing of theirs
  os.rebuildFromLayout(office(12, 8));
  assert.equal(os.pets.length, 2, 'visitors survive a layout rebuild');
  assert.deepEqual(os.getLayout().pets ?? [], []);
});

test('a floor that already has the same pet keeps its own, without a twin', () => {
  const os = new OfficeState(office(12, 8, [DOGS[0]]));
  os.petsArrive(DOGS, true);
  assert.equal(os.pets.length, 2);
  assert.equal(os.pets.find((p) => p.id === 'dog-a')!.visitor, undefined);
  assert.deepEqual(os.getLayout().pets, [DOGS[0]], 'only its own pet is saved');
});

test('only the first arrival of the page counts', () => {
  const os = new OfficeState(office(12, 8));
  os.petsArrive(DOGS, true);
  os.petsArrive([{ id: 'dog-c', petType: 0 }], true);
  assert.equal(os.pets.length, 2);
});

test('they come out of the elevator one by one, fading in at the door', () => {
  const os = new OfficeState(office(12, 8, DOGS));
  os.petsArrive(undefined, true);
  const [a, b] = os.pets;
  assert.equal(a.alpha, 0, 'out of sight at first');
  assert.equal(b.alpha, 0);
  assert.equal(os.getPetAt(a.x, a.y - 1), null, 'nobody clicks a hidden pet');

  run(os, PET_ARRIVE_FIRST_DELAY_SEC + 0.1);
  const d = door(os);
  assert.ok(a.alpha === undefined || a.alpha > 0, 'the first one is coming out');
  assert.equal(b.alpha, 0, 'the second waits its turn');
  if (a.alpha !== undefined) {
    assert.deepEqual({ col: a.tileCol, row: a.tileRow }, d, 'at the elevator door');
  }

  run(os, PET_ARRIVE_STAGGER_SEC + PET_TRIP_FADE_SEC + 0.2);
  assert.equal(a.alpha, undefined, 'fully in');
  assert.equal(b.alpha, undefined, 'the second one too');
});

test('without floors (byElevator false) they are simply there, as before', () => {
  const os = new OfficeState(office(12, 8, DOGS));
  os.petsArrive(undefined, false);
  assert.ok(os.pets.every((p) => p.alpha === undefined));
  os.update(0.1);
  assert.ok(os.pets.every((p) => p.alpha === undefined));
});

test('out of the elevator they trot to the owner when he is there', () => {
  ownerStore.setSheet({ sheet: SHEETS - 1 });
  const os = new OfficeState(office(14, 9, DOGS));
  os.petsArrive(undefined, true);
  run(os, PET_ARRIVE_FIRST_DELAY_SEC + PET_TRIP_FADE_SEC + 0.2);
  const owner = os.owner!;
  assert.ok(owner, 'the owner came in');
  const a = os.pets[0];
  assert.equal(a.state, PetState.FOLLOW, 'trotting after him');
  assert.equal(a.followTargetId, owner.id);
});

test('on a floor change they run to the elevator, wait for the owner, fade, then the page goes', () => {
  ownerStore.setSheet({ sheet: SHEETS - 1 });
  const os = new OfficeState(office(14, 9, DOGS));
  os.petsArrive(undefined, true);
  run(os, 4); // everyone in and roaming

  let ownerOut = false;
  let petsOut = false;
  os.ownerLeave(() => (ownerOut = true));
  os.petsLeave(() => (petsOut = true));
  run(os, 2);
  assert.ok(ownerOut, 'the owner is out');
  assert.ok(petsOut, 'the pets are out');
  assert.ok(
    os.pets.every((p) => p.alpha === 0),
    'none left on screen',
  );
});

test('leaving before they came out: the page goes at once', () => {
  const os = new OfficeState(office(12, 8, DOGS));
  os.petsArrive(undefined, true);
  let out = false;
  os.petsLeave(() => (out = true));
  assert.ok(out);
});

test('without pets, leaving is immediate', () => {
  const os = new OfficeState(office(12, 8));
  os.petsArrive(undefined, true);
  let out = false;
  os.petsLeave(() => (out = true));
  assert.ok(out);
});

test('PetTrips: a pet near the door waits there facing it while the owner is still on the floor', () => {
  const trips = new PetTrips();
  const os = new OfficeState(office(10, 6));
  const world = {
    layout: os.getLayout(),
    tileMap: os.tileMap,
    blockedTiles: os.blockedTiles,
    walkableTiles: os.walkableTiles,
    owner: { id: 1, matrixEffect: null } as never,
  };
  const d = ownerExitTile(world)!;
  const pet = {
    id: 'p',
    name: '',
    petType: 0,
    state: PetState.IDLE,
    dir: Direction.DOWN,
    x: (d.col + 1) * 16 + 8,
    y: d.row * 16 + 8,
    tileCol: d.col + 1,
    tileRow: d.row,
    path: [],
    moveProgress: 0,
    frame: 0,
    frameTimer: 0,
    wanderTimer: 5,
    followTargetId: null,
    followRecalcTimer: 0,
    followDuration: 0,
    followDurationLimit: 0,
    bubbleType: null,
    bubbleTimer: 0,
  };
  let out = false;
  trips.tick(0.1, world);
  trips.leave([pet], () => (out = true));
  for (let i = 0; i < 4; i++) trips.update(pet, 0.1, world);
  assert.equal(trips.phaseOf('p'), PetTripPhase.DOOR);
  assert.deepEqual({ col: pet.tileCol, row: pet.tileRow }, d);
  assert.equal(pet.dir, Direction.UP);
  assert.equal(out, false, 'waits for the owner');

  // The owner steps in: the pet fades out after him
  world.owner = null as never;
  for (let i = 0; i < 6; i++) trips.update(pet, 0.1, world);
  trips.checkDone([pet]);
  assert.equal(trips.phaseOf('p'), PetTripPhase.GONE);
  assert.ok(out);
});

test('every pet comes out of the same door, even if the view moves between them', () => {
  const trips = new PetTrips();
  const os = new OfficeState(office(10, 6));
  let hidden = (t: { col: number; row: number }) => t.col === 0 && t.row === 0;
  const world = {
    layout: os.getLayout(),
    tileMap: os.tileMap,
    blockedTiles: os.blockedTiles,
    walkableTiles: os.walkableTiles,
    covered: (t: { col: number; row: number }) => hidden(t),
    owner: null,
  };
  const pet = (id: string) => ({
    id,
    name: '',
    petType: 0,
    state: PetState.IDLE,
    dir: Direction.DOWN,
    x: 0,
    y: 0,
    tileCol: 5,
    tileRow: 3,
    path: [],
    moveProgress: 0,
    frame: 0,
    frameTimer: 0,
    wanderTimer: 5,
    followTargetId: null,
    followRecalcTimer: 0,
    followDuration: 0,
    followDurationLimit: 0,
    bubbleType: null,
    bubbleTimer: 0,
  });
  const a = pet('a');
  const b = pet('b');
  trips.arrive([a, b]);
  trips.tick(0.1, world);
  const doorOf = (p: typeof a) => ({ col: p.tileCol, row: p.tileRow });
  let first: { col: number; row: number } | null = null;
  for (let i = 0; i < 30 && trips.phaseOf('b') === PetTripPhase.WAIT; i++) {
    trips.update(a, 0.1, world);
    if (!first && trips.phaseOf('a') !== PetTripPhase.WAIT) {
      first = doorOf(a);
      // The view changes: another corner is the first one in sight now
      hidden = (t) => t.col <= 2 && t.row <= 2;
    }
    trips.update(b, 0.1, world);
  }
  assert.ok(first, 'the first one came out');
  assert.notEqual(trips.phaseOf('b'), PetTripPhase.WAIT, 'the second one came out');
  assert.deepEqual(doorOf(b), first);
});
