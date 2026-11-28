import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';

import type { MessageTransport } from '../../../../core/src/transport.js';
import { emptyGame } from '../../core/game.js';
import type { Game } from '../../core/types.js';
import { ColeccionOpen } from '../../webview/ColeccionPanel.js';
import { type ColeccionState, coleccionStore } from '../../webview/coleccionStore.js';
import { moneyText, worthText } from '../../webview/coleccionText.js';
import { MACHINE_COLORS } from '../../webview/constants.js';
import {
  bodyColorOf,
  duckSprite,
  MACHINE_ARTS,
  MACHINE_FRAMES,
  machineArtOf,
  machineSprite,
} from '../../webview/machineArt.js';
import { MachineForm, MachineSheet } from '../../webview/Machines.js';

let n = 0;
const item = (title: string, platform: string, extra: Partial<Game> = {}): Game => ({
  ...emptyGame('2026-01-01', platform),
  id: `m${String(++n).padStart(5, '0')}`,
  title,
  ...extra,
});

/** Invented example items: a game and the machines of two consoles, one of them without games. */
function items(): Game[] {
  return [
    item('Cohete Rally', 'nes'),
    item('Consola gris', 'nes', { kind: 'consola', works: 'funciona' }),
    item('Pistola de luz', 'nes', { kind: 'accesorio' }),
    item('Tapete de botones', 'nes', { kind: 'accesorio', works: 'carcasa-rota' }),
    item('Micrófono', 'x360', { kind: 'accesorio', count: 3 }),
    item('Guitarra blanca', 'xone', { kind: 'accesorio', wanted: true }),
  ];
}

const state = (games: Game[], extra: Partial<ColeccionState> = {}): ColeccionState => ({
  open: true,
  view: { kind: 'shelves' },
  bySeries: true,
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

describe('coleccion: machine drawings', () => {
  it('every drawing and frame is a full grid with known colors', () => {
    for (const art of MACHINE_ARTS)
      for (let f = 0; f <= MACHINE_FRAMES[art]; f++) {
        for (const body of [undefined, 'w', 'x'] as const) {
          const s = machineSprite(art, f, body);
          expect(s.cells.length).toBe(s.w * s.h);
          for (const c of s.cells) if (c) expect(MACHINE_COLORS[c]).toBeTruthy();
          // Outlined: nothing touches the border except the outline, the flash or nothing
          expect(s.cells.filter((c) => c && c !== 'k' && c !== 'f').length).toBeGreaterThan(20);
        }
      }
    expect(duckSprite(0).cells.length).toBe(duckSprite(1).cells.length);
  });

  it('picks the drawing from the console era or what the name says', () => {
    const m = (title: string, kind: Game['kind'], platform = 'x360') =>
      machineArtOf({ title, kind, platform });
    expect(m('NES', 'consola', 'nes')).toBe('consola-8bits');
    expect(m('Super', 'consola', 'snes')).toBe('consola-16bits');
    expect(m('Xbox', 'consola', 'x360')).toBe('consola');
    expect(m('Pistola de luz naranja', 'accesorio')).toBe('pistola');
    expect(m('Tapete de baile', 'accesorio')).toBe('tapete');
    expect(m('Bazuca', 'accesorio')).toBe('bazuca');
    expect(m('Guitarra de quinta generación', 'accesorio')).toBe('guitarra');
    expect(m('Batería de juguete', 'accesorio')).toBe('bateria');
    expect(m('Teclado de fiesta', 'accesorio')).toBe('teclado');
    expect(m('Micrófonos de karaoke', 'accesorio')).toBe('microfono');
    expect(m('Control edición especial', 'accesorio')).toBe('control');
    expect(m('Cosa rara', 'accesorio')).toBe('otro');
    expect(bodyColorOf('Guitarra blanca de plástico')).toBe('w');
    expect(bodyColorOf('Guitarra')).toBeUndefined();
  });
});

describe('coleccion: machines on the shelves and their sheet', () => {
  beforeEach(() => coleccionStore.reset());

  it('the shelf shows its machines first; a console with only machines has its shelf', () => {
    const html = renderToStaticMarkup(
      createElement(ColeccionOpen, { transport: transport(), state: state(items()) }),
    );
    expect(html).toContain('data-platform="xone"');
    expect(html).toContain('Aparatos');
    expect((html.match(/class="col-mach /g) ?? []).length).toBe(5);
    expect(html).toContain('×3');
    expect(html).toContain('SE BUSCA');
    // The header counts pieces (3 owned on the NES shelf + 3 microphones; the wanted one does not count)
    expect(html).toContain('6 aparatos');
  });

  it('opening a machine shows its sheet, not a game case', () => {
    const list = items();
    coleccionStore.setStatus({ games: list, file: '', problems: [] });
    coleccionStore.openItem(list[1].id);
    expect(coleccionStore.get().view).toEqual({ kind: 'machine', id: list[1].id });
    coleccionStore.openItem(list[0].id);
    expect(coleccionStore.get().view.kind).toBe('case');
  });

  it('the sheet says what it is, how many, whether it works, and the phone app money when there is', () => {
    const g = item('Micrófono', 'x360', {
      kind: 'accesorio',
      count: 4,
      works: 'falla',
      model: 'M-01',
      collector: {
        edition: '',
        paid: 200,
        paidCurrency: 'MXN',
        worth: 350,
        worthUsd: 0,
        worthKind: 'propio',
        worthAt: '2026-11-23',
      },
    });
    const html = renderToStaticMarkup(createElement(MachineSheet, { game: g, onDelete: () => {} }));
    expect(html).toContain('Accesorio');
    expect(html).toContain('Xbox 360');
    expect(html).toContain('Falla a veces');
    expect(html).toContain('M-01');
    expect(html).toContain('$200 MXN c/u');
    expect(html).toContain('lo pusiste tú');
    const plain = renderToStaticMarkup(
      createElement(MachineSheet, {
        game: item('Batería', 'x360', { kind: 'accesorio' }),
        onDelete: () => {},
      }),
    );
    expect(plain).toContain('¡Redoble!');
    expect(plain).toContain('se anotan en la app del celular');
  });

  it('the form for a new one starts with its console and kind; saving goes back to its sheet', () => {
    coleccionStore.newMachine('snes', 'consola');
    const v = coleccionStore.get().view;
    expect(v.kind).toBe('machineForm');
    if (v.kind !== 'machineForm') return;
    expect(v.draft).toMatchObject({ platform: 'snes', kind: 'consola', title: '' });
    const html = renderToStaticMarkup(
      createElement(MachineForm, { draft: v.draft, state: coleccionStore.get(), onSave: () => {} }),
    );
    expect(html).toContain('Un control cuenta como accesorio');
    expect(html).toContain('compartimento de las pilas');
    coleccionStore.updateDraft({ title: 'Consola gris' });
    const requestId = coleccionStore.startSave('edit');
    coleccionStore.setResult({ requestId, ok: true, id: 'nuevo001' });
    expect(coleccionStore.get().view).toEqual({ kind: 'machine', id: 'nuevo001' });
  });

  it('money in words', () => {
    expect(moneyText(1200)).toBe('$1,200 MXN');
    expect(
      worthText({
        edition: '',
        paid: 0,
        paidCurrency: 'MXN',
        worth: 0,
        worthUsd: 30,
        worthKind: 'anuncio',
        worthAt: '2026-11-20T10:00:00.000Z',
      }),
    ).toBe('$30 USD · de anuncios · 2026-11-20');
  });
});
