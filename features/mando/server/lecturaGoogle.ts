import type { GoogleApi } from '../../google/server/googleAccount.js';
import {
  CALENDAR_API,
  MANDO_EVENT_STRETCH_DAYS,
  MANDO_MAX_EVENT_PAGES,
  MANDO_MAX_PAGES,
  TASKS_API,
} from './constants.js';
import type { MandoLecturaCliente, Nombrado } from './tasksCliente.js';
import { leerTareaGoogle } from './tasksGoogle.js';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const items = (raw: unknown): Raw[] =>
  Array.isArray(obj(raw).items) ? (obj(raw).items as unknown[]).map(obj) : [];
const enc = encodeURIComponent;

/** Every page of a listing, up to `max` pages. */
async function paginas(
  api: GoogleApi,
  url: string,
  params: Record<string, string>,
  max: number,
): Promise<Raw[]> {
  const out: Raw[] = [];
  let page = '';
  for (let i = 0; i < max; i++) {
    const q = new URLSearchParams({ ...params, ...(page ? { pageToken: page } : {}) });
    const raw = await api(`${url}?${q.toString()}`);
    out.push(...items(raw));
    page = str(obj(raw).nextPageToken);
    if (!page) break;
  }
  return out;
}

/** "What's coming" on Google, through the office's Google session: only GET calls. */
export function createMandoLecturaGoogle(api: GoogleApi): MandoLecturaCliente {
  return {
    async calendarios() {
      const raw = await paginas(
        api,
        `${CALENDAR_API}/users/me/calendarList`,
        { maxResults: '250' },
        MANDO_MAX_PAGES,
      );
      return raw
        .filter((c) => str(c.id))
        .map((c): Nombrado => ({
          id: str(c.id),
          nombre: str(c.summaryOverride) || str(c.summary),
        }));
    },

    // In stretches from `desde` (the first one is the agenda's own read, so the two share it), with the same
    // parameters in the same order as the agenda; an event that spans two stretches comes once.
    async eventos(calendarId, desde, hasta) {
      const out: Raw[] = [];
      const vistos = new Set<string>();
      for (let ini = desde; ini < hasta;) {
        const fin = new Date(
          ini.getFullYear(),
          ini.getMonth(),
          ini.getDate() + MANDO_EVENT_STRETCH_DAYS,
        );
        const tramo = await paginas(
          api,
          `${CALENDAR_API}/calendars/${enc(calendarId)}/events`,
          {
            timeMin: ini.toISOString(),
            timeMax: (fin < hasta ? fin : hasta).toISOString(),
            singleEvents: 'true',
            orderBy: 'startTime',
            maxResults: '250',
          },
          MANDO_MAX_EVENT_PAGES,
        );
        for (const e of tramo) {
          const id = str(e.id);
          if (id && vistos.has(id)) continue;
          if (id) vistos.add(id);
          out.push(e);
        }
        ini = fin;
      }
      return out;
    },

    async listas() {
      const raw = await paginas(
        api,
        `${TASKS_API}/users/@me/lists`,
        { maxResults: '100' },
        MANDO_MAX_PAGES,
      );
      return raw.filter((l) => str(l.id)).map((l) => ({ id: str(l.id), nombre: str(l.title) }));
    },

    async pendientes(listId) {
      const raw = await paginas(
        api,
        `${TASKS_API}/lists/${enc(listId)}/tasks`,
        // The agenda's parameters, in its order: the first page is the same read
        { showCompleted: 'false', showHidden: 'false', maxResults: '100' },
        MANDO_MAX_PAGES,
      );
      return raw.filter((t) => str(t.id) && t.deleted !== true).map(leerTareaGoogle);
    },
  };
}
