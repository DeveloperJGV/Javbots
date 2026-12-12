import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { OfficeState } from '../../../../webview-ui/src/office/engine/officeState.js';
import { buildDynamicCatalog } from '../../../../webview-ui/src/office/layout/furnitureCatalog.js';
import { createDefaultLayout } from '../../../../webview-ui/src/office/layout/layoutSerializer.js';
import type { FurnitureInstance, OfficeLayout } from '../../../../webview-ui/src/office/types.js';
import { officesStore } from '../../../../webview-ui/src/offices.js';
import { lyricAnchor, lyricBubbleBeside, visibleFurniture } from '../../webview/musicFurniture.js';
import { musicStore } from '../../webview/musicStore.js';
import {
  forgetPlayerChoices,
  isPlayerShown,
  rememberPlayerShown,
} from '../../webview/playerFloors.js';

const stored = new Map<string, string>();

beforeEach(() => {
  stored.clear();
  forgetPlayerChoices();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const pieces = [
  { uid: 'rocola', type: 'JUKEBOX_CLASSIC', col: 2, row: 2 },
  { uid: 'otro', type: 'ALBUM_FRAME', col: 6, row: 0 },
];

describe('the music player of each floor', () => {
  it('starts off on the HQ and on everywhere else', () => {
    expect(isPlayerShown('principal', 'mando')).toBe(false);
    expect(isPlayerShown('principal', 'pb')).toBe(true);
    expect(isPlayerShown('principal', 'azotea')).toBe(true);
  });

  it('remembers both choices per office and floor', () => {
    rememberPlayerShown('principal', 'mando', true);
    rememberPlayerShown('principal', 'pb', false);
    forgetPlayerChoices(); // a reload: only what was stored
    expect(isPlayerShown('principal', 'mando')).toBe(true);
    expect(isPlayerShown('principal', 'pb')).toBe(false);
    expect(isPlayerShown('estudio', 'pb')).toBe(true);
  });

  it('leaves the players out of what is drawn, never of the layout, and not while editing', () => {
    rememberPlayerShown('principal', 'pb', false);
    expect(visibleFurniture(pieces, 'principal', 'pb').map((f) => f.uid)).toEqual(['otro']);
    expect(visibleFurniture(pieces, 'principal', 'pb', true)).toBe(pieces);
    expect(visibleFurniture(pieces, 'principal', 'azotea')).toBe(pieces);
    expect(pieces).toHaveLength(2);
  });
});

describe('the office without its player', () => {
  beforeAll(() => {
    const id = 'JUKEBOX_CLASSIC';
    buildDynamicCatalog({
      catalog: [
        {
          id,
          name: id,
          label: id,
          category: 'decor',
          width: 16,
          height: 32,
          footprintW: 1,
          footprintH: 2,
          isDesk: false,
        },
      ] as never,
      sprites: { [id]: [['#000000']] },
    });
  });

  it('frees its tiles, stops drawing it and takes it back', () => {
    const layout: OfficeLayout = {
      ...createDefaultLayout(),
      furniture: [{ uid: 'rocola', type: 'JUKEBOX_CLASSIC', col: 2, row: 2 }],
    };
    const { current, floor } = officesStore.get();
    const os = new OfficeState(layout);
    const drawn = () => os.furniture.some((f) => f.type === 'JUKEBOX_CLASSIC');
    expect(drawn()).toBe(true);
    expect(os.blockedTiles.has('2,3')).toBe(true);

    musicStore.setPlayerShown(current, floor, false);
    os.update(0.1);
    expect(drawn()).toBe(false);
    expect(os.blockedTiles.has('2,3')).toBe(false);
    expect(os.getLayout().furniture).toHaveLength(1);

    musicStore.setPlayerShown(current, floor, true);
    os.update(0.1);
    expect(drawn()).toBe(true);
    expect(os.blockedTiles.has('2,3')).toBe(true);
  });
});

describe('where the line comes out', () => {
  const player = {
    type: 'TURNTABLE',
    sprite: [['#000000', '#000000']],
    x: 100,
    y: 50,
    zY: 0,
  } as FurnitureInstance;

  it('is the singer mouth where there is one, even with a player, and nowhere if not drawn', () => {
    const boca = { x: 10, y: 20 };
    expect(lyricAnchor([player], { boca })).toEqual(boca);
    expect(lyricAnchor([player], { boca: null })).toBeNull();
  });

  it('else is over the player', () => {
    expect(lyricAnchor([player], null)).toEqual({ x: 101, y: 44 });
    expect(lyricAnchor([], null)).toBeNull();
  });
});

describe('the bubble beside a singer', () => {
  const view = { width: 1000, height: 600 };
  const size = { width: 200, height: 40 };
  const tips = (x: number, y: number) => ({ left: x - 16, right: x + 16, y });

  it('sits to the right of the face, level with the mouth', () => {
    expect(lyricBubbleBeside(tips(500, 300), view, size, 8)).toEqual({
      kind: 'side',
      side: 'right',
      left: 536,
      top: 280,
      tailY: 20,
    });
  });

  it('moves to the left when the right has no room', () => {
    expect(lyricBubbleBeside(tips(900, 300), view, size, 8)).toMatchObject({
      side: 'left',
      left: 664,
    });
  });

  it('stays inside the office, and pins when the mouth is out of view', () => {
    expect(lyricBubbleBeside(tips(500, 10), view, size, 8)).toMatchObject({ top: 8, tailY: 8 });
    expect(lyricBubbleBeside(tips(500, 700), view, size, 8)).toEqual({ kind: 'pin' });
    expect(lyricBubbleBeside(tips(-300, 300), view, size, 8)).toEqual({ kind: 'pin' });
    expect(lyricBubbleBeside(tips(150, 300), { width: 300, height: 600 }, size, 8)).toEqual({
      kind: 'pin',
    });
  });
});
