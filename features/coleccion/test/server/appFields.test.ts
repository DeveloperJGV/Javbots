import { describe, expect, it } from 'vitest';

import {
  collectorOf,
  gameFileContent,
  medalCounts,
  medalOf,
  medalOfValue,
  mostValuable,
  normalizeGame,
  rarityOf,
  readCollection,
  releaseOf,
  splitCounts,
  tierOf,
  valueDollars,
} from '../../core/index.js';

const TODAY = '2026-12-01';
const GAME = { wanted: false } as const;

describe('value medals (as the phone app works them out)', () => {
  it('cuts at 50, 100, 250 and 1000 dollars', () => {
    expect(tierOf(49.99)).toBeNull();
    expect(tierOf(50)).toBe('bronce');
    expect(tierOf(99)).toBe('bronce');
    expect(tierOf(100)).toBe('plata');
    expect(tierOf(250)).toBe('oro');
    expect(tierOf(999)).toBe('oro');
    expect(tierOf(1000)).toBe('diamante');
  });

  it('takes usd first, then mxn / rate; nothing without a rate', () => {
    expect(valueDollars({ usd: 120, mxn: 9999, rate: 18 })).toBe(120);
    expect(valueDollars({ mxn: 1800, rate: 18 })).toBe(100);
    expect(valueDollars({ mxn: 1800 })).toBe(0);
    expect(valueDollars({ usd: 0, mxn: 0 })).toBe(0);
    expect(valueDollars('300')).toBe(0);
    expect(medalOfValue({ mxn: 4600, rate: 18.4 })?.tier).toBe('oro');
  });

  it('marks an asking price and the owner’s own value', () => {
    expect(medalOfValue({ usd: 60, kind: 'anuncio' })).toMatchObject({
      tier: 'bronce',
      asking: true,
      own: false,
    });
    expect(medalOfValue({ usd: 60, kind: 'propio' })).toMatchObject({ asking: false, own: true });
    expect(medalOfValue({ usd: 60, kind: 'venta' })).toMatchObject({ asking: false, own: false });
  });

  it('only on owned games', () => {
    const v = { usd: 500 };
    expect(medalOf(GAME, v)?.tier).toBe('oro');
    expect(medalOf({ wanted: true }, v)).toBeNull();
    expect(medalOf({ wanted: false, kind: 'consola' }, v)).toBeNull();
    expect(medalOf({ wanted: false, kind: 'accesorio' }, v)).toBeNull();
  });

  it('ranks the most valuable and counts the tiers', () => {
    const g = (title: string, usd: number) => ({
      title,
      collector: collectorOf({ value: { usd } }),
    });
    const games = [g('B', 300), g('A', 300), g('C', 1200), g('D', 10), g('E', 60)];
    expect(mostValuable(games, 3).map((x) => x.title)).toEqual(['C', 'A', 'B']);
    expect(medalCounts(games)).toEqual({ bronce: 1, plata: 0, oro: 2, diamante: 1 });
  });
});

describe('rarity', () => {
  it('marks a game’s rare levels and a machine’s special ones, never the other kind’s', () => {
    expect(rarityOf(GAME, { level: 'raro' })?.marked).toBe(true);
    expect(rarityOf(GAME, { level: 'muy_raro' })?.marked).toBe(true);
    expect(rarityOf(GAME, { level: 'poco_comun' })?.marked).toBe(false);
    expect(rarityOf(GAME, { level: 'limitada' })?.marked).toBe(false);
    const machine = { wanted: false, kind: 'consola' } as const;
    expect(rarityOf(machine, { level: 'especial' })?.marked).toBe(true);
    expect(rarityOf(machine, { level: 'escasa' })?.marked).toBe(true);
    expect(rarityOf(machine, { level: 'serie' })?.marked).toBe(false);
    expect(rarityOf(machine, { level: 'raro' })?.marked).toBe(false);
    expect(rarityOf({ wanted: true }, { level: 'raro' })?.marked).toBe(false);
    expect(rarityOf(GAME, { level: 'legendario' })).toBeNull();
  });

  it('keeps its reason and sources, only web links, at most six', () => {
    const r = rarityOf(GAME, {
      level: 'raro',
      reason: 'Tiraje corto',
      kind: 'propio',
      signals: [
        { what: 'Pocas copias', source: 'Foro', url: 'https://example.com/a' },
        { what: 'Malo', source: 'x', url: 'javascript:alert(1)' },
        ...Array.from({ length: 8 }, (_, i) => ({ what: `s${i}`, source: 'y' })),
      ],
    });
    expect(r?.reason).toBe('Tiraje corto');
    expect(r?.own).toBe(true);
    expect(r?.signals).toHaveLength(6);
    expect(r?.signals[0].url).toBe('https://example.com/a');
    expect(r?.signals[1].url).toBe('');
  });

  it('reads a release year only in range', () => {
    expect(releaseOf({ year: 1998, source: 'Wiki' })?.year).toBe(1998);
    expect(releaseOf({ year: '2001' })?.year).toBe(2001);
    expect(releaseOf({ year: 1800 })).toBeNull();
  });
});

/** A piece as the phone app writes it: its order, then everything the office does not edit. */
const APP_PIECE = {
  id: 'abc123def456',
  title: 'Juego inventado',
  platform: 'snes',
  wanted: false,
  region: 'ntsc-u',
  condition: 'completo',
  progress: '',
  players: 2,
  coop: true,
  length: '',
  series: '',
  owner: '',
  notes: '',
  price: '',
  seenAt: '',
  addedAt: '2026-11-01',
  lastPlayed: '',
  updatedAt: '2026-11-30T10:00:00Z',
  coverArt: {
    source: 'wikipedia',
    key: 'Portada.png',
    at: '2026-11-30T10:00:00Z',
    type: 'png',
    license: 'Fair use',
    author: 'Alguien',
  },
  edition: 'Primera',
  purchase: { price: 900, currency: 'MXN', place: 'Tianguis', date: '2026-10-02' },
  contents: { box: true, manual: true, media: true, extras: 'Póster', state: 'bueno' },
  value: {
    usd: 300,
    mxn: 5514,
    rate: 18.38,
    basis: 'completo',
    kind: 'venta',
    source: 'PriceCharting',
    url: 'https://example.com/v',
    at: '2026-11-30',
    note: 'promedio',
  },
  rarity: {
    level: 'raro',
    reason: 'Tiraje corto',
    signals: [{ what: 'Pocas copias', source: 'Foro', url: 'https://example.com/r' }],
    at: '2026-11-30',
    kind: 'ia',
  },
  release: {
    year: 1995,
    kind: 'fuente',
    source: 'Wikipedia',
    url: 'https://example.com/w',
    at: '2026-11-30',
  },
  mediaArt: { source: 'subida', at: '2026-11-30T10:00:00Z', type: 'jpg' },
  futureField: { anything: [1, 2, 3] },
};

describe('the phone app’s file', () => {
  it('goes back byte for byte, in the same key order', () => {
    const file = { version: 1, games: [APP_PIECE] };
    const read = readCollection(JSON.parse(JSON.stringify(file)), TODAY);
    expect(read.problems).toEqual([]);
    const back = gameFileContent(read.games[0].game, read.games[0].unknown);
    expect(JSON.stringify(back)).toBe(JSON.stringify(APP_PIECE));
  });

  it('shows everything it wrote, and the same after a trip over the wire', () => {
    const read = readCollection({ version: 1, games: [APP_PIECE] }, TODAY).games[0];
    const c = collectorOf(read.unknown, read.game);
    expect(c?.medal).toEqual({ tier: 'oro', usd: 300, mxn: 5514, asking: false, own: false });
    expect(c?.rarity).toMatchObject({ level: 'raro', marked: true, reason: 'Tiraje corto' });
    expect(c?.release).toMatchObject({ year: 1995, source: 'Wikipedia' });
    expect(c?.contents).toMatchObject({ box: true, extras: 'Póster', state: 'bueno' });
    expect(c?.mediaArt).toBe('subida');
    expect(c).toMatchObject({
      paidPlace: 'Tianguis',
      paidDate: '2026-10-02',
      worthBasis: 'completo',
    });
    const wire = JSON.parse(JSON.stringify({ ...read.game, collector: c }));
    expect(normalizeGame(wire, TODAY)?.game.collector).toEqual(c);
  });

  it('a machine with a value gets no medal but keeps its worth', () => {
    const c = collectorOf(
      { value: { usd: 2000 }, rarity: { level: 'limitada' } },
      { wanted: false, kind: 'consola' },
    );
    expect(c?.medal).toBeUndefined();
    expect(c?.worthUsd).toBe(2000);
    expect(c?.rarity?.marked).toBe(true);
  });
});

describe('splitCounts (one entry per piece, as in the phone app)', () => {
  const seq = () => {
    let i = 0;
    return () => ((i++ * 7919) % 1000) / 1000;
  };
  const mic = {
    id: 'mic000000001',
    title: 'Micrófono',
    platform: 'ps2',
    kind: 'accesorio',
    count: 3,
    model: 'X-1',
    works: 'funciona',
    coverArt: { source: 'subida', key: '', at: '2026-01-01T00:00:00Z', type: 'png' },
  };

  it('splits a count into that many entries, in place, with fresh ids and no count', () => {
    const before = {
      version: 1,
      games: [
        { id: 'aaa000000001', title: 'A' },
        mic,
        { id: 'bbb000000001', title: 'B', count: 1 },
      ],
      trash: [{ id: 'ttt000000001' }],
      other: 'kept',
    };
    const r = splitCounts(JSON.parse(JSON.stringify(before)), seq());
    const games = r.data.games as Record<string, unknown>[];
    expect(games.map((g) => g.title)).toEqual(['A', 'Micrófono', 'Micrófono', 'Micrófono', 'B']);
    expect(games.some((g) => 'count' in g)).toBe(false);
    expect(games[1].id).toBe('mic000000001');
    const ids = new Set(games.map((g) => g.id));
    expect(ids.size).toBe(5);
    expect(ids.has('ttt000000001')).toBe(false);
    expect(games[2]).toMatchObject({ model: 'X-1', works: 'funciona', kind: 'accesorio' });
    expect(r).toMatchObject({ split: 1, added: 2 });
    expect(r.images).toEqual([
      { from: 'mic000000001', to: games[2].id, what: 'portada', type: 'png' },
      { from: 'mic000000001', to: games[3].id, what: 'portada', type: 'png' },
    ]);
    expect(r.data.trash).toEqual(before.trash);
    expect(r.data.other).toBe('kept');
    // The copies are independent objects
    (games[2].coverArt as Record<string, unknown>).key = 'changed';
    expect((games[1].coverArt as Record<string, unknown>).key).toBe('');
  });

  it('leaves a file without counts as it is', () => {
    const file = { version: 1, games: [{ id: 'aaa000000001' }] };
    const r = splitCounts(file);
    expect(r.data).toBe(file);
    expect(r.added).toBe(0);
  });

  it('the split file reads with the same number of pieces', () => {
    const file = { version: 1, games: [mic] };
    const pieces = (raw: unknown) =>
      readCollection(raw, TODAY).games.reduce((n, g) => n + (g.game.count ?? 1), 0);
    expect(pieces(splitCounts(JSON.parse(JSON.stringify(file)), seq()).data)).toBe(pieces(file));
  });
});
