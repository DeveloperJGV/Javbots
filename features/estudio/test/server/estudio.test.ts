import * as fs from 'fs';
import { createRequire } from 'module';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { EstudioStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { createMandoLista } from '../../../mando/server/mandoLista.js';
import { createMandoTasksSimulado } from '../../../mando/server/tasksSimulado.js';
import { PROHIBIDO } from '../../../mando/test/nadaPersonal.js';
import {
  etapaDeTrabajo,
  grabacionesNombradas,
  nombreCorto,
  preguntasAbiertas,
  versionLista,
} from '../../core/estudio.js';
import { ESTUDIO_ORDERS_MAX } from '../../server/constants.js';
import { createEstudioFeature } from '../../server/estudioFeature.js';
import { leerAjustesEstudio, leerEstudio } from '../../server/lector.js';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(__dirname, '..', '..', '..', '..');

let dir: string;
let proyecto: string;
let dataFile: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'estudio-'));
  proyecto = path.join(dir, 'proyecto-videos');
  dataFile = path.join(dir, 'estudio.json');
  fs.mkdirSync(proyecto);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const escribir = (rel: string, texto: string | Buffer = '') => {
  const f = path.join(proyecto, ...rel.split('/'));
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, texto);
};
const ajustes = (a: Record<string, unknown>) =>
  fs.writeFileSync(dataFile, JSON.stringify({ ajustes: a }));

/** A project with work in every stage, exported videos, recordings and open questions (sample data only). */
function proyectoDeMuestra(grabaciones: string) {
  escribir('ia/encargos/2026-11-20-intro/ENCARGO.md', '# Intro');
  escribir('ia/encargos/2026-11-20-intro/INFORME.md', 'Todo bien.\n\nLISTO');
  escribir(
    'ia/encargos/2026-11-20-intro/guion-corto.json',
    JSON.stringify({
      fuentes: [{ ruta: 'D:\\grabaciones\\toma-01.mp4' }, { ruta: '/x/toma-02.MOV' }],
    }),
  );
  escribir('ia/encargos/2026-11-25-batalla/ENCARGO.md', '# Batalla');
  escribir('ia/encargos/2026-11-25-batalla/ENCARGO-2.md', '# Batalla, segunda vuelta');
  escribir('ia/encargos/2026-11-25-batalla/INFORME.md', 'LISTO');
  escribir(
    'ia/encargos/2026-11-25-batalla/PREGUNTAS.md',
    '1. ¿Música de fondo o sin música?\n2. ¿Cuánto dura? *Contestada: 30 s*\n3. ¿Con subtítulos?\n',
  );
  escribir('ia/encargos/2026-12-01-trailer/ENCARGO.md', '# Tráiler');
  escribir('ia/encargos/notas-sueltas/README.md', 'no es un encargo');
  escribir('salida/2026-11-20-intro/intro.mp4', 'x');
  escribir('salida/2026-11-20-intro/v2/intro-v2.mp4', 'x');
  escribir('salida/2026-11-20-intro/descartadas/malo.mp4', 'x');
  escribir('salida/descartadas/otro.mp4', 'x');
  escribir('salida/2026-11-25-batalla/batalla.mp4', 'x');
  escribir('salida/2026-11-25-batalla/notas.txt', 'x');
  fs.mkdirSync(grabaciones, { recursive: true });
  for (const n of ['toma-01.mp4', 'toma-02.mov', 'toma-03.mp4', 'toma-04.mkv'])
    fs.writeFileSync(path.join(grabaciones, n), 'x');
}

function cliente(privileged = true) {
  const sent: Record<string, unknown>[] = [];
  const c: FeatureClient = { privileged, send: (m) => sent.push(m) };
  return {
    c,
    sent,
    ultimo: () => sent.filter((m) => m.type === 'estudioStatus').at(-1) as unknown as EstudioStatus,
  };
}

const esperar = (ms = 30) => new Promise((r) => setTimeout(r, ms));

describe('core del estudio', () => {
  it('la etapa sale de los archivos: pedido, en curso, listo, y una segunda vuelta reabre', () => {
    expect(versionLista('bla\nLISTO')).toBe(1);
    expect(versionLista('LISTO 3\n')).toBe(3);
    expect(versionLista('casi listo')).toBe(0);
    expect(etapaDeTrabajo(['ENCARGO.md'], {})).toBe('pedido');
    expect(etapaDeTrabajo(['ENCARGO.md', 'INFORME.md'], { 'INFORME.md': 'avance' })).toBe(
      'enCurso',
    );
    expect(etapaDeTrabajo(['ENCARGO.md', 'INFORME.md'], { 'INFORME.md': 'LISTO' })).toBe('listo');
    expect(
      etapaDeTrabajo(['ENCARGO.md', 'ENCARGO-2.md', 'INFORME.md'], { 'INFORME.md': 'LISTO' }),
    ).toBe('enCurso');
    expect(etapaDeTrabajo(['README.md'], {})).toBeNull();
  });

  it('preguntas abiertas: las numeradas sin contestar y las casillas sin palomear, nada de bloques de código', () => {
    const t = [
      '1. ¿Primera?',
      '2. ¿Segunda? *Contestada: sí*',
      '   1. sub-punto que no cuenta',
      '- [ ] Casilla abierta',
      '- [x] Casilla hecha',
      '```',
      '3. dentro de código',
      '```',
    ].join('\n');
    expect(preguntasAbiertas(t)).toEqual(['¿Primera?', 'Casilla abierta']);
  });

  it('grabaciones nombradas en un JSON de corte, a cualquier profundidad, sin ruta y en minúsculas', () => {
    const j = JSON.stringify({
      a: [{ b: 'C:\\x\\Toma-1.MP4' }, 'nota.txt'],
      c: { d: '/y/z/clip.webm' },
    });
    expect(grabacionesNombradas(j).sort()).toEqual(['clip.webm', 'toma-1.mp4']);
    expect(grabacionesNombradas('no es json')).toEqual([]);
    expect(nombreCorto('2026-11-25-batalla-final')).toBe('batalla final');
  });
});

describe('lectura del proyecto', () => {
  it('sin ajustes: no lee nada y lo dice; el rótulo es genérico', async () => {
    const aj = leerAjustesEstudio(dataFile);
    expect(aj).toEqual({ rotulo: 'Estudio', encargos: 'ia/encargos', salida: 'salida' });
    expect((await leerEstudio(aj)).estado).toBe('sinAjustes');
  });

  it('la carpeta no existe: falta', async () => {
    ajustes({ carpeta: path.join(dir, 'no-esta') });
    expect((await leerEstudio(leerAjustesEstudio(dataFile))).estado).toBe('falta');
  });

  it('proyecto vacío: ok y todo en cero', async () => {
    ajustes({ carpeta: proyecto });
    const l = await leerEstudio(leerAjustesEstudio(dataFile));
    expect(l).toMatchObject({
      estado: 'ok',
      trabajos: [],
      salidas: [],
      videos: 0,
      recortado: false,
    });
    expect(l.grabaciones).toEqual({ estado: 'sinAjustes' });
    expect(l.plan).toBeUndefined();
  });

  it('videos en varias etapas: etapas, videos terminados sin descartes, grabaciones sin usar y preguntas', async () => {
    const grab = path.join(dir, 'grabaciones');
    proyectoDeMuestra(grab);
    ajustes({ carpeta: proyecto, grabaciones: grab, rotulo: 'Mi canal' });
    const l = await leerEstudio(leerAjustesEstudio(dataFile));
    expect(l.estado).toBe('ok');
    expect(l.trabajos.map((t) => [t.carpeta, t.etapa])).toEqual([
      ['2026-12-01-trailer', 'pedido'],
      ['2026-11-25-batalla', 'enCurso'],
      ['2026-11-20-intro', 'listo'],
    ]);
    expect(l.trabajos[1].preguntas.map((p) => p.texto)).toEqual([
      '¿Música de fondo o sin música?',
      '¿Con subtítulos?',
    ]);
    expect(l.salidas).toEqual([
      { carpeta: '2026-11-25-batalla', videos: 1 },
      { carpeta: '2026-11-20-intro', videos: 2 },
    ]);
    expect(l.videos).toBe(3);
    // toma-01 and toma-02 are named by the intro's cut
    expect(l.grabaciones).toEqual({ estado: 'ok', total: 4, pendientes: 2 });
  });

  it('los ajustes no sacan la lectura del proyecto: una subcarpeta con «..» o absoluta vuelve al default', () => {
    ajustes({ carpeta: proyecto, encargos: '../fuera', salida: 'C:\\otra' });
    expect(leerAjustesEstudio(dataFile)).toMatchObject({
      encargos: 'ia/encargos',
      salida: 'salida',
    });
    ajustes({ carpeta: proyecto, encargos: 'docs/encargos' });
    expect(leerAjustesEstudio(dataFile).encargos).toBe('docs/encargos');
  });

  it('un enlace que apunta afuera no se sigue (carpetas y archivos)', async () => {
    const fuera = path.join(dir, 'fuera');
    fs.mkdirSync(path.join(fuera, '2026-11-01-secreto'), { recursive: true });
    fs.writeFileSync(path.join(fuera, '2026-11-01-secreto', 'ENCARGO.md'), 'secreto');
    fs.writeFileSync(path.join(fuera, 'video.mp4'), 'x');
    escribir('ia/encargos/2026-11-02-propio/ENCARGO.md', '# propio');
    fs.mkdirSync(path.join(proyecto, 'salida'), { recursive: true });
    // Junctions need no admin on Windows; elsewhere they are plain links
    fs.symlinkSync(
      path.join(fuera, '2026-11-01-secreto'),
      path.join(proyecto, 'ia', 'encargos', '2026-11-01-secreto'),
      'junction',
    );
    fs.symlinkSync(fuera, path.join(proyecto, 'salida', 'otra'), 'junction');
    let archivoEnlazado = true;
    try {
      fs.symlinkSync(
        path.join(fuera, '2026-11-01-secreto', 'ENCARGO.md'),
        path.join(proyecto, 'ia', 'encargos', '2026-11-02-propio', 'PREGUNTAS.md'),
        'file',
      );
    } catch {
      archivoEnlazado = false; // Windows without developer mode: file links need admin
    }
    ajustes({ carpeta: proyecto });
    const l = await leerEstudio(leerAjustesEstudio(dataFile));
    expect(l.trabajos.map((t) => t.carpeta)).toEqual(['2026-11-02-propio']);
    expect(l.trabajos[0].preguntas).toEqual([]);
    expect(l.videos).toBe(0);
    if (archivoEnlazado) expect(JSON.stringify(l)).not.toContain('secreto');
  });

  it('un enlace en lugar de la carpeta de encargos tampoco se sigue', async () => {
    const fuera = path.join(dir, 'fuera-encargos');
    fs.mkdirSync(path.join(fuera, '2026-11-01-x'), { recursive: true });
    fs.writeFileSync(path.join(fuera, '2026-11-01-x', 'ENCARGO.md'), 'x');
    fs.mkdirSync(path.join(proyecto, 'ia'));
    fs.symlinkSync(fuera, path.join(proyecto, 'ia', 'encargos'), 'junction');
    ajustes({ carpeta: proyecto });
    expect((await leerEstudio(leerAjustesEstudio(dataFile))).trabajos).toEqual([]);
  });

  it('una carpeta enorme: se lee hasta el límite, avisa que recortó y no se tarda', async () => {
    for (let i = 0; i < ESTUDIO_ORDERS_MAX + 60; i++)
      escribir(`ia/encargos/2026-10-${String(i).padStart(3, '0')}-v/ENCARGO.md`, 'x');
    for (let i = 0; i < 500; i++) escribir(`salida/s/${i}.mp4`, 'x');
    escribir('ia/encargos/2026-10-000-v/PREGUNTAS.md', '1. ' + 'a'.repeat(200_000));
    ajustes({ carpeta: proyecto });
    const t0 = Date.now();
    const l = await leerEstudio(leerAjustesEstudio(dataFile));
    expect(Date.now() - t0).toBeLessThan(8000);
    expect(l.recortado).toBe(true);
    expect(l.trabajos.length).toBe(ESTUDIO_ORDERS_MAX);
    expect(l.videos).toBeLessThanOrEqual(400);
  });

  it('el plan del proyecto: sus casillas abiertas, con las reglas de los proyectos del HQ', async () => {
    escribir(
      'PLAN.md',
      '# Plan\n\n- [ ] Grabar la intro\n- [x] Comprar micrófono\n- [ ] Editar el tráiler\n',
    );
    ajustes({ carpeta: proyecto });
    const l = await leerEstudio(leerAjustesEstudio(dataFile));
    expect(l.plan?.archivo).toBe('PLAN.md');
    expect(l.plan?.pendientes.map((p) => p.texto)).toEqual([
      'Grabar la intro',
      'Editar el tráiler',
    ]);
  });
});

describe('el feature', () => {
  function montar(conLista = true) {
    const sim = createMandoTasksSimulado({ now: () => Date.now() });
    const lista = createMandoLista({
      fuente: { cliente: sim, simulado: true, estado: () => 'ok' },
      archivo: path.join(dir, 'mando.json'),
    });
    const f = createEstudioFeature({ dataFile, timers: false, ...(conLista ? { lista } : {}) });
    return { f, lista, sim };
  }

  it('sin ajustes: el estado lo dice, y la fila de Conexiones queda apagada con su guía', () => {
    const { f } = montar();
    expect(f.estado()).toMatchObject({ estado: 'sinAjustes', rotulo: 'Estudio', videos: 0 });
    const [c] = f.connections!();
    expect(c).toMatchObject({ id: 'estudio', state: 'off', feature: 'Estudio' });
  });

  it('configurado y leído: la fila de Conexiones en verde; carpeta perdida: en rojo', async () => {
    proyectoDeMuestra(path.join(dir, 'g'));
    ajustes({ carpeta: proyecto });
    const { f } = montar();
    expect(f.connections!()[0].state).toBe('warn');
    await f.leer();
    expect(f.connections!()[0]).toMatchObject({ state: 'ok', detail: '3 encargos, 3 videos' });
    ajustes({ carpeta: path.join(dir, 'se-fue') });
    await f.leer();
    expect(f.connections!()[0].state).toBe('off');
  });

  it('el estado: lo en curso primero, videos por encargo, preguntas y rótulo de los ajustes', async () => {
    proyectoDeMuestra(path.join(dir, 'g'));
    ajustes({ carpeta: proyecto, rotulo: 'Mi canal', canal: 'Canal de prueba' });
    const { f } = montar();
    await f.leer();
    const s = f.estado();
    expect(s).toMatchObject({
      estado: 'ok',
      rotulo: 'Mi canal',
      canal: 'Canal de prueba',
      videos: 3,
    });
    expect(s.enCurso).toBe('t:2026-11-25-batalla');
    expect(s.trabajos.find((t) => t.carpeta === '2026-11-20-intro')?.videos).toBe(2);
    expect(s.trabajos.find((t) => t.carpeta === '2026-11-25-batalla')?.totalPreguntas).toBe(2);
  });

  it('«Subir a la Lista» dos veces: una sola tarea, con origen proyecto:<carpeta>, y la segunda dice que ya estaba', async () => {
    proyectoDeMuestra(path.join(dir, 'g'));
    ajustes({ carpeta: proyecto });
    const { f, lista, sim } = montar();
    await lista.sincronizar();
    const { c, ultimo } = cliente();
    f.connect!(c);
    await f.leer();
    const clave = f.estado().trabajos[1].preguntas[0].clave;
    f.handleClientMessage!({ type: 'subirEstudioPendiente', clave }, c);
    await esperar(80);
    expect(ultimo().aviso).toContain('Subí');
    f.handleClientMessage!({ type: 'subirEstudioPendiente', clave }, c);
    await esperar(80);
    expect(ultimo().aviso).toContain('ya estaba');
    const tareas = sim.cuenta().listas.flatMap((l) => l.tareas);
    expect(tareas.filter((t) => t.title === '¿Música de fondo o sin música?')).toHaveLength(1);
    expect(
      lista.tareas().find((t) => t.titulo === '¿Música de fondo o sin música?')?.marca?.o,
    ).toBe('proyecto:proyecto-videos');
    expect(ultimo().trabajos[1].preguntas[0].subido).toBe(true);
    expect(ultimo().trabajos[1].preguntas[1].subido).toBeUndefined();
  });

  it('un pendiente del plan también sube, y uno que ya no está avisa en vez de subir', async () => {
    escribir('PLAN.md', '- [ ] Grabar la intro\n');
    ajustes({ carpeta: proyecto });
    const { f, lista } = montar();
    await lista.sincronizar();
    const { c, ultimo } = cliente();
    f.connect!(c);
    await f.leer();
    f.handleClientMessage!(
      { type: 'subirEstudioPendiente', clave: f.estado().plan!.pendientes[0].clave },
      c,
    );
    await esperar(80);
    expect(lista.tareas().map((t) => t.titulo)).toContain('Grabar la intro');
    f.handleClientMessage!({ type: 'subirEstudioPendiente', clave: 'p:9-zzz' }, c);
    await esperar(30);
    expect(ultimo().aviso).toContain('cambió');
  });

  it('sin la Lista del HQ: lo dice y no truena', async () => {
    escribir('PLAN.md', '- [ ] Algo\n');
    ajustes({ carpeta: proyecto });
    const { f } = montar(false);
    const { c, ultimo } = cliente();
    f.connect!(c);
    await f.leer();
    f.handleClientMessage!(
      { type: 'subirEstudioPendiente', clave: f.estado().plan!.pendientes[0].clave },
      c,
    );
    await esperar(30);
    expect(ultimo().aviso).toContain('no está');
  });

  it('sin token: no recibe el estado, no lee y no sube', async () => {
    escribir('PLAN.md', '- [ ] Algo\n');
    ajustes({ carpeta: proyecto });
    const { f, lista } = montar();
    await lista.sincronizar();
    await f.leer();
    const { c, sent } = cliente(false);
    f.connect!(c);
    expect(f.handleClientMessage!({ type: 'webviewReady' }, c)).toBe(false);
    expect(f.handleClientMessage!({ type: 'refreshEstudio' }, c)).toBe(true);
    const clave = f.estado().plan!.pendientes[0].clave;
    expect(f.handleClientMessage!({ type: 'subirEstudioPendiente', clave }, c)).toBe(true);
    await esperar(60);
    expect(sent).toEqual([]);
    expect(lista.tareas()).toEqual([]);
  });

  it('webviewReady con token manda el estado; otros mensajes no son suyos', () => {
    const { f } = montar();
    const { c, ultimo } = cliente();
    expect(f.handleClientMessage!({ type: 'webviewReady' }, c)).toBe(false);
    expect(ultimo().estado).toBe('sinAjustes');
    expect(f.handleClientMessage!({ type: 'refreshFrasco' }, c)).toBe(false);
  });
});

describe('migración del plano', () => {
  const { migrar } = require('../../arte/migrar.cjs') as {
    migrar: (l: Record<string, unknown>) => {
      cambio: boolean;
      soloMuneco?: boolean;
      sale?: string[];
      puestos?: string[];
      fuera?: string[];
    };
  };

  /** The ground floor as it was before the studio (the old room, with the doll and the storage props). */
  function planoViejo() {
    const l = JSON.parse(
      fs.readFileSync(
        path.join(RAIZ, 'webview-ui', 'public', 'assets', 'default-layout-1.json'),
        'utf8',
      ),
    ) as {
      furniture: { uid: string; type: string; col: number; row: number }[];
      areas: { label: string }[];
    };
    l.furniture = l.furniture.filter((f) => !f.type.startsWith('ESTUDIO_') && f.type !== 'ISAAC');
    l.furniture.push(
      { uid: 'sotano-isaac', type: 'ISAAC', col: 39, row: 23 },
      { uid: 'of-127', type: 'ZONE_SIGN_ERROR', col: 38, row: 16 },
      { uid: 'almacen-estante-1', type: 'ALMACEN_SHELF', col: 37, row: 18 },
      { uid: 'almacen-rack-1', type: 'ALMACEN_RACK', col: 37, row: 25 },
      { uid: 'sotano-conexiones', type: 'CONNECTIONS_RACK', col: 37, row: 22 },
      // An ALMACEN piece elsewhere in the office stays where it is
      { uid: 'otro', type: 'ALMACEN_BOXES', col: 2, row: 20 },
    );
    for (const a of l.areas) if (a.label === 'Estudio') a.label = 'Sótano';
    return l;
  }

  /** A plan that already has the studio but lost the doll. */
  function planoSinMuneco() {
    const l = planoViejo();
    migrar(l);
    l.furniture = l.furniture.filter((f) => f.type !== 'ISAAC');
    return l;
  }
  const munecos = (l: ReturnType<typeof planoViejo>) =>
    l.furniture.filter((f) => f.type === 'ISAAC').map((f) => [f.col, f.row]);

  it('quita el cuadro y la utilería del cuarto, pone las cinco piezas, deja el muñeco; idempotente', () => {
    const l = planoViejo();
    const r = migrar(l);
    expect(r.cambio).toBe(true);
    expect(r.sale).toEqual(['ZONE_SIGN_ERROR', 'ALMACEN_SHELF', 'ALMACEN_RACK']);
    expect(r.puestos).toHaveLength(5);
    const tipos = l.furniture.map((f) => f.type);
    expect(munecos(l)).toEqual([[39, 23]]);
    expect(tipos).not.toContain('ZONE_SIGN_ERROR');
    expect(tipos).toContain('BASEMENT_DOOR');
    expect(tipos).toContain('STORAGE_SHELF');
    expect(tipos).toContain('CONNECTIONS_RACK');
    expect(l.furniture.find((f) => f.uid === 'otro')).toBeTruthy();
    expect(l.areas.map((a) => a.label)).toContain('Estudio');
    const copia = JSON.stringify(l);
    expect(migrar(l).cambio).toBe(false);
    expect(JSON.stringify(l)).toBe(copia);
  });

  it('con el estudio puesto y sin el muñeco, solo lo regresa a su casilla; una sola vez', () => {
    const l = planoSinMuneco();
    const antes = l.furniture.length;
    expect(migrar(l)).toEqual({ cambio: true, soloMuneco: true });
    expect(l.furniture).toHaveLength(antes + 1);
    expect(munecos(l)).toEqual([[39, 23]]);
    const copia = JSON.stringify(l);
    expect(migrar(l).cambio).toBe(false);
    expect(JSON.stringify(l)).toBe(copia);
  });

  it('no lo duplica si el muñeco está en otro lado, ni lo encima si su casilla está ocupada', () => {
    const movido = planoSinMuneco();
    movido.furniture.push({ uid: 'x', type: 'ISAAC', col: 3, row: 20 });
    expect(migrar(movido).cambio).toBe(false);
    expect(munecos(movido)).toEqual([[3, 20]]);
    // A 2x2 piece anchored up and to the left also covers the tile
    const ocupado = planoSinMuneco();
    ocupado.furniture.push({ uid: 'y', type: 'STORAGE_SHELF', col: 38, row: 22 });
    expect(migrar(ocupado).cambio).toBe(false);
    expect(munecos(ocupado)).toEqual([]);
  });

  it('una pieza del estudio no se le encima al muñeco que alguien movió a su lugar', () => {
    const l = planoViejo();
    l.furniture = l.furniture.filter((f) => f.type !== 'ISAAC');
    l.furniture.push({ uid: 'x', type: 'ISAAC', col: 42, row: 27 });
    const r = migrar(l);
    expect(r.fuera).toEqual(['ESTUDIO_MICRO']);
    expect(munecos(l)).toEqual([[42, 27]]);
  });

  it('el script, al solo regresar el muñeco, deja su copia .antes-muneco', () => {
    const f = path.join(dir, 'layout.json');
    fs.writeFileSync(f, JSON.stringify(planoSinMuneco()));
    const original = fs.readFileSync(f, 'utf8');
    const { execFileSync } = require('child_process') as typeof import('child_process');
    const script = path.join(RAIZ, 'features', 'estudio', 'arte', 'migrar.cjs');
    execFileSync(process.execPath, [script, f]);
    execFileSync(process.execPath, [script, f]);
    expect(fs.readFileSync(f + '.antes-muneco', 'utf8')).toBe(original);
    expect(fs.existsSync(f + '.antes-estudio')).toBe(false);
  });

  it('un plano sin el Sótano (otro piso) no se toca', () => {
    const l = planoViejo();
    l.furniture = l.furniture.filter((f) => f.type !== 'ISAAC');
    for (const a of l.areas) if (a.label === 'Sótano') a.label = 'Otra sala';
    const copia = JSON.stringify(l);
    expect(migrar(l)).toMatchObject({ cambio: false, motivo: 'no tiene el Sótano' });
    expect(JSON.stringify(l)).toBe(copia);
  });

  it('el script deja copia .antes-estudio una sola vez y no toca lo que no es un plano', () => {
    const f = path.join(dir, 'layout.json');
    fs.writeFileSync(f, JSON.stringify(planoViejo()));
    const original = fs.readFileSync(f, 'utf8');
    const { execFileSync } = require('child_process') as typeof import('child_process');
    const script = path.join(RAIZ, 'features', 'estudio', 'arte', 'migrar.cjs');
    execFileSync(process.execPath, [script, f]);
    expect(fs.readFileSync(f + '.antes-estudio', 'utf8')).toBe(original);
    const despues = fs.readFileSync(f, 'utf8');
    const out = execFileSync(process.execPath, [script, f], { encoding: 'utf8' });
    expect(out).toContain('ya tiene el estudio');
    expect(fs.readFileSync(f, 'utf8')).toBe(despues);
    expect(fs.readFileSync(f + '.antes-estudio', 'utf8')).toBe(original);
    const raro = path.join(dir, 'raro.json');
    fs.writeFileSync(raro, '{"hola":1}');
    execFileSync(process.execPath, [script, raro]);
    expect(fs.readFileSync(raro, 'utf8')).toBe('{"hola":1}');
  });
});

describe('nada personal', () => {
  it('el feature no trae nombres de canal, personas ni rutas reales', () => {
    const archivos: string[] = [];
    const recorrer = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) recorrer(p);
        else if (/\.(ts|tsx|cjs|py|md|json)$/.test(e.name)) archivos.push(p);
      }
    };
    recorrer(path.join(RAIZ, 'features', 'estudio'));
    expect(archivos.length).toBeGreaterThan(5);
    for (const a of archivos) {
      // This test file names what it looks for: skip it
      if (a.endsWith('estudio.test.ts')) continue;
      const t = fs.readFileSync(a, 'utf8');
      // ISAAC (upper case) is the doll's furniture type, which the migration keeps
      expect(t, a).not.toMatch(/[Ii]saac/);
      expect(t, a).not.toMatch(PROHIBIDO);
      expect(t, a).not.toMatch(/[A-Z]:\\(dev|Users)|\/Users\/|\/home\//);
    }
  });
});
