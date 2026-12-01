import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import {
  buildShelves,
  collectorOf,
  emptyGame,
  type Game,
  gameFileContent,
  normalizeCoverArt,
  normalizeGame,
  readCollection,
  runSearches,
  tonightCandidates,
  totals,
} from '../../core/index.js';
import { createColeccionFeature } from '../../server/coleccionFeature.js';

const TODAY = '2026-11-28';
const homes: string[] = [];

afterEach(() => {
  for (const h of homes.splice(0)) fs.rmSync(h, { recursive: true, force: true });
});

/** A game written the way the phone app writes a console with its collector fields (invented example data). */
const PHONE_CONSOLE = {
  id: 'cons0001',
  title: 'Consola de ejemplo',
  platform: 'nes',
  kind: 'consola',
  wanted: false,
  region: 'ntsc-u',
  condition: 'suelto',
  progress: '',
  players: 0,
  coop: false,
  length: '',
  series: '',
  owner: '',
  notes: '',
  price: '',
  seenAt: '',
  addedAt: '2026-11-20',
  lastPlayed: '',
  updatedAt: '2026-11-20T10:00:00.000Z',
  coverArt: {
    source: 'commons',
    key: 'Ejemplo-consola.png',
    at: '2026-11-22T18:30:00.123Z',
    type: 'png',
    license: 'Public domain',
    author: 'Alguien',
  },
  edition: 'Edición de ejemplo',
  purchase: { price: 900, currency: 'MXN', place: 'Un tianguis', date: '2026-11-03' },
  contents: { box: false, manual: false, media: true, extras: '', state: 'bueno' },
  value: {
    usd: 0,
    mxn: 1500,
    rate: 18.4,
    basis: 'suelto',
    kind: 'propio',
    source: '',
    url: '',
    at: '2026-11-23',
    note: '',
  },
  mediaArt: { source: 'launchbox', key: 'abc.png', at: '2026-11-22T18:30:00.123Z', type: 'png' },
};

describe('coleccion: consoles and accessories in the same games list', () => {
  it('reads kind, count, model and works, and writes kind after the platform and its own fields last', () => {
    const r = normalizeGame(
      { ...PHONE_CONSOLE, count: 4, model: 'NES-001', works: 'funciona', other: 1 },
      TODAY,
    );
    expect(r).not.toBeNull();
    const g = r!.game;
    expect(g).toMatchObject({ kind: 'consola', count: 4, model: 'NES-001', works: 'funciona' });
    const keys = Object.keys(gameFileContent(g, r!.unknown));
    expect(keys.slice(0, 4)).toEqual(['id', 'title', 'platform', 'kind']);
    // The phone app's fields stay where it writes them, then whatever else, then the office's own
    expect(keys.slice(-9)).toEqual([
      'edition',
      'purchase',
      'contents',
      'value',
      'mediaArt',
      'other',
      'count',
      'model',
      'works',
    ]);
  });

  it('a game file (no kind, no new fields) is written byte for byte as it was', () => {
    const file = {
      version: 1,
      games: [
        {
          ...emptyGame('2026-01-01', 'snes'),
          id: 'juego001',
          title: 'Juego de ejemplo',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      trash: [],
    };
    const read = readCollection(file, TODAY);
    const back = read.games.map((r) => gameFileContent(r.game, r.unknown));
    expect(JSON.stringify(back)).toBe(JSON.stringify(file.games));
  });

  it('a file written by the phone app goes through the office unchanged', () => {
    const read = readCollection({ version: 1, games: [PHONE_CONSOLE], trash: [] }, TODAY);
    expect(read.problems).toEqual([]);
    const back = gameFileContent(read.games[0].game, read.games[0].unknown);
    expect(JSON.stringify(back)).toBe(JSON.stringify(PHONE_CONSOLE));
  });

  it('keeps covers from the phone app sources, with the credit of a free image', () => {
    expect(normalizeCoverArt(PHONE_CONSOLE.coverArt)).toEqual(PHONE_CONSOLE.coverArt);
    for (const source of ['launchbox', 'wikipedia'])
      expect(
        normalizeCoverArt({
          source,
          key: 'en:Algo.jpg',
          at: '2026-11-22T18:30:00.123Z',
          type: 'jpg',
        }),
      ).not.toBeNull();
    expect(
      normalizeCoverArt({ source: 'otra', key: 'x', at: '2026-11-22T18:30:00.123Z', type: 'jpg' }),
    ).toBeNull();
  });

  it('shows what the phone app wrote: edition, what it cost and what it is worth', () => {
    const { game, unknown } = normalizeGame(PHONE_CONSOLE, TODAY)!;
    // A console: its worth shows, with no medal
    expect(collectorOf(unknown, game)).toEqual({
      edition: 'Edición de ejemplo',
      paid: 900,
      paidCurrency: 'MXN',
      worth: 1500,
      worthUsd: 0,
      worthKind: 'propio',
      worthAt: '2026-11-23',
      worthBasis: 'suelto',
      paidPlace: 'Un tianguis',
      paidDate: '2026-11-03',
      contents: { box: false, manual: false, media: true, extras: '', state: 'bueno' },
      mediaArt: 'launchbox',
    });
    // Dollars with a rate become pesos; "asked, no price" (both 0) is no worth
    expect(collectorOf({ value: { usd: 10, mxn: 0, rate: 18 } })?.worth).toBe(180);
    expect(collectorOf({ value: { usd: 0, mxn: 0, rate: 0 } })?.worth).toBe(0);
    expect(collectorOf({})).toBeUndefined();
    // Never more than what the app allows, never negative
    expect(collectorOf({ purchase: { price: -5 } })?.paid).toBe(0);
  });

  it('a wanted machine says nothing about working; count 1 and empty fields are not written', () => {
    const g = normalizeGame(
      {
        title: 'Bazuca de ejemplo',
        platform: 'snes',
        kind: 'accesorio',
        wanted: true,
        works: 'falla',
        count: 1,
      },
      TODAY,
    )!.game;
    expect(g.works).toBeUndefined();
    const out = gameFileContent(g);
    expect(out).not.toHaveProperty('count');
    expect(out).not.toHaveProperty('model');
    expect(out).not.toHaveProperty('works');
    expect(normalizeGame({ title: 'x', kind: 'juguete' }, TODAY)!.problems[0]).toContain('tipo');
  });

  it('shelves: machines stand apart, a console with only machines gets its shelf, totals count pieces', () => {
    const g = (extra: Partial<Game>): Game => ({
      ...emptyGame(TODAY, 'nes'),
      title: 'x',
      ...extra,
    });
    const items = [
      g({ id: 'a1', title: 'Juego A' }),
      g({ id: 'm1', title: 'Pistola de ejemplo', kind: 'accesorio' }),
      g({ id: 'm2', title: 'Consola de ejemplo', kind: 'consola' }),
      g({ id: 'm3', title: 'Guitarra de ejemplo', kind: 'accesorio', platform: 'xone', count: 2 }),
    ];
    const shelves = buildShelves(items, true);
    expect(shelves.map((s) => s.platform)).toEqual(['nes', 'xone']);
    expect(shelves[0].owned).toBe(1);
    expect(shelves[0].machines.map((m) => m.id)).toEqual(['m2', 'm1']);
    expect(shelves[1].owned).toBe(0);
    expect(shelves[1].runs).toEqual([]);
    expect(totals(items)).toEqual({ owned: 1, wanted: 0, platforms: 1, machines: 4 });
    // Not something to play tonight, and no cover search
    expect(
      tonightCandidates(items, { players: 1, time: 'tarde', mood: 'cualquiera', platform: '' }).map(
        (x) => x.id,
      ),
    ).toEqual(['a1']);
    expect(runSearches(items[1], undefined, true)).toBe(false);
  });
});

describe('coleccion feature: machines over the wire', () => {
  function setup() {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'coleccion-mach-'));
    homes.push(home);
    const pixel = path.join(home, '.pixel-agents');
    fs.mkdirSync(pixel, { recursive: true });
    const file = path.join(pixel, 'coleccion.json');
    fs.writeFileSync(
      file,
      `${JSON.stringify({ version: 1, games: [PHONE_CONSOLE], trash: [] }, null, 2)}\n`,
    );
    let t = Date.parse('2026-11-28T20:00:00.000Z');
    const feature = createColeccionFeature({ home, now: () => (t += 1000) });
    const sent: Record<string, unknown>[] = [];
    const c: FeatureClient = { privileged: true, send: (m) => sent.push(m) };
    feature.connect?.(c);
    const last = (type: string) => [...sent].reverse().find((m) => m.type === type);
    const msg = (m: Record<string, unknown>) => feature.handleClientMessage?.(m, c);
    return { file, msg, last };
  }

  it('sends machines with what the phone app wrote, and saving one never writes that view nor loses the fields', () => {
    const { file, msg, last } = setup();
    msg({ type: 'coleccionOpen' });
    const status = last('coleccionStatus') as { games: Game[] };
    const wire = status.games[0];
    expect(wire).toMatchObject({ kind: 'consola', collector: { worth: 1500, paid: 900 } });
    expect(wire.coverArt).toMatchObject({ source: 'commons', license: 'Public domain' });

    // The page edits it (and sends back the collector view, even a changed one): only its own fields change
    msg({
      type: 'coleccionSave',
      requestId: 'r1',
      game: {
        ...wire,
        model: 'NES-001',
        count: 2,
        works: 'carcasa-rota',
        collector: { ...wire.collector, worth: 1 },
      },
    });
    expect(last('coleccionResult')).toMatchObject({ ok: true, id: 'cons0001' });
    const saved = JSON.parse(fs.readFileSync(file, 'utf8')).games[0];
    expect(saved).not.toHaveProperty('collector');
    expect(saved.value).toEqual(PHONE_CONSOLE.value);
    expect(saved.purchase).toEqual(PHONE_CONSOLE.purchase);
    expect(saved.coverArt).toEqual(PHONE_CONSOLE.coverArt);
    expect(saved.mediaArt).toEqual(PHONE_CONSOLE.mediaArt);
    expect(saved).toMatchObject({
      kind: 'consola',
      model: 'NES-001',
      count: 2,
      works: 'carcasa-rota',
    });
  });

  it('adds a new accessory from the page', () => {
    const { file, msg, last } = setup();
    msg({
      type: 'coleccionSave',
      requestId: 'r2',
      game: {
        ...emptyGame('', 'x360'),
        title: 'Micrófono de ejemplo',
        kind: 'accesorio',
        count: 4,
      },
    });
    const res = last('coleccionResult') as { ok: boolean; id: string };
    expect(res.ok).toBe(true);
    const games = JSON.parse(fs.readFileSync(file, 'utf8')).games;
    expect(games.find((g: { id: string }) => g.id === res.id)).toMatchObject({
      kind: 'accesorio',
      count: 4,
      platform: 'x360',
    });
  });
});
