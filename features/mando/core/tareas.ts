/** Tasks of the "Mando" list as the office sees them: reading Google's, duplicates, conflicts and order. Pure. */
import { claveDe, leerNotas, type MandoMarca } from './marca.js';

/** A Google task, as the clients hand it over (`due` already cut to its day). */
export interface TareaGoogle {
  id: string;
  title: string;
  notes: string;
  /** YYYY-MM-DD; Tasks keeps no hour. */
  due?: string;
  status: 'needsAction' | 'completed';
  /** ISO, when it was checked. */
  completed?: string;
  /** ISO, Google's last change. */
  updated: string;
}

/** A Google task read: its mark split from the owner's text. */
export interface TareaMando {
  taskId: string;
  titulo: string;
  /** The owner's text (notes without the mark). */
  texto: string;
  due?: string;
  hecha: boolean;
  completada?: string;
  updated: string;
  marca?: MandoMarca;
  /** A mark line of another version: kept, and the task is never adopted. */
  ajena?: string;
}

export function leerTarea(t: TareaGoogle): TareaMando {
  const notas = leerNotas(t.notes);
  return {
    taskId: t.id,
    titulo: t.title,
    texto: notas.texto,
    ...(t.due ? { due: t.due } : {}),
    hecha: t.status === 'completed',
    ...(t.completed ? { completada: t.completed } : {}),
    updated: t.updated,
    ...(notas.marca ? { marca: notas.marca } : {}),
    ...(notas.ajena ? { ajena: notas.ajena } : {}),
  };
}

/** A task written by hand (no mark, nor one of another version): it gets `o=suelta n=1` when first seen. */
export const sinMarca = (t: TareaMando): boolean => !t.marca && !t.ajena;

/** Two Google ids in the contract's order (plain alphabetical, by character code). */
const menor = (a: string, b: string): boolean => a < b;

/**
 * Repeated marks (app and office both made the same round): the task with the smallest `taskId` stays, the others
 * are deleted. Both sides apply the same rule, so they agree. Returns the ids to delete.
 */
export function duplicadosABorrar(tareas: readonly TareaMando[]): string[] {
  const queda = new Map<string, string>();
  for (const t of tareas) {
    if (!t.marca) continue;
    const k = claveDe(t.marca);
    const actual = queda.get(k);
    if (actual === undefined || menor(t.taskId, actual)) queda.set(k, t.taskId);
  }
  return tareas
    .filter((t) => t.marca && queda.get(claveDe(t.marca)) !== t.taskId)
    .map((t) => t.taskId);
}

/** What the owner can change on a task (the mark's id, n and o never change). */
export interface CamposTarea {
  titulo: string;
  texto: string;
  due: string | null;
  h: string | null;
  r: string | null;
  hecha: boolean;
}

export const CAMPOS: readonly (keyof CamposTarea)[] = ['titulo', 'texto', 'due', 'h', 'r', 'hecha'];

export const camposDe = (t: TareaMando): CamposTarea => ({
  titulo: t.titulo,
  texto: t.texto,
  due: t.due ?? null,
  h: t.marca?.h ?? null,
  r: t.marca?.r ?? null,
  hecha: t.hecha,
});

/**
 * Google wins (§5): a field changed there since `base` keeps Google's value, and the local change to it is dropped
 * (listed in `descartados`, so the panel can say so). The local change of any other field stays.
 */
export function fusionar(
  base: CamposTarea,
  remoto: CamposTarea,
  local: CamposTarea,
): { resultado: CamposTarea; descartados: (keyof CamposTarea)[] } {
  const resultado = { ...remoto };
  const descartados: (keyof CamposTarea)[] = [];
  for (const k of CAMPOS) {
    const cambioAlla = remoto[k] !== base[k];
    const cambioAqui = local[k] !== base[k];
    if (cambioAlla) {
      if (cambioAqui && local[k] !== remoto[k]) descartados.push(k);
    } else if (cambioAqui) {
      (resultado as Record<string, unknown>)[k] = local[k];
    }
  }
  return { resultado, descartados };
}

/** Google's `updated` is newer than the one the change was made from. */
export const esMasNuevo = (remoto: string, visto: string): boolean => {
  const a = Date.parse(remoto);
  const b = Date.parse(visto);
  return Number.isFinite(a) && Number.isFinite(b) ? a > b : remoto !== visto;
};

export interface Grupos<T> {
  vencidas: T[];
  hoy: T[];
  despues: T[];
  sinFecha: T[];
  hechas: T[];
}

interface Ordenable {
  titulo: string;
  due?: string;
  h?: string;
  hecha: boolean;
  completada?: string;
}

const porFecha = (a: Ordenable, b: Ordenable): number =>
  (a.due ?? '').localeCompare(b.due ?? '') ||
  (a.h ?? '99:99').localeCompare(b.h ?? '99:99') ||
  a.titulo.localeCompare(b.titulo, 'es');

/**
 * The list's order: pending by date (overdue, today, later, undated), each by day, hour and title; then the done
 * ones, the most recently checked first.
 */
export function agrupar<T extends Ordenable>(tareas: readonly T[], hoy: string): Grupos<T> {
  const g: Grupos<T> = { vencidas: [], hoy: [], despues: [], sinFecha: [], hechas: [] };
  for (const t of tareas) {
    if (t.hecha) g.hechas.push(t);
    else if (!t.due) g.sinFecha.push(t);
    else if (t.due < hoy) g.vencidas.push(t);
    else if (t.due === hoy) g.hoy.push(t);
    else g.despues.push(t);
  }
  g.vencidas.sort(porFecha);
  g.hoy.sort(porFecha);
  g.despues.sort(porFecha);
  g.sinFecha.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
  g.hechas.sort((a, b) => (b.completada ?? '').localeCompare(a.completada ?? ''));
  return g;
}
