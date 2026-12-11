import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { floorButton, MAIN_OFFICE } from '../../../../core/src/offices.js';
import { addFloors, getFloors, setOffices } from '../../../../server/src/officeRegistry.js';
import {
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_FLOOR_ID,
  MANDO_FLOOR_LABEL,
  MANDO_FLOOR_LEVEL,
} from '../../server/constants.js';
import { createMandoFeature, readFloorButton, readGuideName } from '../../server/mandoFeature.js';

const FEATURE_DIR = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(FEATURE_DIR, '..', '..');
const PLAN = JSON.parse(fs.readFileSync(path.join(FEATURE_DIR, 'planos', 'piso.json'), 'utf8')) as {
  cols: number;
  rows: number;
  tiles: number[];
  furniture: Array<{ uid: string; type: string; col: number; row: number }>;
  areas: Array<{ label: string }>;
  areaTiles: Array<string | null>;
};
const WALL = 0;
const VOID = 255;

interface Manifest {
  footprintW: number;
  footprintH: number;
  backgroundTiles?: number;
  canPlaceOnWalls?: boolean;
  canPlaceOnSurfaces?: boolean;
}

/** A piece's manifest, from the shared furniture or from any feature's (the places esbuild.js copies from). */
function manifestOf(type: string): Manifest | null {
  const dirs = [path.join(REPO, 'webview-ui', 'public', 'assets', 'furniture')];
  for (const f of fs.readdirSync(path.join(REPO, 'features')))
    dirs.push(path.join(REPO, 'features', f, 'assets', 'furniture'));
  for (const dir of dirs) {
    const file = path.join(dir, type, 'manifest.json');
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest;
  }
  return null;
}

const tileAt = (c: number, r: number) => PLAN.tiles[r * PLAN.cols + c];
const isFloor = (t: number) => t !== WALL && t !== VOID;

/** Tiles feet can't cross: walls, void, and the non-background rows of every floor piece. */
function blockedTiles(): Set<number> {
  const blocked = new Set<number>();
  for (const f of PLAN.furniture) {
    const m = manifestOf(f.type)!;
    if (m.canPlaceOnWalls || m.canPlaceOnSurfaces) continue;
    for (let r = f.row + (m.backgroundTiles ?? 0); r < f.row + m.footprintH; r++)
      for (let c = f.col; c < f.col + m.footprintW; c++) blocked.add(r * PLAN.cols + c);
  }
  return blocked;
}

describe('mando (server)', () => {
  let home: string;
  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-'));
    setOffices([]);
  });
  afterEach(() => {
    fs.rmSync(home, { recursive: true, force: true });
    setOffices([]);
  });

  it('declares the HQ floor in the basement, under the ground floor', () => {
    const layout = { version: 1, cols: 1, rows: 1, tiles: [1], furniture: [] };
    const feature = createMandoFeature({
      floorLayout: () => layout,
      dataFile: path.join(home, 'x'),
    });
    expect(feature.floors?.()).toEqual([
      { id: 'mando', level: -1, button: 'HQ', label: 'HQ', defaultLayout: layout },
    ]);
    expect([MANDO_FLOOR_ID, MANDO_FLOOR_LEVEL, MANDO_FLOOR_LABEL]).toEqual(['mando', -1, 'HQ']);
    // Next to the Personal floor and the roof garden, it goes last: R, 1, (PB,) HQ
    addFloors(feature.floors!(), 'mando');
    addFloors([{ id: 'agenda', level: 1, label: 'Personal' }], 'agenda');
    addFloors([{ id: 'azotea', level: 0, roof: true, label: 'Roof garden' }], 'jardin');
    expect(getFloors(MAIN_OFFICE).map((f) => f.id)).toEqual(['azotea', 'agenda', 'mando']);
    // Its button says "HQ", not its level
    const hq = getFloors(MAIN_OFFICE).find((f) => f.id === 'mando')!;
    expect(floorButton(hq)).toBe('HQ');
  });

  it('says its level on the button ("S") when mando.json asks for it (ajustes.botonPiso)', () => {
    const dataFile = path.join(home, 'mando.json');
    fs.writeFileSync(dataFile, JSON.stringify({ ajustes: { botonPiso: 's' } }));
    expect(readFloorButton(dataFile)).toBeUndefined();
    const [piso] = createMandoFeature({ dataFile, timers: false }).floors!();
    expect(piso.button).toBeUndefined();
    expect(floorButton(piso)).toBe('S');
    fs.writeFileSync(dataFile, JSON.stringify({ ajustes: { botonPiso: 'otro' } }));
    expect(readFloorButton(dataFile)).toBe('HQ');
    expect(readFloorButton(path.join(home, 'no-existe.json'))).toBe('HQ');
  });

  it('tells a privileged page the guide name from mando.json, the default without it', () => {
    const dataFile = path.join(home, 'mando.json');
    const feature = createMandoFeature({ dataFile, timers: false });
    const sent: Array<Record<string, unknown>> = [];
    const client = { privileged: true, send: (m: Record<string, unknown>) => sent.push(m) };
    const ready = { type: 'webviewReady' } as Parameters<
      NonNullable<typeof feature.handleClientMessage>
    >[0];
    const handle = (c: typeof client) =>
      feature.handleClientMessage!(
        ready,
        c as unknown as Parameters<NonNullable<typeof feature.handleClientMessage>>[1],
      );

    expect(handle(client)).toBe(false);
    fs.writeFileSync(dataFile, JSON.stringify({ version: 1, ajustes: { guia: '  Guía  ' } }));
    handle(client);
    handle({ ...client, privileged: false });
    expect(sent.map(({ type, guia }) => ({ type, guia }))).toEqual([
      { type: 'mandoStatus', guia: MANDO_DEFAULT_GUIDE_NAME },
      { type: 'mandoStatus', guia: 'Guía' },
    ]);
    feature.dispose!();
  });

  it('reads the guide name safely: broken files and empty names give the default', () => {
    const file = path.join(home, 'mando.json');
    fs.writeFileSync(file, '{ roto');
    expect(readGuideName(file)).toBe(MANDO_DEFAULT_GUIDE_NAME);
    fs.writeFileSync(file, JSON.stringify({ ajustes: { guia: '   ' } }));
    expect(readGuideName(file)).toBe(MANDO_DEFAULT_GUIDE_NAME);
    fs.writeFileSync(file, JSON.stringify({ ajustes: { guia: 'x'.repeat(99) } }));
    expect(readGuideName(file).length).toBe(40);
  });
});

describe('mando floor plan (planos/piso.json)', () => {
  it('has its size and one entry per tile', () => {
    expect([PLAN.cols, PLAN.rows]).toEqual([25, 24]);
    expect(PLAN.tiles).toHaveLength(25 * 24);
    expect(PLAN.areaTiles).toHaveLength(25 * 24);
  });

  it('puts the guide in the middle of the square bridge, four tiles into its layer', () => {
    const bridge = PLAN.furniture.find((f) => f.type === 'MANDO_BRIDGE')!;
    const guide = PLAN.furniture.find((f) => f.type === 'MANDO_GUIDE')!;
    // The layer's corner is the bridge's first floor tile, under its top wall
    expect([bridge.col, bridge.row]).toEqual([7, 2]);
    // The tube stands on the layer's center (x 88): tile 4 + 1.5 = 64..88
    expect([guide.col - bridge.col, guide.row - bridge.row]).toEqual([4, 2]);
    expect(PLAN.areaTiles[(guide.row + 3) * PLAN.cols + guide.col + 1]).toBe('Mando');
  });

  it('has every area, each with its main piece inside it', () => {
    const labels = PLAN.areas.map((a) => a.label);
    expect(labels).toEqual(expect.arrayContaining(['Mando', 'Proyectos', 'Taller', 'Agenda']));
    for (const label of labels) expect(PLAN.areaTiles).toContain(label);
    const areaOf = (type: string) => {
      const f = PLAN.furniture.find((p) => p.type === type)!;
      const m = manifestOf(type)!;
      // Wall pieces hang over the wall: their area is the floor just below
      const row = m.canPlaceOnWalls ? f.row + m.footprintH : f.row + m.footprintH - 1;
      return PLAN.areaTiles[row * PLAN.cols + f.col];
    };
    expect(areaOf('MANDO_PLAN_TABLE')).toBe('Proyectos');
    expect(areaOf('MANDO_GUIDE')).toBe('Mando');
    // The workshop is its own room, right of the bridge
    expect(PLAN.areaTiles[4 * PLAN.cols + 21]).toBe('Taller');
    expect(PLAN.areaTiles[6 * PLAN.cols + 18]).toBe('Mando');
  });

  it('has the Agenda room below the hall, with only its pieces that do something', () => {
    const agenda: number[] = [];
    PLAN.areaTiles.forEach((a, i) => a === 'Agenda' && agenda.push(i));
    const cols = agenda.map((i) => i % PLAN.cols);
    const rows = agenda.map((i) => Math.floor(i / PLAN.cols));
    // Interior 15x5, under the bridge and its hall
    expect([Math.min(...cols), Math.max(...cols), Math.min(...rows), Math.max(...rows)]).toEqual([
      5, 19, 18, 22,
    ]);
    // The console opens the agenda panel; the week map and the task list show it; the clock and the music player
    // work as anywhere else. The old room's ornaments (radar, beacons, globe, plants...) did not move.
    expect(
      PLAN.furniture
        .filter((f) => f.row >= 15)
        .map((f) => f.type)
        .sort(),
    ).toEqual([
      'AGENDA_CONSOLE',
      'AGENDA_TASKS',
      'AGENDA_WEEK_MAP',
      'JUKEBOX_CLASSIC',
      'MANDO_CLOCK',
    ]);
    // The doors' column stays free from the hall down
    const tapan = PLAN.furniture.filter((f) => {
      const m = manifestOf(f.type)!;
      return f.row + m.footprintH - 1 >= 14 && f.col <= 12 && f.col + m.footprintW - 1 >= 12;
    });
    expect(tapan).toEqual([]);
  });

  it('uses only pieces that exist, each on a place that takes it', () => {
    for (const f of PLAN.furniture) {
      const m = manifestOf(f.type);
      expect(m, f.type).not.toBeNull();
      const bottom = f.row + m!.footprintH - 1;
      for (let c = f.col; c < f.col + m!.footprintW; c++) {
        if (m!.canPlaceOnWalls) expect(tileAt(c, bottom), f.uid).toBe(WALL);
        else
          for (let r = f.row + (m!.backgroundTiles ?? 0); r <= bottom; r++)
            expect(isFloor(tileAt(c, r)), `${f.uid} ${c},${r}`).toBe(true);
      }
    }
    expect(new Set(PLAN.furniture.map((f) => f.uid)).size).toBe(PLAN.furniture.length);
  });

  it('can be walked end to end: every free floor tile is reachable from the guide', () => {
    const blocked = blockedTiles();
    const free = (i: number) => isFloor(PLAN.tiles[i]) && !blocked.has(i);
    const start = 5 * PLAN.cols + 14; // in front of the guide
    expect(free(start)).toBe(true);
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const i = queue.shift()!;
      const c = i % PLAN.cols;
      const next = [
        i - PLAN.cols,
        i + PLAN.cols,
        c > 0 ? i - 1 : -1,
        c < PLAN.cols - 1 ? i + 1 : -1,
      ];
      for (const n of next)
        if (n >= 0 && n < PLAN.tiles.length && !seen.has(n) && free(n)) {
          seen.add(n);
          queue.push(n);
        }
    }
    const unreachable = PLAN.tiles.map((_, i) => i).filter((i) => free(i) && !seen.has(i));
    expect(unreachable.map((i) => [i % PLAN.cols, Math.floor(i / PLAN.cols)])).toEqual([]);
    // And every main piece has a free tile next to it to stand on
    for (const type of ['MANDO_GUIDE', 'MANDO_PLAN_TABLE', 'AGENDA_CONSOLE']) {
      const f = PLAN.furniture.find((p) => p.type === type)!;
      const m = manifestOf(type)!;
      const around: number[] = [];
      for (let c = f.col - 1; c <= f.col + m.footprintW; c++)
        for (let r = f.row; r <= f.row + m.footprintH; r++) around.push(r * PLAN.cols + c);
      expect(
        around.some((i) => seen.has(i)),
        type,
      ).toBe(true);
    }
  });
});

describe('the bridge (Puente, the mock-up layer)', () => {
  it('keeps every piece inside the map, with no two pieces on the same tile', () => {
    const floor = new Map<number, string>();
    const wall = new Map<number, string>();
    for (const f of PLAN.furniture) {
      const m = manifestOf(f.type)!;
      expect(f.col, f.uid).toBeGreaterThanOrEqual(0);
      expect(f.row, f.uid).toBeGreaterThanOrEqual(0);
      expect(f.col + m.footprintW, f.uid).toBeLessThanOrEqual(PLAN.cols);
      expect(f.row + m.footprintH, f.uid).toBeLessThanOrEqual(PLAN.rows);
      // Rugs lie under the rest; wall pieces only clash with other wall pieces
      if (f.type.startsWith('RUG')) continue;
      const usados = m.canPlaceOnWalls ? wall : floor;
      for (
        let r = f.row + (m.canPlaceOnWalls ? 0 : (m.backgroundTiles ?? 0));
        r < f.row + m.footprintH;
        r++
      )
        for (let c = f.col; c < f.col + m.footprintW; c++) {
          const i = r * PLAN.cols + c;
          expect(usados.get(i), `${f.uid} on ${usados.get(i)} at ${c},${r}`).toBeUndefined();
          usados.set(i, f.uid);
        }
    }
  });

  it('can reach every room and area on foot from the bridge', () => {
    const blocked = blockedTiles();
    const free = (i: number) => isFloor(PLAN.tiles[i]) && !blocked.has(i);
    const start = 5 * PLAN.cols + 14;
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const i = queue.shift()!;
      const c = i % PLAN.cols;
      for (const n of [
        i - PLAN.cols,
        i + PLAN.cols,
        c > 0 ? i - 1 : -1,
        c < PLAN.cols - 1 ? i + 1 : -1,
      ])
        if (n >= 0 && n < PLAN.tiles.length && !seen.has(n) && free(n)) {
          seen.add(n);
          queue.push(n);
        }
    }
    for (const { label } of PLAN.areas) {
      const pisadas = PLAN.areaTiles
        .map((a, i) => (a === label && seen.has(i) ? i : -1))
        .filter((i) => i >= 0);
      expect(pisadas.length, label).toBeGreaterThan(0);
    }
  });

  it('walks only on the bridge floor, keeps the doors open and leaves the lift spot to the elevator', () => {
    // Under each console and the big one: empty tiles, the layer draws them and nobody walks on them
    for (const [c, r] of [
      [8, 4],
      [8, 6],
      [8, 8],
      [15, 4],
      [16, 6],
      [15, 8],
      [12, 10],
    ])
      expect(tileAt(c, r), `${c},${r}`).toBe(VOID);
    // Doors to Proyectos and the workshop, the hall's and the Agenda's
    for (const [c, r] of [
      [6, 6],
      [18, 6],
      [12, 14],
      [12, 17],
    ])
      expect(isFloor(tileAt(c, r)), `${c},${r}`).toBe(true);
    // The lift's spot in the hall (2x2 floor) and the wall above it, with nothing on them
    for (const [c, r] of [
      [10, 15],
      [11, 15],
      [10, 16],
      [11, 16],
    ])
      expect(isFloor(tileAt(c, r)), `${c},${r}`).toBe(true);
    expect([tileAt(10, 14), tileAt(11, 14)]).toEqual([WALL, WALL]);
    const encima = PLAN.furniture.filter((f) => {
      const m = manifestOf(f.type)!;
      return (
        f.col <= 11 &&
        f.col + m.footprintW - 1 >= 10 &&
        f.row <= 16 &&
        f.row + m.footprintH - 1 >= 14
      );
    });
    // Only the elevator itself, hung on the wall of row 14 over columns 10-11
    expect(encima.map((f) => [f.type, f.col, f.row])).toEqual([['ELEVATOR', 10, 12]]);
  });
});
