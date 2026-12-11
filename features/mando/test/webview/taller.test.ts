import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import type { MandoTaller, MandoTallerAparato } from '../../../../core/src/messages.js';
import { OfficeState } from '../../../../webview-ui/src/office/engine/officeState.js';
import { furnitureTargetAt } from '../../../../webview-ui/src/office/hint/furnitureTargets.js';
import type {
  FurnitureInstance,
  OfficeLayout,
  SpriteData,
} from '../../../../webview-ui/src/office/types.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_SHELF,
  MANDO_WORKBENCH,
  TALLER_BENCH_SLOTS,
  TALLER_SHELF_SLOTS,
} from '../../webview/constants.js';
import { aparatoEn, applyMandoFurniture } from '../../webview/mandoFurniture.js';
import { MandoPanel } from '../../webview/MandoPanel.js';
import { mandoStore } from '../../webview/mandoStore.js';
import { fotoUrl, iconoSprite } from '../../webview/tallerArte.js';
import { ICONOS } from '../../webview/tallerIconos.js';

/** The plain color the test furniture is painted with. */
const FONDO = 'fondo';

const ap = (id: string, extra: Partial<MandoTallerAparato> = {}): MandoTallerAparato => ({
  id,
  nombre: `Aparato ${id}`,
  tipo: 'otro',
  estado: 'por-probar',
  donde: '',
  notas: '',
  ideas: [],
  ...extra,
});

const taller = (aparatos: MandoTallerAparato[], extra: Partial<MandoTaller> = {}): MandoTaller => ({
  estado: 'ok',
  soloLectura: false,
  aparatos,
  ...extra,
});

const status = (t: MandoTaller) =>
  mandoStore.setStatus({ type: 'mandoStatus', guia: MANDO_DEFAULT_GUIDE_NAME, taller: t });

const panel = () => renderToStaticMarkup(createElement(MandoPanel));

afterEach(() => {
  mandoStore.close();
  mandoStore.verAparato(undefined);
  mandoStore.setStatus({ type: 'mandoStatus', guia: MANDO_DEFAULT_GUIDE_NAME });
  mandoStore.setTab('lista');
});

describe('pestaña Taller', () => {
  it('lista los aparatos con el buscador y los filtros', () => {
    status(
      taller([
        ap('telefono-a', {
          nombre: 'Teléfono A',
          tipo: 'telefono',
          ideas: [{ id: 'i1', texto: 'x' }],
        }),
        ap('placa-b', { nombre: 'Placa B', tipo: 'placa', estado: 'funciona', foto: '123' }),
      ]),
    );
    mandoStore.open('taller');
    const html = panel();
    expect(html).toContain('2 aparatos');
    expect(html).toContain('Buscar por nombre, tipo, notas o ideas');
    expect(html).toContain('Todos los tipos');
    expect(html).toContain('Todos los estados');
    expect(html).toContain('Teléfono A');
    expect(html).toContain('Teléfono · Por probar · 1 idea');
    expect(html).toContain('Placa · Funciona');
    // The photo goes through the protected route, with its stamp
    expect(html).toContain('/api/mando/taller/foto/placa-b?v=123');
    expect(html).toContain('Agregar aparato');
  });

  it('vacío, lo dice y deja agregar', () => {
    status(taller([], { estado: 'nuevo' }));
    mandoStore.open('taller');
    const html = panel();
    expect(html).toContain('El taller está vacío.');
    expect(html).toContain('Agregar aparato');
    expect(html).not.toContain('Buscar por nombre');
  });

  it('un archivo roto o más nuevo solo se ve', () => {
    status(taller([], { estado: 'roto', soloLectura: true }));
    mandoStore.open('taller');
    let html = panel();
    expect(html).toContain('dañado');
    expect(html).not.toContain('Agregar aparato');
    status(taller([ap('a')], { estado: 'versionMayor', soloLectura: true }));
    mandoStore.abrirAparato('a');
    html = panel();
    expect(html).toContain('versión más nueva');
    expect(html).not.toContain('Agregar idea');
    expect(html).not.toContain('Quitar del taller');
  });

  it('la página de un aparato muestra sus ideas y cuáles ya están en la Lista', () => {
    status(
      taller([
        ap('placa-b', {
          nombre: 'Placa B',
          notas: 'Le falta la fuente',
          ideas: [
            { id: 'i1', texto: 'Servidor de casa', subida: true },
            { id: 'i2', texto: 'Reloj digital' },
          ],
        }),
      ]),
    );
    mandoStore.abrirAparato('placa-b');
    expect(mandoStore.get()).toMatchObject({ open: true, tab: 'taller', aparato: 'placa-b' });
    const html = panel();
    expect(html).toContain('Todos los aparatos');
    expect(html).toContain('Placa B');
    expect(html).toContain('Le falta la fuente');
    expect(html).toContain('Ideas · 2');
    expect(html).toContain('Servidor de casa');
    expect(html).toContain('En la Lista');
    expect(html).toContain('Convertir en tarea');
    expect(html).toContain('Agregar idea');
    expect(html).toContain('Poner foto');
  });

  it('la dirección de una foto lleva el token y su sello', () => {
    expect(fotoUrl('a b', '9', 'tok')).toBe('/api/mando/taller/foto/a%20b?token=tok&v=9');
  });
});

describe('el cuarto del Taller', () => {
  const lienzo = (w: number, h: number): SpriteData =>
    Array.from({ length: h }, () => new Array<string>(w).fill(FONDO));
  const pieza = (type: string, w: number, h: number, x = 0): FurnitureInstance =>
    ({ type, x, y: 0, zY: 0, sprite: lienzo(w, h) }) as unknown as FurnitureInstance;

  /** Whether the icon of a kind is drawn at a slot of a sprite. */
  const dibujado = (s: SpriteData, [x0, y0]: readonly [number, number], tipo: string) =>
    iconoSprite(tipo).every((fila, y) => fila.every((c, x) => !c || s[y0 + y][x0 + x] === c));

  it('los muebles salen del archivo: el banco los por probar, el estante el resto', () => {
    const t = taller([
      ap('a', { tipo: 'telefono' }),
      ap('b', { tipo: 'placa', estado: 'funciona' }),
      ap('c', { tipo: 'router' }),
    ]);
    const [banco, estante] = applyMandoFurniture(
      [pieza(MANDO_WORKBENCH, 48, 32), pieza(MANDO_SHELF, 32, 32)],
      undefined,
      undefined,
      t,
    );
    expect(dibujado(banco.sprite, TALLER_BENCH_SLOTS[0], 'telefono')).toBe(true);
    expect(dibujado(banco.sprite, TALLER_BENCH_SLOTS[1], 'router')).toBe(true);
    expect(banco.sprite[TALLER_BENCH_SLOTS[2][1]][TALLER_BENCH_SLOTS[2][0] + 3]).toBe(FONDO);
    expect(dibujado(estante.sprite, TALLER_SHELF_SLOTS[0], 'placa')).toBe(true);

    // A click on a slot is its device; an empty slot or another piece is none
    const [bx, by] = TALLER_BENCH_SLOTS[1];
    expect(aparatoEn(MANDO_WORKBENCH, bx + 2, by + 4, t)).toBe('c');
    expect(
      aparatoEn(`${MANDO_SHELF}:2`, TALLER_SHELF_SLOTS[0][0], TALLER_SHELF_SLOTS[0][1], t),
    ).toBe('b');
    expect(
      aparatoEn(MANDO_WORKBENCH, TALLER_BENCH_SLOTS[3][0], TALLER_BENCH_SLOTS[3][1], t),
    ).toBeNull();
    expect(aparatoEn('PLANT', 1, 1, t)).toBeNull();
  });

  it('sin aparatos, el banco y el estante quedan como se dibujaron', () => {
    const piezas = [pieza(MANDO_WORKBENCH, 48, 32)];
    const [banco] = applyMandoFurniture(piezas, undefined, undefined, taller([]));
    expect(banco.sprite.flat().every((c) => c === FONDO)).toBe(true);
  });

  it('hay un dibujo de 8x8 por cada tipo', () => {
    for (const filas of Object.values(ICONOS)) {
      expect(filas).toHaveLength(8);
      for (const f of filas) expect(f).toHaveLength(8);
    }
    expect(iconoSprite('desconocido')).toBe(iconoSprite('otro'));
  });

  it('un clic en un aparato del cuarto abre su página', () => {
    status(taller([ap('a', { nombre: 'Aparato a', tipo: 'camara' })]));
    const layout: OfficeLayout = {
      version: 1,
      cols: 10,
      rows: 4,
      tiles: new Array<TileType>(40).fill(TileType.FLOOR_1),
      furniture: [],
    };
    const os = new OfficeState(layout);
    os.furniture = applyMandoFurniture(
      [pieza(MANDO_WORKBENCH, 48, 32)],
      undefined,
      undefined,
      mandoStore.get().taller,
    );
    const [x, y] = TALLER_BENCH_SLOTS[0];
    const t = furnitureTargetAt(os, x + 3, y + 3, { openBoard: () => {}, onIsaacDance: () => {} });
    expect(t?.hint).toBe('Aparato a');
    t!.open();
    expect(mandoStore.get()).toMatchObject({ open: true, tab: 'taller', aparato: 'a' });
    // The bench elsewhere opens the workshop's list
    const lista = furnitureTargetAt(os, 46, 20, { openBoard: () => {}, onIsaacDance: () => {} });
    lista!.open();
    expect(mandoStore.get()).toMatchObject({ tab: 'taller', aparato: undefined });
  });
});
