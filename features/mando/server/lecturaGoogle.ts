import type { GoogleApi } from '../../google/server/googleAccount.js';
import { CALENDAR_API, MANDO_MAX_EVENT_PAGES, MANDO_MAX_PAGES, TASKS_API } from './constants.js';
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

    async eventos(calendarId, desde, hasta) {
      return paginas(
        api,
        `${CALENDAR_API}/calendars/${enc(calendarId)}/events`,
        {
          timeMin: desde.toISOString(),
          timeMax: hasta.toISOString(),
          singleEvents: 'true',
          orderBy: 'startTime',
          maxResults: '250',
        },
        MANDO_MAX_EVENT_PAGES,
      );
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
        { showCompleted: 'false', maxResults: '100' },
        MANDO_MAX_PAGES,
      );
      return raw.filter((t) => str(t.id) && t.deleted !== true).map(leerTareaGoogle);
    },
  };
}
