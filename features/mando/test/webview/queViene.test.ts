import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { MandoQueViene } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  BOARD_COL_STEP,
  BOARD_COL_X,
  BOARD_PILL_Y,
  BOARD_SCREEN,
  MANDO_UPCOMING_BOARD,
  ORIGEN_FRASCO,
  ORIGEN_MANDO,
} from '../../webview/constants.js';
import { applyMandoFurniture, tableroSprite } from '../../webview/mandoFurniture.js';
import { MandoQueVieneVista } from '../../webview/MandoQueVieneVista.js';
import {
  colorDeOrigen,
  columnasTablero,
  finDeSemana,
  gruposQueViene,
  textoHora,
} from '../../webview/queVieneTexto.js';

const HOY = '2026-12-02'; // miércoles

const qv = (extra: Partial<MandoQueViene> = {}): MandoQueViene => ({
  estado: 'ok',
  simulado: true,
  hoy: HOY,
  dias: 14,
  origenes: [
    { tipo: 'mando', nombre: 'Lista del HQ' },
    { tipo: 'calendario', nombre: 'Casa' },
    { tipo: 'lista', nombre: 'Cuidados' },
    { tipo: 'frasco', nombre: 'Frasco' },
  ],
  renglones: [
    { clave: 'c1:a', dia: HOY, hora: '17:00', horaFin: '18:00', titulo: 'Filtro', origen: 1 },
    { clave: 'm:1', dia: '2026-12-03', hora: '09:30', titulo: 'Plomero', origen: 0 },
    {
      clave: 'frasco:0',
      dia: '2026-12-04',
      hora: '20:00',
      titulo: 'Hay algo',
      origen: 3,
      discreto: true,
    },
    { clave: 'l2:t', dia: '2026-12-06', titulo: 'Regar', origen: 2 },
    { clave: 'c1:b', dia: '2026-12-10', titulo: 'Pagar', origen: 1 },
  ],
  ...extra,
});

const pintar = (q: MandoQueViene) =>
  renderToStaticMarkup(createElement(MandoQueVieneVista, { qv: q, send: () => {} }));

describe('qué viene en la página', () => {
  it('agrupa en hoy, mañana, esta semana (hasta el domingo) y después', () => {
    expect(finDeSemana(HOY)).toBe('2026-12-06');
    expect(finDeSemana('2026-12-06')).toBe('2026-12-06');
    expect(gruposQueViene(qv().renglones, HOY).map((g) => [g.titulo, g.renglones.length])).toEqual([
      ['Hoy', 1],
      ['Mañana', 1],
      ['Esta semana', 2],
      ['Después', 1],
    ]);
  });

  it('cada origen con su color; el Frasco gris; horas digitales', () => {
    const o = qv().origenes;
    expect(colorDeOrigen(o, 0)).toBe(ORIGEN_MANDO);
    expect(colorDeOrigen(o, 3)).toBe(ORIGEN_FRASCO);
    expect(colorDeOrigen(o, 1)).not.toBe(colorDeOrigen(o, 2));
    expect(textoHora({ hora: '17:00', horaFin: '18:00' })).toBe('17:00–18:00');
    expect(textoHora({})).toBe('Todo el día');
  });

  it('la pestaña muestra los renglones, el origen y el Frasco solo como «Hay algo»', () => {
    const html = pintar(qv());
    for (const t of ['Filtro', 'Plomero', 'Regar', 'Pagar', 'Hay algo', '17:00–18:00', 'Casa'])
      expect(html).toContain(t);
    expect(html).toContain('Simulado');
    // La hora de una tarea de la Lista va destacada; la de un evento no
    const destacadas = [...html.matchAll(/data-hora-aviso[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(destacadas).toEqual(['09:30']);
    expect(html).toContain('Esta semana');
  });

  it('sin ajustes explica cómo ponerlos; sin sesión ofrece conectar; lo faltante se dice', () => {
    const sin = pintar(qv({ sinAjustes: true, renglones: [] }));
    expect(sin).toContain('diasQueViene');
    expect(sin).toContain('mando.json');
    expect(pintar(qv({ estado: 'sinSesion' }))).toContain('Google no está conectado');
    const falta = qv();
    falta.origenes[1] = { ...falta.origenes[1], falta: true };
    expect(pintar(falta)).toContain('«Casa»');
  });
});

/** Un valor cualquiera que ninguna pastilla pinta. */
const FONDO = 'fondo';

describe('el tablero de la pared', () => {
  const lienzo = (): SpriteData =>
    Array.from({ length: 32 }, () => Array.from({ length: 48 }, () => FONDO));

  it('pone una pastilla por cosa en la columna de su día, del color de su origen', () => {
    const cols = columnasTablero(qv().renglones, qv().origenes, HOY, 5, 5);
    expect(cols.map((c) => c.length)).toEqual([1, 1, 1, 0, 1]);
    expect(cols[2][0]).toEqual({ color: ORIGEN_FRASCO, ancho: 4 });
    const s = tableroSprite(lienzo(), qv());
    // mañana (columna 1): la pastilla de la Lista del HQ
    expect(s[BOARD_PILL_Y][BOARD_COL_X + BOARD_COL_STEP]).toBe(ORIGEN_MANDO);
    // columna 3 vacía: solo pantalla
    expect(s[BOARD_PILL_Y][BOARD_COL_X + 3 * BOARD_COL_STEP + 2]).toBe(BOARD_SCREEN);
  });

  it('solo cambia el tablero, y lo deja igual mientras no cambie lo que viene', () => {
    const sprite = lienzo();
    const piezas = [
      { type: MANDO_UPCOMING_BOARD, sprite } as unknown as FurnitureInstance,
      { type: 'PLANT', sprite } as unknown as FurnitureInstance,
    ];
    const a = applyMandoFurniture(piezas, qv());
    expect(a[0].sprite).not.toBe(sprite);
    expect(a[1]).toBe(piezas[1]);
    expect(applyMandoFurniture(piezas, qv())[0].sprite).toBe(a[0].sprite);
    expect(applyMandoFurniture(piezas, undefined)).toBe(piezas);
  });
});
