import * as fs from 'fs';
import * as path from 'path';

import type { TareaGoogle } from '../core/tareas.js';
import type {
  CambiosTarea,
  MandoLecturaCliente,
  MandoTasksClient,
  NuevaTarea,
} from './tasksCliente.js';

export interface ListaSimulada {
  id: string;
  title: string;
  tareas: TareaGoogle[];
}

/** A simulated calendar: its events in Google's shape (start/end, summary, extendedProperties…). */
export interface CalendarioSimulado {
  id: string;
  summary: string;
  eventos: Record<string, unknown>[];
}

/** The simulated account: its lists and the counter of the ids it hands out. */
export interface CuentaSimulada {
  listas: ListaSimulada[];
  /** Calendars, read only ("what's coming"). */
  calendarios?: CalendarioSimulado[];
  siguiente: number;
  /** Last `updated` handed out (each write gets a later one, even within the same millisecond). */
  ultimo?: string;
}

/** The calls of the simulated client, so a test can step in before one (e.g. the app writing at that moment). */
export type OperacionSimulada =
  'listas' | 'listar' | 'leer' | 'crear' | 'actualizar' | 'borrar' | 'calendarios' | 'eventos';

export interface SimuladoOptions {
  /** A JSON file that holds the account (read before each call, written after each change); none = memory. */
  archivo?: string;
  /** The account to start with (memory only, or when the file doesn't exist yet). */
  inicial?: Partial<CuentaSimulada>;
  now?: () => number;
  /** Runs before each call. */
  antes?: (op: OperacionSimulada) => void | Promise<void>;
}

const vacia = (): CuentaSimulada => ({ listas: [], siguiente: 1 });
const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/**
 * Google Tasks without Google: a stand-in that answers like the real client (ids that sort by creation, `updated` on
 * every change, deleted tasks gone), for tests and for running the office without an account. `cambioAjeno` changes a
 * task as if someone did it in Google (the phone app, or by hand).
 */
export function createMandoTasksSimulado(opts: SimuladoOptions = {}) {
  const now = opts.now ?? Date.now;
  let cuenta: CuentaSimulada = { ...vacia(), ...copia(opts.inicial ?? {}) };

  const cargar = () => {
    if (!opts.archivo) return;
    try {
      cuenta = { ...vacia(), ...(JSON.parse(fs.readFileSync(opts.archivo, 'utf8')) as object) };
    } catch {
      // No file yet: the starting account
    }
  };
  const guardar = () => {
    if (!opts.archivo) return;
    fs.mkdirSync(path.dirname(opts.archivo), { recursive: true });
    fs.writeFileSync(opts.archivo, JSON.stringify(cuenta, null, 2) + '\n');
  };
  const sello = (): string => {
    let t = now();
    const ultimo = cuenta.ultimo ? Date.parse(cuenta.ultimo) : 0;
    if (t <= ultimo) t = ultimo + 1;
    cuenta.ultimo = new Date(t).toISOString();
    return cuenta.ultimo;
  };
  const nuevoId = (prefijo: string): string =>
    `${prefijo}${String(cuenta.siguiente++).padStart(6, '0')}`;
  const lista = (listId: string): ListaSimulada => {
    const l = cuenta.listas.find((x) => x.id === listId);
    if (!l) throw Object.assign(new Error('lista no encontrada'), { status: 404 });
    return l;
  };
  const paso = async (op: OperacionSimulada) => {
    await opts.antes?.(op);
    cargar();
  };
  const aplicar = (t: TareaGoogle, c: CambiosTarea) => {
    if (c.title !== undefined) t.title = c.title;
    if (c.notes !== undefined) t.notes = c.notes;
    if (c.due === null) delete t.due;
    else if (c.due !== undefined) t.due = c.due;
    if (c.status !== undefined && c.status !== t.status) {
      t.status = c.status;
      if (c.status === 'completed') t.completed = new Date(now()).toISOString();
      else delete t.completed;
    }
    t.updated = sello();
  };

  if (opts.archivo && !fs.existsSync(opts.archivo)) guardar();

  const cliente: MandoTasksClient = {
    async buscarOCrearLista(nombre, idConocido) {
      await paso('listas');
      const conocida = cuenta.listas.find((l) => l.id === idConocido && l.title === nombre);
      if (conocida) return { id: conocida.id, creada: false };
      const existente = cuenta.listas.find((l) => l.title === nombre);
      if (existente) return { id: existente.id, creada: false };
      const nueva: ListaSimulada = { id: nuevoId('L'), title: nombre, tareas: [] };
      cuenta.listas.push(nueva);
      guardar();
      return { id: nueva.id, creada: true };
    },

    async listar(listId) {
      await paso('listar');
      return copia(lista(listId).tareas);
    },

    async leer(listId, taskId) {
      await paso('leer');
      const t = lista(listId).tareas.find((x) => x.id === taskId);
      return t ? copia(t) : null;
    },

    async crear(listId, n: NuevaTarea) {
      await paso('crear');
      const t: TareaGoogle = {
        id: nuevoId('t'),
        title: n.title,
        notes: n.notes,
        ...(n.due ? { due: n.due } : {}),
        status: 'needsAction',
        updated: sello(),
      };
      lista(listId).tareas.push(t);
      guardar();
      return copia(t);
    },

    async actualizar(listId, taskId, c) {
      await paso('actualizar');
      const t = lista(listId).tareas.find((x) => x.id === taskId);
      if (!t) return null;
      aplicar(t, c);
      guardar();
      return copia(t);
    },

    async borrar(listId, taskId) {
      await paso('borrar');
      const l = lista(listId);
      l.tareas = l.tareas.filter((x) => x.id !== taskId);
      guardar();
    },
  };

  /** When an event starts and ends, as milliseconds (whole days from local midnight). */
  const rango = (e: Record<string, unknown>): [number, number] => {
    const t = (v: unknown): number => {
      const o = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
      if (typeof o.dateTime === 'string') return Date.parse(o.dateTime);
      if (typeof o.date === 'string') {
        const [y, m, d] = o.date.split('-').map(Number);
        return new Date(y, m - 1, d).getTime();
      }
      return NaN;
    };
    const a = t(e.start);
    const b = t(e.end);
    return [a, Number.isNaN(b) ? a : b];
  };

  const lectura: MandoLecturaCliente = {
    async calendarios() {
      await paso('calendarios');
      return (cuenta.calendarios ?? []).map((c) => ({ id: c.id, nombre: c.summary }));
    },
    async eventos(calendarId, desde, hasta) {
      await paso('eventos');
      const c = (cuenta.calendarios ?? []).find((x) => x.id === calendarId);
      if (!c) throw Object.assign(new Error('calendario no encontrado'), { status: 404 });
      return copia(
        c.eventos.filter((e) => {
          const [a, b] = rango(e);
          return a < hasta.getTime() && Math.max(a, b) >= desde.getTime();
        }),
      );
    },
    async listas() {
      await paso('listas');
      return cuenta.listas.map((l) => ({ id: l.id, nombre: l.title }));
    },
    async pendientes(listId) {
      await paso('listar');
      return copia(lista(listId).tareas.filter((t) => t.status !== 'completed'));
    },
  };

  return {
    ...cliente,
    lectura,
    /** A copy of the whole account. */
    cuenta: (): CuentaSimulada => {
      cargar();
      return copia(cuenta);
    },
    /** Someone changes a task in Google (the app, or by hand): new `updated`. */
    cambioAjeno(listId: string, taskId: string, c: CambiosTarea): void {
      cargar();
      const t = lista(listId).tareas.find((x) => x.id === taskId);
      if (!t) throw new Error(`no existe ${taskId}`);
      aplicar(t, c);
      guardar();
    },
    /** Someone adds a task in Google (by hand: maybe without a mark). */
    agregarAjena(listId: string, n: NuevaTarea & { status?: 'needsAction' | 'completed' }): string {
      cargar();
      const t: TareaGoogle = {
        id: nuevoId('t'),
        title: n.title,
        notes: n.notes,
        ...(n.due ? { due: n.due } : {}),
        status: 'needsAction',
        updated: sello(),
      };
      if (n.status === 'completed') aplicar(t, { status: 'completed' });
      lista(listId).tareas.push(t);
      guardar();
      return t.id;
    },
  };
}

export type MandoTasksSimulado = ReturnType<typeof createMandoTasksSimulado>;
