import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';

import type { MessageTransport } from '../../../../core/src/transport.js';
import { emptyGame } from '../../core/game.js';
import type { Game } from '../../core/types.js';
import { ColeccionOpen } from '../../webview/ColeccionPanel.js';
import { type ColeccionState, coleccionStore } from '../../webview/coleccionStore.js';
import { machineArtOf, machineSprite } from '../../webview/machineArt.js';

let n = 0;
const item = (title: string, platform: string, extra: Partial<Game> = {}): Game => ({
  ...emptyGame('2026-11-28', platform),
  id: `g${String(++n).padStart(7, '0')}`,
  title,
  ...extra,
});
const acc = (title: string, platform: string, extra: Partial<Game> = {}) =>
  item(title, platform, { kind: 'accesorio', ...extra });

const state = (games: Game[], extra: Partial<ColeccionState> = {}): ColeccionState => ({
  open: true,
  view: { kind: 'shelves' },
  bySeries: false,
  onlyWanted: false,
  savedInRow: 0,
  focusName: 0,
  status: { games, file: '/tmp/coleccion.json', problems: [], igdbKey: false, covers: [] },
  ...extra,
});

const transport = (): MessageTransport => ({
  send: () => {},
  onMessage: () => () => {},
  ready: Promise.resolve(),
  state: 'connected',
  onStateChange: () => () => {},
  dispose: () => {},
});

/** Invented pieces with the Xbox shapes of the real ones (titles only; ids are made up). */
const xbox = () => [
  item('Xbox One', 'xone', { kind: 'consola' }),
  acc('Kinect de Xbox One', 'xone', { id: 'kone0001', addedAt: '2026-12-01' }),
  acc('Kinect de Xbox One', 'xone', { id: 'kone0002', addedAt: '2026-11-30' }),
  acc('Kinect de Xbox 360', 'x360'),
  acc('Control inalámbrico Xbox Arctic Camo', 'xsx'),
  item('Halo 5', 'xone'),
];

describe('coleccion: the Xbox drawings', () => {
  it('picks them by platform, family and «Arctic Camo», never by id', () => {
    const m = (title: string, kind: Game['kind'], platform: string) =>
      machineArtOf({ title, kind, platform });
    expect(m('Xbox One', 'consola', 'xone')).toBe('xbox-one');
    expect(m('Mi consola', 'consola', 'xone')).toBe('xbox-one');
    expect(m('Xbox 360', 'consola', 'x360')).toBe('consola');
    expect(m('Kinect de Xbox One', 'accesorio', 'xone')).toBe('kinect-one');
    expect(m('Kinect', 'accesorio', 'xsx')).toBe('kinect-one');
    expect(m('Kinect de Xbox 360', 'accesorio', 'x360')).toBe('kinect-360');
    // Kinect wins over control, as in the grouping
    expect(m('Kinect con control', 'accesorio', 'x360')).toBe('kinect-360');
    expect(m('Control inalámbrico Xbox Arctic Camo', 'accesorio', 'xsx')).toBe('control-arctic');
    expect(m('Control inalámbrico Xbox', 'accesorio', 'xsx')).toBe('control');
    expect(m('Arctic Camo', 'accesorio', 'xsx')).toBe('otro');
  });

  it('the two Kinect drawings differ, and the camouflage is light blue and white', () => {
    const one = machineSprite('kinect-one');
    const old = machineSprite('kinect-360');
    expect(one.w > old.w || one.h !== old.h).toBe(true);
    // The 360's base is under its bar: more rows than the One's
    expect(old.h).toBeGreaterThan(one.h);
    const camo = machineSprite('control-arctic').cells;
    expect(camo.filter((c) => c === 'a').length).toBeGreaterThan(10);
    expect(camo.filter((c) => c === 'w').length).toBeGreaterThan(5);
    expect(camo.filter((c) => c === 'A').length).toBeGreaterThan(3);
    // Same shape as the plain control
    expect(camo.length).toBe(machineSprite('control').cells.length);
  });
});

describe('coleccion: repeated accessories on the shelf', () => {
  beforeEach(() => coleccionStore.reset());

  it('stands the newest Kinect with ×2; the one of the 360 alone on its shelf', () => {
    const html = renderToStaticMarkup(
      createElement(ColeccionOpen, { transport: transport(), state: state(xbox()) }),
    );
    expect(html).toContain('data-id="kone0001"');
    expect(html).not.toContain('data-id="kone0002"');
    expect(html).toContain('Kinect: 2 piezas');
    expect(html).toContain('<span class="n">×2</span>');
  });

  it('opening a hidden member shows its own sheet with every piece of the group', () => {
    const html = renderToStaticMarkup(
      createElement(ColeccionOpen, {
        transport: transport(),
        state: state(xbox(), { view: { kind: 'machine', id: 'kone0002' } }),
      }),
    );
    expect(html).toContain('class="col-mach-group"');
    expect(html).toContain('<span class="hd">Kinect ×2</span>');
    expect((html.match(/class="col-mach-mini/g) ?? []).length).toBe(2);
    // The opened one is marked; its sheet has its own edit and delete
    expect(html).toMatch(/col-mach-mini on" aria-pressed="true" title="Kinect de Xbox One"/);
    expect(html).toContain('Editar');
    expect(html).toContain('Borrar');
  });

  it('a piece alone has no group strip', () => {
    const games = xbox();
    const lone = games.find((g) => g.platform === 'x360');
    const html = renderToStaticMarkup(
      createElement(ColeccionOpen, {
        transport: transport(),
        state: state(games, { view: { kind: 'machine', id: lone?.id ?? '' } }),
      }),
    );
    expect(html).not.toContain('class="col-mach-group"');
  });
});
