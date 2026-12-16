import Fastify from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MandoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { leerNotas } from '../../core/marca.js';
import { filtrarAparatos, idDeNombre, repartirMuebles } from '../../core/taller.js';
import { TALLER_PHOTO_BYTES_MAX } from '../../server/constants.js';
import { createMandoFeature } from '../../server/mandoFeature.js';
import {
  archivoDelTaller,
  createMandoTaller,
  leerFoto,
  leerTaller,
  tipoDeImagen,
} from '../../server/taller.js';
import { createMandoTasksSimulado } from '../../server/tasksSimulado.js';

/** The smallest real images: a PNG and a JPEG header (the code checks the first bytes, not the rest). */
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]);

let dir: string;
let archivo: string;
let fotos: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-taller-'));
  archivo = path.join(dir, 'taller.json');
  fotos = path.join(dir, 'taller', 'fotos');
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const escribir = (datos: unknown) => fs.writeFileSync(archivo, JSON.stringify(datos));
const motor = () => createMandoTaller({ archivo, fotos });

describe('taller.json', () => {
  it('si taller.json es de otra función no lo toca: usa taller-hq.json', () => {
    const propio = path.join(dir, 'taller-hq.json');
    expect(archivoDelTaller(dir)).toBe(propio);
    const ajeno = { auto: false, queue: [], launched: ['X-1'] };
    escribir(ajeno);
    expect(archivoDelTaller(dir)).toBe(propio);
    createMandoTaller({ archivo: archivoDelTaller(dir), fotos }).guardarAparato({ nombre: 'Uno' });
    expect(JSON.parse(fs.readFileSync(archivo, 'utf-8'))).toEqual(ajeno);
    expect(leerTaller(archivoDelTaller(dir)).data.aparatos).toHaveLength(1);
    fs.rmSync(propio);
    // The one it always had, and a damaged one (the panel says so)
    escribir({ version: 1, aparatos: [] });
    expect(archivoDelTaller(dir)).toBe(archivo);
    fs.writeFileSync(archivo, 'esto no es JSON');
    expect(archivoDelTaller(dir)).toBe(archivo);
  });

  it('sin archivo está vacío; guardar lo crea y se vuelve a leer igual', () => {
    const t = motor();
    expect(t.estado()).toMatchObject({ estado: 'nuevo', soloLectura: false, aparatos: [] });
    const id = t.guardarAparato({ nombre: 'Teléfono viejo', tipo: 'telefono', notas: 'Uno\nDos' });
    expect(id).toBe('telefono-viejo');
    // Same name: a new id
    expect(t.guardarAparato({ nombre: 'Teléfono viejo' })).toBe('telefono-viejo-2');
    const { data, estado } = leerTaller(archivo);
    expect(estado).toBe('ok');
    expect(data.version).toBe(1);
    expect(data.aparatos[0]).toMatchObject({
      id: 'telefono-viejo',
      nombre: 'Teléfono viejo',
      tipo: 'telefono',
      estado: 'por-probar',
      notas: 'Uno\nDos',
      ideas: [],
    });
    // No temporary files left behind
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });

  it('cambia, agrega ideas y borra; guarda las claves que no conoce', () => {
    escribir({
      version: 1,
      otra: { x: 1 },
      aparatos: [{ id: 'placa-a', nombre: 'Placa A', tipo: 'placa', extra: 'se queda', ideas: [] }],
    });
    const t = motor();
    t.guardarAparato({ id: 'placa-a', nombre: 'Placa A', tipo: 'placa', estado: 'funciona' });
    t.guardarIdea('placa-a', '', 'Servidor de casa');
    t.guardarIdea('placa-a', '', 'Reloj   digital');
    t.guardarIdea('placa-a', 'i1', 'Servidor chico');
    let d = leerTaller(archivo).data;
    expect(d.otra).toEqual({ x: 1 });
    expect(d.aparatos[0]).toMatchObject({ estado: 'funciona', extra: 'se queda' });
    expect(d.aparatos[0].ideas).toEqual([
      { id: 'i1', texto: 'Servidor chico' },
      { id: 'i2', texto: 'Reloj digital' },
    ]);
    t.borrarIdea('placa-a', 'i1');
    // A new idea never reuses a gone one's id
    t.guardarIdea('placa-a', '', 'Otra');
    d = leerTaller(archivo).data;
    expect(d.aparatos[0].ideas.map((i) => i.id)).toEqual(['i2', 'i3']);
    t.borrarAparato('placa-a');
    expect(leerTaller(archivo).data.aparatos).toEqual([]);
    expect(t.estado().aviso).toBe('Quité «Placa A» del taller.');
  });

  it('un archivo roto no se sobrescribe y el panel lo dice', () => {
    fs.writeFileSync(archivo, '{ esto no es json');
    const t = motor();
    expect(t.estado()).toMatchObject({ estado: 'roto', soloLectura: true, aparatos: [] });
    expect(t.guardarAparato({ nombre: 'Algo' })).toBeNull();
    expect(fs.readFileSync(archivo, 'utf8')).toBe('{ esto no es json');
    expect(t.estado().aviso).toMatch(/dañado/);
    // A list that isn't a list is broken too
    escribir({ version: 1, aparatos: 'nada' });
    expect(leerTaller(archivo).estado).toBe('roto');
  });

  it('una versión más nueva solo se lee', () => {
    escribir({ version: 2, aparatos: [{ id: 'a', nombre: 'Aparato A', ideas: [] }] });
    const antes = fs.readFileSync(archivo, 'utf8');
    const t = motor();
    expect(t.estado()).toMatchObject({ estado: 'versionMayor', soloLectura: true });
    expect(t.estado().aparatos).toHaveLength(1);
    t.guardarIdea('a', '', 'Una idea');
    t.borrarAparato('a');
    expect(fs.readFileSync(archivo, 'utf8')).toBe(antes);
    expect(t.estado().aviso).toMatch(/versión más nueva/);
  });

  it('ignora aparatos sin id válido o repetidos, y corrige tipo y estado desconocidos', () => {
    escribir({
      version: 1,
      aparatos: [
        { id: '../fuera', nombre: 'Malo' },
        { id: 'bien', nombre: 'Bien', tipo: 'nave', estado: 'raro', foto: '../../x.jpg' },
        { id: 'bien', nombre: 'Repetido' },
        { id: 'sin-nombre', nombre: '  ' },
      ],
    });
    const { data } = leerTaller(archivo);
    expect(data.aparatos).toHaveLength(1);
    expect(data.aparatos[0]).toMatchObject({ id: 'bien', tipo: 'otro', estado: 'por-probar' });
    expect(data.aparatos[0].foto).toBeUndefined();
  });
});

describe('búsqueda y filtros', () => {
  const aparatos = [
    {
      id: 'a',
      nombre: 'Teléfono azul',
      tipo: 'telefono',
      estado: 'por-probar',
      notas: '',
      ideas: [],
    },
    {
      id: 'b',
      nombre: 'Placa chica',
      tipo: 'placa',
      estado: 'funciona',
      notas: 'Le falta la fuente',
      ideas: [{ texto: 'Servidor de música' }],
    },
    {
      id: 'c',
      nombre: 'Router blanco',
      tipo: 'router',
      estado: 'por-probar',
      notas: '',
      ideas: [],
    },
  ];
  const ids = (f: Parameters<typeof filtrarAparatos>[1]) =>
    filtrarAparatos(aparatos, f).map((a) => a.id);

  it('busca en nombre, tipo, notas e ideas, sin acentos ni mayúsculas', () => {
    expect(ids({ texto: 'telefono' })).toEqual(['a']);
    expect(ids({ texto: 'FUENTE' })).toEqual(['b']);
    expect(ids({ texto: 'música' })).toEqual(['b']);
    expect(ids({ texto: 'router' })).toEqual(['c']);
    // Every word must be there
    expect(ids({ texto: 'placa servidor' })).toEqual(['b']);
    expect(ids({ texto: 'placa azul' })).toEqual([]);
    expect(ids({ texto: '  ' })).toEqual(['a', 'b', 'c']);
  });

  it('filtra por tipo y por estado, junto con la búsqueda', () => {
    expect(ids({ estado: 'por-probar' })).toEqual(['a', 'c']);
    expect(ids({ tipo: 'placa' })).toEqual(['b']);
    expect(ids({ tipo: 'router', estado: 'por-probar' })).toEqual(['c']);
    expect(ids({ texto: 'blanco', estado: 'funciona' })).toEqual([]);
  });

  it('arma ids sin acentos ni signos', () => {
    expect(idDeNombre('Cámara Web (USB)')).toBe('camara-web-usb');
    expect(idDeNombre('¿?')).toBe('aparato');
  });
});

describe('fotos', () => {
  it('reconoce imágenes por sus primeros bytes', () => {
    expect(tipoDeImagen(PNG)).toBe('png');
    expect(tipoDeImagen(JPG)).toBe('jpg');
    expect(tipoDeImagen(Buffer.from('<svg></svg>'))).toBeNull();
  });

  it('pone, cambia y quita la foto de un aparato', () => {
    const t = motor();
    const id = t.guardarAparato({ nombre: 'Cámara' })!;
    expect(t.ponerFoto(id, PNG)).toBe(true);
    expect(fs.existsSync(path.join(fotos, `${id}.png`))).toBe(true);
    expect(t.estado().aparatos[0].foto).toBeTruthy();
    expect(t.foto(id)?.tipo).toBe('png');
    // Another kind replaces the old file
    expect(t.ponerFoto(id, JPG)).toBe(true);
    expect(fs.existsSync(path.join(fotos, `${id}.png`))).toBe(false);
    expect(t.foto(id)?.tipo).toBe('jpg');
    // Not an image: refused, the old one stays
    expect(t.ponerFoto(id, Buffer.from('hola'))).toBe(false);
    expect(t.foto(id)?.tipo).toBe('jpg');
    t.quitarFoto(id);
    expect(t.foto(id)).toBeNull();
    expect(fs.readdirSync(fotos)).toEqual([]);
  });

  it('una ruta de foto que intenta salir de la carpeta no se sirve', () => {
    fs.mkdirSync(fotos, { recursive: true });
    fs.writeFileSync(path.join(dir, 'secreto.png'), PNG);
    fs.writeFileSync(path.join(fotos, 'bien.png'), PNG);
    expect(leerFoto(fotos, 'bien.png')?.tipo).toBe('png');
    for (const malo of [
      '../secreto.png',
      '..\\secreto.png',
      '/etc/passwd',
      'a/../../secreto.png',
      'bien.svg',
      'BIEN.png',
    ])
      expect(leerFoto(fotos, malo)).toBeNull();
    // Written by hand into the file: never served
    escribir({
      version: 1,
      aparatos: [{ id: 'x', nombre: 'X', foto: '../secreto.png', ideas: [] }],
    });
    expect(motor().foto('x')).toBeNull();
    // Not an image, though named like one
    fs.writeFileSync(path.join(fotos, 'falsa.png'), 'texto');
    expect(leerFoto(fotos, 'falsa.png')).toBeNull();
    // Too big
    fs.writeFileSync(
      path.join(fotos, 'grande.png'),
      Buffer.concat([PNG, Buffer.alloc(TALLER_PHOTO_BYTES_MAX)]),
    );
    expect(leerFoto(fotos, 'grande.png')).toBeNull();
  });

  it('un enlace dentro de la carpeta no se sirve', () => {
    fs.mkdirSync(fotos, { recursive: true });
    const fuera = path.join(dir, 'fuera.png');
    fs.writeFileSync(fuera, PNG);
    try {
      fs.symlinkSync(fuera, path.join(fotos, 'enlace.png'));
    } catch {
      return; // Links need extra rights on some systems
    }
    expect(leerFoto(fotos, 'enlace.png')).toBeNull();
  });
});

describe('importar una semilla', () => {
  it('agrega los aparatos y sus fotos, y al importar dos veces no duplica', () => {
    const sem = path.join(dir, 'semilla');
    fs.mkdirSync(path.join(sem, 'fotos'), { recursive: true });
    fs.writeFileSync(path.join(sem, 'fotos', 'uno.jpg'), JPG);
    fs.writeFileSync(path.join(sem, 'fotos', 'dos.jpg'), 'no es imagen');
    const semilla = path.join(sem, 'taller-semilla.json');
    fs.writeFileSync(
      semilla,
      JSON.stringify({
        version: 1,
        aparatos: [
          {
            id: 'uno',
            nombre: 'Aparato uno',
            tipo: 'audio',
            foto: 'uno.jpg',
            ideas: [{ id: 'i1', texto: 'Probarlo' }],
          },
          { id: 'dos', nombre: 'Aparato dos', foto: 'dos.jpg', ideas: [] },
          { id: 'tres', nombre: 'Aparato tres', foto: '../../fuera.jpg', ideas: [] },
        ],
      }),
    );
    // Already there, by id: left as it is
    escribir({ version: 1, aparatos: [{ id: 'dos', nombre: 'Ya estaba', ideas: [] }] });
    const t = motor();
    expect(t.importar(semilla)).toEqual({ agregados: 2, repetidos: 1 });
    expect(t.importar(semilla)).toEqual({ agregados: 0, repetidos: 3 });
    const d = leerTaller(archivo).data;
    expect(d.aparatos.map((a) => a.id)).toEqual(['dos', 'uno', 'tres']);
    expect(d.aparatos[0].nombre).toBe('Ya estaba');
    expect(d.aparatos.find((a) => a.id === 'uno')).toMatchObject({
      foto: 'uno.jpg',
      ideas: [{ texto: 'Probarlo' }],
    });
    expect(d.aparatos.find((a) => a.id === 'tres')?.foto).toBeUndefined();
    expect(fs.readdirSync(fotos)).toEqual(['uno.jpg']);
  });
});

describe('el cuarto', () => {
  it('el banco lleva los por probar y el estante el resto, hasta donde caben', () => {
    const ap = (id: string, estado: string) => ({ id, estado });
    const r = repartirMuebles(
      [
        ap('a', 'funciona'),
        ap('b', 'por-probar'),
        ap('c', 'por-probar'),
        ap('d', 'por-probar'),
        ap('e', 'guardado'),
      ],
      2,
      2,
    );
    expect(r).toEqual({ banco: ['b', 'c'], estante: ['a', 'e'], fuera: 1 });
    expect(repartirMuebles([], 4, 9)).toEqual({ banco: [], estante: [], fuera: 0 });
  });
});

describe('en el piso HQ', () => {
  const now = () => new Date(2026, 11, 2, 10, 0).getTime();
  const esperar = async (f: { lista: { idle: () => Promise<void> } }) => {
    await f.lista.idle();
    await new Promise((r) => setImmediate(r));
  };

  function montar(extra: Partial<Parameters<typeof createMandoFeature>[0]> = {}) {
    const sim = createMandoTasksSimulado({ now });
    const feature = createMandoFeature({
      dataFile: path.join(dir, 'mando.json'),
      fuente: { cliente: sim, simulado: true, estado: () => 'ok' },
      timers: false,
      now,
      ...extra,
    });
    const enviados: MandoStatus[] = [];
    const c: FeatureClient = {
      privileged: true,
      send: (m) => void enviados.push(m as unknown as MandoStatus),
    };
    feature.connect!(c);
    const ultimo = () => enviados[enviados.length - 1];
    const tareas = () => sim.cuenta().listas.find((l) => l.title === 'Mando')?.tareas ?? [];
    return { feature, c, ultimo, tareas };
  }

  it('convierte una idea en tarea con su origen, y dos veces no la duplica', async () => {
    const { feature, c, ultimo, tareas } = montar();
    feature.handleClientMessage!(
      { type: 'guardarMandoAparato', aparato: { nombre: 'Placa chica', tipo: 'placa' } },
      c,
    );
    feature.handleClientMessage!(
      { type: 'guardarMandoIdea', aparatoId: 'placa-chica', texto: 'Servidor de casa' },
      c,
    );
    await feature.lista.sincronizar();
    expect(ultimo().taller!.aparatos[0].ideas[0]).toEqual({ id: 'i1', texto: 'Servidor de casa' });

    feature.handleClientMessage!(
      { type: 'subirMandoIdea', aparatoId: 'placa-chica', ideaId: 'i1' },
      c,
    );
    await esperar(feature);
    expect(tareas()).toHaveLength(1);
    expect(tareas()[0].title).toBe('Servidor de casa');
    expect(leerNotas(tareas()[0].notes)).toMatchObject({
      texto: 'Del taller: Placa chica.',
      marca: { o: 'taller:placa-chica', n: 1 },
    });
    expect(ultimo().taller!.aviso).toBe('Subí «Servidor de casa» a la Lista.');
    expect(ultimo().taller!.aparatos[0].ideas[0].subida).toBe(true);

    feature.handleClientMessage!(
      { type: 'subirMandoIdea', aparatoId: 'placa-chica', ideaId: 'i1' },
      c,
    );
    await esperar(feature);
    expect(tareas()).toHaveLength(1);
    expect(ultimo().taller!.aviso).toBe('«Servidor de casa» ya estaba en la Lista.');

    // A gone idea uploads nothing
    feature.handleClientMessage!(
      { type: 'subirMandoIdea', aparatoId: 'placa-chica', ideaId: 'i9' },
      c,
    );
    await esperar(feature);
    expect(tareas()).toHaveLength(1);
    feature.dispose!();
  });

  it('no atiende a clientes sin token ni les manda el taller', async () => {
    const { feature } = montar();
    const recibidos: unknown[] = [];
    const ajeno: FeatureClient = { privileged: false, send: (m) => void recibidos.push(m) };
    feature.connect!(ajeno);
    expect(feature.handleClientMessage!({ type: 'webviewReady' }, ajeno)).toBe(false);
    expect(
      feature.handleClientMessage!(
        { type: 'guardarMandoAparato', aparato: { nombre: 'Intruso' } },
        ajeno,
      ),
    ).toBe(true);
    expect(fs.existsSync(path.join(dir, 'taller.json'))).toBe(false);
    expect(recibidos).toEqual([]);
    feature.dispose!();
  });

  it('las fotos piden el token, para verlas y para subirlas', async () => {
    const { feature, c } = montar({ officeToken: () => 'tok' });
    feature.handleClientMessage!({ type: 'guardarMandoAparato', aparato: { nombre: 'Cámara' } }, c);
    const app = Fastify();
    feature.registerRoutes!(app);
    await app.ready();
    const url = '/api/mando/taller/foto/camara';
    const subir = (headers: Record<string, string>, payload: Buffer) =>
      app.inject({ method: 'POST', url, headers, payload });

    expect((await subir({ 'content-type': 'image/png' }, PNG)).statusCode).toBe(401);
    expect(
      (await subir({ 'content-type': 'image/png', authorization: 'Bearer otro' }, PNG)).statusCode,
    ).toBe(401);
    expect(
      (
        await subir(
          { 'content-type': 'image/png', authorization: 'Bearer tok' },
          Buffer.from('<svg/>'),
        )
      ).statusCode,
    ).toBe(400);
    expect(
      (await subir({ 'content-type': 'image/png', authorization: 'Bearer tok' }, PNG)).statusCode,
    ).toBe(200);

    expect((await app.inject({ url })).statusCode).toBe(401);
    expect((await app.inject({ url: `${url}?token=otro` })).statusCode).toBe(401);
    const r = await app.inject({ url: `${url}?token=tok` });
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toBe('image/png');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(
      (await app.inject({ url: '/api/mando/taller/foto/..%2F..%2Fmando.json?token=tok' }))
        .statusCode,
    ).toBe(404);
    expect((await app.inject({ url: '/api/mando/taller/foto/nadie?token=tok' })).statusCode).toBe(
      404,
    );
    await app.close();

    // No office token at all: always 401
    const sin = montar();
    const app2 = Fastify();
    sin.feature.registerRoutes!(app2);
    await app2.ready();
    expect((await app2.inject({ url: `${url}?token=` })).statusCode).toBe(401);
    await app2.close();
    sin.feature.dispose!();
    feature.dispose!();
  });

  it('importa la semilla al arrancar, sin duplicar si arranca otra vez', () => {
    const semilla = path.join(dir, 'semilla.json');
    fs.writeFileSync(
      semilla,
      JSON.stringify({ version: 1, aparatos: [{ id: 'uno', nombre: 'Uno', ideas: [] }] }),
    );
    montar({ tallerSemilla: semilla }).feature.dispose!();
    montar({ tallerSemilla: semilla }).feature.dispose!();
    expect(leerTaller(archivoDelTaller(dir)).data.aparatos).toHaveLength(1);
  });
});
