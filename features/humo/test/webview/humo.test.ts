import { afterEach, describe, expect, it } from 'vitest';

import type { HumoRecord, HumoStatus } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import { repartirFocos } from '../../../jardin/webview/ambiente/brillos.js';
import { armarConstelacion, constelacionDelCielo } from '../../webview/constelacion.js';
import {
  CONSTELACION,
  DIBUJO,
  HUMO_FRASQUITOS,
  HUMO_TENDEDERO,
  HUMO_TELESCOPIO,
} from '../../webview/constants.js';
import { applyHumoFurniture } from '../../webview/humoFurniture.js';
import { humoStore, isHumoFurniture, registrosDelMes } from '../../webview/humoStore.js';
import { delMes, filtrar, mesDe, nombreMes, resumen } from '../../webview/humoText.js';
import { conElPanelCerrado, traeFugaz } from '../../webview/useHumo.js';

// Registros inventados
const r = (id: string, x: Partial<HumoRecord> = {}): HumoRecord => ({
  id,
  name: `Ejemplo ${id}`,
  category: 'comida',
  at: new Date(2026, 11, 10, 12).getTime(),
  jar: false,
  details: [],
  ...x,
});
const status = (records: HumoRecord[], x: Partial<HumoStatus> = {}): HumoStatus => ({
  type: 'humoStatus',
  state: 'listo',
  records,
  categories: [
    { id: '420', name: '420', icon: 'hoja' },
    { id: 'comida', name: 'Comida', icon: 'taco' },
  ],
  skipped: 0,
  ...x,
});
const DIC = mesDe(new Date(2026, 11, 1).getTime());
const vacio = (w: number, h: number): SpriteData =>
  Array.from({ length: h }, () => Array.from({ length: w }, () => ''));
const mueble = (type: string, sprite: SpriteData, x = 0): FurnitureInstance =>
  ({ type, sprite, x, y: 0, zY: 0 }) as FurnitureInstance;

afterEach(() => {
  humoStore.setStatus(status([], { state: 'vacio' }));
  humoStore.close();
});

describe('lo del mes', () => {
  const todos = [
    r('a', { stars: 5, priceCents: 1000 }),
    r('b', { stars: 3, priceCents: 500, category: '420', jar: true }),
    r('c'),
    r('viejo', { at: new Date(2026, 10, 30, 23, 59).getTime(), stars: 5 }),
  ];

  it('cuenta solo los de ese mes, con la hora de aquí', () => {
    expect(delMes(todos, DIC).map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(delMes(todos, DIC - 1).map((x) => x.id)).toEqual(['viejo']);
    expect(nombreMes(DIC)).toBe('diciembre de 2026');
    expect(nombreMes(DIC + 1)).toBe('enero de 2027');
  });

  it('el promedio no cuenta los que no tienen estrellas', () => {
    const x = resumen(delMes(todos, DIC), status([]).categories);
    expect(x).toMatchObject({ cuantos: 3, gasto: 1500, promedio: 4 });
    expect(x.mejor?.id).toBe('a');
    expect(x.porCategoria.map((c) => [c.categoria.id, c.cuantos])).toEqual([
      ['comida', 2],
      ['420', 1],
    ]);
    expect(resumen([], []).promedio).toBeNull();
  });

  it('filtra por frasco y por categoría', () => {
    expect(filtrar(todos, true, null).map((x) => x.id)).toEqual(['b']);
    expect(filtrar(todos, false, 'comida')).toHaveLength(3);
  });
});

describe('el tendedero y la repisa', () => {
  const casa = () => [
    mueble(HUMO_TENDEDERO, vacio(80, 32)),
    mueble(HUMO_FRASQUITOS, vacio(48, 32)),
    mueble('OTRO', vacio(8, 8)),
  ];

  it('sin bitácora o sin registros no pintan nada', () => {
    const f = casa();
    expect(applyHumoFurniture(f, undefined)).toBe(f);
    expect(applyHumoFurniture(f, status([], { state: 'vacio' }))).toBe(f);
    expect(applyHumoFurniture(f, status([]))).toBe(f);
  });

  it('cada registro va a su lugar: postal al tendedero, frasco a la repisa', () => {
    const f = casa();
    const soloPostal = applyHumoFurniture(f, status([r('a')]));
    expect(soloPostal[0]).not.toBe(f[0]);
    expect(soloPostal[1]).toBe(f[1]);
    expect(soloPostal[2]).toBe(f[2]);
    const soloFrasco = applyHumoFurniture(f, status([r('b', { jar: true, category: '420' })]));
    expect(soloFrasco[0]).toBe(f[0]);
    expect(soloFrasco[1].sprite.flat().some(Boolean)).toBe(true);
    // El original no se toca, y sin cambios no se vuelve a pintar
    expect(f[1].sprite.flat().some(Boolean)).toBe(false);
    const otra = applyHumoFurniture(f, status([r('b', { jar: true, category: '420' })]));
    expect(otra[1].sprite).toBe(soloFrasco[1].sprite);
  });

  it('con muchos registros nada se sale del sprite', () => {
    const muchos = Array.from({ length: 40 }, (_, i) => r(`n${i}`, { jar: i % 2 === 0, stars: 5 }));
    const [t, f] = applyHumoFurniture(casa(), status(muchos));
    for (const [s, w, h] of [
      [t.sprite, 80, 32],
      [f.sprite, 48, 32],
    ] as const) {
      expect(s).toHaveLength(h);
      for (const fila of s) expect(fila).toHaveLength(w);
    }
  });

  it('los dibujos de las categorías son de 9 x 9', () => {
    for (const d of Object.values(DIBUJO)) {
      expect(d).toHaveLength(9);
      for (const fila of d) expect(fila).toHaveLength(9);
    }
  });
});

describe('la constelación del mes', () => {
  it('una estrella por registro, siempre en el mismo lugar y dentro de su pedazo de cielo', () => {
    for (const n of [1, 2, 11, 31, 80]) {
      const records = Array.from({ length: n }, (_, i) => r(`x${i}`, { stars: (i % 5) + 1 }));
      const { w, h, junta, max } = CONSTELACION;
      const c = armarConstelacion(records, w, h, junta);
      expect(c.estrellas).toHaveLength(Math.min(n, max));
      expect(armarConstelacion(records, w, h, junta)).toEqual(c);
      c.estrellas.forEach((e, i) => {
        expect(e.x).toBeGreaterThanOrEqual(0);
        expect(e.x).toBeLessThan(w);
        expect(e.y).toBeGreaterThanOrEqual(0);
        expect(e.y).toBeLessThan(h);
        if (i) expect(e.x).toBeGreaterThanOrEqual(c.estrellas[i - 1].x);
      });
    }
  });

  it('sin bitácora o sin registros del mes no hay (van las constelaciones de siempre)', () => {
    humoStore.setStatus(status([], { state: 'vacio' }));
    expect(registrosDelMes()).toBeNull();
    expect(constelacionDelCielo()).toBeNull();
    humoStore.setStatus(status([]));
    expect(registrosDelMes()).toEqual([]);
    expect(constelacionDelCielo()).toBeNull();
    humoStore.setStatus(status([r('hoy', { at: Date.now(), stars: 4 })]));
    expect(constelacionDelCielo()?.estrellas).toHaveLength(1);
  });
});

describe('la estrella fugaz', () => {
  it('espera a que se cierre el panel, y pasa una sola vez', () => {
    let pasan = 0;
    humoStore.close();
    conElPanelCerrado(() => pasan++);
    expect(pasan).toBe(1);
    humoStore.openFor(undefined);
    conElPanelCerrado(() => pasan++);
    humoStore.ver('frasquitos');
    expect(pasan).toBe(1);
    humoStore.close();
    humoStore.openFor(undefined);
    humoStore.close();
    expect(pasan).toBe(2);
  });

  const ahora = new Date(2026, 11, 16, 23).getTime();
  const cinco = r('cinco', { stars: 5, at: ahora - 3_600_000 });
  it('pasa al abrir si hay uno de hoy, y cuando llega uno nuevo de 5 estrellas', () => {
    expect(traeFugaz(undefined, status([cinco]), ahora)).toBe(true);
    expect(traeFugaz(undefined, status([{ ...cinco, at: ahora - 3 * 86_400_000 }]), ahora)).toBe(
      false,
    );
    expect(traeFugaz(status([]), status([cinco]), ahora)).toBe(true);
    expect(traeFugaz(status([cinco]), status([cinco]), ahora)).toBe(false);
    expect(traeFugaz(status([]), status([r('tres', { stars: 3, at: ahora })]), ahora)).toBe(false);
  });
});

describe('los foquitos', () => {
  // Una guirnalda de mentiras con 3 focos
  const sprite = vacio(12, 3);
  for (const x of [1, 5, 9]) sprite[1][x] = '#ffe0a0';
  const guirnaldas = [
    mueble('AZOTEA_GUIRNALDA', sprite, 100),
    mueble('AZOTEA_GUIRNALDA', sprite, 10),
  ];
  const prendidos = (n: number | null) => {
    const { de, parte } = repartirFocos(guirnaldas, n);
    return [de.get(guirnaldas[1]), de.get(guirnaldas[0]), parte];
  };
  it('uno por registro del mes, de izquierda a derecha; sin bitácora, todos', () => {
    expect(prendidos(null)).toEqual([undefined, undefined, 1]);
    expect(prendidos(0)).toEqual([0, 0, 0]);
    expect(prendidos(4)).toEqual([3, 1, 4 / 6]);
    expect(prendidos(50)).toEqual([3, 3, 1]);
  });
});

describe('qué abre la bitácora', () => {
  it('el tendedero, la repisa y el telescopio, cada uno en su pestaña', () => {
    for (const [tipo, vista] of [
      [HUMO_TENDEDERO, 'registros'],
      [HUMO_FRASQUITOS, 'frascos'],
      [HUMO_TELESCOPIO, 'mes'],
    ] as const) {
      expect(isHumoFurniture(tipo)).toBe(true);
      humoStore.openFor(tipo);
      expect(humoStore.get()).toMatchObject({ open: true, vista, ficha: null });
    }
    expect(isHumoFurniture('JARDIN_SHED')).toBe(false);
  });
});
