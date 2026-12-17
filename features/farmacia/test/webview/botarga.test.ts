import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SpriteData, TileType } from '../../../../webview-ui/src/office/types.js';

// The catalog isn't loaded in tests: `catalogo` plays the private art (empty = the art is missing)
const catalogo = new Map<
  string,
  { sprite: SpriteData; footprintW: number; footprintH: number; backgroundTiles: number }
>();
vi.mock('../../../../webview-ui/src/office/layout/furnitureCatalog.js', () => ({
  getCatalogEntry: (type: string) => catalogo.get(type),
  getOnStateType: (type: string) => (catalogo.has(type) ? `${type}_1` : type),
  getAnimationFrames: (type: string) =>
    catalogo.has(type) ? Array.from({ length: 12 }, (_, i) => `FARMACIA_BOTARGA_${i + 1}`) : null,
}));

import {
  type Botarga,
  crearBotarga,
  cuadroBotarga,
  escogerPista,
  type EntornoBotarga,
  estaBailando,
  pasoBotarga,
  type Punto,
} from '../../webview/botarga.js';
import { applyBotargaFurniture, botargaVivos, olvidarBotargas } from '../../webview/botargaVivo.js';
import {
  BOTARGA_BAILE_CUADROS,
  BOTARGA_CUADRO,
  BOTARGA_GRACIA_SEC,
  BOTARGA_OYE_SEC,
  BOTARGA_PASO_SEC,
  BOTARGA_REMATE_SEC,
} from '../../webview/constants.js';

const CASA: Punto = { x: 56, y: 160 };
const PISTA: Punto[] = [
  { x: 56, y: 144 },
  { x: 72, y: 144 },
  { x: 88, y: 144 },
];

/** Runs the costume for `sec` seconds in steps of `dt`, with or without music. */
function correr(b: Botarga, desde: number, sec: number, musica: boolean, dt = 0.05): number {
  let t = desde;
  const fin = desde + sec;
  while (t < fin - 1e-9) {
    t += dt;
    const e: EntornoBotarga = {
      t,
      dt,
      musica,
      casa: CASA,
      rutaPista: () => PISTA.map((p) => ({ ...p })),
      rutaCasa: () => [...PISTA.slice(0, -1).reverse(), CASA].map((p) => ({ ...p })),
    };
    pasoBotarga(b, e);
  }
  return t;
}

describe('la botarga de la farmacia', () => {
  it('sin música se queda guardada en su rincón y nunca baila', () => {
    const b = crearBotarga(CASA);
    let t = 0;
    for (let i = 0; i < 60; i++) {
      t = correr(b, t, 1, false);
      expect(b.fase).toBe('guardada');
      expect(estaBailando(b)).toBe(false);
      expect(b.pies).toEqual(CASA);
    }
    // Guardada: quieta, con un parpadeo lento de vez en cuando
    const cuadros = new Set<number | null>();
    for (let s = 0; s < 10; s += 0.05) cuadros.add(cuadroBotarga(b, s));
    expect([...cuadros].sort()).toEqual([BOTARGA_CUADRO.parpadeo, null].sort());
  });

  it('con música tarda un instante, sale de golpe a la pista y baila', () => {
    const b = crearBotarga(CASA);
    let t = correr(b, 0, 0.1, true);
    expect(b.fase).toBe('oye');
    expect(b.pies).toEqual(CASA);
    t = correr(b, t, BOTARGA_OYE_SEC, true);
    expect(b.fase).toBe('sale');
    t = correr(b, t, 5, true);
    expect(b.fase).toBe('baila');
    expect(b.pies).toEqual(PISTA[PISTA.length - 1]);
    // El baile: los 8 cuadros aprobados, uno cada BOTARGA_PASO_SEC, desde el primero
    const inicio = b.desde;
    const vistos = Array.from({ length: BOTARGA_BAILE_CUADROS }, (_, i) =>
      cuadroBotarga(b, inicio + i * BOTARGA_PASO_SEC + 0.01),
    );
    expect(vistos).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(cuadroBotarga(b, inicio + BOTARGA_BAILE_CUADROS * BOTARGA_PASO_SEC + 0.01)).toBe(0);
  });

  it('al callarse la música remata, regresa y se guarda; ya no baila', () => {
    const b = crearBotarga(CASA);
    let t = correr(b, 0, 6, true);
    expect(b.fase).toBe('baila');
    t = correr(b, t, BOTARGA_GRACIA_SEC + 0.1, false);
    expect(b.fase).toBe('remata');
    expect(cuadroBotarga(b, t)).toBe(BOTARGA_CUADRO.remate);
    t = correr(b, t, BOTARGA_REMATE_SEC, false);
    expect(b.fase).toBe('regresa');
    expect([BOTARGA_CUADRO.caminaA, BOTARGA_CUADRO.caminaB]).toContain(cuadroBotarga(b, t));
    correr(b, t, 5, false);
    expect(b.fase).toBe('guardada');
    expect(b.pies).toEqual(CASA);
  });

  it('un hueco corto entre canciones no lo interrumpe; un silencio largo sí', () => {
    const b = crearBotarga(CASA);
    let t = correr(b, 0, 6, true);
    t = correr(b, t, BOTARGA_GRACIA_SEC / 2, false);
    expect(b.fase).toBe('baila');
    t = correr(b, t, 1, true);
    expect(b.fase).toBe('baila');
    correr(b, t, BOTARGA_GRACIA_SEC + 0.1, false);
    expect(estaBailando(b)).toBe(false);
  });

  it('si la música regresa mientras se va, se da la vuelta a bailar', () => {
    const b = crearBotarga(CASA);
    let t = correr(b, 0, 6, true);
    t = correr(b, t, BOTARGA_GRACIA_SEC + BOTARGA_REMATE_SEC + 0.2, false);
    expect(b.fase).toBe('regresa');
    t = correr(b, t, 0.1, true);
    expect(b.fase).toBe('sale');
    correr(b, t, 5, true);
    expect(b.fase).toBe('baila');
  });

  it('si la música se va antes de salir, ni sale', () => {
    const b = crearBotarga(CASA);
    let t = correr(b, 0, 0.2, true);
    expect(b.fase).toBe('oye');
    t = correr(b, t, BOTARGA_GRACIA_SEC + 0.1, false);
    expect(b.fase).toBe('guardada');
    expect(b.pies).toEqual(CASA);
  });
});

describe('escogerPista', () => {
  // A 10 x 6 room: walls around, a free 8 x 4 floor, a pillar at (3,2)
  const libre = (c: number, r: number) =>
    c >= 1 && c <= 8 && r >= 1 && r <= 4 && !(c === 3 && r === 2);

  it('escoge la loseta con más espacio alrededor, nunca su rincón', () => {
    const pista = escogerPista({ col: 1, row: 4 }, libre, 10);
    expect(pista).not.toBeNull();
    expect(pista).not.toEqual({ col: 1, row: 4 });
    // Away from the walls and the pillar: a full 5 x 3 around it
    let espacio = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -2; dc <= 2; dc++) if (libre(pista!.col + dc, pista!.row + dr)) espacio++;
    expect(espacio).toBe(15);
  });

  it('null si no hay a dónde ir', () => {
    expect(escogerPista({ col: 0, row: 0 }, () => false, 10)).toBeNull();
  });
});

describe('la botarga y los peluches en la oficina', () => {
  // 12 x 8: walls around a 10 x 6 floor. isWalkable only knows WALL (0) and VOID (255).
  const mapa: TileType[][] = Array.from({ length: 8 }, (_, r) =>
    Array.from({ length: 12 }, (_, c) =>
      r === 0 || r === 7 || c === 0 || c === 11 ? (0 as TileType) : (1 as TileType),
    ),
  );
  const sprite = (tag: string, w = 48, h = 48): SpriteData =>
    Array.from({ length: h }, () => Array.from({ length: w }, () => tag));
  const layout = {
    cols: 12,
    furniture: [{ uid: 'b1', type: 'FARMACIA_BOTARGA', col: 1, row: 4 }],
    areaTiles: undefined,
  };

  beforeEach(() => {
    catalogo.clear();
    olvidarBotargas();
  });

  it('sin su arte no dibuja nada ni rompe', () => {
    expect(botargaVivos(0, mapa, { bloqueadas: new Set(), layout }, true)).toEqual([]);
    const otro = { sprite: sprite('x', 16, 16), x: 0, y: 0, zY: 16, type: 'PLANT' };
    expect(applyBotargaFurniture([otro], 0, true)).toEqual([otro]);
  });

  it('con su arte: guardada en la pieza sin música, y sale a bailar con música', () => {
    catalogo.set('FARMACIA_BOTARGA', {
      sprite: sprite('guardada'),
      footprintW: 3,
      footprintH: 3,
      backgroundTiles: 2,
    });
    for (let i = 1; i <= 12; i++)
      catalogo.set(`FARMACIA_BOTARGA_${i}`, {
        sprite: sprite(`c${i - 1}`),
        footprintW: 3,
        footprintH: 3,
        backgroundTiles: 2,
      });
    const bloqueadas = new Set(['1,6', '2,6', '3,6']);
    const mundo = { bloqueadas, layout };
    // Without music: exactly where the piece is, on the piece's own sprite (or its slow blink)
    let t = 0.5;
    let [b] = botargaVivos(t, mapa, mundo, false);
    expect(b).toMatchObject({ x: 16, y: 64, zY: 112 });
    expect(['guardada', 'c8']).toContain(b.sprite[0][0]);
    // With music: after the pause it walks out and dances somewhere else
    for (; t < 10; t += 1 / 30) [b] = botargaVivos(t, mapa, mundo, true);
    expect(b.sprite[0][0]).toMatch(/^c[0-7]$/);
    expect(b.x === 16 && b.y === 64).toBe(false);
    // Music off: finishes and goes back to its corner
    for (; t < 25; t += 1 / 30) [b] = botargaVivos(t, mapa, mundo, false);
    expect(b).toMatchObject({ x: 16, y: 64 });
    expect(['guardada', 'c8']).toContain(b.sprite[0][0]);
  });

  it('la botarga fija sale de los muebles; los peluches se centran y brincan con música', () => {
    const botarga = { sprite: sprite('g'), x: 16, y: 64, zY: 112, type: 'FARMACIA_BOTARGA' };
    const pel = {
      sprite: sprite('p', 18, 32),
      x: 64,
      y: 64,
      zY: 96,
      type: 'FARMACIA_PELUCHE_DUENO',
    };
    const quietos = applyBotargaFurniture([botarga, pel], 0, false);
    expect(quietos).toEqual([{ ...pel, x: 63 }]);
    const ys = new Set<number>();
    for (let t = 0; t < 2; t += 0.1) ys.add(applyBotargaFurniture([pel], t, true)[0].y);
    expect([...ys].sort()).toEqual([63, 64]);
  });
});
