import { beforeEach, describe, expect, it } from 'vitest';

import type {
  AgendaStatus,
  MandoLista,
  MandoProyectos,
  MandoQueViene,
  MandoTaller,
  TableroConexiones,
} from '../../../../core/src/messages.js';
import { agendaStore } from '../../../agenda/webview/agendaStore.js';
import { TALLER_BENCH_SLOTS, TALLER_SHELF_SLOTS } from '../../webview/constants.js';
import { aparatoEn } from '../../webview/mandoFurniture.js';
import { mandoStore } from '../../webview/mandoStore.js';
import { escenaMando } from '../../webview/personajes/escena.js';
import { Lienzo } from '../../webview/personajes/lienzo.js';
import { capaPuente } from '../../webview/puente/capa.js';
import {
  GUIA_CUADRADO,
  MAIN_CUADRADO as MAIN,
  PARK_CUADRADO as PARK,
} from '../../webview/puente/cuadrado.js';
import { CONSOLAS, datoConsola, type FuentesPuente } from '../../webview/puente/datos.js';
import { pantallaGrande } from '../../webview/puente/dibujo.js';

const HOY = '2026-12-02';

const lista = {
  estado: 'ok',
  hoy: HOY,
  tareas: [
    { id: '1', titulo: 'a', hecha: false, due: '2026-11-30' },
    { id: '2', titulo: 'b', hecha: false, due: HOY },
    { id: '3', titulo: 'c', hecha: false, due: '2026-12-09' },
    { id: '4', titulo: 'd', hecha: true, due: '2026-11-01' },
    { id: '5', titulo: 'e', hecha: false },
  ],
} as unknown as MandoLista;

const queViene = {
  estado: 'ok',
  hoy: HOY,
  renglones: [
    { clave: 'a', dia: HOY, titulo: 'uno', origen: 0 },
    { clave: 'b', dia: HOY, titulo: 'dos', origen: 0, discreto: true },
    { clave: 'c', dia: '2026-12-03', titulo: 'tres', origen: 0 },
  ],
} as unknown as MandoQueViene;

const proyectos = {
  estado: 'ok',
  proyectos: [{ total: 2 }, { total: 0 }, { total: 5 }],
} as unknown as MandoProyectos;

const taller = {
  estado: 'ok',
  soloLectura: false,
  aparatos: [
    { id: 'r1', nombre: 'Uno', tipo: 'router', estado: 'listo' },
    { id: 'p1', nombre: 'Dos', tipo: 'placa', estado: 'por-probar' },
    { id: 't1', nombre: 'Tres', tipo: 'telefono', estado: 'por-probar' },
  ],
} as unknown as MandoTaller;

const tablero = {
  piezas: [{ estado: 'ok' }, { estado: 'off' }, { estado: 'warn' }, { estado: 'warn' }],
} as unknown as TableroConexiones;

const agenda = {
  connected: true,
  items: [{ start: HOY }, { start: `${HOY}T10:00:00` }, { start: '2026-12-05' }],
} as unknown as AgendaStatus;

const F: FuentesPuente = { lista, queViene, proyectos, taller, tablero, agenda, hoy: HOY };

describe('las seis consolas del Puente', () => {
  it('cada una cuenta lo suyo y su letrero lo dice', () => {
    const d = Object.fromEntries(CONSOLAS.map((k) => [k.rol, datoConsola(k.rol, F)]));
    // Lista: hoy y vencidas (la de la semana que viene y la hecha no cuentan); punto magenta por la vencida
    expect(d.lista).toEqual({ n: 2, alerta: true, texto: 'Lista: 1 de hoy, 1 vencida' });
    expect(d.queViene).toMatchObject({ n: 2, alerta: false });
    expect(d.proyectos).toMatchObject({ n: 2, texto: 'Proyectos: 2 con pendientes' });
    expect(d.taller).toMatchObject({ n: 2, texto: 'Taller: 2 por probar' });
    // Conexiones: rojos y amarillos; el punto magenta solo con algo en rojo
    expect(d.conexiones).toMatchObject({ n: 3, alerta: true });
    expect(d.agenda).toMatchObject({ n: 2, texto: 'Agenda: 2 cosas hoy' });
  });

  it('sin datos no inventan nada', () => {
    for (const k of CONSOLAS) expect(datoConsola(k.rol, { hoy: HOY }).n, k.rol).toBeNull();
  });

  it('cada pantalla enciende tantos cuadritos como cosas (hasta 6)', () => {
    const capa = capaPuente({
      o: { x: 0, y: 0 },
      t: 0,
      fuentes: F,
      hora: '09:41',
      avisando: false,
      candado: null,
      cable: null,
    });
    const tipos = capa.map((f) => f.type);
    for (const k of CONSOLAS) expect(tipos, k.tipo).toContain(k.tipo);
    const sinDatos = capaPuente({
      o: { x: 0, y: 0 },
      t: 0,
      fuentes: { hoy: HOY },
      hora: '09:41',
      avisando: false,
      candado: null,
      cable: null,
    });
    // La de Taller (2 por probar) se ve distinta que sin datos
    const taller1 = capa.find((f) => f.type === 'MANDO_CONSOLE_TALLER');
    const taller0 = sinDatos.find((f) => f.type === 'MANDO_CONSOLE_TALLER');
    expect(taller1?.sprite).not.toEqual(taller0?.sprite);
  });

  it('el clic abre su pestaña; la de la Agenda abre el panel de la Agenda', () => {
    for (const k of CONSOLAS.filter((c) => c.rol !== 'agenda')) {
      mandoStore.close();
      mandoStore.openFor(k.tipo);
      expect(mandoStore.get().open, k.tipo).toBe(true);
      expect(mandoStore.get().tab, k.tipo).toBe(k.rol);
    }
    agendaStore.close();
    mandoStore.openFor('MANDO_CONSOLE_AGENDA');
    expect(mandoStore.get().open).toBe(false);
    expect(agendaStore.get().open).toBe(true);
  });
});

describe('la consola grande', () => {
  const pinta = (hora: string, candado: string | null = null) => {
    const c = new Lienzo(192, 144);
    pantallaGrande(c, MAIN.x, MAIN.y, 8, hora, false, candado);
    return c.sprite();
  };
  it('enseña la hora real, de puntos', () => {
    expect(pinta('09:41')).not.toEqual(pinta('09:42'));
    expect(pinta('09:41')).not.toEqual(pinta('19:41'));
  });
  it('con el candado abierto, lo que le queda', () => {
    expect(pinta('09:41', '4:59')).not.toEqual(pinta('09:41'));
  });
});

describe('el Taller, cuarto propio', () => {
  it('en el banco lo que falta probar; lo demás en el estante, cada uno con su clic', () => {
    const [bx, by] = TALLER_BENCH_SLOTS[0];
    const [cx, cy] = TALLER_BENCH_SLOTS[1];
    expect(aparatoEn('MANDO_WORKBENCH', bx + 1, by + 1, taller)).toBe('p1');
    expect(aparatoEn('MANDO_WORKBENCH', cx + 1, cy + 1, taller)).toBe('t1');
    const [sx, sy] = TALLER_SHELF_SLOTS[0];
    const [tx, ty] = TALLER_SHELF_SLOTS[1];
    expect(aparatoEn('MANDO_SHELF', sx + 1, sy + 1, taller)).toBe('r1');
    expect(aparatoEn('MANDO_SHELF', tx + 1, ty + 1, taller)).toBeNull();
    expect(aparatoEn('MANDO_WORKBENCH', 47, 31, taller)).toBeNull();
  });
  it('la capa ya no trae su propio taller ni su pantalla de pared', () => {
    const capa = capaPuente({
      o: { x: 0, y: 0 },
      t: 0,
      fuentes: {},
      hora: '09:41',
      avisando: false,
      candado: null,
      cable: null,
    });
    const tipos = capa.map((f) => f.type);
    for (const t of [
      'MANDO_SHOP_SHELF',
      'MANDO_SHOP_BENCH',
      'MANDO_WALL_SCREEN',
      'MANDO_SPACE_WINDOW',
    ])
      expect(tipos).not.toContain(t);
    expect(tipos).toContain('MANDO_BRIDGE_DOOR');
  });
});

describe('el guía y los ayudantes en el Puente', () => {
  beforeEach(() => mandoStore.close());
  it('el tubo queda al centro del Puente y los ayudantes junto a sus consolas', () => {
    const o = { x: 160, y: 0 };
    const e = escenaMando({
      ancla: { x: 208, y: 16, zY: 80 },
      timeSec: 0,
      agentes: [],
      abierto: false,
      hablando: false,
      local: 'a',
      puente: o,
    });
    const [g, a, b] = e.instancias;
    expect([g.x, g.y]).toEqual([o.x + GUIA_CUADRADO.x, o.y + GUIA_CUADRADO.y]);
    expect(a.zY).toBe(o.y + PARK.a.y);
    expect(b.zY).toBe(o.y + PARK.b.y);
  });
});
