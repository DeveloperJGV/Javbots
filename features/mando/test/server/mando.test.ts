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
import { createMandoFeature, readGuideName } from '../../server/mandoFeature.js';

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

  it('declares the HQ floor, above Personal and under the roof', () => {
    const layout = { version: 1, cols: 1, rows: 1, tiles: [1], furniture: [] };
    const feature = createMandoFeature({
      floorLayout: () => layout,
      dataFile: path.join(home, 'x'),
    });
    expect(feature.floors?.()).toEqual([
      { id: 'mando', level: 2, button: 'HQ', label: 'HQ', defaultLayout: layout },
    ]);
    expect([MANDO_FLOOR_ID, MANDO_FLOOR_LEVEL, MANDO_FLOOR_LABEL]).toEqual(['mando', 2, 'HQ']);
    // Next to the Personal floor and the roof garden, it gets its own button between them
    addFloors(feature.floors!(), 'mando');
    addFloors([{ id: 'agenda', level: 1, label: 'Personal' }], 'agenda');
    addFloors([{ id: 'azotea', level: 0, roof: true, label: 'Roof garden' }], 'jardin');
    expect(getFloors(MAIN_OFFICE).map((f) => f.id)).toEqual(['azotea', 'mando', 'agenda']);
    // Its button says "HQ", not its level
    const hq = getFloors(MAIN_OFFICE).find((f) => f.id === 'mando')!;
    expect(floorButton(hq)).toBe('HQ');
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
    expect([PLAN.cols, PLAN.rows]).toEqual([37, 21]);
    expect(PLAN.tiles).toHaveLength(37 * 21);
    expect(PLAN.areaTiles).toHaveLength(37 * 21);
  });

  it('puts the guide in the exact center of its room', () => {
    const guide = PLAN.furniture.find((f) => f.type === 'MANDO_GUIDE')!;
    const m = manifestOf('MANDO_GUIDE')!;
    // The room's floor: cols 10-26, rows 2-9
    expect(guide.col + m.footprintW / 2).toBe((10 + 27) / 2);
    expect(guide.row + m.footprintH / 2).toBe((2 + 10) / 2);
    expect(PLAN.areaTiles[(guide.row + 2) * PLAN.cols + guide.col + 1]).toBe('Mando');
  });

  it('has every area, each with its main piece inside it', () => {
    const labels = PLAN.areas.map((a) => a.label);
    expect(labels).toEqual(
      expect.arrayContaining(['Mando', 'Lista', 'Qué viene', 'Proyectos', 'Taller', 'Agenda']),
    );
    for (const label of labels) expect(PLAN.areaTiles).toContain(label);
    const areaOf = (type: string) => {
      const f = PLAN.furniture.find((p) => p.type === type)!;
      const m = manifestOf(type)!;
      // Wall pieces hang over the wall: their area is the floor just below
      const row = m.canPlaceOnWalls ? f.row + m.footprintH : f.row + m.footprintH - 1;
      return PLAN.areaTiles[row * PLAN.cols + f.col];
    };
    expect(areaOf('MANDO_LIST_PODIUM')).toBe('Lista');
    expect(areaOf('MANDO_UPCOMING_BOARD')).toBe('Qué viene');
    expect(areaOf('MANDO_PLAN_TABLE')).toBe('Proyectos');
    expect(areaOf('MANDO_WORKBENCH')).toBe('Taller');
  });

  it('leaves the Agenda room the size of the Personal floor one, empty for its furniture', () => {
    const agenda: number[] = [];
    PLAN.areaTiles.forEach((a, i) => a === 'Agenda' && agenda.push(i));
    const cols = agenda.map((i) => i % PLAN.cols);
    const rows = agenda.map((i) => Math.floor(i / PLAN.cols));
    // Interior 17x8 like features/agenda (cols 1-17, rows 2-9), moved by (9, 10)
    expect([Math.min(...cols), Math.max(...cols), Math.min(...rows), Math.max(...rows)]).toEqual([
      10, 26, 12, 19,
    ]);
    expect(PLAN.furniture.filter((f) => f.row >= 10)).toEqual([]);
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
    const start = 9 * PLAN.cols + 18; // in front of the guide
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
    for (const type of [
      'MANDO_GUIDE',
      'MANDO_LIST_PODIUM',
      'MANDO_PLAN_TABLE',
      'MANDO_WORKBENCH',
    ]) {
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
