import Fastify from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HumoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { readFolder, readLog, readPhoto, readRecord } from '../../server/humoData.js';
import { createHumoFeature } from '../../server/humoFeature.js';

// Todo lo de aquí es inventado.
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const registro = (extra: Record<string, unknown> = {}) => ({
  id: 'r1',
  queEs: 'Flor de ejemplo',
  categoria: '420',
  marca: 'Marca Inventada',
  precioCentavos: 45000,
  fechaMs: 1_700_000_000_000,
  estrellas: 5,
  resena: 'Huele a pino.\nMuy tranquila.',
  datosLibres: { Humedad: '62 %' },
  v: 1,
  foto: { original: 'r1.jpg', miniatura: 'r1-mini.jpg', sha256: 'x' },
  lugar: { id: 'l1', nombre: 'Tienda de Prueba', lat: 1, lng: 2, direccion: 'Calle Falsa 123' },
  extra: {
    tipo: 'cannabis',
    forma: 'FLOR',
    cepa: 'Ejemplo Azul',
    tipoCepa: 'HIBRIDA',
    thc: 21.5,
    gramos: 3,
    efectos: ['Calma', 'Risa'],
  },
  ...extra,
});
const respaldo = (registros: unknown[], extra: Record<string, unknown> = {}) => ({
  formato: 1,
  registros,
  lugares: [],
  categorias: [],
  ...extra,
});

let base: string;
let dir: string;
beforeEach(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'humo-'));
  dir = path.join(base, 'humo');
});
afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

function escribir(json: unknown): void {
  fs.mkdirSync(path.join(dir, 'fotos'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'bitacora.json'),
    typeof json === 'string' ? json : JSON.stringify(json),
  );
}

describe('leer un registro', () => {
  it('trae lo que se enseña, y nada de la dirección ni las coordenadas', () => {
    const r = readRecord(registro())!;
    expect(r).toMatchObject({
      id: 'r1',
      name: 'Flor de ejemplo',
      category: '420',
      brand: 'Marca Inventada',
      priceCents: 45000,
      pricePerGramCents: 15000,
      stars: 5,
      place: 'Tienda de Prueba',
      photo: 'r1.jpg',
      jar: true,
    });
    expect(r.review).toBe('Huele a pino.\nMuy tranquila.');
    expect(r.details).toContainEqual({ label: 'Tipo', value: 'Híbrida' });
    expect(r.details).toContainEqual({ label: 'Humedad', value: '62 %' });
    expect(JSON.stringify(r)).not.toContain('Calle Falsa');
  });

  it('solo las flores 420 y el tabaco van en frasco', () => {
    const jar = (x: Record<string, unknown>) => readRecord(registro(x))!.jar;
    expect(jar({})).toBe(true);
    expect(jar({ categoria: 'tabaco', extra: { tipo: 'nicotina' } })).toBe(true);
    expect(jar({ extra: { tipo: 'cannabis', forma: 'COMESTIBLE' } })).toBe(false);
    expect(jar({ categoria: 'vapes', extra: { tipo: 'nicotina' } })).toBe(false);
    expect(jar({ categoria: 'comida', extra: undefined })).toBe(false);
  });

  it('sin lo obligatorio no hay registro, y lo raro se ignora campo por campo', () => {
    expect(readRecord(null)).toBeNull();
    expect(readRecord(registro({ queEs: ' ' }))).toBeNull();
    expect(readRecord(registro({ fechaMs: 'ayer' }))).toBeNull();
    const r = readRecord(
      registro({
        estrellas: 9,
        precioCentavos: -1,
        foto: { original: '../../jardin.json' },
        datosLibres: { a: { b: 1 } },
        extra: { tipo: 'cannabis', forma: 'constructor', gramos: 0 },
      }),
    )!;
    expect(r.stars).toBeUndefined();
    expect(r.priceCents).toBeUndefined();
    expect(r.pricePerGramCents).toBeUndefined();
    expect(r.photo).toBeUndefined();
    expect(r.details).toEqual([]);
  });
});

describe('leer el respaldo', () => {
  it('lo más nuevo primero, sin repetidos, y cuenta lo que no se pudo leer', () => {
    const log = readLog(
      respaldo(
        [
          registro({ id: 'viejo', fechaMs: 1000 }),
          registro({ id: 'nuevo', fechaMs: 2000, categoria: 'cat-cafe' }),
          registro({ id: 'nuevo' }),
          'basura',
        ],
        { categorias: [{ id: 'cat-cafe', nombre: 'Café', icono: 'GOTA', campos: [] }] },
      ),
    );
    expect(log.records.map((r) => r.id)).toEqual(['nuevo', 'viejo']);
    expect(log.skipped).toBe(2);
    expect(log.categories.find((c) => c.id === 'cat-cafe')).toEqual({
      id: 'cat-cafe',
      name: 'Café',
      icon: 'gota',
    });
  });

  it('un formato más nuevo no se lee', () => {
    expect(() => readLog(respaldo([], { formato: 2 }))).toThrow(/más nueva/);
    expect(() => readLog([])).toThrow(/respaldo/);
  });

  it('sin archivo está vacío, y no crea nada', () => {
    expect(readFolder(dir)).toEqual({ state: 'vacio' });
    expect(fs.existsSync(dir)).toBe(false);
  });

  it('un archivo roto es un error que se entiende', () => {
    escribir('{"formato": 1, "regis');
    expect(readFolder(dir)).toMatchObject({ state: 'error' });
  });

  it('no sigue un enlace que sale de la carpeta', () => {
    fs.mkdirSync(path.join(dir, 'fotos'), { recursive: true });
    fs.writeFileSync(path.join(base, 'otro.json'), JSON.stringify(respaldo([registro()])));
    fs.symlinkSync(path.join(base, 'otro.json'), path.join(dir, 'bitacora.json'));
    expect(readFolder(dir).state).toBe('error');
    fs.writeFileSync(path.join(base, 'afuera.jpg'), JPG);
    fs.symlinkSync(path.join(base, 'afuera.jpg'), path.join(dir, 'fotos', 'enlace.jpg'));
    expect(readPhoto(dir, 'enlace.jpg')).toBeNull();
    // Tampoco si la carpeta de fotos completa es el enlace
    fs.rmSync(path.join(dir, 'fotos'), { recursive: true });
    fs.mkdirSync(path.join(base, 'ajenas'));
    fs.writeFileSync(path.join(base, 'ajenas', 'r1.jpg'), JPG);
    fs.symlinkSync(path.join(base, 'ajenas'), path.join(dir, 'fotos'));
    expect(readPhoto(dir, 'r1.jpg')).toBeNull();
  });
});

describe('la función', () => {
  const cliente = (privileged: boolean) => {
    const enviados: HumoStatus[] = [];
    const client = {
      privileged,
      send: vi.fn((m: Record<string, unknown>) => void enviados.push(m as unknown as HumoStatus)),
    } as unknown as FeatureClient;
    return { client, enviados };
  };
  const funcion = () => createHumoFeature({ officeToken: () => 'tok', dir });

  it('solo le habla a las páginas con token', () => {
    const f = funcion();
    const sin = cliente(false);
    expect(f.handleClientMessage?.({ type: 'refreshHumo' }, sin.client)).toBe(false);
    f.handleClientMessage?.({ type: 'webviewReady' }, sin.client);
    expect(sin.enviados).toEqual([]);
    const con = cliente(true);
    expect(f.handleClientMessage?.({ type: 'webviewReady' }, con.client)).toBe(false);
    expect(con.enviados[0]).toEqual({
      type: 'humoStatus',
      state: 'vacio',
      records: [],
      categories: [],
      skipped: 0,
    });
  });

  it('vuelve a leer al abrir el panel', () => {
    const f = funcion();
    const con = cliente(true);
    escribir(respaldo([registro()]));
    expect(f.handleClientMessage?.({ type: 'refreshHumo' }, con.client)).toBe(true);
    expect(con.enviados[0]).toMatchObject({ state: 'listo', skipped: 0 });
    expect(con.enviados[0].records).toHaveLength(1);
  });

  it('las fotos piden token, y solo salen JPEG de la carpeta de fotos', async () => {
    escribir(respaldo([registro()]));
    fs.writeFileSync(path.join(dir, 'fotos', 'r1.jpg'), JPG);
    fs.writeFileSync(path.join(dir, 'fotos', 'falsa.jpg'), '<html>');
    const app = Fastify();
    funcion().registerRoutes?.(app);
    const pide = async (u: string) =>
      (await app.inject({ url: `/api/humo/fotos/${u}` })).statusCode;
    expect(await pide('r1.jpg')).toBe(401);
    expect(await pide('r1.jpg?token=mal')).toBe(401);
    expect(await pide('r1.jpg?token=tok')).toBe(200);
    expect(await pide('falsa.jpg?token=tok')).toBe(404);
    expect(await pide('..%2Fbitacora.json?token=tok')).toBe(404);
    expect(await pide('no-esta.jpg?token=tok')).toBe(404);
    await app.close();
  });
});
