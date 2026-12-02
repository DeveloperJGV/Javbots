import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import { OfficeState } from '../../../../webview-ui/src/office/engine/officeState.js';
import { furnitureTargetAt } from '../../../../webview-ui/src/office/hint/furnitureTargets.js';
import type { FurnitureInstance, OfficeLayout } from '../../../../webview-ui/src/office/types.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_GUIDE,
  MANDO_PLAN_TABLE,
  MANDO_TABS,
  MANDO_UPCOMING_BOARD,
  MANDO_WORKBENCH,
} from '../../webview/constants.js';
import { MandoPanel } from '../../webview/MandoPanel.js';
import { isMandoFurniture, mandoStore } from '../../webview/mandoStore.js';

const COLS = 20;
const ROWS = 4;

function emptyOffice(): OfficeLayout {
  return {
    version: 1,
    cols: COLS,
    rows: ROWS,
    tiles: new Array<TileType>(COLS * ROWS).fill(TileType.FLOOR_1),
    furniture: [],
  };
}

/** One 2×2 painted piece per type, 8 px apart, so each is hit at its own point. */
function officeWith(types: string[]): { os: OfficeState; at: (type: string) => [number, number] } {
  const os = new OfficeState(emptyOffice());
  os.furniture = types.map((type, i): FurnitureInstance => ({
    type,
    x: i * 8,
    y: 0,
    zY: 2,
    sprite: [
      ['p', 'p'],
      ['p', 'p'],
    ],
  }));
  return { os, at: (type) => [types.indexOf(type) * 8 + 1, 1] };
}

const noBoard = { openBoard: () => {}, onIsaacDance: () => {} };

afterEach(() => {
  mandoStore.close();
  mandoStore.setStatus({ type: 'mandoStatus', guia: MANDO_DEFAULT_GUIDE_NAME });
  mandoStore.setTab('lista');
});

describe('mando (page)', () => {
  it('knows its pieces, with or without a variant suffix', () => {
    expect(isMandoFurniture(MANDO_GUIDE)).toBe(true);
    expect(isMandoFurniture(`${MANDO_WORKBENCH}:2`)).toBe(true);
    expect(isMandoFurniture('PLANT')).toBe(false);
    expect(isMandoFurniture(undefined)).toBe(false);
  });

  it('a click on the guide opens the panel, and its sign says the guide name', () => {
    const { os, at } = officeWith(['PLANT', MANDO_GUIDE]);
    mandoStore.setStatus({ type: 'mandoStatus', guia: 'Guía' });
    const target = furnitureTargetAt(os, ...at(MANDO_GUIDE), noBoard);
    expect(target?.hint).toBe('Guía');
    expect(mandoStore.get().open).toBe(false);
    target?.open();
    expect(mandoStore.get()).toMatchObject({ open: true, tab: 'lista' });
  });

  it("each part's main piece opens the panel on its own tab", () => {
    const pieces = [MANDO_UPCOMING_BOARD, MANDO_PLAN_TABLE, MANDO_WORKBENCH];
    const { os, at } = officeWith(pieces);
    const tabs = pieces.map((type) => {
      furnitureTargetAt(os, ...at(type), noBoard)?.open();
      return mandoStore.get().tab;
    });
    expect(tabs).toEqual(['queViene', 'proyectos', 'taller']);
  });

  it('a decoration piece gives no hand', () => {
    const { os, at } = officeWith(['PLANT']);
    expect(furnitureTargetAt(os, ...at('PLANT'), noBoard)).toBeNull();
  });

  it('the panel shows the four tabs and the open one says what it will hold', () => {
    mandoStore.open('proyectos');
    const html = renderToStaticMarkup(createElement(MandoPanel));
    for (const t of MANDO_TABS) expect(html).toContain(`>${t.label}<`);
    expect(html).toContain(MANDO_TABS.find((t) => t.id === 'proyectos')!.soon);
    expect(html).toContain(MANDO_DEFAULT_GUIDE_NAME);
  });

  it('the panel draws nothing while closed', () => {
    expect(renderToStaticMarkup(createElement(MandoPanel))).toBe('');
  });
});
