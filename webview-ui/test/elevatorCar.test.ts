import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { describe, test } from 'vitest';

import {
  ELEVATOR_CABIN_RAIL,
  ELEVATOR_DOOR_SEC,
  ELEVATOR_DOORWAY,
  ELEVATOR_DWELL_SEC,
  ELEVATOR_FLOOR_SEC,
  ELEVATOR_LED_ON,
} from '../src/constants.js';
import {
  buttonPath,
  cabinPoint,
  ElevatorCar,
  type ElevatorSpot,
  frontOf,
} from '../src/office/elevator/elevatorCar.js';
import {
  ELEVATOR_PLANS,
  footprintLookup,
  footprintsFromManifests,
  frontProblem,
  migratePlan,
  type PlanLayout,
} from '../src/office/elevator/elevatorPlan.js';

// The elevator (office/elevator): its doors, the trips of the car between floors, and where it sits in the plans.

const root = path.join(__dirname, '..', '..');
const BUTTONS = ['R', 'HQ', '1', 'PB'];

function spot(): ElevatorSpot {
  const sprite = Array.from({ length: 48 }, () =>
    Array.from({ length: 32 }, () => ELEVATOR_CABIN_RAIL),
  );
  return { col: 1, row: -1, w: 2, h: 3, type: 'ELEVATOR', sprite };
}

function car(here = 'PB'): ElevatorCar {
  const c = new ElevatorCar(spot(), here);
  c.buttons = () => BUTTONS;
  return c;
}

/** Runs the car `sec` seconds in small steps. */
function run(c: ElevatorCar, sec: number): void {
  for (let t = 0; t < sec; t += 0.05) c.update(0.05);
}

describe('the car', () => {
  test('the doors open while someone holds them and shut a moment after they let go', () => {
    const c = car();
    assert.ok(c.isShut());
    c.hold('owner');
    run(c, ELEVATOR_DOOR_SEC + 0.1);
    assert.ok(c.isOpen());
    c.release('owner');
    run(c, ELEVATOR_DWELL_SEC - 0.1);
    assert.ok(c.isOpen(), 'it waits a moment before closing');
    run(c, ELEVATOR_DOOR_SEC + 0.3);
    assert.ok(c.isShut());
  });

  test('two riders: the doors stay open until both let go', () => {
    const c = car();
    c.hold('owner');
    c.hold('pet:1');
    run(c, 1);
    c.release('owner');
    run(c, 2);
    assert.ok(c.isOpen());
    c.release('pet:1');
    run(c, 2);
    assert.ok(c.isShut());
  });

  test('coming from another floor, the display counts the floors on the way and then the doors open', () => {
    const c = car('PB');
    c.comeFrom(buttonPath(BUTTONS, 'R', 'PB'));
    assert.equal(c.at, 'R');
    assert.equal(c.arrow, 'down');
    c.hold('owner');
    const seen = new Set<string>([c.at]);
    for (let t = 0; t < 3 * ELEVATOR_FLOOR_SEC + 0.5; t += 0.05) {
      c.update(0.05);
      seen.add(c.at);
      const at: string = c.at;
      if (at !== 'PB') assert.ok(c.isShut(), 'shut while it travels');
    }
    assert.deepEqual([...seen], ['R', 'HQ', '1', 'PB']);
    assert.equal(c.arrow, null);
    run(c, ELEVATOR_DOOR_SEC + 0.1);
    assert.ok(c.isOpen());
  });

  test('called from another floor (a helper went up), it comes back before opening', () => {
    const c = car('R');
    c.sendTo(buttonPath(BUTTONS, 'R', 'HQ'), () => {});
    run(c, 2);
    assert.equal(c.at, 'HQ');
    c.hold('ayudante:a');
    run(c, ELEVATOR_FLOOR_SEC + ELEVATOR_DOOR_SEC + 0.3);
    assert.equal(c.at, 'R');
    assert.ok(c.isOpen());
  });

  test('departing: it shuts, goes one floor on and only then lets the page go; a late helper misses it', () => {
    const c = car('R');
    c.destination = 'PB';
    c.hold('owner');
    c.hold('ayudante:a');
    run(c, 1);
    c.release('owner');
    let gone = false;
    c.depart(() => (gone = true));
    run(c, ELEVATOR_DOOR_SEC + 0.1);
    assert.ok(c.isShut(), 'the helper on its way in does not hold it up');
    assert.equal(c.arrow, 'down');
    run(c, ELEVATOR_FLOOR_SEC + 0.1);
    assert.ok(gone);
    assert.equal(c.at, 'HQ', 'one floor on: the next page counts the rest');
    c.hold('ayudante:a');
    run(c, 2);
    assert.ok(c.isShut());
  });

  test('departing for another office (no destination): it just shuts', () => {
    const c = car();
    c.hold('owner');
    run(c, 1);
    c.release('owner');
    let gone = false;
    c.depart(() => (gone = true));
    run(c, ELEVATOR_DOOR_SEC + 0.1);
    assert.ok(gone);
  });

  test('the doors slide open into the frame, the cabin shows behind, the display lights up', () => {
    const c = car();
    const [cabin, doors] = c.instances();
    assert.ok(cabin.zY < doors.zY);
    const mid = Math.floor((ELEVATOR_DOORWAY.x0 + ELEVATOR_DOORWAY.x1) / 2);
    const y = Math.floor((ELEVATOR_DOORWAY.y0 + ELEVATOR_DOORWAY.y1) / 2);
    assert.notEqual(doors.sprite[y][mid], '', 'shut: the leaves meet in the middle');
    assert.ok(
      doors.sprite[1].some((px) => px === ELEVATOR_LED_ON),
      'the display shows the floor in amber',
    );
    c.hold('owner');
    run(c, 1);
    const open = c.instances()[1];
    assert.equal(open.sprite[y][mid], '', 'open: the doorway is see-through');
    assert.equal(open.sprite[y][ELEVATOR_DOORWAY.x0 + 2], '');
  });

  test('a rider stands inside the doorway, on the sort line between the cabin and the doors', () => {
    const s = spot();
    const c = car();
    const [cabin, doors] = c.instances();
    const p = cabinPoint(s, 0);
    // The owner sorts at his feet + 8.5, a pet at its feet + 8
    assert.ok(p.y + 8.5 > cabin.zY && p.y + 8.5 < doors.zY);
    assert.ok(p.y + 8 > cabin.zY && p.y + 8 < doors.zY);
    assert.deepEqual(frontOf(s), { col: 2, row: 2 });
    assert.notEqual(
      cabinPoint(s, 1).x,
      cabinPoint(s, 2).x,
      'two riders do not stand on each other',
    );
  });
});

// ── The plans ──────────────────────────────────────────────────────────────

function manifests(): unknown[] {
  const dirs = [path.join(root, 'webview-ui/public/assets/furniture')];
  for (const f of fs.readdirSync(path.join(root, 'features')))
    dirs.push(path.join(root, 'features', f, 'assets/furniture'));
  const out: unknown[] = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const p of fs.readdirSync(d)) {
      const m = path.join(d, p, 'manifest.json');
      if (fs.existsSync(m)) out.push(JSON.parse(fs.readFileSync(m, 'utf8')));
    }
  }
  return out;
}
const sizes = footprintLookup(footprintsFromManifests(manifests()));
const read = (rel: string) =>
  JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as PlanLayout;

const FACTORY: Record<string, string> = {
  'layout.json': 'webview-ui/public/assets/default-layout-1.json',
  'layout~agenda.json': 'features/agenda/planos/piso.json',
  'layout~azotea.json': 'features/jardin/planos/azotea.json',
  'layout~mando.json': 'features/mando/planos/piso.json',
};

describe('the plans', () => {
  test('the elevator piece is 2 wide and 3 tall, hung on a wall', () => {
    assert.deepEqual(sizes('ELEVATOR'), { w: 2, h: 3, bg: 2 });
  });

  for (const [file, rel] of Object.entries(FACTORY)) {
    test(`${ELEVATOR_PLANS[file].label}: the factory plan has the elevator where the plan says, and one walks up to its doors`, () => {
      const layout = read(rel);
      const pieces = layout.furniture.filter((p) => p.type === 'ELEVATOR');
      assert.equal(pieces.length, 1);
      assert.deepEqual({ col: pieces[0].col, row: pieces[0].row }, ELEVATOR_PLANS[file].elevator);
      assert.equal(frontProblem(layout, sizes), null);
    });
  }

  test('migrating a saved plan of before: the pieces move, the elevator goes in, and a second run changes nothing', () => {
    // A plan of before, from the factory one: back to how it was
    const after = read('features/agenda/planos/piso.json');
    const before: PlanLayout = {
      ...after,
      furniture: after.furniture
        .filter((p) => p.type !== 'ELEVATOR')
        .map((p) => {
          if (p.type === 'FARMACIA_BOTIQUIN' && p.col === 5 && p.row === 0) return { ...p, col: 4 };
          if (p.type.startsWith('FARMACIA_CRUZ_GRANDE') && p.col === 3 && p.row === 0)
            return { ...p, col: 1 };
          if (p.type === 'FARMACIA_VITRINA' && p.col === 14 && p.row === 2) return { ...p, col: 1 };
          return p;
        }),
    };
    assert.notEqual(frontProblem(before, sizes), null);
    const r = migratePlan(before, ELEVATOR_PLANS['layout~agenda.json'], sizes);
    assert.ok(r.ok, r.notes.join('; '));
    const where = (l: PlanLayout) => l.furniture.map((p) => `${p.type}@${p.col},${p.row}`).sort();
    assert.deepEqual(where(r.layout!), where(after));
    const again = migratePlan(r.layout!, ELEVATOR_PLANS['layout~agenda.json'], sizes);
    assert.ok(again.ok);
    assert.equal(again.layout, null);
  });

  test('migrating stops, changing nothing, when a piece is not where it should be or the new place is taken', () => {
    const after = read('webview-ui/public/assets/default-layout-1.json');
    const noShelf: PlanLayout = {
      ...after,
      furniture: after.furniture.filter((p) => p.type !== 'ELEVATOR'),
    };
    const r = migratePlan(noShelf, ELEVATOR_PLANS['layout.json'], sizes);
    assert.equal(r.ok, false);
    assert.equal(r.layout, null);
    assert.match(r.notes.join(' '), /HOLOCRON_SHELF/);

    const taken: PlanLayout = {
      ...noShelf,
      furniture: [
        ...noShelf.furniture,
        { uid: 'x', type: 'HOLOCRON_SHELF', col: 1, row: 0 },
        { uid: 'y', type: 'PLANT', col: 2, row: 1 },
      ],
    };
    const r2 = migratePlan(taken, ELEVATOR_PLANS['layout.json'], sizes);
    assert.equal(r2.ok, false);
    assert.match(r2.notes.join(' '), /encima/);
  });
});
