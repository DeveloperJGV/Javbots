import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { collectorOf, emptyGame } from '../../core/game.js';
import { MEDAL_TIERS } from '../../core/types.js';
import {
  coleccionStore,
  isColeccionFurniture,
  isColeccionValuableFurniture,
} from '../../webview/coleccionStore.js';
import { COLECCION_VALUABLE_TYPE, MEDAL_COLORS, VALUABLE_TOP } from '../../webview/constants.js';
import {
  MEDAL_SHAPES,
  medalLabel,
  medalSentence,
  medalSvg,
  mixHex,
  RARITY_SHAPES,
  raritySvg,
  sparkleDelayMs,
} from '../../webview/medalArt.js';
import { AppFacts, ShelfMedal, ShelfRarity } from '../../webview/Medals.js';
import { Valuable } from '../../webview/Valuable.js';

const fills = (svg: string) =>
  [...svg.matchAll(/width="1" height="1" fill="(#[0-9a-f]{6})"/g)].map((m) => m[1]);

describe('medal and rarity art', () => {
  it('every shape is 7 × 7', () => {
    for (const s of [...Object.values(MEDAL_SHAPES), ...Object.values(RARITY_SHAPES)]) {
      expect(s).toHaveLength(7);
      for (const row of s) expect(row).toHaveLength(7);
    }
  });

  it('the metals are the phone app’s', () => {
    expect(MEDAL_COLORS).toEqual({
      bronce: '#cd7f32',
      plata: '#b8bcc8',
      oro: '#f2c230',
      diamante: '#7fddf0',
    });
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('a hollow medal keeps only the edge, in its plain metal, and no light or shade', () => {
    for (const tier of MEDAL_TIERS) {
      const full = fills(medalSvg(tier, false));
      const hollow = fills(medalSvg(tier, true));
      expect(hollow.length).toBeLessThan(full.length);
      expect(hollow.every((c) => c === MEDAL_COLORS[tier] || c === '#746fff')).toBe(true);
    }
  });

  it('draws each rarity mark', () => {
    for (const level of Object.keys(RARITY_SHAPES) as (keyof typeof RARITY_SHAPES)[])
      expect(raritySvg(level)).toContain('<svg');
  });

  it('spreads the sparkle over the cycle', () => {
    expect(sparkleDelayMs(0)).toBe(-0);
    expect(sparkleDelayMs(17)).toBe(-600);
  });

  it('says what the medal rests on', () => {
    const m = { tier: 'oro', usd: 300, mxn: 5514, asking: false, own: false } as const;
    expect(medalLabel(m)).toBe('Medalla de oro');
    expect(medalLabel({ ...m, asking: true })).toBe('Medalla de oro sin confirmar');
    expect(medalLabel({ ...m, own: true })).toBe('Medalla de oro según tu valor');
    expect(medalSentence({ ...m, asking: true })).toMatch(/^En anuncios piden \$300 USD/);
  });
});

describe('on the shelf and the sheet', () => {
  const piece = (unknown: Record<string, unknown>, kind?: 'consola') => {
    const g = {
      ...emptyGame('2026-12-01', 'snes'),
      id: 'p1',
      title: 'P',
      ...(kind ? { kind } : {}),
    };
    return { ...g, collector: collectorOf(unknown, g) };
  };

  it('a game with a value shows its medal, contour and sparkle; an asking price no sparkle', () => {
    const html = renderToStaticMarkup(
      createElement(ShelfMedal, { game: piece({ value: { usd: 120 } }) }),
    );
    expect(html).toContain('col-medal');
    expect(html).toContain('col-spk');
    const ask = renderToStaticMarkup(
      createElement(ShelfMedal, { game: piece({ value: { usd: 120, kind: 'anuncio' } }) }),
    );
    expect(ask).toContain('col-mfr ask');
    expect(ask).not.toContain('col-spk');
  });

  it('a console shows its rarity mark but no medal', () => {
    const g = piece({ value: { usd: 5000 }, rarity: { level: 'escasa' } }, 'consola');
    expect(renderToStaticMarkup(createElement(ShelfMedal, { game: g }))).toBe('');
    expect(renderToStaticMarkup(createElement(ShelfRarity, { game: g }))).toContain('col-rare');
  });

  it('the sheet shows the sources as links', () => {
    const g = piece({
      value: { usd: 60, source: 'Tienda', url: 'https://example.com/v' },
      rarity: {
        level: 'raro',
        reason: 'Pocas',
        signals: [{ what: 'Tiraje', source: 'Foro', url: 'https://example.com/r' }],
      },
      release: { year: 1994 },
    });
    const html = renderToStaticMarkup(
      createElement(AppFacts, { c: g.collector, isMachine: false }),
    );
    expect(html).toContain('Medalla de bronce');
    expect(html).toContain('href="https://example.com/v"');
    expect(html).toContain('href="https://example.com/r"');
    expect(html).toContain('Juego raro');
    expect(html).toContain('1994');
  });
});

describe('«Tus juegos más valiosos»', () => {
  const g = (id: string, title: string, unknown: Record<string, unknown>, wanted = false) => {
    const base = { ...emptyGame('2026-12-01', 'snes'), id, title, wanted };
    return { ...base, collector: collectorOf(unknown, base) };
  };

  it('lists the top with its medals and counts every metal', () => {
    const games = [
      g('a', 'Barato', { value: { usd: 20 } }),
      g('b', 'Oro uno', { value: { usd: 300 } }),
      g('c', 'Diamante uno', { value: { usd: 1500 } }),
      g('d', 'Anuncio', { value: { usd: 120, kind: 'anuncio' } }),
      g('e', 'Lo busco', { value: { usd: 900 } }, true),
    ];
    const html = renderToStaticMarkup(createElement(Valuable, { games }));
    expect(html).toContain('Tus juegos más valiosos');
    expect(html.indexOf('Diamante uno')).toBeLessThan(html.indexOf('Oro uno'));
    expect(html.indexOf('Oro uno')).toBeLessThan(html.indexOf('Anuncio'));
    expect(html).not.toContain('Barato');
    expect(html).not.toContain('Lo busco');
    expect(html).toContain('col-vmedal ask');
    expect(html.match(/class="col-vcount"/g)).toHaveLength(4);
  });

  it('caps the list at the top and says so when nothing reaches bronze', () => {
    const many = Array.from({ length: VALUABLE_TOP + 5 }, (_, i) =>
      g(`id${i}`, `Juego ${i}`, { value: { usd: 100 + i } }),
    );
    const html = renderToStaticMarkup(createElement(Valuable, { games: many }));
    expect(html.match(/<li>/g)).toHaveLength(VALUABLE_TOP);
    const none = renderToStaticMarkup(createElement(Valuable, { games: [] }));
    expect(none).toContain('Aún ninguno llega a bronce');
  });

  it('the wall picture opens the panel on that view', () => {
    expect(isColeccionFurniture(COLECCION_VALUABLE_TYPE)).toBe(true);
    expect(isColeccionValuableFurniture(COLECCION_VALUABLE_TYPE)).toBe(true);
    expect(isColeccionValuableFurniture('COLECCION_SHELF_360')).toBe(false);
    coleccionStore.openValuable();
    expect(coleccionStore.get().open).toBe(true);
    expect(coleccionStore.get().view).toEqual({ kind: 'valuable' });
    coleccionStore.close();
  });
});
