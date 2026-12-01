import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  buildShelves,
  emptyGame,
  type Game,
  groupRepeatedPieces,
  moveFocus,
  pieceFamilyOf,
  physicalPieces,
  pieceWords,
  shelfStops,
  shownIdOf,
  totals,
} from '../../core/index.js';
import { createCollectionStore } from '../../server/collectionStore.js';

let n = 0;
/** An invented piece: a game unless `extra` says otherwise. */
const piece = (title: string, platform: string, extra: Partial<Game> = {}): Game => ({
  ...emptyGame('2026-11-28', platform),
  id: `p${String(++n).padStart(7, '0')}`,
  title,
  updatedAt: '2026-11-28T07:11:23.000Z',
  ...extra,
});
const acc = (title: string, platform: string, extra: Partial<Game> = {}) =>
  piece(title, platform, { kind: 'accesorio', ...extra });

/** Shapes of the items, for short asserts: a title, or `label ×N [titles newest first]`. */
const shape = (pieces: Game[]) =>
  groupRepeatedPieces(pieces).map((it) =>
    it.kind === 'single'
      ? it.game.title
      : `${it.label} ×${it.members.length} [${it.members.map((m) => m.title).join(' | ')}]`,
  );

describe('pieceFamilyOf', () => {
  it('splits words like the phone app: lowercase, no accents, on anything not a-z0-9', () => {
    expect(pieceWords('Micrófono de Rock-Band (Wii)')).toEqual([
      'microfono',
      'de',
      'rock',
      'band',
      'wii',
    ]);
  });

  it('gives accessories their family by whole words, in order (Kinect wins over control)', () => {
    expect(pieceFamilyOf(acc('Kinect de Xbox One', 'xone'))).toBe('kinect');
    expect(pieceFamilyOf(acc('Kinect con su control', 'x360'))).toBe('kinect');
    expect(pieceFamilyOf(acc('Guitarra blanca de Guitar Hero', 'x360'))).toBe('guitarra');
    expect(pieceFamilyOf(acc('Batería de Rock Band', 'x360'))).toBe('bateria');
    expect(pieceFamilyOf(acc('Teclado de Rock Band', 'x360'))).toBe('teclado');
    expect(pieceFamilyOf(acc('MICRÓFONO', 'x360'))).toBe('microfono');
    expect(pieceFamilyOf(acc('Control inalámbrico Xbox Arctic Camo', 'xsx'))).toBe('control');
    // Phrases are words in a row; parts of a word never count
    expect(pieceFamilyOf(acc('Power Pad', 'nes'))).toBe('tapete');
    expect(pieceFamilyOf(acc('Pad de poder', 'nes'))).toBe('nombre:pad de poder');
    expect(pieceFamilyOf(acc('Mica protectora', 'x360'))).toBe('nombre:mica protectora');
  });

  it('never groups games, consoles or «se busca»', () => {
    expect(pieceFamilyOf(piece('Kinect Adventures', 'x360'))).toBeNull();
    expect(pieceFamilyOf(piece('Xbox One', 'xone', { kind: 'consola' }))).toBeNull();
    expect(pieceFamilyOf(acc('Kinect de Xbox One', 'xone', { wanted: true }))).toBeNull();
  });
});

describe('groupRepeatedPieces', () => {
  it('two Kinects of the Xbox One: one group ×2', () => {
    const one = [
      piece('Xbox One', 'xone', { kind: 'consola' }),
      acc('Guitarra de Rock Band 4', 'xone'),
      acc('Kinect de Xbox One', 'xone', { id: 'rboa1wya' }),
      acc('Kinect de Xbox One', 'xone', { id: 'hbg1iwgu' }),
    ];
    const items = groupRepeatedPieces(one);
    expect(items).toHaveLength(3);
    const g = items[2];
    expect(g.kind === 'group' && g.members.map((m) => m.id)).toEqual(['rboa1wya', 'hbg1iwgu']);
    expect(g.kind === 'group' && g.label).toBe('Kinect');
  });

  it('on the 360, both guitars together; drums, keyboard, microphone and Kinect alone', () => {
    expect(
      shape([
        acc('Guitarra de Rock Band', 'x360'),
        acc('Guitarra blanca de Guitar Hero', 'x360'),
        acc('Batería de Rock Band', 'x360'),
        acc('Teclado de Rock Band', 'x360'),
        acc('Micrófono de Rock Band', 'x360'),
        acc('Kinect de Xbox 360', 'x360'),
      ]),
    ).toEqual([
      'Guitarra ×2 [Guitarra blanca de Guitar Hero | Guitarra de Rock Band]',
      'Batería de Rock Band',
      'Teclado de Rock Band',
      'Micrófono de Rock Band',
      'Kinect de Xbox 360',
    ]);
  });

  it('keeps the order it got: a group stands where its first member was', () => {
    expect(
      shape([
        acc('Control negro', 'xone'),
        acc('Bazuca', 'snes'),
        acc('Control blanco', 'xone'),
        piece('Juego', 'xone'),
      ]),
      // Same dates: the bigger id is the newest
    ).toEqual(['Control ×2 [Control blanco | Control negro]', 'Bazuca', 'Juego']);
  });

  it('shows the newest: addedAt, then updatedAt, then id, all descending', () => {
    const a = acc('Kinect', 'xone', { id: 'aaaaaaaa', addedAt: '2026-11-01' });
    const b = acc('Kinect', 'xone', { id: 'bbbbbbbb', addedAt: '2026-12-01' });
    const c = acc('Kinect', 'xone', {
      id: 'cccccccc',
      addedAt: '2026-12-01',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const d = acc('Kinect', 'xone', {
      id: 'dddddddd',
      addedAt: '2026-12-01',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const [g] = groupRepeatedPieces([a, b, c, d]);
    expect(g.kind === 'group' && g.members.map((m) => m.id)).toEqual([
      'dddddddd',
      'cccccccc',
      'bbbbbbbb',
      'aaaaaaaa',
    ]);
  });

  it('never groups consoles, games (not even copies of the same one) or «se busca»', () => {
    expect(
      shape([
        piece('Xbox One', 'xone', { kind: 'consola' }),
        piece('Xbox One', 'xone', { kind: 'consola' }),
        piece('Halo 5', 'xone'),
        piece('Halo 5', 'xone'),
        acc('Kinect de Xbox One', 'xone', { wanted: true }),
        acc('Kinect de Xbox One', 'xone', { wanted: true }),
      ]),
    ).toHaveLength(6);
  });

  it('with no known family, groups by the normalized name (accents and case ignored)', () => {
    expect(shape([acc('Pistola de Duck Hunt', 'nes'), acc('PISTOLA de duck-hunt', 'nes')])).toEqual(
      ['PISTOLA de duck-hunt ×2 [PISTOLA de duck-hunt | Pistola de Duck Hunt]'],
    );
    // The label of a nameless family is the newest one's title
    const [g] = groupRepeatedPieces([
      acc('Tapete de correr', 'nes', { id: 'aaaaaaaa' }),
      acc('Tapete de correr', 'nes', { id: 'zzzzzzzz' }),
    ]);
    expect(g.kind === 'group' && g.label).toBe('Tapete de correr');
  });

  it('given everything Xbox together, the three Kinects are one ×3', () => {
    const xbox = [
      acc('Kinect de Xbox 360', 'x360'),
      acc('Kinect de Xbox One', 'xone'),
      acc('Kinect de Xbox One', 'xone'),
      acc('Control inalámbrico Xbox Arctic Camo', 'xsx'),
    ];
    expect(shape(xbox)[0]).toMatch(/^Kinect ×3 /);
    expect(shape(xbox)).toHaveLength(2);
  });

  it('×N is how many entries (members.length), as in the app; «how many» on an entry is not added', () => {
    const [g] = groupRepeatedPieces([acc('Control', 'x360', { count: 3 }), acc('Control', 'x360')]);
    expect(g.kind === 'group' && g.members.length).toBe(2);
  });
});

describe('shelves with groups', () => {
  const games = () => [
    piece('Halo 5', 'xone'),
    piece('Xbox One', 'xone', { kind: 'consola' }),
    acc('Kinect de Xbox One', 'xone', { id: 'kinect01' }),
    acc('Kinect de Xbox One', 'xone', { id: 'kinect02' }),
    acc('Kinect de Xbox 360', 'x360', { id: 'kinect03' }),
  ];

  it('each shelf groups its own: the Xbox One shelf a ×2, the 360 one alone', () => {
    const [x360, xone] = buildShelves(games(), false);
    expect(shelfStops(x360).map((g) => g.id)).toEqual(['kinect03']);
    expect(shelfStops(xone)).toHaveLength(3);
  });

  it('counts still go by physical piece', () => {
    const shelves = buildShelves(games(), false);
    expect(shelves.find((s) => s.platform === 'xone')?.machines).toHaveLength(3);
    expect(totals(games()).machines).toBe(4);
  });

  it('the keyboard stops once on a group, and a hidden member stands as its shown piece', () => {
    const shelves = buildShelves(games(), false);
    const xone = shelves.find((s) => s.platform === 'xone');
    const shown = xone && shelfStops(xone)[1].id;
    const hidden = shown === 'kinect01' ? 'kinect02' : 'kinect01';
    expect(shownIdOf(shelves, hidden)).toBe(shown);
    const halo = xone && shelfStops(xone)[2].id;
    expect(moveFocus(shelves, hidden, 'ArrowRight')).toBe(halo);
    expect(moveFocus(shelves, halo ?? null, 'ArrowLeft')).toBe(shown);
  });
});

describe('saving keeps what a piece is', () => {
  const homes: string[] = [];
  afterEach(() => {
    for (const h of homes.splice(0)) fs.rmSync(h, { recursive: true, force: true });
  });

  it('a save without the field keeps the accessory an accessory; an explicit one changes it', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'coleccion-grupos-'));
    homes.push(home);
    const store = createCollectionStore({ pixelDir: home });
    const saved = store.save(acc('Kinect de Xbox One', 'xone'));
    const withoutKind: Partial<Game> = { ...saved };
    delete withoutKind.kind;
    expect(store.save({ ...withoutKind, notes: 'otra nota' }).kind).toBe('accesorio');
    const file = JSON.parse(fs.readFileSync(path.join(home, 'coleccion.json'), 'utf8')) as {
      games: { kind?: string }[];
    };
    expect(file.games[0].kind).toBe('accesorio');
    expect(store.save({ ...withoutKind, kind: '' }).kind).toBeFalsy();
  });
});

describe('physicalPieces', () => {
  it('counts one per entry, and an old entry with count adds its count (the ×N says physical pieces)', () => {
    const one = acc('Micrófono de Rock Band', 'x360');
    const four = acc('Micrófono USB', 'x360', { count: 4 });
    expect(physicalPieces([one])).toBe(1);
    const [group] = groupRepeatedPieces([one, four]);
    expect(group.kind).toBe('group');
    if (group.kind === 'group') {
      expect(group.members).toHaveLength(2);
      expect(physicalPieces(group.members)).toBe(5);
    }
  });
});
