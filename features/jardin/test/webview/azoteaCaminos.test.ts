import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { beforeAll, describe, expect, it } from 'vitest';

import type { FurnitureAsset, InheritedProps } from '../../../../core/src/assets/manifestUtils.js';
import { flattenManifest } from '../../../../core/src/assets/manifestUtils.js';
import {
  buildDynamicCatalog,
  getCatalogEntry,
} from '../../../../webview-ui/src/office/layout/furnitureCatalog.js';
import {
  getBlockedTiles,
  layoutToTileMap,
} from '../../../../webview-ui/src/office/layout/layoutSerializer.js';
import { isWalkable } from '../../../../webview-ui/src/office/layout/tileMap.js';
import type { OfficeLayout } from '../../../../webview-ui/src/office/types.js';
import layoutJson from '../../planos/azotea.json';

// El plano de fábrica de la azotea, medido con el mismo catálogo y el mismo mapa que usa la oficina:
// se puede caminar de un lado a otro y llegar a todo lo que se abre con un clic.

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const layout = layoutJson as unknown as OfficeLayout;
/** Lo que abre algo al darle clic (ver cielo.test.ts). */
const CON_CLIC = [
  'JARDIN_CONTROL',
  'JARDIN_SHED',
  'JUKEBOX_CLASSIC',
  'POMODORO_TIMER_WALL',
  'POMODORO_HOURGLASS_BIG',
  // La bitácora de Humo y Estrellas (features/humo)
  'AZOTEA_TENDEDERO',
  'AZOTEA_FRASQUITOS',
  'SENKU_TELESCOPE',
];
/** La fila libre de lado a lado (plano.cjs: fila 7 del suelo + 3 de cielo). */
const PASILLO = 7 + 3;

function manifiestos(): string[] {
  const dirs = [path.join(RAIZ, 'webview-ui/public/assets/furniture')];
  for (const f of readdirSync(path.join(RAIZ, 'features'))) {
    const d = path.join(RAIZ, 'features', f, 'assets/furniture');
    if (existsSync(d)) dirs.push(d);
  }
  const out: string[] = [];
  for (const d of dirs)
    for (const item of readdirSync(d)) {
      const m = path.join(d, item, 'manifest.json');
      if (existsSync(m)) out.push(m);
    }
  return out;
}

function piezas(manifest: Record<string, unknown>): FurnitureAsset[] {
  const m = manifest as Record<string, never>;
  const inherited: InheritedProps = {
    groupId: m.id,
    name: m.name,
    category: m.category,
    canPlaceOnWalls: m.canPlaceOnWalls,
    canPlaceOnSurfaces: m.canPlaceOnSurfaces,
    backgroundTiles: m.backgroundTiles,
  };
  if (m.type === 'asset')
    return [
      {
        ...(manifest as unknown as FurnitureAsset),
        label: m.name,
        file: `${m.id}.png`,
        groupId: m.id,
      },
    ];
  if (m.rotationScheme) inherited.rotationScheme = m.rotationScheme;
  return flattenManifest(
    { type: 'group', groupType: m.groupType, rotationScheme: m.rotationScheme, members: m.members },
    inherited,
  );
}

beforeAll(() => {
  const usados = new Set(layout.furniture.map((f) => f.type.split(':')[0]));
  const catalog: FurnitureAsset[] = [];
  for (const m of manifiestos()) {
    const todas = piezas(JSON.parse(readFileSync(m, 'utf8')));
    if (todas.some((a) => usados.has(a.id))) catalog.push(...todas);
  }
  const sprite = [['#000000']];
  buildDynamicCatalog({
    catalog: catalog as never,
    sprites: Object.fromEntries(catalog.map((a) => [a.id, sprite])),
  });
});

describe('caminos de la azotea', () => {
  it('tiene un solo suelo: todo en pasto', () => {
    const suelo = new Set(
      layout.tiles.flatMap((t, i) =>
        t === 0 || t === 255 ? [] : [`${t}|${JSON.stringify(layout.tileColors![i])}`],
      ),
    );
    expect(suelo.size).toBe(1);
  });

  const mapa = () => layoutToTileMap(layout);
  const bloqueadas = () => getBlockedTiles(layout.furniture);

  it('todas las piezas están en el catálogo', () => {
    for (const f of layout.furniture) expect(getCatalogEntry(f.type), f.type).toBeDefined();
  });

  it('el suelo libre es una sola zona: se llega a todos lados', () => {
    const m = mapa();
    const b = bloqueadas();
    const libres: string[] = [];
    for (let r = 0; r < layout.rows; r++)
      for (let c = 0; c < layout.cols; c++) if (isWalkable(c, r, m, b)) libres.push(`${c},${r}`);
    expect(libres.length).toBeGreaterThan(200);
    const [c0, r0] = libres[0].split(',').map(Number);
    const visto = new Set([`${c0},${r0}`]);
    const cola = [[c0, r0]];
    while (cola.length) {
      const [c, r] = cola.pop()!;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = `${c + dc},${r + dr}`;
        if (!visto.has(k) && isWalkable(c + dc, r + dr, m, b)) {
          visto.add(k);
          cola.push([c + dc, r + dr]);
        }
      }
    }
    expect(libres.filter((k) => !visto.has(k))).toEqual([]);
  });

  it('el pasillo cruza la azotea de lado a lado', () => {
    const m = mapa();
    const b = bloqueadas();
    for (let c = 1; c < layout.cols - 1; c++)
      expect(isWalkable(c, PASILLO, m, b), `col ${c}`).toBe(true);
  });

  it('a cada pieza con clic y a cada silla se llega caminando', () => {
    const m = mapa();
    const b = bloqueadas();
    const piezasRevisar = layout.furniture.filter(
      (f) => CON_CLIC.includes(f.type) || f.type.startsWith('AZOTEA_SILLA'),
    );
    expect(piezasRevisar.length).toBeGreaterThanOrEqual(CON_CLIC.length + 4);
    for (const f of piezasRevisar) {
      const e = getCatalogEntry(f.type)!;
      let junto = false;
      for (let r = f.row - 1; r <= f.row + e.footprintH && !junto; r++)
        for (let c = f.col - 1; c <= f.col + e.footprintW && !junto; c++) {
          const dentro =
            r >= f.row && r < f.row + e.footprintH && c >= f.col && c < f.col + e.footprintW;
          if (!dentro && isWalkable(c, r, m, b)) junto = true;
        }
      expect(junto, f.uid).toBe(true);
    }
  });

  it('la casilla frente al elevador queda libre (si hay elevador)', () => {
    const m = mapa();
    const b = bloqueadas();
    for (const f of layout.furniture.filter((x) => x.type.startsWith('ELEVATOR'))) {
      const e = getCatalogEntry(f.type)!;
      const fila = f.row + e.footprintH;
      expect(
        [...Array(e.footprintW).keys()].some((dc) => isWalkable(f.col + dc, fila, m, b)),
        f.uid,
      ).toBe(true);
    }
  });
});
