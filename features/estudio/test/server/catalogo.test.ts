import Fastify from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { agruparCatalogo, duracionTexto, formaVideo, pesoTexto } from '../../core/catalogo.js';
import { archivoDentro, leerRango } from '../../server/catalogo.js';
import { CATALOGO_VIDEO_EXT as VIDEO_EXT } from '../../server/constants.js';
import { createEstudioFeature } from '../../server/estudioFeature.js';

let dir: string;
let terminados: string;
let dataFile: string;

const TOKEN = 'llave-de-prueba';
const ID_A = 'aaaa1111';
const ID_B = 'bbbb2222';
const ID_C = 'cccc3333';
const BYTES = Buffer.from('0123456789abcdefghijklmnopqrstuvwxyz'); // 36 bytes

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'catalogo-'));
  terminados = path.join(dir, 'terminados');
  dataFile = path.join(dir, 'estudio.json');
  fs.mkdirSync(path.join(terminados, 'Aprobados'), { recursive: true });
  fs.mkdirSync(path.join(terminados, '.miniaturas'), { recursive: true });
  fs.writeFileSync(path.join(terminados, 'Aprobados', 'uno.mp4'), BYTES);
  fs.writeFileSync(path.join(terminados, '.miniaturas', `${ID_A}.jpg`), Buffer.from('jpg'));
  fs.writeFileSync(
    path.join(terminados, 'catalogo.json'),
    JSON.stringify({
      version: 1,
      hecho: '2026-01-01T00:00:00Z',
      videos: [
        {
          id: ID_A,
          seccion: 'Aprobados',
          grupo: 'Largos',
          nombre: 'Video de muestra',
          archivo: 'Aprobados/uno.mp4',
          miniatura: `.miniaturas/${ID_A}.jpg`,
          duracion: 668.2,
          ancho: 3840,
          alto: 2160,
          peso: 36,
        },
        // The file is gone
        { id: ID_B, seccion: 'Publicados', nombre: 'Borrado', archivo: 'Publicados/nada.mp4' },
        // A path that tries to leave the folder
        { id: ID_C, seccion: 'Aprobados', nombre: 'Escape', archivo: '../fuera.mp4' },
      ],
    }),
  );
  fs.writeFileSync(path.join(dir, 'fuera.mp4'), 'secreto');
  fs.writeFileSync(dataFile, JSON.stringify({ ajustes: { terminados } }));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const montar = async (token: string | null = TOKEN) => {
  const f = createEstudioFeature({ dataFile, timers: false, officeToken: () => token });
  const app = Fastify();
  f.registerRoutes?.(app);
  await app.ready();
  return app;
};
const auth = { authorization: `Bearer ${TOKEN}` };

describe('catálogo del estudio: rutas', () => {
  it('pide la llave en las tres rutas', async () => {
    const app = await montar();
    for (const url of [
      '/api/estudio/catalogo',
      `/api/estudio/miniatura/${ID_A}`,
      `/api/estudio/video/${ID_A}`,
    ])
      expect((await app.inject({ url })).statusCode).toBe(401);
    expect((await app.inject({ url: '/api/estudio/catalogo?token=mala' })).statusCode).toBe(401);
    const sinLlave = await montar(null);
    expect(
      (await sinLlave.inject({ url: '/api/estudio/catalogo', headers: auth })).statusCode,
    ).toBe(401);
  });

  it('lista los videos con si el archivo existe', async () => {
    const app = await montar();
    const r = await app.inject({ url: '/api/estudio/catalogo', headers: auth });
    expect(r.statusCode).toBe(200);
    const j = r.json() as { estado: string; videos: Record<string, unknown>[] };
    expect(j.estado).toBe('ok');
    const por = Object.fromEntries(j.videos.map((v) => [v.id, v]));
    expect(por[ID_A]).toMatchObject({ existe: true, miniatura: true, nombre: 'Video de muestra' });
    expect(por[ID_B]).toMatchObject({ existe: false, miniatura: false });
    expect(por[ID_C]).toMatchObject({ existe: false });
    // The page never learns a path
    expect(JSON.stringify(j)).not.toContain('uno.mp4');
  });

  it('sin ajuste o sin catalogo.json lo dice, no falla', async () => {
    fs.writeFileSync(dataFile, '{}');
    let app = await montar();
    expect(
      (await app.inject({ url: '/api/estudio/catalogo', headers: auth })).json(),
    ).toMatchObject({
      estado: 'sinAjustes',
      videos: [],
    });
    fs.writeFileSync(dataFile, JSON.stringify({ ajustes: { terminados: path.join(dir, 'nada') } }));
    app = await montar();
    expect(
      (await app.inject({ url: '/api/estudio/catalogo', headers: auth })).json(),
    ).toMatchObject({
      estado: 'falta',
    });
  });

  it('sirve la miniatura y el video completo', async () => {
    const app = await montar();
    const m = await app.inject({ url: `/api/estudio/miniatura/${ID_A}`, headers: auth });
    expect(m.statusCode).toBe(200);
    expect(m.headers['content-type']).toContain('image/jpeg');
    const v = await app.inject({ url: `/api/estudio/video/${ID_A}`, headers: auth });
    expect(v.statusCode).toBe(200);
    expect(v.headers['accept-ranges']).toBe('bytes');
    expect(v.rawPayload.equals(BYTES)).toBe(true);
  });

  it('responde 206 con Range y 416 si no se puede', async () => {
    const app = await montar();
    const r = await app.inject({
      url: `/api/estudio/video/${ID_A}`,
      headers: { ...auth, range: 'bytes=10-19' },
    });
    expect(r.statusCode).toBe(206);
    expect(r.headers['content-range']).toBe('bytes 10-19/36');
    expect(r.rawPayload.toString()).toBe('abcdefghij');
    const cola = await app.inject({
      url: `/api/estudio/video/${ID_A}`,
      headers: { ...auth, range: 'bytes=30-' },
    });
    expect(cola.statusCode).toBe(206);
    expect(cola.rawPayload.toString()).toBe('uvwxyz');
    const mal = await app.inject({
      url: `/api/estudio/video/${ID_A}`,
      headers: { ...auth, range: 'bytes=99-120' },
    });
    expect(mal.statusCode).toBe(416);
    expect(mal.headers['content-range']).toBe('bytes */36');
  });

  it('no sirve lo que no está en el catálogo, ni un archivo fuera de la carpeta, ni un id raro', async () => {
    const app = await montar();
    expect(
      (await app.inject({ url: `/api/estudio/video/${ID_B}`, headers: auth })).statusCode,
    ).toBe(404);
    const fuera = await app.inject({ url: `/api/estudio/video/${ID_C}`, headers: auth });
    expect(fuera.statusCode).toBe(404);
    expect(fuera.body).not.toContain('secreto');
    for (const id of ['ffff9999', '..%2Fcatalogo', 'uno.mp4', '%2e%2e'])
      expect(
        (await app.inject({ url: `/api/estudio/video/${id}`, headers: auth })).statusCode,
      ).toBe(404);
  });
});

describe('archivoDentro', () => {
  it('rechaza rutas absolutas, con .., con otra extensión o que no son archivo', async () => {
    expect(await archivoDentro(terminados, 'Aprobados/uno.mp4', VIDEO_EXT)).not.toBeNull();
    for (const rel of [
      '../fuera.mp4',
      '/etc/uno.mp4',
      'C:/x/uno.mp4',
      'Aprobados/../Aprobados/uno.mp4',
      'Aprobados',
      'Aprobados/uno.txt',
      '',
    ])
      expect(await archivoDentro(terminados, rel, VIDEO_EXT)).toBeNull();
  });

  it('no sigue enlaces (si esta máquina deja crearlos)', async () => {
    const enlace = path.join(terminados, 'Aprobados', 'enlace.mp4');
    try {
      fs.symlinkSync(path.join(dir, 'fuera.mp4'), enlace);
    } catch {
      return; // creating links needs admin on Windows
    }
    expect(await archivoDentro(terminados, 'Aprobados/enlace.mp4', VIDEO_EXT)).toBeNull();
  });
});

describe('leerRango', () => {
  it('entiende los rangos de un solo tramo', () => {
    expect(leerRango(undefined, 100)).toBeNull();
    expect(leerRango('bytes=0-9', 100)).toEqual([0, 9]);
    expect(leerRango('bytes=90-', 100)).toEqual([90, 99]);
    expect(leerRango('bytes=-10', 100)).toEqual([90, 99]);
    expect(leerRango('bytes=50-500', 100)).toEqual([50, 99]);
    expect(leerRango('bytes=100-', 100)).toBe('mal');
    expect(leerRango('bytes=9-2', 100)).toBe('mal');
    expect(leerRango('bytes=-0', 100)).toBe('mal');
    expect(leerRango('lo-que-sea', 100)).toBeNull();
  });
});

describe('ayudas del catálogo', () => {
  it('agrupa por sección en el orden de siempre', () => {
    const v = (id: string, seccion: string) => ({
      id,
      seccion,
      nombre: id,
      existe: true,
      miniatura: false,
    });
    const g = agruparCatalogo([
      v('1', 'Publicados'),
      v('2', 'Rara'),
      v('3', 'Aprobados'),
      v('4', 'Publicados'),
    ]);
    expect(g.map((x) => [x.seccion, x.videos.length])).toEqual([
      ['Aprobados', 1],
      ['Publicados', 2],
      ['Rara', 1],
    ]);
  });
  it('da duración, forma y peso legibles', () => {
    expect(duracionTexto(668.2)).toBe('11:08');
    expect(duracionTexto(3725)).toBe('1:02:05');
    expect(duracionTexto(undefined)).toBe('');
    expect(formaVideo({ ancho: 1080, alto: 1920 })).toBe('vertical');
    expect(formaVideo({ ancho: 3840, alto: 2160 })).toBe('horizontal');
    expect(formaVideo({})).toBe('horizontal');
    expect(pesoTexto(123456789)).toBe('118 MB');
  });
});
