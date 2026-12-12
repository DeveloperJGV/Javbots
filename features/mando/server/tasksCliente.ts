import type { TareaGoogle } from '../core/tareas.js';

/** A new task: title, notes (with its mark) and maybe a day. */
export interface NuevaTarea {
  title: string;
  notes: string;
  due?: string;
}

/** What a write changes; `due: null` takes the day away. */
export interface CambiosTarea {
  title?: string;
  notes?: string;
  due?: string | null;
  status?: 'needsAction' | 'completed';
}

/**
 * Google Tasks as the HQ list needs it, behind one interface: the real one (tasksGoogle.ts, on the office's Google
 * session) and a simulated one (tasksSimulado.ts, in memory or a file) answer the same calls.
 */
export interface MandoTasksClient {
  /** The list with that exact name (the known id first, if it still exists); created when there is none. */
  buscarOCrearLista(nombre: string, idConocido?: string): Promise<{ id: string; creada: boolean }>;
  /** Every task of the list, checked and hidden ones included; deleted ones never. */
  listar(listId: string): Promise<TareaGoogle[]>;
  /** One task as Google has it now; null when it is gone. */
  leer(listId: string, taskId: string): Promise<TareaGoogle | null>;
  crear(listId: string, t: NuevaTarea): Promise<TareaGoogle>;
  /** null when the task is gone. */
  actualizar(listId: string, taskId: string, c: CambiosTarea): Promise<TareaGoogle | null>;
  /** A task already gone is no error. */
  borrar(listId: string, taskId: string): Promise<void>;
}

/** A calendar or a Tasks list by its name. */
export interface Nombrado {
  id: string;
  nombre: string;
}

/**
 * What "what's coming" reads (FORMATO-MANDO §6), never writes: other Tasks lists and calendars. The real one is on
 * the office's Google session (lecturaGoogle.ts); the simulated one reads the simulated account.
 */
export interface MandoLecturaCliente {
  /** Every calendar the account sees. */
  calendarios(): Promise<Nombrado[]>;
  /** The events of a calendar that touch [desde, hasta), in Google's shape (core/queViene.ts reads them). */
  eventos(calendarId: string, desde: Date, hasta: Date): Promise<unknown[]>;
  /** Every Tasks list. */
  listas(): Promise<Nombrado[]>;
  /** The pending tasks of a list. */
  pendientes(listId: string): Promise<TareaGoogle[]>;
}

/** The list (or the session) can't be reached; `estado` tells the panel what to say. */
export type EstadoFuente = 'ok' | 'sinLlaves' | 'sinSesion' | 'sinPermiso';

/** Where the list comes from: the client, and whether it can be used now. */
export interface MandoFuente {
  readonly cliente: MandoTasksClient;
  /** Other lists and calendars, for "what's coming"; none = it shows only the HQ list and the date jar. */
  readonly lectura?: MandoLecturaCliente;
  /** Simulated (never touches a Google account). */
  readonly simulado: boolean;
  estado(): EstadoFuente;
  /** When the current login happened (ISO), if the source knows it. */
  conectadoDesde?(): string | undefined;
  /** Login, logout or expiry; returns the unsubscribe. */
  onChange?(listener: () => void): () => void;
}
