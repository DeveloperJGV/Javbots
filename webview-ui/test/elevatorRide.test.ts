/**
 * The owner rides the elevator (office/owner + office/elevator): with the ELEVATOR piece on the floor he leaves by
 * walking into its cabin and the doors closing (no fading), and he comes in from inside it, walking out once the
 * doors open.
 */

import assert from 'node:assert/strict';

import { afterEach, beforeEach, test } from 'vitest';

import { ELEVATOR_CABIN_RAIL } from '../src/constants.js';
import { cabinPoint } from '../src/office/elevator/elevatorCar.js';
import { OfficeState } from '../src/office/engine/officeState.js';
import { buildDynamicCatalog } from '../src/office/layout/furnitureCatalog.js';
import { setOwnerCover } from '../src/office/owner/ownerCover.js';
import { ownerStore } from '../src/office/owner/ownerStore.js';
import { setCharacterTemplates } from '../src/office/sprites/spriteData.js';
import type { OfficeLayout } from '../src/office/types.js';
import { TileType } from '../src/office/types.js';

const FRAMES = Array.from({ length: 8 }, () => [['']]);
const SHEET = { down: FRAMES, up: FRAMES, right: FRAMES };
const SHEETS = 8;

/** A 14 x 10 room: a wall along the top two rows, floor below; the elevator hangs on the wall at (2,-1). */
function room(): OfficeLayout {
  const cols = 14;
  const rows = 10;
  const tiles: TileType[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) tiles.push(r < 2 ? TileType.WALL : TileType.FLOOR_1);
  return {
    version: 1,
    cols,
    rows,
    tiles,
    furniture: [{ uid: 'elevador', type: 'ELEVATOR', col: 2, row: -1 }],
  };
}

beforeEach(() => {
  setOwnerCover(() => false);
  buildDynamicCatalog({
    catalog: [
      {
        id: 'ELEVATOR',
        label: 'Elevador',
        category: 'wall',
        width: 32,
        height: 48,
        footprintW: 2,
        footprintH: 3,
        isDesk: false,
        canPlaceOnWalls: true,
        backgroundTiles: 2,
      },
    ],
    sprites: {
      ELEVATOR: Array.from({ length: 48 }, () =>
        Array.from({ length: 32 }, () => ELEVATOR_CABIN_RAIL),
      ),
    },
  });
  setCharacterTemplates(new Array(SHEETS).fill(SHEET));
  ownerStore.setEnabled(true);
  ownerStore.setSheet({ sheet: SHEETS - 1 });
});

afterEach(() => {
  setOwnerCover(null);
  ownerStore.setSheet(undefined);
});

test('he comes in from inside the cabin, and walks out once the doors open', () => {
  const os = new OfficeState(room());
  const car = os.elevator!;
  assert.ok(car, 'the piece makes a car');
  os.update(0.05);
  const owner = os.owner!;
  assert.ok(owner);
  const inside = cabinPoint(car.spot, 0);
  assert.equal(Math.round(owner.x), inside.x);
  assert.ok(owner.matrixEffect !== 'spawn', 'no fading in: he is in the cabin');
  let opened = false;
  for (let t = 0; t < 6; t += 0.05) {
    os.update(0.05);
    if (car.isOpen()) opened = true;
  }
  assert.ok(opened, 'the doors open for him');
  assert.ok(owner.tileRow >= 2, 'he walked out onto the floor');
});

test('leaving: he walks into the cabin, the doors close, and only then the page may go', () => {
  const os = new OfficeState(room());
  for (let t = 0; t < 8; t += 0.05) os.update(0.05);
  const car = os.elevator!;
  assert.ok(car.isShut(), 'after he came out, the doors closed');
  assert.ok(os.owner);
  os.elevatorLeavingTo(null);
  let gone = 0;
  os.ownerLeave(() => gone++);
  let wasInside = false;
  let faded = false;
  for (let t = 0; t < 12 && gone === 0; t += 0.05) {
    os.update(0.05);
    const o = os.owner;
    if (o && Math.abs(o.y - cabinPoint(car.spot, 0).y) < 1) wasInside = true;
    if (o?.matrixEffect === 'despawn') faded = true;
  }
  assert.equal(gone, 1, 'the page was let go');
  assert.ok(wasInside, 'he stepped into the cabin');
  assert.ok(car.isShut(), 'the doors were shut when the page went');
  assert.ok(!faded, 'he did not fade away');
});
