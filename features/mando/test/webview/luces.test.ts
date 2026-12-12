import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import type { MandoLista, MandoQueViene } from '../../../../core/src/messages.js';
import type { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  COMPAS_BPM,
  COMPAS_RANGO,
  LUCES_MAX,
  TIRAS_MAX,
  TUBO_ABIERTO,
} from '../../webview/constants.js';
import {
  alertaDe,
  AnimoLuces,
  bpmLuz,
  faseCompas,
  golpe,
  trabajoDe,
} from '../../webview/luces/animo.js';
import { colorTira, colorTubo, datosEnCable, escenaLuces } from '../../webview/luces/fuentes.js';
import { pintarLuces, ponerLuces } from '../../webview/luces/pintar.js';
import { CABLES, OCTAGONO_PX, planoLuces, Superficie, trazo } from '../../webview/luces/plano.js';
import { luzCpu } from '../../webview/luces/respaldo.js';
import { CENTRO, CONS_CUADRADO } from '../../webview/puente/cuadrado.js';

const PLAN = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '..', '..', 'planos', 'piso.json'), 'utf8'),
) as {
  cols: number;
  rows: number;
  tiles: TileType[];
  furniture: { type: string; col: number; row: number }[];
};
const MAPA = Array.from({ length: PLAN.rows }, (_, r) =>
  PLAN.tiles.slice(r * PLAN.cols, (r + 1) * PLAN.cols),
);
const marca = PLAN.furniture.find((f) => f.type === 'MANDO_BRIDGE')!;
const O = { x: marca.col * 16, y: marca.row * 16 };

const AHORA = new Date(2030, 4, 10, 12, 0);
const tarea = (due: string, mas: object = {}) => ({
  taskId: due,
  titulo: 'Algo',
  notas: '',
  due,
  hecha: false,
  updated: '',
  ...mas,
});
const lista = (tareas: object[], estado = 'ok') => ({ estado, tareas }) as unknown as MandoLista;
const viene = (renglones: object[], estado = 'ok') =>
  ({ estado, renglones }) as unknown as MandoQueViene;
const cita = (hora?: string, horaFin?: string, dia = '2030-05-10') => ({ dia, hora, horaFin });
const CALMA = { trabajo: 0, alerta: 'no', compas: null } as const;
const avanza = (a: AnimoLuces, meta: Parameters<AnimoLuces['avanzar']>[0], sec: number) => {
  let r = a.avanzar(meta, 0);
  for (let t = 0; t < sec; t += 1 / 60) r = a.avanzar(meta, 1 / 60);
  return r;
};

describe('la alerta de las luces del HQ', () => {
  it('roja con algo vencido sin hacer; se quita al palomearlo o moverlo de día', () => {
    expect(alertaDe(lista([tarea('2030-05-09')]), undefined, AHORA)).toBe('roja');
    expect(alertaDe(lista([tarea('2030-05-09', { hecha: true })]), undefined, AHORA)).toBe('no');
    expect(alertaDe(lista([tarea('2030-05-11')]), undefined, AHORA)).toBe('no');
    expect(alertaDe(lista([tarea('2030-05-10')]), undefined, AHORA)).toBe('no');
  });

  it('una tarea de hoy con hora avisa antes y vence después', () => {
    const con = (h: string) => alertaDe(lista([tarea('2030-05-10', { h })]), undefined, AHORA);
    expect(con('15:00')).toBe('no');
    expect(con('12:20')).toBe('ambar');
    expect(con('11:59')).toBe('roja');
  });

  it('ámbar con un evento de hoy por empezar o en curso; nada al pasar', () => {
    const con = (...c: Parameters<typeof cita>) => alertaDe(undefined, viene([cita(...c)]), AHORA);
    expect(con('12:30')).toBe('ambar');
    expect(con('12:31')).toBe('no');
    expect(con('10:00', '13:00')).toBe('ambar');
    expect(con('10:00', '11:00')).toBe('no');
    expect(con('11:45')).toBe('ambar');
    expect(con('11:00')).toBe('no');
    expect(con(undefined)).toBe('no');
    expect(con('12:10', undefined, '2030-05-11')).toBe('no');
  });

  it('un evento que cruza la medianoche sigue en curso', () => {
    const tarde = new Date(2030, 4, 10, 23, 50);
    expect(alertaDe(undefined, viene([cita('22:00', '01:00')]), tarde)).toBe('ambar');
  });

  it('sin conexión no inventa una alerta, y la roja gana', () => {
    expect(alertaDe(lista([tarea('2030-05-01')], 'error'), undefined, AHORA)).toBe('no');
    expect(alertaDe(undefined, undefined, AHORA)).toBe('no');
    expect(alertaDe(lista([tarea('2030-05-01')]), viene([cita('12:10')]), AHORA)).toBe('roja');
  });
});

describe('el trabajo y la música', () => {
  it('el trabajo sube con los agentes activos y se topa en 1', () => {
    const ag = (n: number, activo = true, subagentes = 0) =>
      Array.from({ length: n }, () => ({ activo, permiso: false, subagentes }));
    expect(trabajoDe([])).toBe(0);
    expect(trabajoDe(ag(3, false))).toBe(0);
    expect(trabajoDe(ag(1))).toBeGreaterThan(0.3);
    expect(trabajoDe(ag(1, true, 2))).toBeGreaterThan(trabajoDe(ag(1)));
    expect(trabajoDe(ag(20))).toBe(1);
  });

  it('la luz nunca late más de tres veces por segundo', () => {
    for (const t of [undefined, NaN, 0, -5, 1, 40, 96, 150, 174, 400]) {
      const bpm = bpmLuz(t);
      expect(bpm).toBeGreaterThanOrEqual(COMPAS_RANGO.min);
      expect(bpm).toBeLessThanOrEqual(COMPAS_RANGO.max);
    }
    expect(COMPAS_RANGO.max / 60).toBeLessThan(3);
    expect(bpmLuz(undefined)).toBe(COMPAS_BPM);
    expect(bpmLuz(174)).toBe(87);
  });

  it('el compás sigue la posición de la canción y se apaga en pausa o al acabar', () => {
    const p = { isPaused: false, positionMs: 1000, durationMs: 60000, tempo: 120, receivedAt: 500 };
    expect(faseCompas(p, 500)).toBeCloseTo(0);
    expect(faseCompas(p, 750)).toBeCloseTo(0.5);
    expect(faseCompas({ ...p, tempo: undefined }, 750)).not.toBeNull();
    expect(faseCompas({ ...p, isPaused: true }, 750)).toBeNull();
    expect(faseCompas(undefined, 750)).toBeNull();
    expect(faseCompas(p, 500 + 70000)).toBeNull();
  });

  it('el golpe sube y baja sin salirse de 0 a 1', () => {
    expect(golpe(0)).toBe(0);
    expect(golpe(0.12)).toBeCloseTo(1);
    expect(golpe(0.999)).toBeLessThan(0.01);
  });
});

describe('el ánimo del cuarto', () => {
  it('los cambios entran poco a poco', () => {
    const a = new AnimoLuces();
    avanza(a, CALMA, 1);
    const pronto = a.avanzar({ trabajo: 1, alerta: 'roja', compas: 0.1 }, 1 / 60);
    expect(pronto.trabajo).toBeLessThan(0.05);
    expect(pronto.alerta).toBeLessThan(0.05);
    const luego = avanza(a, { trabajo: 1, alerta: 'roja', compas: 0.1 }, 8);
    expect(luego.trabajo).toBeGreaterThan(0.98);
    expect(luego.alerta).toBeGreaterThan(0.98);
    expect(luego.rojo).toBe(1);
  });

  it('la alerta se apaga con su color, sin pasar por el otro', () => {
    const a = new AnimoLuces();
    avanza(a, { ...CALMA, alerta: 'roja' }, 5);
    const r = avanza(a, CALMA, 0.5);
    expect(r.rojo).toBe(1);
    expect(avanza(a, CALMA, 8).alerta).toBeLessThan(0.01);
  });

  it('en calma respira más lento que con trabajo', () => {
    const vueltas = (trabajo: number) => {
      const a = new AnimoLuces();
      let n = 0;
      let antes = 0;
      for (let t = 0; t < 60; t += 1 / 30) {
        const { onda } = a.avanzar({ ...CALMA, trabajo }, 1 / 30);
        if (onda < antes) n++;
        antes = onda;
      }
      return n;
    };
    expect(vueltas(1)).toBeGreaterThan(vueltas(0));
  });

  it('con el movimiento reducido nada se mueve, pero la alerta sí se ve', () => {
    const a = new AnimoLuces();
    const uno = a.avanzar({ ...CALMA, alerta: 'ambar' }, 1, true);
    const dos = a.avanzar({ ...CALMA, alerta: 'ambar' }, 1, true);
    expect(dos).toEqual(uno);
    expect(uno.alerta).toBe(1);
  });
});

describe('el plano de las luces', () => {
  const plano = planoLuces(MAPA, O);
  const en = (x: number, y: number) =>
    plano.datos[((Math.floor(y) - plano.origenY) * plano.ancho + Math.floor(x)) * 4];

  it('el tubo y las consolas están en piso, y las tiras corren por piso', () => {
    expect(en(O.x + CENTRO.x, O.y + CENTRO.y)).toBe(Superficie.PISO);
    for (const c of CONS_CUADRADO) expect(en(O.x + c.x + 9, O.y + c.y + 11)).toBe(Superficie.PISO);
    expect(plano.tiras.length).toBeGreaterThan(10);
    for (const t of plano.tiras) {
      expect(en(t.x0, t.y0)).toBe(Superficie.PISO);
      expect(en(t.x1, t.y1)).toBe(Superficie.PISO);
    }
    expect(new Set(plano.tiras.map((t) => t.tono))).toEqual(
      new Set(['azul', 'violeta', 'calida', 'agua']),
    );
  });

  it('los cables van seguidos, de cada consola hasta el tubo', () => {
    expect(CABLES).toHaveLength(CONS_CUADRADO.length);
    for (const c of CABLES) {
      for (let i = 1; i < c.length; i++)
        expect(Math.max(Math.abs(c[i][0] - c[i - 1][0]), Math.abs(c[i][1] - c[i - 1][1]))).toBe(1);
      expect(Math.abs(c[c.length - 1][0] - CENTRO.x)).toBe(24);
    }
    expect(new Set(OCTAGONO_PX.map(String)).size).toBe(OCTAGONO_PX.length);
    expect(
      trazo([
        [0, 0],
        [3, 0],
      ]),
    ).toHaveLength(4);
  });

  const muebles = PLAN.furniture.map((f) => ({
    type: f.type,
    sprite: Array.from({ length: 16 }, () => Array<string>(16).fill('')),
    x: f.col * 16,
    y: f.row * 16,
    zY: 0,
  }));
  const animo = (trabajo: number, alerta: 'no' | 'ambar' | 'roja' = 'no') =>
    avanza(new AnimoLuces(), { trabajo, alerta, compas: null }, 6);

  it('los monitores alumbran más de día que de noche', () => {
    const monitor = muebles.filter((f) => f.type === 'MANDO_SPACE_WINDOW');
    expect(monitor).toHaveLength(2);
    const fuerza = (noche: number) =>
      escenaLuces(plano, O, monitor, animo(0), false, noche).luces.find(
        (l) => l.x === monitor[0].x + 8,
      )!;
    expect(fuerza(0).color[2]).toBeGreaterThan(fuerza(1).color[2] * 1.5);
    expect(fuerza(0).radio).toBeGreaterThan(fuerza(1).radio);
  });

  it('todo cabe en el shader, aun con todos los datos viajando', () => {
    const a = animo(1, 'roja');
    for (let t = 0; t < 20; t += 0.37) {
      const e = escenaLuces(plano, O, muebles, { ...a, t }, false);
      expect(e.luces.length).toBeLessThanOrEqual(LUCES_MAX);
      expect(e.tiras.length).toBeLessThanOrEqual(TIRAS_MAX);
    }
  });

  it('con trabajo viajan más datos, y avanzan hacia el tubo', () => {
    const total = (trabajo: number) => {
      const a = animo(trabajo);
      let n = 0;
      for (let t = 0; t < 60; t++)
        for (let i = 0; i < 6; i++) n += datosEnCable(i, { ...a, t }).length;
      return n;
    };
    expect(total(1)).toBeGreaterThan(total(0) * 3);
    expect(total(0)).toBeGreaterThan(0);
  });

  it('la alerta tiñe el Puente, no los otros cuartos; el candado abierto cambia el tubo', () => {
    const roja = animo(0, 'roja');
    const calma = animo(0);
    expect(colorTira('azul', roja)[0]).toBeGreaterThan(0.9);
    expect(colorTira('azul', calma)[2]).toBeGreaterThan(0.9);
    expect(colorTira('agua', roja)).toEqual(colorTira('agua', calma));
    expect(colorTubo(true)).not.toEqual(colorTubo(false));
    expect(TUBO_ABIERTO.light).toBeTruthy();
  });

  it('sin tarjeta de video el Puente también queda iluminado, y la roca no', () => {
    const e = escenaLuces(plano, O, muebles, { ...animo(0), t: 0 }, false);
    const luz = luzCpu(plano, e);
    expect(luz).toHaveLength(plano.ancho * plano.alto * 2 * 4);
    // La huella de la luz del HQ: no cambia porque otro piso use el mismo motor con la suya
    expect(createHash('sha1').update(luz).digest('hex')).toBe(
      '44ae59c34f5398f9aaaa21343c21693e1197b202',
    );
    const suma = (x: number, y: number) => {
      const i = ((y - plano.origenY + plano.alto) * plano.ancho + x) * 4;
      return luz[i] + luz[i + 1] + luz[i + 2];
    };
    let junto = 0;
    let roca = 0;
    for (let k = 0; k < 16; k++) {
      junto += suma(O.x + CENTRO.x - 8 + k, O.y + CENTRO.y + 6);
      roca += suma(k, (PLAN.rows - 2) * 16);
    }
    expect(junto).toBeGreaterThan(roca + 500);
  });
});

describe('los otros pisos', () => {
  it('sin el Puente no se pinta nada: va la luz de siempre', () => {
    ponerLuces(null);
    const ctx = new Proxy({}, { get: () => expect.fail('no debe dibujar') });
    expect(pintarLuces(ctx as CanvasRenderingContext2D, [], MAPA, 0, 0, 2)).toBe(false);
  });
});
