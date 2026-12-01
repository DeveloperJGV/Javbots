import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { separateCounts } from '../../server/separarCount.js';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sep-count-'));
  dirs.push(dir);
  fs.mkdirSync(path.join(dir, 'coleccion', 'portadas'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'coleccion', 'portadas', 'mic000000001.png'), 'PNGDATA');
  const file = {
    version: 1,
    games: [
      { id: 'aaa000000001', title: 'A' },
      {
        id: 'mic000000001',
        title: 'Micro',
        kind: 'accesorio',
        count: 3,
        coverArt: { source: 'subida', type: 'png' },
      },
    ],
  };
  fs.writeFileSync(path.join(dir, 'coleccion.json'), JSON.stringify(file));
  return dir;
}

describe('separateCounts (run by a person, never by the office)', () => {
  it('a dry run counts and writes nothing', () => {
    const dir = setup();
    const before = fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8');
    const r = separateCounts({ pixelDir: dir, date: '2026-12-01', dryRun: true });
    expect(r).toMatchObject({ split: 1, added: 2, copied: 2, missing: 0 });
    expect(fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8')).toBe(before);
    expect(fs.readdirSync(dir).filter((f) => f.includes('backup'))).toEqual([]);
  });

  it('backs up, splits, copies each cover and verifies', () => {
    const dir = setup();
    const before = fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8');
    const r = separateCounts({ pixelDir: dir, date: '2026-12-01' });
    expect(r.verified.length).toBeGreaterThanOrEqual(5);
    const backup = path.join(dir, 'coleccion.backup-antes-separar-count-2026-12-01.json');
    expect(fs.readFileSync(backup, 'utf8')).toBe(before);
    const games = JSON.parse(fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8'))
      .games as Record<string, unknown>[];
    expect(games).toHaveLength(4);
    expect(games.some((g: Record<string, unknown>) => 'count' in g)).toBe(false);
    for (const g of games.slice(1, 4)) {
      const cover = path.join(dir, 'coleccion', 'portadas', `${g.id}.png`);
      expect(fs.readFileSync(cover, 'utf8')).toBe('PNGDATA');
    }
  });

  it('a second run changes nothing', () => {
    const dir = setup();
    separateCounts({ pixelDir: dir, date: '2026-12-01' });
    const after = fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8');
    const again = separateCounts({ pixelDir: dir, date: '2026-12-01' });
    expect(again).toMatchObject({ split: 0, added: 0 });
    expect(fs.readFileSync(path.join(dir, 'coleccion.json'), 'utf8')).toBe(after);
  });
});
