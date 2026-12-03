import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';

import type { MandoLista, MandoTarea } from '../../../../core/src/messages.js';
import { MandoListaVista } from '../../webview/MandoListaVista.js';
import { mandoStore } from '../../webview/mandoStore.js';
import {
  borradorDe,
  borradorVacio,
  entradaDe,
  etiquetaOrigen,
  normalizarHora,
  textoFecha,
} from '../../webview/mandoTexto.js';

const HOY = '2026-12-02';

describe('textos de la lista', () => {
  it('fechas relativas y cortas', () => {
    expect(textoFecha(HOY, HOY)).toBe('Hoy');
    expect(textoFecha('2026-12-03', HOY)).toBe('Mañana');
    expect(textoFecha('2026-12-01', HOY)).toBe('Ayer');
    expect(textoFecha('2026-12-04', HOY)).toBe('vie 4 dic');
    expect(textoFecha('2027-01-15', HOY)).toBe('vie 15 ene 2027');
  });

  it('horas a mano, siempre HH:MM de 24 h', () => {
    expect(normalizarHora('9:5')).toBe('09:05');
    expect(normalizarHora('930')).toBe('09:30');
    expect(normalizarHora('2359')).toBe('23:59');
    expect(normalizarHora('')).toBe('');
    expect(normalizarHora('24:00')).toBeUndefined();
    expect(normalizarHora('9 pm')).toBeUndefined();
  });

  it('el formulario se revisa antes de mandar', () => {
    const b = borradorVacio();
    expect(entradaDe(b).error).toMatch(/Escribe/);
    expect(entradaDe({ ...b, titulo: 'x', h: '10:00' }).error).toMatch(/fecha/);
    expect(entradaDe({ ...b, titulo: 'x', due: HOY, h: '99' }).error).toMatch(/hora/);
    expect(entradaDe({ ...b, titulo: 'x', unidad: 'd', cada: '0' }).error).toMatch(/Repite/);
    expect(
      entradaDe({ ...b, titulo: ' Regar ', due: HOY, h: '730', unidad: 's', cada: '2' }).entrada,
    ).toEqual({
      titulo: 'Regar',
      notas: '',
      due: HOY,
      h: '07:30',
      r: 's2',
    });
    expect(entradaDe({ ...b, titulo: 'x', unidad: 'a', cada: '' }).entrada?.r).toBe('a1');
  });

  it('una tarea vuelve al formulario tal cual', () => {
    const t: MandoTarea = {
      taskId: 'g',
      titulo: 'T',
      notas: 'n',
      due: HOY,
      h: '08:00',
      r: 'm3',
      hecha: false,
      updated: 'u',
    };
    expect(entradaDe(borradorDe(t)).entrada).toEqual({
      titulo: 'T',
      notas: 'n',
      due: HOY,
      h: '08:00',
      r: 'm3',
    });
  });

  it('el origen se ve solo si no es suelta', () => {
    expect(etiquetaOrigen('suelta')).toBeUndefined();
    expect(etiquetaOrigen('taller:impresora')).toBe('Taller: impresora');
    expect(etiquetaOrigen('proyecto:app')).toBe('Proyecto: app');
  });
});

const tarea = (p: Partial<MandoTarea> & { titulo: string }): MandoTarea => ({
  taskId: p.titulo,
  notas: '',
  hecha: false,
  updated: '2026-12-02T10:00:00.000Z',
  ...p,
});

const pintar = (lista: MandoLista | undefined) =>
  renderToStaticMarkup(createElement(MandoListaVista, { lista, send: () => {}, enviando: false }));

describe('la pestaña Lista', () => {
  afterEach(() => mandoStore.close());

  it('agrupa por fecha y pliega las hechas', () => {
    const html = pintar({
      estado: 'ok',
      simulado: true,
      hoy: HOY,
      sincronizada: '2026-12-02T16:05:00.000Z',
      tareas: [
        tarea({ titulo: 'Vieja', due: '2026-11-28' }),
        tarea({ titulo: 'Junta', due: HOY, h: '17:30', r: 's1' }),
        tarea({ titulo: 'Luego', due: '2026-12-09' }),
        tarea({ titulo: 'Algún día' }),
        tarea({ titulo: 'Ya', hecha: true, completada: '2026-12-02T09:00:00Z' }),
      ],
    });
    const orden = [
      'Vencidas',
      'Vieja',
      'Hoy',
      'Junta',
      '17:30',
      'cada semana',
      'Después',
      'Luego',
      'Sin fecha',
      'Algún día',
      'Hechas',
    ];
    let desde = 0;
    for (const t of orden) {
      const i = html.indexOf(t, desde);
      expect(i, t).toBeGreaterThanOrEqual(0);
      desde = i;
    }
    expect(html).toContain('hace 4 días');
    expect(html).toContain('Simulado');
    expect(html).toContain('4 pendientes');
    expect(html).not.toContain('>Ya<'); // plegadas
  });

  it('la hora de aviso va destacada; en una tarea hecha, no', () => {
    const html = pintar({
      estado: 'ok',
      simulado: false,
      hoy: HOY,
      tareas: [
        tarea({ titulo: 'Junta', due: HOY, h: '17:30' }),
        tarea({ titulo: 'Ya', due: HOY, h: '08:00', hecha: true }),
      ],
    });
    const destacadas = [...html.matchAll(/data-hora-aviso[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(destacadas).toEqual(['17:30']);
  });

  it('estado vacío, sin sesión, sin llaves y error', () => {
    expect(pintar({ estado: 'ok', simulado: false, hoy: HOY, tareas: [] })).toContain(
      'No hay pendientes',
    );
    const sin = pintar({ estado: 'sinSesion', simulado: false, hoy: HOY, tareas: [] });
    expect(sin).toContain('Google no está conectado');
    expect(sin).not.toContain('Agregar');
    expect(pintar({ estado: 'sinLlaves', simulado: false, hoy: HOY, tareas: [] })).toContain(
      'llaves',
    );
    const err = pintar({
      estado: 'error',
      simulado: false,
      hoy: HOY,
      tareas: [],
      detalle: 'Se cayó',
    });
    expect(err).toContain('Se cayó');
    expect(err).toContain('Reintentar');
    expect(pintar(undefined)).toContain('Leyendo la lista');
  });

  it('avisos de conflicto y de mando.json', () => {
    const html = pintar({
      estado: 'ok',
      simulado: false,
      hoy: HOY,
      tareas: [],
      aviso: 'Esta tarea cambió en Google',
      archivo: 'mando.json no se puede leer',
    });
    expect(html).toContain('Esta tarea cambió en Google');
    expect(html).toContain('mando.json no se puede leer');
  });

  it('el store guarda la lista que manda el servidor', () => {
    mandoStore.sent();
    expect(mandoStore.get().enviando).toBe(true);
    mandoStore.setStatus({
      type: 'mandoStatus',
      guia: 'Mando',
      lista: { estado: 'ok', simulado: false, hoy: HOY, tareas: [] },
    });
    expect(mandoStore.get()).toMatchObject({ enviando: false, lista: { estado: 'ok' } });
  });
});
