import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { MandoStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { createMandoFeature } from '../../server/mandoFeature.js';
import {
  createMandoTasksSimulado,
  type CuentaSimulada,
  type OperacionSimulada,
} from '../../server/tasksSimulado.js';

/** El HQ solo enseña: no avisa (cada aviso es de su app) y no escribe nada fuera de su propia lista. */

const MANDO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const fuentesDe = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return fuentesDe(p);
    return /\.(ts|tsx|js|cjs|mjs)$/.test(e.name) ? [p] : [];
  });

/** Notificaciones del navegador o del sistema, sonido y vibración. */
const AVISOS: readonly RegExp[] = [
  /\bNotification\b/,
  /showNotification|requestPermission/,
  /new Audio\b|\bAudioContext\b|<audio\b|HTMLAudioElement|speechSynthesis/,
  /\.vibrate\s*\(/,
  /notificationSound|playDoneSound|playPermissionSound/i,
  /node-notifier/,
];

describe('el HQ no avisa', () => {
  it('su código no usa notificaciones, sonido ni vibración', () => {
    const archivos = ['core', 'server', 'webview'].flatMap((d) => fuentesDe(path.join(MANDO, d)));
    expect(archivos.length).toBeGreaterThan(20);
    const hallazgos = archivos.flatMap((a) => {
      const codigo = fs.readFileSync(a, 'utf8');
      return AVISOS.filter((r) => r.test(codigo)).map((r) => `${path.relative(MANDO, a)}: ${r}`);
    });
    expect(hallazgos).toEqual([]);
  });
});

const INICIO = new Date(2026, 11, 2, 10, 0).getTime();
let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-noavisa-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('el HQ solo escribe tareas de su lista', () => {
  it('ninguna acción crea, cambia ni borra eventos de calendario ni tareas de otras listas', async () => {
    const calendarios = [
      {
        id: 'cal-casa',
        summary: 'Casa',
        eventos: [
          {
            id: 'e1',
            summary: 'Servicio: filtro',
            start: { date: '2026-12-03' },
            end: { date: '2026-12-04' },
          },
        ],
      },
    ];
    const ajena = {
      id: 'L-cuidados',
      title: 'Cuidados',
      tareas: [
        {
          id: 't1',
          title: 'Regar',
          notes: '',
          due: '2026-12-03',
          status: 'needsAction' as const,
          updated: '',
        },
      ],
    };
    const cuentaFile = path.join(dir, 'cuenta.json');
    fs.writeFileSync(
      cuentaFile,
      JSON.stringify({ listas: [ajena], calendarios, siguiente: 100 } satisfies CuentaSimulada),
    );
    const proyecto = path.join(dir, 'proyectos', 'uno');
    fs.mkdirSync(proyecto, { recursive: true });
    fs.writeFileSync(path.join(proyecto, 'PLAN.md'), '- [ ] Un pendiente\n');
    const archivo = path.join(dir, 'mando.json');
    fs.writeFileSync(
      archivo,
      JSON.stringify({
        version: 1,
        ajustes: {
          calendarios: ['Casa'],
          listas: ['Cuidados'],
          proyectos: [path.join(dir, 'proyectos')],
        },
      }),
    );

    const llamadas: OperacionSimulada[] = [];
    const sim = createMandoTasksSimulado({
      archivo: cuentaFile,
      now: () => INICIO,
      antes: (op) => void llamadas.push(op),
    });
    const feature = createMandoFeature({
      dataFile: archivo,
      fuente: { cliente: sim, lectura: sim.lectura, simulado: true, estado: () => 'ok' },
      candadoScrypt: { N: 16, r: 1, p: 1 },
      timers: false,
      now: () => INICIO,
    });
    const sent: MandoStatus[] = [];
    const client = {
      privileged: true,
      send: (m: Record<string, unknown>) => sent.push(m as unknown as MandoStatus),
    } as unknown as FeatureClient;
    feature.connect!(client);

    const usados = new Set<string>();
    const accion = async (type: string, datos: Record<string, unknown> = {}) => {
      usados.add(type);
      const msg = { type, ...datos } as Parameters<
        NonNullable<typeof feature.handleClientMessage>
      >[0];
      expect(feature.handleClientMessage!(msg, client)).toBe(true);
      // Lo que haya quedado en cola (la lista, las lecturas)
      for (let i = 0; i < 3; i++) {
        await feature.lista.idle();
        await new Promise((r) => setTimeout(r, 10));
      }
    };
    const ultimo = () => sent[sent.length - 1];
    const tarea = (titulo: string) => {
      const t = ultimo().lista!.tareas.find((x) => x.titulo === titulo && !x.hecha);
      expect(t, titulo).toBeDefined();
      return { taskId: t!.taskId, updated: t!.updated };
    };

    await accion('refreshMando');
    await accion('refreshMandoQueViene');
    await accion('crearMandoTarea', {
      tarea: { titulo: 'Con hora', due: '2026-12-02', h: '09:30', r: 'd1' },
    });
    await accion('editarMandoTarea', {
      ...tarea('Con hora'),
      tarea: { titulo: 'Con hora', due: '2026-12-02', h: '18:00', r: 'd1' },
    });
    await accion('palomearMandoTarea', { ...tarea('Con hora'), hecha: true });
    await accion('borrarMandoTarea', tarea('Con hora'));

    await accion('refreshMandoProyectos');
    await feature.proyectos.leer();
    await accion('refreshMandoProyectos');
    const clave = ultimo().proyectos!.proyectos[0].pendientes[0].clave;
    await accion('subirMandoPendiente', { clave });

    await accion('refreshMandoTaller');
    await accion('guardarMandoAparato', {
      aparato: { nombre: 'Placa', tipo: 'placa', estado: 'por-probar' },
    });
    const aparatoId = ultimoAparato().id;
    await accion('guardarMandoIdea', { aparatoId, ideaId: '', texto: 'Una idea' });
    const ideaId = ultimoAparato().ideas[0].id;
    await accion('subirMandoIdea', { aparatoId, ideaId });
    await accion('quitarMandoFoto', { id: aparatoId });
    await accion('borrarMandoIdea', { aparatoId, ideaId });
    await accion('borrarMandoAparato', { id: aparatoId });

    await accion('ponerClaveMando', { clave: '1234' });
    await accion('abrirCandadoMando', { clave: '1234' });
    await accion('cerrarCandadoMando');
    // El recordatorio de Google es solo el globo del guía: atenderlo tampoco toca Google
    await accion('seguirMandoAvisoGoogle');
    await accion('ocultarMandoCanal', { ocultar: true });
    await feature.queViene.leer();
    await feature.lista.idle();
    feature.dispose?.();

    function ultimoAparato() {
      const a = feature.taller.estado(() => false).aparatos[0];
      expect(a).toBeDefined();
      return a;
    }

    // Todas las acciones que entiende el HQ pasaron por aquí: una nueva obliga a sumarla
    const fuente = fs.readFileSync(path.join(MANDO, 'server', 'mandoFeature.ts'), 'utf8');
    const bloque = /const MESSAGES = \[([\s\S]*?)\] as const;/.exec(fuente)![1];
    const declaradas = [...bloque.matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect([...usados].sort()).toEqual(declaradas.sort());

    // Se escribió de verdad en la lista (la prueba no pasa en vacío)
    expect(llamadas).toEqual(expect.arrayContaining(['crear', 'actualizar', 'borrar', 'eventos']));
    const fin = JSON.parse(fs.readFileSync(cuentaFile, 'utf8')) as CuentaSimulada;
    expect(fin.calendarios).toEqual(calendarios);
    expect(fin.listas.find((l) => l.id === ajena.id)).toEqual(ajena);
    expect(fin.listas.map((l) => l.title).sort()).toEqual(['Cuidados', 'Mando']);
    // El cliente de calendarios no tiene con qué escribir
    expect(Object.keys(sim.lectura).sort()).toEqual([
      'calendarios',
      'eventos',
      'listas',
      'pendientes',
    ]);
  });
});
