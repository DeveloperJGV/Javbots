import type { GoogleApi } from '../../google/server/googleAccount.js';
import { CALENDAR_API, MAX_EVENT_PAGES, OWNER_MARK_KEY, SALIDA_EVENT_MINUTES } from './constants.js';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const items = (raw: unknown): Raw[] =>
  Array.isArray(obj(raw).items) ? (obj(raw).items as unknown[]).map(obj) : [];

/** No calendar by that name (or not one the owner may write to, when writing). */
export class CalendarNotFound extends Error {}

/** One event, as the jar needs it. */
export interface FrascoEvento {
  id: string;
  /** The repeating event's id for an instance of one (a birthday every year is one important day). */
  serieId: string | null;
  titulo: string;
  /** YYYY-MM-DD (the start's day, as Google wrote it). */
  fecha: string;
}

export interface NuevaSalida {
  citaId: string;
  titulo: string;
  fecha: string;
  hora: string | null;
  zonaHoraria: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM-DD" + "HH:MM" + minutes → "YYYY-MM-DDTHH:MM:00" (wall time, rolls over midnight). */
function wallTime(day: string, time: string, plus = 0): string {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, hh, mm + plus));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:00`;
}
const nextDay = (day: string): string => wallTime(day, '00:00', 24 * 60).slice(0, 10);

/** The event of an approved date: all day without a time, two hours with one. Marked as the office's. */
export function salidaBody(s: NuevaSalida): Raw {
  const mark = { extendedProperties: { private: { [OWNER_MARK_KEY]: s.citaId } } };
  if (!s.hora)
    return { summary: s.titulo, start: { date: s.fecha }, end: { date: nextDay(s.fecha) }, ...mark };
  return {
    summary: s.titulo,
    start: { dateTime: wallTime(s.fecha, s.hora), timeZone: s.zonaHoraria },
    end: { dateTime: wallTime(s.fecha, s.hora, SALIDA_EVENT_MINUTES), timeZone: s.zonaHoraria },
    ...mark,
  };
}

function parseEvent(e: Raw): FrascoEvento | null {
  if (e.status === 'cancelled') return null;
  const start = obj(e.start);
  const fecha = (str(start.date) || str(start.dateTime)).slice(0, 10);
  if (!str(e.id) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  return {
    id: str(e.id),
    serieId: str(e.recurringEventId) || null,
    titulo: str(e.summary).trim(),
    fecha,
  };
}

/** The calendars the jar uses, through the shared Google session (features/google). Never creates a calendar. */
export function createFrascoGoogle(api: GoogleApi) {
  /** A calendar by name (any case) or id; "primary" is the owner's main one. */
  async function findCalendar(name: string, writable = false): Promise<string> {
    if (name === 'primary') return 'primary';
    const all = items(await api(`${CALENDAR_API}/users/me/calendarList?maxResults=250`));
    const want = name.toLowerCase();
    const found = all.find(
      (c) =>
        c.id === name ||
        str(c.summaryOverride).toLowerCase() === want ||
        str(c.summary).toLowerCase() === want,
    );
    const role = str(found?.accessRole);
    // Doubles (and old answers) may leave the role out: only a stated read-only role is refused.
    if (!found || (writable && role && role !== 'owner' && role !== 'writer'))
      throw new CalendarNotFound(name);
    return str(found.id);
  }

  async function listEvents(
    calendarId: string,
    from: Date,
    to: Date,
    extra: Record<string, string> = {},
  ): Promise<FrascoEvento[]> {
    const out: FrascoEvento[] = [];
    let pageToken = '';
    for (let page = 0; page < MAX_EVENT_PAGES; page++) {
      const q = new URLSearchParams({
        timeMin: from.toISOString(),
        timeMax: to.toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '250',
        ...extra,
        ...(pageToken ? { pageToken } : {}),
      });
      const raw = await api(
        `${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events?${q.toString()}`,
      );
      for (const e of items(raw)) {
        const ev = parseEvent(e);
        if (ev) out.push(ev);
      }
      pageToken = str(raw.nextPageToken);
      if (!pageToken) break;
    }
    return out;
  }

  return {
    findCalendar,
    listEvents,

    /** Creates a date's event, or finds the one a previous try already made (by the office's mark). Its id. */
    async createSalida(calendarId: string, s: NuevaSalida, from: Date, to: Date): Promise<string> {
      const ya = await listEvents(calendarId, from, to, {
        privateExtendedProperty: `${OWNER_MARK_KEY}=${s.citaId}`,
      });
      if (ya[0]) return ya[0].id;
      const made = await api(`${CALENDAR_API}/calendars/${encodeURIComponent(calendarId)}/events`, {
        method: 'POST',
        body: salidaBody(s),
      });
      const id = str(made.id);
      if (!id) throw new Error('Google no regresó el id del evento');
      return id;
    },
  };
}

export type FrascoGoogleApi = ReturnType<typeof createFrascoGoogle>;
