import * as fs from 'fs';
import * as http from 'http';
import type { AddressInfo } from 'net';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ConnectionInfo, ConnectionsStatus } from '../../../../core/src/messages.js';
import type { ServerFeature } from '../../../../server/src/serverFeature.js';
import { GOOGLE_CALENDAR_SCOPE, GOOGLE_TASKS_SCOPE } from '../../../google/server/constants.js';
import {
  type Comprobador,
  createComprobador,
  direccionValida,
  type Resultado,
  type SaludOtra,
  urlDe,
} from '../../server/comprobaciones.js';
import { createConnectionsFeature, leerAjustesTablero } from '../../server/connectionsFeature.js';
import { SALUD_ROUTE } from '../../server/constants.js';
import { armarTablero, type GoogleVista, type Revisado } from '../../server/tablero.js';

const T = '2026-12-02T16:00:00.000Z';
const r = (estado: Resultado['estado'], detalle = '', paso?: number): Revisado => ({
  estado,
  detalle,
  revisada: T,
  ...(paso !== undefined ? { paso } : {}),
});
const conn = (
  id: string,
  state: ConnectionInfo['state'],
  extra: Partial<ConnectionInfo> = {},
): ConnectionInfo => ({
  id,
  name: id,
  feature: 'Cuarto',
  purpose: 'probar',
  auth: 'sin llave',
  state,
  ...extra,
});
const google = (g: Partial<GoogleVista> & { scopes?: string[]; dias?: number }): GoogleVista => ({
  configured: g.configured ?? true,
  connected: g.connected ?? true,
  hasScope: (s) => (g.scopes ?? [GOOGLE_CALENDAR_SCOPE, GOOGLE_TASKS_SCOPE]).includes(s),
  reconnectInDays: () => g.dias,
});
const otraOk = { red: r('ok'), oficina: r('ok'), herdr: r('ok') };

function tablero(over: Partial<Parameters<typeof armarTablero>[0]> = {}) {
  return armarTablero({
    ahora: T,
    conexiones: [],
    servidor: r('ok'),
    arranque: r('ok'),
    hooks: r('ok'),
    otra: otraOk,
    google: google({}),
    nombres: { esta: 'Windows', otra: 'Mac' },
    direccion: { host: '100.64.0.2', puerto: 3100 },
    ...over,
  });
}
const pieza = (t: ReturnType<typeof armarTablero>, id: string) =>
  t.piezas.find((p) => p.id === id)!;

describe('armarTablero', () => {
  it('cuatro grupos, en orden de encendido: lo que otros necesitan va antes', () => {
    const t = tablero({
      conexiones: [
        conn('herdr', 'ok', { feature: 'Herdr' }),
        conn('google', 'ok'),
        conn('spotify', 'off', { feature: 'Música', auth: 'OAuth de Spotify' }),
        conn('agenda', 'warn', { feature: 'Agenda', auth: 'Sesión de Google' }),
      ],
    });
    expect(new Set(t.piezas.map((p) => p.grupo))).toEqual(
      new Set(['oficina', 'otra', 'cuentas', 'cuartos']),
    );
    // La conexión «google» de los cuartos no se repite: tiene sus propias filas
    expect(t.piezas.filter((p) => p.id === 'google')).toHaveLength(1);
    expect(pieza(t, 'herdr').grupo).toBe('oficina');
    const orden = [...t.piezas].sort((a, b) => a.orden - b.orden).map((p) => p.id);
    expect(orden.slice(0, 5)).toEqual(['servidor', 'hooks', 'arranque', 'herdr', 'google']);
    expect(orden.indexOf('otra-red')).toBeLessThan(orden.indexOf('spotify'));
    // Un cuarto: su nombre, en rojo apunta al paso 1 y en amarillo al 2; si usa Google, lo necesita
    expect(pieza(t, 'spotify')).toMatchObject({ grupo: 'cuartos', cuarto: 'Música', paso: 0 });
    expect(pieza(t, 'agenda')).toMatchObject({ paso: 1, necesita: ['google'] });
    expect(pieza(t, 'spotify').necesita).toBeUndefined();
    expect(pieza(t, 'otra-herdr').necesita).toEqual(['otra-oficina']);
  });

  it('el uso de la hora de un cuarto (la barrita) llega a su pieza; sin uso, no aparece', () => {
    const uso = {
      parts: [
        { label: 'oficina', count: 34 },
        { label: 'rueda', count: 12 },
      ],
      limit: 600,
    };
    const t = tablero({
      conexiones: [conn('spotify-web-api', 'ok', { usage: uso }), conn('lrclib', 'ok')],
    });
    expect(t.piezas.find((p) => p.id === 'spotify-web-api')?.uso).toEqual(uso);
    expect(t.piezas.find((p) => p.id === 'lrclib')).not.toHaveProperty('uso');
  });

  it('Google: sin llaves, sin conectar, por vencer y permisos; contactos queda planeado', () => {
    expect(pieza(tablero({ google: null }), 'google')).toMatchObject({ estado: 'off', paso: 0 });
    expect(pieza(tablero({ google: google({ configured: false }) }), 'google').paso).toBe(0);
    const sin = tablero({ google: google({ connected: false }) });
    expect(pieza(sin, 'google')).toMatchObject({ estado: 'off', paso: 1 });
    expect(pieza(sin, 'google-tareas')).toMatchObject({
      estado: 'off',
      paso: 0,
      guia: 'google-permiso',
    });
    expect(pieza(tablero({ google: google({ dias: 2 }) }), 'google')).toMatchObject({
      estado: 'warn',
      paso: 2,
    });
    const sinTareas = tablero({ google: google({ scopes: [GOOGLE_CALENDAR_SCOPE] }) });
    expect(pieza(sinTareas, 'google-calendario').estado).toBe('ok');
    expect(pieza(sinTareas, 'google-tareas')).toMatchObject({ estado: 'off', paso: 1 });
    expect(pieza(sinTareas, 'google-contactos').estado).toBe('idea');
  });

  it('la otra oficina: su dirección solo cuando contesta; sin dirección, «sin configurar»', () => {
    expect(tablero().otraOficina).toEqual({
      nombre: 'Mac',
      configurada: true,
      estado: 'ok',
      url: 'http://100.64.0.2:3100/',
    });
    const caida = tablero({
      otra: { red: r('off', '', 1), oficina: r('off', '', 0), herdr: r('off', '', 0) },
    });
    expect(caida.otraOficina.url).toBeUndefined();
    expect(caida.otraOficina.estado).toBe('off');
    const sin = tablero({ direccion: null });
    expect(sin.otraOficina).toEqual({ nombre: 'Mac', configurada: false, estado: 'off' });
    expect(pieza(tablero(), 'otra-oficina').nombre).toBe('Mac');
  });
});

describe('ajustes del tablero (mando.json, solo se lee)', () => {
  let dir: string;
  beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))));
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('nombres, dirección y arranque; lo roto o vacío da lo de siempre', () => {
    const f = path.join(dir, 'mando.json');
    expect(leerAjustesTablero(f)).toMatchObject({
      esta: 'Esta oficina',
      otra: 'La otra oficina',
      direccion: null,
    });
    fs.writeFileSync(
      f,
      JSON.stringify({
        ajustes: {
          estaOficina: ' Windows ',
          otraOficina: { nombre: 'Mac', host: 'mac.local', puerto: '3100' },
          arranque: 'manual',
        },
      }),
    );
    expect(leerAjustesTablero(f)).toMatchObject({
      esta: 'Windows',
      otra: 'Mac',
      direccion: { host: 'mac.local', puerto: 3100 },
      arranqueManual: true,
    });
    fs.writeFileSync(f, '{ roto');
    expect(leerAjustesTablero(f).direccion).toBeNull();
    expect(direccionValida('', 3100)).toBeNull();
    expect(direccionValida('a b', 3100)).toBeNull();
    expect(direccionValida('host', 70000)).toBeNull();
    expect(direccionValida('http://x', 1)).toBeNull();
    expect(urlDe({ host: 'fd00::2', puerto: 3100 })).toBe('http://[fd00::2]:3100/');
  });
});

/** A fake set of checks: counts its calls, answers what each test says. */
function falso(over: Partial<{ arranque: Resultado; hooks: Resultado; otra: SaludOtra }> = {}) {
  const llamadas = { arranque: 0, hooks: 0, otra: 0 };
  const c: Comprobador = {
    arranque: () => (llamadas.arranque++, over.arranque ?? { estado: 'ok', detalle: '' }),
    hooks: () => (llamadas.hooks++, over.hooks ?? { estado: 'ok', detalle: '' }),
    otra: async () => (
      llamadas.otra++,
      over.otra ?? { red: r('ok'), oficina: r('ok'), herdr: r('ok') }
    ),
  };
  return { c, llamadas };
}

describe('createConnectionsFeature: el tablero', () => {
  let dir: string;
  beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tablero-'))));
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('«Revisar ahora» revisa solo esa pieza (o todo), avisa a las páginas con token e ignora a las demás', async () => {
    const { c, llamadas } = falso({ hooks: { estado: 'off', detalle: 'No están', paso: 0 } });
    const feature = createConnectionsFeature({
      features: () => [],
      comprobador: c,
      settingsFile: path.join(dir, 'mando.json'),
      timers: false,
    });
    const sent: ConnectionsStatus[] = [];
    const guest: unknown[] = [];
    const page = { privileged: true, send: (m: Record<string, unknown>) => sent.push(m as never) };
    const intruso = { privileged: false, send: (m: Record<string, unknown>) => guest.push(m) };
    feature.connect!(page);
    feature.connect!(intruso);
    await feature.revisar();
    expect(llamadas).toEqual({ arranque: 1, hooks: 1, otra: 1 });
    expect(sent.at(-1)?.tablero?.piezas.find((p) => p.id === 'hooks')).toMatchObject({
      estado: 'off',
      paso: 0,
    });
    await feature.revisar('hooks');
    expect(llamadas).toEqual({ arranque: 1, hooks: 2, otra: 1 });
    await feature.revisar('otra-herdr');
    expect(llamadas).toEqual({ arranque: 1, hooks: 2, otra: 2 });
    expect(feature.handleClientMessage!({ type: 'revisarConexiones' }, intruso)).toBe(true);
    await new Promise((res) => setTimeout(res, 0));
    expect(llamadas.hooks).toBe(2);
    expect(guest).toEqual([]);
    feature.dispose?.();
  });

  it('cada revisión pone su hora; con páginas abiertas se manda en cada vuelta', async () => {
    let reloj = Date.parse(T);
    const feature = createConnectionsFeature({
      features: () => [],
      comprobador: falso().c,
      settingsFile: path.join(dir, 'mando.json'),
      now: () => reloj,
      pollMs: 3_600_000,
    });
    await feature.poll(); // the read at start (nobody listening)
    const sent: ConnectionsStatus[] = [];
    feature.connect!({ privileged: true, send: (m) => sent.push(m as never) });
    await feature.poll();
    reloj += 60_000;
    await feature.poll();
    expect(sent).toHaveLength(2);
    const horas = sent.map((m) => m.tablero!.piezas.find((p) => p.id === 'hooks')!.revisada);
    expect(horas).toEqual([T, new Date(Date.parse(T) + 60_000).toISOString()]);
    feature.dispose?.();
  });

  it('su ruta pública solo dice que vive y cómo está su herdr', async () => {
    const features: ServerFeature[] = [
      { name: 'herdr', connections: () => [conn('herdr', 'warn')] },
    ];
    const feature = createConnectionsFeature({
      features: () => features,
      comprobador: falso().c,
      timers: false,
    });
    const rutas = new Map<string, () => Promise<unknown>>();
    feature.registerRoutes!({
      get: (p: string, h: () => Promise<unknown>) => rutas.set(p, h),
    } as never);
    expect(await rutas.get(SALUD_ROUTE)!()).toEqual({ status: 'ok', herdr: 'warn' });
    feature.dispose?.();
  });
});

describe('createComprobador: la otra oficina (de verdad, en esta máquina)', () => {
  const servidores: http.Server[] = [];
  afterEach(() => {
    for (const s of servidores.splice(0)) s.close();
  });

  async function servir(responder: http.RequestListener): Promise<number> {
    const s = http.createServer(responder);
    servidores.push(s);
    await new Promise<void>((res) => s.listen(0, '127.0.0.1', () => res()));
    return (s.address() as AddressInfo).port;
  }
  const json = (res: http.ServerResponse, body: unknown, status = 200) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const c = createComprobador({ timeoutMs: 400 });

  it('sin dirección: todo «sin configurar», en el paso 1', async () => {
    const s = await c.otra(null);
    expect(s.red).toMatchObject({ estado: 'off', detalle: 'Sin configurar', paso: 0 });
    expect(s.herdr.estado).toBe('off');
  });

  it('un puerto donde nada escucha: la red en rojo, en su paso 2', async () => {
    const port = await servir(() => {});
    servidores.pop()!.close();
    await new Promise((res) => setTimeout(res, 20));
    const s = await c.otra({ host: '127.0.0.1', puerto: port });
    expect(s.red).toMatchObject({ estado: 'off', paso: 1 });
    expect(s.oficina).toMatchObject({ estado: 'off', paso: 0 });
  });

  it('una oficina con este tablero: todo en verde, y su herdr como ella lo dice', async () => {
    const port = await servir((req, res) =>
      req.url === SALUD_ROUTE ? json(res, { status: 'ok', herdr: 'off' }) : json(res, {}, 404),
    );
    const s = await c.otra({ host: '127.0.0.1', puerto: port });
    expect([s.red.estado, s.oficina.estado]).toEqual(['ok', 'ok']);
    expect(s.herdr).toMatchObject({ estado: 'off', paso: 0 });
  });

  it('una oficina de antes (solo /api/health): verde, y su herdr en amarillo', async () => {
    const port = await servir((req, res) =>
      req.url === '/api/health'
        ? json(res, { status: 'ok', uptime: 1, pid: 1 })
        : json(res, {}, 404),
    );
    const s = await c.otra({ host: '127.0.0.1', puerto: port });
    expect(s.oficina.estado).toBe('ok');
    expect(s.herdr).toMatchObject({ estado: 'warn', paso: 1 });
  });

  it('otra cosa en ese puerto, o una que no contesta a tiempo: la oficina en rojo, sin esperar de más', async () => {
    const otra = await servir((_req, res) => json(res, { hola: 1 }));
    expect((await c.otra({ host: '127.0.0.1', puerto: otra })).oficina).toMatchObject({
      estado: 'off',
      paso: 1,
    });
    const lenta = await servir(() => {}); // acepta y nunca contesta
    const t0 = Date.now();
    const s = await c.otra({ host: '127.0.0.1', puerto: lenta });
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(s.red.estado).toBe('ok');
    expect(s.oficina).toMatchObject({ estado: 'off', detalle: 'No contestó a tiempo' });
  });
});

describe('la otra oficina preguntada por SSH (escucha solo en su máquina)', () => {
  const cerrada = { host: '127.0.0.1', puerto: 9 };
  const salida = (texto: string) => ({ ok: true, salida: texto, error: '' });
  const preguntar = (responde: (comando: string) => ReturnType<typeof salida> | object) => {
    const comandos: string[] = [];
    const c = createComprobador({
      timeoutMs: 100,
      ejecutar: async (_bins, args) => {
        comandos.push(args.at(-1) ?? '');
        return responde(args.at(-1) ?? '') as ReturnType<typeof salida>;
      },
    });
    return { s: c.otra(cerrada, 'mac-prueba'), comandos };
  };

  it('con este tablero allá: red y oficina en verde, sin camino directo', async () => {
    const { s, comandos } = preguntar(() => salida('{"status":"ok","herdr":"ok"}'));
    const r = await s;
    expect([r.red.estado, r.oficina.estado, r.herdr.estado]).toEqual(['ok', 'ok', 'ok']);
    expect(r.red.porSsh).toBe(true);
    expect(r.oficina.porSsh).toBe(true);
    expect(comandos).toEqual([`curl -s -m 3 http://127.0.0.1:9${SALUD_ROUTE}`]);
  });
  it('una versión anterior devuelve una página: vale su /api/health', async () => {
    const { s } = preguntar((c) =>
      salida(c.endsWith('/api/health') ? '{"status":"ok"}' : '<!doctype html><title>x</title>'),
    );
    const r = await s;
    expect(r.oficina.estado).toBe('ok');
    expect(r.herdr.estado).toBe('warn');
  });
  it('entra pero allá no hay oficina: la oficina en rojo y la red en verde', async () => {
    const { s } = preguntar(() => ({ ok: false, salida: '', error: '', codigo: 7 }));
    const r = await s;
    expect(r.red.estado).toBe('ok');
    expect(r.oficina).toMatchObject({ estado: 'off', paso: 1 });
  });
  it('si SSH tampoco entra: rojo, y lo dice', async () => {
    const { s } = preguntar(() => ({ ok: false, salida: '', error: '', codigo: 255 }));
    const r = await s;
    expect(r.red.estado).toBe('off');
    expect(r.red.detalle).toContain('por SSH tampoco');
  });
});
