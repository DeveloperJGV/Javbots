import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MandoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { leerMarca, leerNotas } from '../../core/marca.js';
import {
  codificarNombre,
  descripcionDeNota,
  origenNota,
  origenProyecto,
  PENDIENTE_MAX,
  pendientesDePlan,
} from '../../core/proyectos.js';
import { MANDO_PLAN_BYTES_MAX, MANDO_PROJECT_DIRS_MAX } from '../../server/constants.js';
import { createMandoFeature } from '../../server/mandoFeature.js';
import {
  createMandoProyectos,
  leerAjustesProyectos,
  leerProyectos,
} from '../../server/proyectos.js';
import { createMandoTasksSimulado } from '../../server/tasksSimulado.js';

let dir: string;
let archivo: string;
let raiz: string;
let notas: string;

const escribir = (ruta: string, texto: string, mtime?: Date) => {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, texto);
  if (mtime) fs.utimesSync(ruta, mtime, mtime);
};
const ajustes = (a: Record<string, unknown>) =>
  fs.writeFileSync(archivo, JSON.stringify({ version: 1, ajustes: a }));

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-proyectos-'));
  archivo = path.join(dir, 'mando.json');
  raiz = path.join(dir, 'proyectos');
  notas = path.join(dir, 'notas');
  fs.mkdirSync(raiz);
  fs.mkdirSync(notas);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('pendientes de un plan', () => {
  it('toma las casillas abiertas y deja las palomeadas', () => {
    const plan = [
      '# Plan',
      '- [x] Hecho',
      '- [ ] Primero **importante**',
      '  * [ ] Sub, con `código`',
      'Texto suelto',
      '## Pendientes',
      '- Viñeta que no cuenta porque hay casillas',
    ].join('\n');
    expect(pendientesDePlan(plan)).toEqual(['Primero importante', 'Sub, con código']);
  });

  it('un plan solo con casillas palomeadas no tiene pendientes (ni toma viñetas)', () => {
    expect(pendientesDePlan('- [x] Listo\n## Falta\n- algo')).toEqual([]);
  });

  it('sin casillas: viñetas de primer nivel bajo encabezados de pendientes', () => {
    const plan = [
      '# Proyecto',
      '- Esto no',
      '## Lo que falta',
      '- Uno',
      '  - sub de uno',
      '1. Dos',
      '### Detalle dentro de la sección',
      '- Tres',
      '## Hecho',
      '- No',
      '## Siguiente paso',
      '* Cuatro',
      '## Por hacer',
      '+ Cinco',
      '```',
      '- [ ] dentro de código no cuenta',
      '```',
      '## Pendiente:',
      '- Seis',
      '## Pendientemente',
      '- No (no es la palabra)',
    ].join('\r\n');
    expect(pendientesDePlan(plan)).toEqual(['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis']);
  });

  it('corta los textos largos', () => {
    const [t] = pendientesDePlan(`- [ ] ${'a'.repeat(1000)}`);
    expect(t.length).toBe(PENDIENTE_MAX);
    expect(t.endsWith('…')).toBe(true);
  });

  it('la descripción del frontmatter, con o sin comillas; sin frontmatter, nada', () => {
    expect(descripcionDeNota('---\nname: x\ndescription: "Hola, mundo"\n---\ncuerpo')).toBe(
      'Hola, mundo',
    );
    expect(descripcionDeNota('---\r\ndescription: Sin comillas\r\n---\r\n')).toBe('Sin comillas');
    expect(descripcionDeNota('# Solo texto\ndescription: no')).toBeUndefined();
    expect(descripcionDeNota('---\nname: x\n---\n')).toBeUndefined();
  });

  it('los nombres con espacios caben en la marca', () => {
    expect(codificarNombre('mis cosas]%')).toBe('mis%20cosas%5D%25');
    const o = origenProyecto('mis cosas');
    expect(leerMarca(`[mando:v1 id=abcdefghij n=1 o=${o}]`)?.o).toBe(o);
    expect(origenNota('pendiente-x')).toBe('cerebro:pendiente-x');
  });
});

describe('lectura del disco', () => {
  it('lee PLAN.md, docs/PLAN.md o ia/PLAN.md, el más reciente primero', async () => {
    escribir(path.join(raiz, 'viejo', 'PLAN.md'), '- [ ] a', new Date(2026, 0, 1));
    escribir(
      path.join(raiz, 'nuevo', 'docs', 'PLAN.md'),
      '- [ ] b\n- [ ] c',
      new Date(2026, 10, 1),
    );
    escribir(path.join(raiz, 'medio', 'ia', 'PLAN.md'), '## Falta\n- d', new Date(2026, 5, 1));
    // The first one found wins
    escribir(path.join(raiz, 'medio', 'PLAN.md'), 'sin pendientes', new Date(2026, 5, 1));
    escribir(path.join(raiz, 'sinplan', 'README.md'), '- [ ] no');
    escribir(path.join(raiz, '.oculta', 'PLAN.md'), '- [ ] no');
    escribir(path.join(raiz, 'suelto.md'), '- [ ] no');
    const l = await leerProyectos({ proyectos: [raiz] });
    expect(l.proyectos.map((p) => [p.carpeta, p.plan, p.pendientes.length])).toEqual([
      ['nuevo', 'docs/PLAN.md', 2],
      ['medio', 'PLAN.md', 0],
      ['viejo', 'PLAN.md', 1],
    ]);
    expect(l.raices).toEqual([{ ruta: raiz }]);
  });

  it('un plan enorme se lee solo hasta el límite', async () => {
    const linea = '- [ ] pendiente con relleno para ocupar espacio en el archivo\n';
    const veces = Math.ceil((MANDO_PLAN_BYTES_MAX * 2) / linea.length);
    escribir(path.join(raiz, 'enorme', 'PLAN.md'), linea.repeat(veces));
    const l = await leerProyectos({ proyectos: [raiz] });
    const p = l.proyectos[0];
    expect(p.recortado).toBe(true);
    expect(p.pendientes.length).toBeGreaterThan(1000);
    expect(p.pendientes.length).toBeLessThan(veces);
    expect(p.pendientes.every((x) => x.texto.startsWith('pendiente con relleno'))).toBe(true);
  });

  it('una raíz o carpeta de notas que no existe se dice, sin error', async () => {
    const l = await leerProyectos({
      proyectos: [path.join(dir, 'no-existe'), raiz],
      notas: path.join(dir, 'tampoco'),
    });
    expect(l.raices[0]).toEqual({ ruta: path.join(dir, 'no-existe'), falta: true });
    expect(l.notasFalta).toBe(true);
    // A file named as a root isn't a folder
    escribir(path.join(dir, 'archivo.txt'), 'x');
    expect(
      (await leerProyectos({ proyectos: [path.join(dir, 'archivo.txt')] })).raices[0].falta,
    ).toBe(true);
  });

  it('no sigue enlaces que apuntan fuera de la raíz', async () => {
    const fuera = path.join(dir, 'fuera');
    escribir(path.join(fuera, 'PLAN.md'), '- [ ] secreto de fuera');
    escribir(path.join(fuera, 'docs', 'PLAN.md'), '- [ ] secreto de docs');
    escribir(path.join(raiz, 'normal', 'PLAN.md'), '- [ ] sí');
    // A junction needs no admin on Windows; elsewhere it is a plain directory link
    fs.symlinkSync(fuera, path.join(raiz, 'enlace'), 'junction');
    fs.mkdirSync(path.join(raiz, 'con-docs-enlazado'));
    fs.symlinkSync(
      path.join(fuera, 'docs'),
      path.join(raiz, 'con-docs-enlazado', 'docs'),
      'junction',
    );
    let archivoEnlazado = true;
    try {
      fs.mkdirSync(path.join(raiz, 'plan-enlazado'));
      fs.symlinkSync(
        path.join(fuera, 'PLAN.md'),
        path.join(raiz, 'plan-enlazado', 'PLAN.md'),
        'file',
      );
    } catch {
      archivoEnlazado = false; // Windows without developer mode: file links need admin
    }
    const l = await leerProyectos({ proyectos: [raiz] });
    expect(l.proyectos.map((p) => p.carpeta)).toEqual(['normal']);
    expect(JSON.stringify(l)).not.toContain('secreto');
    if (!archivoEnlazado)
      console.info('Sin enlace de archivo: este sistema pide permisos para crearlo.');
  });

  it('notas pendiente-*.md con su descripción y fecha; sin frontmatter, sin descripción', async () => {
    escribir(
      path.join(notas, 'pendiente-uno.md'),
      '---\ndescription: La primera\n---\n',
      new Date(2026, 10, 1),
    );
    escribir(
      path.join(notas, 'pendiente-dos.md'),
      'Solo texto, sin frontmatter',
      new Date(2026, 11, 1),
    );
    escribir(path.join(notas, 'otra-nota.md'), '---\ndescription: no\n---\n');
    escribir(path.join(notas, 'pendiente-carpeta.md', 'x.md'), 'una carpeta, no una nota');
    const l = await leerProyectos({ proyectos: [], notas });
    expect(l.notas.map((n) => [n.nombre, n.descripcion])).toEqual([
      ['pendiente-dos', undefined],
      ['pendiente-uno', 'La primera'],
    ]);
  });

  it('no lee más carpetas de las debidas', async () => {
    for (let i = 0; i < MANDO_PROJECT_DIRS_MAX + 3; i++) fs.mkdirSync(path.join(raiz, `p${i}`));
    const l = await leerProyectos({ proyectos: [raiz] });
    expect(l.raices[0].recortada).toBe(true);
  });

  it('los ajustes: una ruta o varias, y ~ es la carpeta de inicio', () => {
    ajustes({ proyectos: 'C:/una', notas: ['~/notas'] });
    expect(leerAjustesProyectos(archivo)).toEqual({ proyectos: ['C:/una'], notas: '~/notas' });
    ajustes({});
    expect(leerAjustesProyectos(archivo)).toEqual({ proyectos: [] });
    fs.writeFileSync(archivo, '{roto');
    expect(leerAjustesProyectos(archivo)).toEqual({ proyectos: [] });
  });

  it('nunca escribe en los proyectos ni en las notas', async () => {
    escribir(path.join(raiz, 'a', 'PLAN.md'), '- [ ] x', new Date(2026, 0, 1));
    escribir(path.join(notas, 'pendiente-a.md'), 'x', new Date(2026, 0, 1));
    const antes = fs.statSync(path.join(raiz, 'a', 'PLAN.md')).mtimeMs;
    ajustes({ proyectos: [raiz], notas });
    const m = createMandoProyectos({ archivo });
    await m.leer();
    expect(fs.readdirSync(path.join(raiz, 'a'))).toEqual(['PLAN.md']);
    expect(fs.readdirSync(notas)).toEqual(['pendiente-a.md']);
    expect(fs.statSync(path.join(raiz, 'a', 'PLAN.md')).mtimeMs).toBe(antes);
  });
});

/** The list's queue, and the note the upload leaves after it. */
const esperar = async (f: { lista: { idle: () => Promise<void> } }) => {
  await f.lista.idle();
  await new Promise((r) => setImmediate(r));
};

describe('subir a la Lista', () => {
  const now = () => new Date(2026, 11, 2, 10, 0).getTime();

  function montar() {
    const sim = createMandoTasksSimulado({ now });
    const feature = createMandoFeature({
      dataFile: archivo,
      fuente: { cliente: sim, simulado: true, estado: () => 'ok' },
      timers: false,
      now,
    });
    const enviados: MandoStatus[] = [];
    const c: FeatureClient = {
      privileged: true,
      send: (m) => void enviados.push(m as unknown as MandoStatus),
    };
    feature.connect!(c);
    const ultimo = () => enviados[enviados.length - 1];
    const tareas = () => sim.cuenta().listas.find((l) => l.title === 'Mando')?.tareas ?? [];
    return { sim, feature, c, ultimo, tareas };
  }

  it('sube un pendiente y una nota con su origen, y no duplica al subir dos veces', async () => {
    escribir(path.join(raiz, 'mis cosas', 'PLAN.md'), '- [ ] Pintar   la puerta\n- [ ] Otra');
    escribir(path.join(notas, 'pendiente-algo.md'), '---\ndescription: Revisar algo\n---\n');
    ajustes({ proyectos: [raiz], notas });
    const { feature, c, ultimo, tareas } = montar();
    await feature.proyectos.leer();
    await feature.lista.sincronizar();
    const pr = ultimo().proyectos!;
    const item = pr.proyectos[0].pendientes[0];
    expect(item).toMatchObject({ texto: 'Pintar la puerta' });
    expect(item.subido).toBeUndefined();

    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave: item.clave }, c);
    await esperar(feature);
    expect(tareas()).toHaveLength(1);
    expect(tareas()[0].title).toBe('Pintar la puerta');
    expect(leerNotas(tareas()[0].notes).marca?.o).toBe('proyecto:mis%20cosas');
    expect(ultimo().proyectos!.aviso).toBe('Subí «Pintar la puerta» a la Lista.');
    expect(ultimo().proyectos!.proyectos[0].pendientes[0].subido).toBe(true);
    expect(ultimo().proyectos!.proyectos[0].pendientes[1].subido).toBeUndefined();

    // Twice: it's there already (read again from Google first)
    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave: item.clave }, c);
    await esperar(feature);
    expect(tareas()).toHaveLength(1);
    expect(ultimo().proyectos!.aviso).toBe('«Pintar la puerta» ya estaba en la Lista.');

    // Done in the list still counts as uploaded
    const t = feature.lista.tareas()[0];
    await feature.lista.palomear(t.taskId, t.updated, true);
    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave: item.clave }, c);
    await esperar(feature);
    expect(tareas()).toHaveLength(1);

    const nota = ultimo().proyectos!.notas[0];
    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave: nota.clave }, c);
    await esperar(feature);
    expect(tareas()).toHaveLength(2);
    const subida = tareas().find((x) => x.title === 'Revisar algo')!;
    expect(leerNotas(subida.notes)).toMatchObject({
      texto: 'De la nota pendiente-algo.',
      marca: { o: 'cerebro:pendiente-algo', n: 1 },
    });
    expect(ultimo().proyectos!.notas[0].subido).toBe(true);
    // The plan and the note are untouched
    expect(fs.readFileSync(path.join(raiz, 'mis cosas', 'PLAN.md'), 'utf8')).toContain(
      '- [ ] Pintar',
    );
    feature.dispose!();
  });

  it('una clave vieja o desconocida no sube nada y lo dice', async () => {
    escribir(path.join(raiz, 'p', 'PLAN.md'), '- [ ] Uno');
    ajustes({ proyectos: [raiz] });
    const { feature, c, ultimo, tareas } = montar();
    await feature.proyectos.leer();
    const clave = ultimo().proyectos!.proyectos[0].pendientes[0].clave;
    escribir(path.join(raiz, 'p', 'PLAN.md'), '- [ ] Otro texto');
    await feature.proyectos.leer();
    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave }, c);
    await esperar(feature);
    expect(tareas()).toHaveLength(0);
    expect(ultimo().proyectos!.aviso).toMatch(/cambió/);
    feature.dispose!();
  });

  it('sin ajustes lo dice, y no atiende a clientes sin token', async () => {
    const { feature, ultimo } = montar();
    await feature.proyectos.leer();
    expect(ultimo().proyectos).toMatchObject({
      estado: 'ok',
      sinAjustes: true,
      proyectos: [],
      notas: [],
    });
    const ajeno: FeatureClient = { privileged: false, send: () => {} };
    expect(feature.handleClientMessage!({ type: 'refreshMandoProyectos' }, ajeno)).toBe(true);
    feature.dispose!();
  });

  it('la lista sin conexión: no sube y lo dice', async () => {
    escribir(path.join(raiz, 'p', 'PLAN.md'), '- [ ] Uno');
    ajustes({ proyectos: [raiz] });
    const sim = createMandoTasksSimulado({ now });
    const feature = createMandoFeature({
      dataFile: archivo,
      fuente: { cliente: sim, simulado: true, estado: () => 'sinSesion' },
      timers: false,
      now,
    });
    const enviados: MandoStatus[] = [];
    const c: FeatureClient = {
      privileged: true,
      send: (m) => void enviados.push(m as unknown as MandoStatus),
    };
    feature.connect!(c);
    await feature.proyectos.leer();
    const clave = enviados[enviados.length - 1].proyectos!.proyectos[0].pendientes[0].clave;
    feature.handleClientMessage!({ type: 'subirMandoPendiente', clave }, c);
    await esperar(feature);
    expect(enviados[enviados.length - 1].proyectos!.aviso).toMatch(/no está disponible/);
    expect(sim.cuenta().listas).toHaveLength(0);
    feature.dispose!();
  });
});
