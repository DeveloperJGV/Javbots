import { GOOGLE_TASKS_SCOPE } from '../../google/server/constants.js';
import type { GoogleApi } from '../../google/server/googleAccount.js';
import { GoogleApiError } from '../../google/server/googleAccount.js';
import type { GoogleSession } from '../../google/server/googleFeature.js';
import type { TareaGoogle } from '../core/tareas.js';
import { MANDO_MAX_PAGES, TASKS_API } from './constants.js';
import { createMandoLecturaGoogle } from './lecturaGoogle.js';
import type { CambiosTarea, MandoFuente, MandoTasksClient } from './tasksCliente.js';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const items = (raw: unknown): Raw[] =>
  Array.isArray(obj(raw).items) ? (obj(raw).items as unknown[]).map(obj) : [];
const enc = encodeURIComponent;

/** Gone from Google (deleted elsewhere). */
const isGone = (err: unknown): boolean =>
  err instanceof GoogleApiError && (err.status === 404 || err.status === 410);

/** Tasks keep only the day; midnight UTC is how Google writes it. */
export const dueDeGoogle = (dia: string): string => `${dia}T00:00:00.000Z`;

export function leerTareaGoogle(t: Raw): TareaGoogle {
  return {
    id: str(t.id),
    title: str(t.title),
    notes: str(t.notes),
    ...(str(t.due) ? { due: str(t.due).slice(0, 10) } : {}),
    status: t.status === 'completed' ? 'completed' : 'needsAction',
    ...(str(t.completed) ? { completed: str(t.completed) } : {}),
    updated: str(t.updated),
  };
}

function cuerpo(c: CambiosTarea): Raw {
  const b: Raw = {};
  if (c.title !== undefined) b.title = c.title;
  if (c.notes !== undefined) b.notes = c.notes;
  if (c.due !== undefined) b.due = c.due === null ? null : dueDeGoogle(c.due);
  if (c.status !== undefined) {
    b.status = c.status;
    if (c.status === 'needsAction') b.completed = null;
  }
  return b;
}

/** The HQ list on Google Tasks, through the office's Google session (features/google). */
export function createMandoTasksGoogle(api: GoogleApi): MandoTasksClient {
  const tareas = (listId: string) => `${TASKS_API}/lists/${enc(listId)}/tasks`;

  return {
    async buscarOCrearLista(nombre, idConocido) {
      const listas: Raw[] = [];
      let page = '';
      for (let i = 0; i < MANDO_MAX_PAGES; i++) {
        const q = new URLSearchParams({ maxResults: '100', ...(page ? { pageToken: page } : {}) });
        const raw = await api(`${TASKS_API}/users/@me/lists?${q.toString()}`);
        listas.push(...items(raw));
        page = str(obj(raw).nextPageToken);
        if (!page) break;
      }
      const mismas = listas.filter((l) => str(l.title) === nombre);
      // Two lists with the name: the oldest stands; Google hands lists out in the order they were made.
      const hallada = mismas.find((l) => str(l.id) === idConocido) ?? mismas[0];
      if (hallada) return { id: str(hallada.id), creada: false };
      const hecha = await api(`${TASKS_API}/users/@me/lists`, {
        method: 'POST',
        body: { title: nombre },
      });
      return { id: str(hecha.id), creada: true };
    },

    async listar(listId) {
      const out: TareaGoogle[] = [];
      let page = '';
      for (let i = 0; i < MANDO_MAX_PAGES; i++) {
        const q = new URLSearchParams({
          showCompleted: 'true',
          showHidden: 'true',
          maxResults: '100',
          ...(page ? { pageToken: page } : {}),
        });
        const raw = await api(`${tareas(listId)}?${q.toString()}`);
        for (const t of items(raw)) {
          if (!str(t.id) || t.deleted === true) continue;
          out.push(leerTareaGoogle(t));
        }
        page = str(obj(raw).nextPageToken);
        if (!page) break;
      }
      return out;
    },

    async leer(listId, taskId) {
      try {
        const t = await api(`${tareas(listId)}/${enc(taskId)}`);
        return t.deleted === true ? null : leerTareaGoogle(t);
      } catch (err) {
        if (isGone(err)) return null;
        throw err;
      }
    },

    async crear(listId, n) {
      const t = await api(tareas(listId), {
        method: 'POST',
        body: cuerpo({ title: n.title, notes: n.notes, ...(n.due ? { due: n.due } : {}) }),
      });
      return leerTareaGoogle(t);
    },

    async actualizar(listId, taskId, c) {
      try {
        const t = await api(`${tareas(listId)}/${enc(taskId)}`, {
          method: 'PATCH',
          body: cuerpo(c),
        });
        return leerTareaGoogle(t);
      } catch (err) {
        if (isGone(err)) return null;
        throw err;
      }
    },

    async borrar(listId, taskId) {
      try {
        await api(`${tareas(listId)}/${enc(taskId)}`, { method: 'DELETE' });
      } catch (err) {
        if (!isGone(err)) throw err;
      }
    },
  };
}

/** The real source: the office's Google session, usable when it has keys, a login and the Tasks permission. */
export function fuenteGoogle(google: GoogleSession): MandoFuente {
  return {
    cliente: createMandoTasksGoogle((url, init) => google.api(url, init)),
    lectura: createMandoLecturaGoogle((url, init) => google.api(url, init)),
    simulado: false,
    estado() {
      if (!google.configured) return 'sinLlaves';
      if (!google.connected) return 'sinSesion';
      if (!google.hasScope(GOOGLE_TASKS_SCOPE)) return 'sinPermiso';
      return 'ok';
    },
    conectadoDesde: () => google.connectedAt,
    onChange: (listener) => google.onChange(listener),
  };
}
