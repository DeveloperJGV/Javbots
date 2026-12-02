import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MandoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { GOOGLE_TASKS_SCOPE } from '../../../google/server/constants.js';
import type { GoogleSession } from '../../../google/server/googleFeature.js';
import { leerNotas } from '../../core/marca.js';
import { createMandoFeature, elegirFuente } from '../../server/mandoFeature.js';
import { createMandoLista } from '../../server/mandoLista.js';
import type { EstadoFuente, MandoFuente } from '../../server/tasksCliente.js';
import {
  createMandoTasksSimulado,
  type MandoTasksSimulado,
  type OperacionSimulada,
} from '../../server/tasksSimulado.js';

/** 2-dic-2026, 10:00 local. */
const INICIO = new Date(2026, 11, 2, 10, 0).getTime();
const HOY = '2026-12-02';

let dir: string;
let archivo: string;
let reloj: number;
const now = () => reloj;
let semilla = 0;
const random = () => ((semilla++ * 7919) % 1000) / 1000;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-lista-'));
  archivo = path.join(dir, 'mando.json');
  reloj = INICIO;
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function fuenteDe(sim: MandoTasksSimulado, estado: () => EstadoFuente = () => 'ok'): MandoFuente {
  return { cliente: sim, simulado: true, estado };
}

function montar(
  opts: {
    sim?: MandoTasksSimulado;
    antes?: (op: OperacionSimulada) => void | Promise<void>;
    estado?: () => EstadoFuente;
  } = {},
) {
  const sim = opts.sim ?? createMandoTasksSimulado({ now, antes: opts.antes });
  const lista = createMandoLista({ fuente: fuenteDe(sim, opts.estado), archivo, now, random });
  return { sim, lista };
}

const listaMando = (sim: MandoTasksSimulado) =>
  sim.cuenta().listas.find((l) => l.title === 'Mando')!;
const tareasDe = (sim: MandoTasksSimulado) => listaMando(sim).tareas;
const marcaDe = (notes: string) => leerNotas(notes).marca;
const pendientes = (lista: ReturnType<typeof createMandoLista>) =>
  lista.estado().tareas.filter((t) => !t.hecha);

describe('la lista «Mando» contra Google simulado', () => {
  it('sin lista en Google: la crea con el nombre exacto y guarda la caché', async () => {
    const { sim, lista } = montar();
    await lista.sincronizar();
    expect(sim.cuenta().listas.map((l) => l.title)).toEqual(['Mando']);
    expect(lista.estado()).toMatchObject({ estado: 'ok', simulado: true, hoy: HOY, tareas: [] });
    const cache = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    expect(cache).toMatchObject({ version: 1, lista: { id: listaMando(sim).id } });
    expect(fs.readdirSync(dir)).toEqual(['mando.json']); // sin temporales
  });

  it('con dos listas «Mando» usa la primera (la más vieja), y no toca otras listas', async () => {
    const sim = createMandoTasksSimulado({
      now,
      inicial: {
        listas: [
          { id: 'L1', title: 'Jardín', tareas: [] },
          { id: 'L2', title: 'Mando', tareas: [] },
          { id: 'L3', title: 'Mando', tareas: [] },
        ],
        siguiente: 10,
      },
    });
    const { lista } = montar({ sim });
    await lista.crear({ titulo: 'Algo', notas: '' });
    const c = sim.cuenta();
    expect(c.listas.map((l) => l.tareas.length)).toEqual([0, 1, 0]);
    expect(lista.estado().tareas).toHaveLength(1);
  });

  it('crea una tarea con fecha, hora y repetición: la marca va en la última línea', async () => {
    const { sim, lista } = montar();
    await lista.crear({
      titulo: '  Cambiar   filtro ',
      notas: 'el del agua\nmodelo X',
      due: '2026-12-05',
      h: '09:30',
      r: 'm3',
    });
    const [t] = tareasDe(sim);
    expect(t.title).toBe('Cambiar filtro');
    expect(t.due).toBe('2026-12-05');
    const notas = leerNotas(t.notes);
    expect(notas.texto).toBe('el del agua\nmodelo X');
    expect(notas.marca).toMatchObject({ n: 1, o: 'suelta', r: 'm3', h: '09:30' });
    expect(t.notes.split('\n').pop()).toMatch(
      /^\[mando:v1 id=[a-z0-9]{10} n=1 o=suelta r=m3 h=09:30\]$/,
    );
    expect(pendientes(lista)[0]).toMatchObject({
      titulo: 'Cambiar filtro',
      notas: 'el del agua\nmodelo X',
      due: '2026-12-05',
      h: '09:30',
      r: 'm3',
      n: 1,
      origen: 'suelta',
    });
  });

  it('rechaza lo que no cumple, sin escribir en Google', async () => {
    const { sim, lista } = montar();
    await lista.sincronizar();
    await lista.crear({ titulo: '   ', notas: '' });
    expect(lista.estado().aviso).toMatch(/título/);
    await lista.crear({ titulo: 'x', notas: '', due: '2026-02-30' });
    expect(lista.estado().aviso).toMatch(/fecha/);
    await lista.crear({ titulo: 'x', notas: '', due: HOY, h: '25:00' });
    expect(lista.estado().aviso).toMatch(/hora/);
    await lista.crear({ titulo: 'x', notas: 'a\n[mando:v1 falsa]' });
    expect(lista.estado().aviso).toMatch(/\[mando:/);
    expect(tareasDe(sim)).toHaveLength(0);
    // Una hora sin fecha no se guarda
    await lista.crear({ titulo: 'x', notas: '', h: '10:00' });
    expect(marcaDe(tareasDe(sim)[0].notes)?.h).toBeUndefined();
  });

  it('una tarea escrita a mano en Google se adopta: o=suelta n=1, su texto intacto', async () => {
    const { sim, lista } = montar();
    await lista.sincronizar();
    const lid = listaMando(sim).id;
    sim.agregarAjena(lid, { title: 'Comprar focos', notes: 'los cálidos\n\n  de 9 W  ' });
    sim.agregarAjena(lid, { title: 'Sin notas', notes: '' });
    sim.agregarAjena(lid, { title: 'De otra versión', notes: 'x\n[mando:v2 id=nueva n=1]' });
    await lista.sincronizar();
    const [a, b, c] = tareasDe(sim);
    expect(leerNotas(a.notes)).toMatchObject({
      texto: 'los cálidos\n\n  de 9 W',
      marca: { n: 1, o: 'suelta' },
    });
    expect(b.notes).toMatch(/^\[mando:v1 id=[a-z0-9]{10} n=1 o=suelta\]$/);
    expect(c.notes).toBe('x\n[mando:v2 id=nueva n=1]'); // no se toca
    expect(pendientes(lista).find((t) => t.titulo === 'De otra versión')).toMatchObject({
      ajena: true,
    });
  });

  it('palomear una repetida crea la siguiente vuelta con due + r, misma serie', async () => {
    const { sim, lista } = montar();
    await lista.crear({
      titulo: 'Regar',
      notas: 'las de adentro',
      due: '2026-12-01',
      r: 's1',
      h: '08:00',
    });
    const t1 = pendientes(lista)[0];
    await lista.palomear(t1.taskId, t1.updated, true);
    const todas = tareasDe(sim);
    expect(todas).toHaveLength(2);
    const m1 = marcaDe(todas[0].notes)!;
    const m2 = marcaDe(todas[1].notes)!;
    expect(todas[0].status).toBe('completed');
    expect(m2).toEqual({ ...m1, n: 2 });
    expect(todas[1]).toMatchObject({ title: 'Regar', due: '2026-12-08', status: 'needsAction' });
    expect(leerNotas(todas[1].notes).texto).toBe('las de adentro');
    // El panel: la vuelta 2 pendiente, la 1 entre las hechas
    expect(pendientes(lista).map((t) => [t.n, t.due])).toEqual([[2, '2026-12-08']]);
    expect(
      lista
        .estado()
        .tareas.filter((t) => t.hecha)
        .map((t) => t.n),
    ).toEqual([1]);
  });

  it('si la siguiente fecha ya pasó, va a la primera desde hoy', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Pagar', notas: '', due: '2026-10-10', r: 'm1' });
    const t = pendientes(lista)[0];
    await lista.palomear(t.taskId, t.updated, true);
    expect(tareasDe(sim)[1].due).toBe('2026-12-10');
  });

  it('palomear otra vez, o despalomear, no crea más vueltas ni borra la siguiente', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Regar', notas: '', due: HOY, r: 'd2' });
    const t1 = pendientes(lista)[0];
    await lista.palomear(t1.taskId, t1.updated, true);
    const hecha = lista.estado().tareas.find((t) => t.hecha)!;
    await lista.palomear(hecha.taskId, hecha.updated, false);
    expect(tareasDe(sim)).toHaveLength(2);
    expect(tareasDe(sim)[0].status).toBe('needsAction');
    expect(tareasDe(sim)[0].completed).toBeUndefined();
    const otra = lista.estado().tareas.find((t) => t.taskId === t1.taskId)!;
    await lista.palomear(otra.taskId, otra.updated, true);
    expect(tareasDe(sim)).toHaveLength(2); // la vuelta 2 ya existía
  });

  it('palomeo doble a la vez (app y oficina): quedan dos vueltas y la limpieza deja la de taskId menor', async () => {
    let esperando: (() => void) | null = null;
    let barrera = false;
    let creadas = 0;
    const antes = async (op: OperacionSimulada) => {
      if (!barrera || op !== 'crear') return;
      creadas++;
      // Los dos llegan a crear la vuelta 2 sin haber visto la del otro
      if (esperando) {
        const suelta = esperando;
        esperando = null;
        suelta();
        return;
      }
      await new Promise<void>((r) => (esperando = r));
    };
    const sim = createMandoTasksSimulado({ now, antes });
    const oficina = montar({ sim }).lista;
    const app = createMandoLista({
      fuente: fuenteDe(sim),
      archivo: path.join(dir, 'app.json'),
      now,
      random,
    });
    await oficina.crear({ titulo: 'Sacar la basura', notas: '', due: HOY, r: 'd1' });
    await app.sincronizar();
    const t = pendientes(oficina)[0];
    const ta = pendientes(app)[0];
    barrera = true;
    await Promise.all([
      oficina.palomear(t.taskId, t.updated, true),
      app.palomear(ta.taskId, ta.updated, true),
    ]);
    barrera = false;
    expect(creadas).toBe(2); // las dos vueltas 2 llegaron a Google
    // Las dos lecturas que siguen a cada palomeo ya limpiaron; queda una sola vuelta 2
    await oficina.sincronizar();
    await app.sincronizar();
    const vuelta2 = tareasDe(sim).filter((x) => marcaDe(x.notes)?.n === 2);
    expect(vuelta2).toHaveLength(1);
    expect(pendientes(oficina).map((x) => x.taskId)).toEqual([vuelta2[0].id]);
    expect(pendientes(app).map((x) => x.taskId)).toEqual([vuelta2[0].id]);
  });

  it('palomeada desde la app de Google: al sincronizar, la oficina crea la siguiente vuelta una sola vez', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Regar', notas: 'las de afuera', due: '2026-12-01', r: 's1' });
    const t1 = tareasDe(sim)[0];
    reloj += 60_000;
    sim.cambioAjeno(listaMando(sim).id, t1.id, { status: 'completed' });
    await lista.sincronizar();
    const todas = tareasDe(sim);
    expect(todas).toHaveLength(2);
    expect(marcaDe(todas[1].notes)).toEqual({ ...marcaDe(t1.notes)!, n: 2 });
    expect(todas[1]).toMatchObject({ title: 'Regar', due: '2026-12-08', status: 'needsAction' });
    expect(leerNotas(todas[1].notes).texto).toBe('las de afuera');
    expect(pendientes(lista).map((t) => [t.n, t.due])).toEqual([[2, '2026-12-08']]);
    // Leer otra vez no crea otra
    await lista.sincronizar();
    expect(tareasDe(sim)).toHaveLength(2);
  });

  it('vuelta siguiente al sincronizar: no se recrea si la borraron a mano, ni para tareas sin repetición o viejas', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Regar', notas: '', due: HOY, r: 'd3' });
    await lista.crear({ titulo: 'Una vez', notas: '', due: HOY });
    const [rep, unica] = tareasDe(sim);
    reloj += 60_000;
    sim.cambioAjeno(listaMando(sim).id, rep.id, { status: 'completed' });
    sim.cambioAjeno(listaMando(sim).id, unica.id, { status: 'completed' });
    await lista.sincronizar();
    expect(tareasDe(sim)).toHaveLength(3);
    // La vuelta 2 se borra en Google: la oficina ya vio ese palomeo y no la vuelve a hacer
    const v2 = tareasDe(sim).find((t) => marcaDe(t.notes)?.n === 2)!;
    await sim.borrar(listaMando(sim).id, v2.id);
    await lista.sincronizar();
    await lista.sincronizar();
    expect(tareasDe(sim)).toHaveLength(2);
    // Tampoco otra oficina que arranca con la misma caché
    const otra = createMandoLista({ fuente: fuenteDe(sim), archivo, now, random });
    await otra.sincronizar();
    expect(tareasDe(sim)).toHaveLength(2);
    // Una palomeada hace más de 30 días no se toca (otra caché, vacía)
    const sim2 = createMandoTasksSimulado({ now });
    const l2 = createMandoLista({
      fuente: fuenteDe(sim2),
      archivo: path.join(dir, 'b.json'),
      now,
      random,
    });
    await l2.crear({ titulo: 'Vieja', notas: '', due: '2026-10-01', r: 'd1' });
    sim2.cambioAjeno(listaMando(sim2).id, tareasDe(sim2)[0].id, { status: 'completed' });
    reloj += 31 * 86_400_000;
    const l3 = createMandoLista({
      fuente: fuenteDe(sim2),
      archivo: path.join(dir, 'c.json'),
      now,
      random,
    });
    await l3.sincronizar();
    expect(tareasDe(sim2)).toHaveLength(1);
  });

  it('vuelta siguiente al sincronizar: si ya existe id#(n+1) o una vuelta mayor, no crea; dos lados a la vez quedan en una', async () => {
    const sim = createMandoTasksSimulado({ now });
    const oficina = montar({ sim }).lista;
    await oficina.crear({ titulo: 'Basura', notas: '', due: HOY, r: 'd1' });
    const t1 = tareasDe(sim)[0];
    // La app ya hizo la vuelta 2 al palomear
    const app = createMandoLista({
      fuente: fuenteDe(sim),
      archivo: path.join(dir, 'app.json'),
      now,
      random,
    });
    await app.sincronizar();
    const ta = pendientes(app)[0];
    await app.palomear(ta.taskId, ta.updated, true);
    await oficina.sincronizar();
    expect(tareasDe(sim)).toHaveLength(2);
    // Una vuelta vieja palomeada otra vez (la 1, con la 2 viva) no crea nada
    sim.cambioAjeno(listaMando(sim).id, t1.id, { status: 'needsAction' });
    sim.cambioAjeno(listaMando(sim).id, t1.id, { status: 'completed' });
    await oficina.sincronizar();
    expect(tareasDe(sim)).toHaveLength(2);
    // La 2 se palomea en el teléfono y las dos oficinas leen a la vez: la limpieza deja una sola vuelta 3
    const v2 = tareasDe(sim).find((t) => marcaDe(t.notes)?.n === 2)!;
    reloj += 60_000;
    sim.cambioAjeno(listaMando(sim).id, v2.id, { status: 'completed' });
    await Promise.all([oficina.sincronizar(), app.sincronizar()]);
    await oficina.sincronizar();
    expect(tareasDe(sim).filter((t) => marcaDe(t.notes)?.n === 3)).toHaveLength(1);
  });

  it('limpieza: dos tareas con la misma marca, se borra la de taskId mayor', async () => {
    const { sim, lista } = montar();
    await lista.sincronizar();
    const lid = listaMando(sim).id;
    const nota = 'x\n[mando:v1 id=abcdefghij n=4 o=suelta r=s1]';
    const a = sim.agregarAjena(lid, { title: 'A', notes: nota });
    const b = sim.agregarAjena(lid, { title: 'B', notes: nota });
    await lista.sincronizar();
    expect(tareasDe(sim).map((t) => t.id)).toEqual([a]);
    expect(a < b).toBe(true);
  });

  it('conflicto al editar: gana Google en lo que cambió allá, lo demás se guarda, y se avisa', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Llamar', notas: 'nota', due: '2026-12-05' });
    const visto = pendientes(lista)[0];
    reloj += 60_000;
    sim.cambioAjeno(listaMando(sim).id, visto.taskId, { title: 'Llamar al técnico' });
    await lista.editar(visto.taskId, visto.updated, {
      titulo: 'Llamar hoy',
      notas: 'nota',
      due: '2026-12-09',
      h: '17:00',
      r: null,
    });
    const [t] = tareasDe(sim);
    expect(t.title).toBe('Llamar al técnico');
    expect(t.due).toBe('2026-12-09');
    expect(marcaDe(t.notes)?.h).toBe('17:00');
    expect(lista.estado().aviso).toMatch(/cambió en Google.*el título/);
  });

  it('sin conflicto, editar cambia título, texto, fecha, hora y repetición; la serie no cambia', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'A', notas: 'uno', due: '2026-12-05', h: '08:00', r: 's1' });
    const antes = marcaDe(tareasDe(sim)[0].notes)!;
    const t = pendientes(lista)[0];
    await lista.editar(t.taskId, t.updated, {
      titulo: 'B',
      notas: 'dos',
      due: null,
      h: '09:00',
      r: null,
    });
    const [g] = tareasDe(sim);
    expect(g.title).toBe('B');
    expect(g.due).toBeUndefined();
    expect(leerNotas(g.notes)).toEqual({
      texto: 'dos',
      marca: { id: antes.id, n: 1, o: 'suelta' },
    });
    expect(lista.estado().aviso).toBeUndefined();
  });

  it('borrar: se borra en Google; si cambió allá antes, no se borra y se avisa', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'A', notas: '' });
    await lista.crear({ titulo: 'B', notas: '' });
    const [a, b] = pendientes(lista);
    await lista.borrar(a.taskId, a.updated);
    expect(tareasDe(sim).map((t) => t.title)).toEqual(['B']);
    reloj += 1000;
    sim.cambioAjeno(listaMando(sim).id, b.taskId, { due: HOY });
    await lista.borrar(b.taskId, b.updated);
    expect(tareasDe(sim)).toHaveLength(1);
    expect(lista.estado().aviso).toMatch(/cambió en Google/);
  });

  it('una tarea borrada en otro lado: el cambio no la recrea y se avisa', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'A', notas: '' });
    const t = pendientes(lista)[0];
    await sim.borrar(listaMando(sim).id, t.taskId);
    await lista.palomear(t.taskId, t.updated, true);
    expect(tareasDe(sim)).toHaveLength(0);
    expect(lista.estado().aviso).toMatch(/ya no existe/);
  });

  it('si borran la lista en Google, la vuelve a crear', async () => {
    const sim = createMandoTasksSimulado({ archivo: path.join(dir, 'sim.json'), now });
    const { lista } = montar({ sim });
    await lista.sincronizar();
    const c = sim.cuenta();
    fs.writeFileSync(path.join(dir, 'sim.json'), JSON.stringify({ ...c, listas: [] }));
    await lista.sincronizar();
    expect(lista.estado().estado).toBe('ok');
    expect(sim.cuenta().listas.map((l) => l.title)).toEqual(['Mando']);
  });

  it('las hechas viejas no se mandan al panel', async () => {
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'Vieja', notas: '' });
    await lista.crear({ titulo: 'Reciente', notas: '' });
    const [v, r] = pendientes(lista);
    await lista.palomear(v.taskId, v.updated, true);
    reloj += 6 * 86_400_000;
    await lista.palomear(r.taskId, r.updated, true);
    reloj += 2 * 86_400_000;
    await lista.sincronizar();
    expect(lista.estado().tareas.map((t) => t.titulo)).toEqual(['Reciente']);
    expect(tareasDe(sim)).toHaveLength(2);
  });
});

describe('mando.json', () => {
  it('roto: no se toca, y la lista funciona sin caché', async () => {
    fs.writeFileSync(archivo, '{ "version": 1, "lista": ');
    const { lista } = montar();
    await lista.crear({ titulo: 'A', notas: '' });
    expect(fs.readFileSync(archivo, 'utf8')).toBe('{ "version": 1, "lista": ');
    expect(lista.estado()).toMatchObject({
      estado: 'ok',
      archivo: expect.stringMatching(/no se puede leer/),
    });
    expect(pendientes(lista)).toHaveLength(1);
  });

  it('de versión mayor: solo se lee, nunca se escribe', async () => {
    const texto = JSON.stringify({ version: 2, ajustes: { guia: 'X' }, nuevo: true });
    fs.writeFileSync(archivo, texto);
    const { lista } = montar();
    await lista.crear({ titulo: 'A', notas: '' });
    expect(fs.readFileSync(archivo, 'utf8')).toBe(texto);
    expect(lista.estado().archivo).toMatch(/versión más nueva/);
  });

  it('se conservan ajustes y claves ajenas; la caché lleva id#n → taskId', async () => {
    fs.writeFileSync(
      archivo,
      JSON.stringify({ version: 1, ajustes: { guia: 'Jefe', calendarios: ['A'] }, otra: 5 }),
    );
    const { sim, lista } = montar();
    await lista.crear({ titulo: 'A', notas: '' });
    const cache = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    expect(cache.ajustes).toEqual({ guia: 'Jefe', calendarios: ['A'] });
    expect(cache.otra).toBe(5);
    const [t] = tareasDe(sim);
    const m = marcaDe(t.notes)!;
    expect(cache.tareas).toEqual({
      [`${m.id}#1`]: { taskId: t.id, updated: t.updated, visto: true },
    });
  });

  it('usa la lista guardada en la caché', async () => {
    const sim = createMandoTasksSimulado({
      now,
      inicial: { listas: [{ id: 'L9', title: 'Mando', tareas: [] }], siguiente: 1 },
    });
    fs.writeFileSync(archivo, JSON.stringify({ version: 1, lista: { id: 'L9' } }));
    const { lista } = montar({ sim });
    await lista.sincronizar();
    expect(sim.cuenta().listas).toHaveLength(1);
  });
});

describe('sin Google', () => {
  it('sin sesión: lo dice, no llama a Google y no escribe nada', async () => {
    const llamadas: string[] = [];
    const { lista } = montar({
      antes: (op) => void llamadas.push(op),
      estado: () => 'sinSesion',
    });
    await lista.sincronizar();
    await lista.crear({ titulo: 'A', notas: '' });
    expect(lista.estado()).toMatchObject({ estado: 'sinSesion', tareas: [] });
    expect(llamadas).toEqual([]);
    expect(fs.existsSync(archivo)).toBe(false);
  });

  it('la fuente real dice qué falta: llaves, sesión o permiso de Tasks', () => {
    const s = { configured: false, connected: false, scopes: [] as string[] };
    const google = {
      get configured() {
        return s.configured;
      },
      get connected() {
        return s.connected;
      },
      hasScope: (x: string) => s.scopes.includes(x),
      api: async () => ({}),
      download: async () => Buffer.alloc(0),
      reconnectInDays: () => undefined,
      forget: () => {},
      onChange: () => () => {},
    } satisfies GoogleSession;
    const f = elegirFuente({ google })!;
    expect(f.simulado).toBe(false);
    expect(f.estado()).toBe('sinLlaves');
    s.configured = true;
    expect(f.estado()).toBe('sinSesion');
    s.connected = true;
    expect(f.estado()).toBe('sinPermiso');
    s.scopes = [GOOGLE_TASKS_SCOPE];
    expect(f.estado()).toBe('ok');
    // El simulado solo con la variable
    expect(elegirFuente({ google, simulado: '' })!.simulado).toBe(false);
    expect(elegirFuente({ google, simulado: '1' })!.simulado).toBe(true);
    expect(elegirFuente({})).toBeNull();
  });
});

describe('el feature', () => {
  function cliente(privileged = true) {
    const enviados: MandoStatus[] = [];
    const c: FeatureClient = {
      privileged,
      send: (m) => void enviados.push(m as unknown as MandoStatus),
    };
    return { c, enviados };
  }

  it('manda la lista al abrir y atiende los cambios solo de clientes con token', async () => {
    const sim = createMandoTasksSimulado({ now });
    const feature = createMandoFeature({
      dataFile: archivo,
      fuente: fuenteDe(sim),
      timers: false,
      now,
      random,
    });
    const { c, enviados } = cliente();
    feature.connect!(c);
    feature.handleClientMessage!({ type: 'webviewReady' }, c);
    expect(enviados[0]).toMatchObject({
      type: 'mandoStatus',
      guia: 'Mando',
      lista: { estado: 'cargando' },
    });

    const ajeno = cliente(false);
    expect(
      feature.handleClientMessage!(
        { type: 'crearMandoTarea', tarea: { titulo: 'No', notas: '' } },
        ajeno.c,
      ),
    ).toBe(true);
    expect(
      feature.handleClientMessage!(
        { type: 'crearMandoTarea', tarea: { titulo: 'Sí', notas: '' } },
        c,
      ),
    ).toBe(true);
    await feature.lista.idle();
    const ultimo = enviados[enviados.length - 1];
    expect(ultimo.lista).toMatchObject({ estado: 'ok', simulado: true });
    expect(ultimo.lista!.tareas.map((t) => t.titulo)).toEqual(['Sí']);
    expect(ajeno.enviados).toHaveLength(0);

    const t = ultimo.lista!.tareas[0];
    feature.handleClientMessage!(
      { type: 'palomearMandoTarea', taskId: t.taskId, updated: t.updated, hecha: true },
      c,
    );
    await feature.lista.idle();
    expect(tareasDe(sim)[0].status).toBe('completed');
    feature.dispose!();
  });

  it('el simulado de archivo guarda la cuenta en ese archivo', async () => {
    const simFile = path.join(dir, 'cuenta.json');
    const feature = createMandoFeature({
      dataFile: archivo,
      simulado: simFile,
      timers: false,
      now,
      random,
    });
    await feature.lista.crear({ titulo: 'En archivo', notas: '' });
    const cuenta = JSON.parse(fs.readFileSync(simFile, 'utf8'));
    expect(cuenta.listas[0].tareas[0].title).toBe('En archivo');
    feature.dispose!();
  });
});
