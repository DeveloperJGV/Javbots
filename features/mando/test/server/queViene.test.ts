import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MandoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { GoogleReconnectNeeded } from '../../../google/server/googleAccount.js';
import { armarRenglones, leerEvento, TITULO_DISCRETO } from '../../core/queViene.js';
import { createMandoFeature } from '../../server/mandoFeature.js';
import { createMandoLista } from '../../server/mandoLista.js';
import { createMandoQueViene, leerAjustesQueViene } from '../../server/queViene.js';
import type { EstadoFuente, MandoFuente } from '../../server/tasksCliente.js';
import {
  createMandoTasksSimulado,
  type CuentaSimulada,
  type MandoTasksSimulado,
} from '../../server/tasksSimulado.js';

/** 2-dic-2026 (miércoles), 10:00 local. */
const INICIO = new Date(2026, 11, 2, 10, 0).getTime();
const HOY = '2026-12-02';
/** Lo que nunca debe llegar a la página. */
const SECRETO = 'SECRETO-NO-VIAJA';

let dir: string;
let archivo: string;
let frasco: string;
let reloj: number;
const now = () => reloj;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-queviene-'));
  archivo = path.join(dir, 'mando.json');
  frasco = path.join(dir, 'frasco.json');
  reloj = INICIO;
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const ajustes = (a: Record<string, unknown>) =>
  fs.writeFileSync(archivo, JSON.stringify({ version: 1, ajustes: a }));

const local = (dia: string, hora: string) => new Date(`${dia}T${hora}:00`).toISOString();
const evento = (id: string, summary: string, dia: string, hora?: string, extra = {}) => ({
  id,
  summary,
  start: hora ? { dateTime: local(dia, hora) } : { date: dia },
  end: hora
    ? {
        dateTime: local(
          dia,
          hora.replace(/^(\d\d)/, (h) => String(+h + 1).padStart(2, '0')),
        ),
      }
    : {},
  ...extra,
});

/** Una cuenta simulada genérica: dos calendarios, una lista de cuidados y la lista Mando. */
function cuenta(): Partial<CuentaSimulada> {
  return {
    calendarios: [
      {
        id: 'cal-casa',
        summary: 'Casa',
        eventos: [
          evento('e1', 'Servicio: filtro de agua', HOY, '17:00'),
          evento('e2', 'Pagar luz', '2026-12-05'),
          evento('e3', 'Muy lejos', '2027-01-20'),
          evento('e4', 'Ayer', '2026-12-01', '09:00'),
          { ...evento('e5', 'Cancelado', HOY, '12:00'), status: 'cancelled' },
        ],
      },
      {
        id: 'cal-salidas',
        summary: 'Salidas',
        eventos: [
          evento('e6', `Salida: ${SECRETO}`, '2026-12-04', '20:00', {
            description: `Notas ${SECRETO}`,
            location: `Lugar ${SECRETO}`,
            extendedProperties: { private: { javbotsFrasco: 'cita-1' } },
          }),
          evento('e7', 'Concierto: banda', '2026-12-04', '21:00'),
          {
            id: 'e8',
            summary: 'Viaje',
            start: { date: '2026-11-30' },
            end: { date: '2026-12-04' },
          },
        ],
      },
    ],
    listas: [
      {
        id: 'L-cuidados',
        title: 'Cuidados',
        tareas: [
          {
            id: 't1',
            title: 'Regar helecho',
            notes: '',
            due: '2026-12-03',
            status: 'needsAction',
            updated: '',
          },
          {
            id: 't2',
            title: 'Hecha',
            notes: '',
            due: '2026-12-03',
            status: 'completed',
            updated: '',
          },
          { id: 't3', title: 'Sin fecha', notes: '', status: 'needsAction', updated: '' },
        ],
      },
    ],
    siguiente: 100,
  };
}

function fuenteDe(sim: MandoTasksSimulado, estado: () => EstadoFuente = () => 'ok'): MandoFuente {
  return { cliente: sim, lectura: sim.lectura, simulado: true, estado };
}

function montar(
  estado?: () => EstadoFuente,
  sim = createMandoTasksSimulado({ now, inicial: cuenta() }),
) {
  const fuente = fuenteDe(sim, estado);
  const lista = createMandoLista({ fuente, archivo, now });
  const qv = createMandoQueViene({ fuente, archivo, frasco, mando: () => lista.tareas(), now });
  return { sim, lista, qv };
}

const titulos = (qv: ReturnType<typeof createMandoQueViene>) =>
  qv.estado().renglones.map((r) => `${r.dia} ${r.hora ?? '--:--'} ${r.titulo}`);

describe('qué viene: mezcla, orden y ventana', () => {
  it('junta calendarios, la otra lista y las tareas con fecha de Mando, en orden', async () => {
    ajustes({ calendarios: ['Casa', 'salidas'], listas: ['Cuidados'] });
    const { lista, qv } = montar();
    await lista.crear({ titulo: 'Llamar al plomero', notas: '', due: '2026-12-03', h: '09:30' });
    await lista.crear({ titulo: 'Sin fecha', notas: '' });
    await lista.crear({ titulo: 'Lejos', notas: '', due: '2027-02-01' });
    await qv.leer();
    expect(titulos(qv)).toEqual([
      '2026-12-02 --:-- Viaje', // empezó antes y sigue: hoy, sin hora
      '2026-12-02 17:00 Servicio: filtro de agua',
      '2026-12-03 --:-- Regar helecho',
      '2026-12-03 09:30 Llamar al plomero',
      '2026-12-04 20:00 Hay algo',
      '2026-12-04 21:00 Concierto: banda',
      '2026-12-05 --:-- Pagar luz',
    ]);
    const e = qv.estado();
    expect(e.estado).toBe('ok');
    expect(e.dias).toBe(14);
    expect(e.origenes.map((o) => [o.tipo, o.nombre])).toEqual([
      ['mando', 'Lista del HQ'],
      ['calendario', 'Casa'],
      ['calendario', 'salidas'],
      ['lista', 'Cuidados'],
      ['frasco', 'Frasco'],
    ]);
    const por = (t: string) => e.renglones.find((r) => r.titulo === t)!;
    expect(e.origenes[por('Llamar al plomero').origen].tipo).toBe('mando');
    expect(e.origenes[por('Regar helecho').origen].nombre).toBe('Cuidados');
    expect(e.origenes[por('Concierto: banda').origen].nombre).toBe('salidas');
    expect(por('Servicio: filtro de agua').horaFin).toBe('18:00');
  });

  it('la ventana se configura (ajustes.diasQueViene) y se acota', async () => {
    ajustes({ calendarios: ['Casa', 'Salidas'], diasQueViene: 3 });
    const { qv } = montar();
    await qv.leer();
    expect(qv.estado().renglones.map((r) => r.dia)).toEqual([HOY, HOY, '2026-12-04', '2026-12-04']);
    expect(leerAjustesQueViene(archivo).dias).toBe(3);
    ajustes({ diasQueViene: 500 });
    expect(leerAjustesQueViene(archivo).dias).toBe(60);
    ajustes({ diasQueViene: 'x' });
    expect(leerAjustesQueViene(archivo).dias).toBe(14);
    fs.writeFileSync(archivo, '{roto');
    expect(leerAjustesQueViene(archivo)).toEqual({ calendarios: [], listas: [], dias: 14 });
  });

  it('el siguiente día cambia la ventana sin volver a leer', async () => {
    ajustes({ calendarios: ['Casa'] });
    const { qv } = montar();
    await qv.leer();
    reloj = new Date(2026, 11, 3, 8, 0).getTime();
    expect(titulos(qv)).toEqual(['2026-12-05 --:-- Pagar luz']);
  });
});

describe('qué viene: el Frasco es discreto', () => {
  it('un evento del Frasco y un aviso sin ver llegan solo como «Hay algo» y cuándo; su texto no viaja', async () => {
    ajustes({ calendarios: ['Salidas'] });
    fs.writeFileSync(
      frasco,
      JSON.stringify({
        avisos: [
          { id: 'a1', tipo: 'cita', cuando: local(HOY, '13:00'), texto: `Aviso ${SECRETO}` },
          { id: 'a2', tipo: 'fecha', cuando: local('2026-11-28', '13:00'), texto: SECRETO },
          {
            id: 'a3',
            tipo: 'cita',
            cuando: local(HOY, '08:00'),
            texto: SECRETO,
            visto: local(HOY, '09:00'),
          },
        ],
        ideas: [{ id: 'i1', titulo: SECRETO }],
      }),
    );
    const { qv } = montar();
    await qv.leer();
    const e = qv.estado();
    const discretos = e.renglones.filter((r) => r.discreto);
    expect(discretos.map((r) => [r.dia, r.hora ?? null, r.titulo])).toEqual([
      [HOY, null, TITULO_DISCRETO], // aviso de antes, sin ver: hoy
      [HOY, '13:00', TITULO_DISCRETO],
      ['2026-12-04', '20:00', TITULO_DISCRETO],
    ]);
    for (const r of discretos) {
      expect(Object.keys(r).sort()).toEqual(
        ['clave', 'dia', 'discreto', 'origen', 'titulo', ...(r.hora ? ['hora'] : [])].sort(),
      );
      expect(e.origenes[r.origen].tipo).toBe('frasco');
      expect(r.clave).not.toContain('e6');
    }
    // Nada del Frasco en todo lo que se manda, ni el id del evento
    const json = JSON.stringify(e);
    expect(json).not.toContain(SECRETO);
    expect(json).not.toContain('Salida:');
    expect(json).not.toContain('cita-1');
  });

  it('leerEvento nunca guarda notas ni lugar', () => {
    const e = leerEvento({
      ...evento('x', 'Algo', HOY, '10:00'),
      description: SECRETO,
      location: SECRETO,
    });
    expect(JSON.stringify(e)).not.toContain(SECRETO);
    expect(leerEvento({ id: 'y', status: 'cancelled', start: { date: HOY } })).toBeNull();
    expect(leerEvento({ id: 'z', start: {} })).toBeNull();
    expect(
      leerEvento({ id: 'w', start: { date: HOY }, end: { date: '2026-12-05' } }),
    ).toMatchObject({
      dia: HOY,
      diaFin: '2026-12-04',
    });
  });

  it('armarRenglones solo usa el día y la hora de un evento del Frasco', () => {
    const rows = armarRenglones({
      hoy: HOY,
      dias: 14,
      origenes: [
        { tipo: 'mando', nombre: 'Lista del HQ' },
        { tipo: 'calendario', nombre: 'X' },
        { tipo: 'frasco', nombre: 'Frasco' },
      ],
      frasco: 2,
      eventos: [
        {
          origen: 1,
          evento: {
            id: 'e',
            titulo: SECRETO,
            dia: HOY,
            hora: '10:00',
            diaFin: HOY,
            horaFin: '11:00',
            frasco: true,
          },
        },
      ],
      tareas: [],
      mando: [],
      avisos: [],
    });
    expect(rows).toEqual([
      {
        clave: 'frasco:0',
        dia: HOY,
        hora: '10:00',
        titulo: TITULO_DISCRETO,
        origen: 2,
        discreto: true,
      },
    ]);
  });
});

describe('qué viene: sin Google, o nombres que no existen', () => {
  it('sin sesión: lo dice, no lee nada de Google, y el Frasco local sigue discreto', async () => {
    ajustes({ calendarios: ['Casa'] });
    fs.writeFileSync(
      frasco,
      JSON.stringify({ avisos: [{ cuando: local(HOY, '13:00'), texto: SECRETO }] }),
    );
    let llamadas = 0;
    const sim = createMandoTasksSimulado({ now, inicial: cuenta(), antes: () => void llamadas++ });
    const { qv } = montar(() => 'sinSesion', sim);
    await qv.leer();
    const e = qv.estado();
    expect(e.estado).toBe('sinSesion');
    expect(llamadas).toBe(0);
    expect(e.renglones.map((r) => r.titulo)).toEqual([TITULO_DISCRETO]);
    expect(e.origenes.some((o) => o.falta)).toBe(false);
    expect(JSON.stringify(e)).not.toContain(SECRETO);
  });

  it('sin fuente: sinLlaves; sin ajustes: lo marca para que el panel explique', async () => {
    const qv = createMandoQueViene({ fuente: null, archivo, frasco, mando: () => [], now });
    expect(qv.estado().estado).toBe('cargando');
    await qv.leer();
    expect(qv.estado()).toMatchObject({ estado: 'sinLlaves', sinAjustes: true, renglones: [] });
  });

  it('un calendario o una lista que no existen se marcan como faltantes; lo demás se muestra', async () => {
    ajustes({ calendarios: ['Casa', 'No existe'], listas: ['Tampoco'] });
    const { qv } = montar();
    await qv.leer();
    const e = qv.estado();
    expect(e.estado).toBe('ok');
    expect(e.sinAjustes).toBeUndefined();
    expect(e.origenes.filter((o) => o.falta).map((o) => o.nombre)).toEqual([
      'No existe',
      'Tampoco',
    ]);
    expect(e.renglones.map((r) => r.titulo)).toContain('Pagar luz');
  });

  it('si un calendario falla se avisa y los demás siguen; si la sesión venció, sinSesion', async () => {
    ajustes({ calendarios: ['Casa', 'Salidas'] });
    const sim = createMandoTasksSimulado({ now, inicial: cuenta() });
    const lectura = {
      ...sim.lectura,
      eventos: async (id: string, a: Date, b: Date) => {
        if (id === 'cal-casa') throw new Error('se cayó');
        return sim.lectura.eventos(id, a, b);
      },
    };
    const fuente: MandoFuente = { cliente: sim, lectura, simulado: true, estado: () => 'ok' };
    const qv = createMandoQueViene({ fuente, archivo, frasco, mando: () => [], now });
    await qv.leer();
    const e = qv.estado();
    expect(e.estado).toBe('ok');
    expect(e.detalle).toContain('Casa');
    expect(e.origenes.find((o) => o.nombre === 'Casa')!.falta).toBe(true);
    expect(e.renglones.map((r) => r.titulo)).toContain('Concierto: banda');

    const vencida: MandoFuente = {
      ...fuente,
      lectura: { ...lectura, calendarios: async () => Promise.reject(new GoogleReconnectNeeded()) },
    };
    const qv2 = createMandoQueViene({ fuente: vencida, archivo, frasco, mando: () => [], now });
    await qv2.leer();
    expect(qv2.estado().estado).toBe('sinSesion');
  });
});

describe('qué viene en el feature', () => {
  it('manda queViene en mandoStatus y relee con refreshMandoQueViene, solo a clientes con token', async () => {
    ajustes({ calendarios: ['Casa'] });
    const simFile = path.join(dir, 'cuenta.json');
    fs.writeFileSync(simFile, JSON.stringify(cuenta()));
    const feature = createMandoFeature({
      dataFile: archivo,
      simulado: simFile,
      timers: false,
      now,
    });
    const sent: MandoStatus[] = [];
    const client = {
      privileged: true,
      send: (m: Record<string, unknown>) => sent.push(m as unknown as MandoStatus),
    } as unknown as FeatureClient;
    feature.connect!(client);
    const msg = (type: string) =>
      feature.handleClientMessage!(
        { type } as Parameters<NonNullable<typeof feature.handleClientMessage>>[0],
        client,
      );
    expect(msg('refreshMandoQueViene')).toBe(true);
    await feature.queViene.leer();
    await feature.lista.idle();
    const ultimo = sent[sent.length - 1];
    expect(ultimo.queViene?.renglones.map((r) => r.titulo)).toEqual([
      'Servicio: filtro de agua',
      'Pagar luz',
    ]);
    // Un cliente sin token no lo pide
    const anon = { privileged: false, send: () => {} } as unknown as FeatureClient;
    const antes = sent.length;
    feature.handleClientMessage!(
      { type: 'refreshMandoQueViene' } as Parameters<
        NonNullable<typeof feature.handleClientMessage>
      >[0],
      anon,
    );
    expect(sent.length).toBe(antes);
    feature.dispose?.();
  });
});
