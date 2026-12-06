/**
 * "What's coming" of the HQ (FORMATO-MANDO v1 §6): one timeline, read only, of the next days. Pure: it gets what was
 * read and gives back the rows the page may see. Anything of the date jar is cut here to "something" and when.
 */
import type { MandoOrigen, MandoRenglon } from '../../../core/src/messages.js';
import { diaDe, sumarDias } from './repeticion.js';
import type { TareaGoogle, TareaMando } from './tareas.js';

/** The private property the date jar puts on the events it makes (features/frasco/server/constants.ts). */
export const MARCA_FRASCO = 'javbotsFrasco';
/** The only words a row of the date jar says. */
export const TITULO_DISCRETO = 'Hay algo';
/** A title Google left empty. */
export const SIN_TITULO = '(sin título)';

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const pad = (n: number): string => String(n).padStart(2, '0');
const horaDe = (d: Date): string => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** A calendar event, read: only what the timeline needs (never its notes or place). */
export interface EventoCal {
  id: string;
  titulo: string;
  /** Local day it starts, and its hour unless it is a whole-day event. */
  dia: string;
  hora?: string;
  /** Local day and hour it ends (whole-day events: the last day they cover). */
  diaFin: string;
  horaFin?: string;
  /** Made by the date jar (its private property): shown only as "something" and when. */
  frasco: boolean;
}

/** A Google Calendar event (API shape) as the timeline reads it; null for a cancelled or unreadable one. */
export function leerEvento(raw: unknown): EventoCal | null {
  const e = obj(raw);
  if (e.status === 'cancelled' || !str(e.id)) return null;
  const privado = obj(obj(e.extendedProperties).private);
  const frasco = Object.prototype.hasOwnProperty.call(privado, MARCA_FRASCO);
  const ini = obj(e.start);
  const fin = obj(e.end);
  const base = { id: str(e.id), titulo: str(e.summary).trim() || SIN_TITULO, frasco };
  if (str(ini.dateTime)) {
    const a = new Date(str(ini.dateTime));
    if (Number.isNaN(a.getTime())) return null;
    const bRaw = new Date(str(fin.dateTime));
    const b = Number.isNaN(bRaw.getTime()) ? a : bRaw;
    return { ...base, dia: diaDe(a), hora: horaDe(a), diaFin: diaDe(b), horaFin: horaDe(b) };
  }
  const dia = str(ini.date).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  // Google's end of a whole-day event is the day after it
  const finEx = str(fin.date).slice(0, 10);
  const diaFin = /^\d{4}-\d{2}-\d{2}$/.test(finEx) && finEx > dia ? sumarDias(finEx, -1) : dia;
  return { ...base, dia, diaFin };
}

/** A notice of the date jar (frasco.json `avisos`): only when it is, and whether it was seen. */
export interface AvisoFrasco {
  cuando: string;
  visto?: string | null;
  /** Its text: read only while the HQ lock is open for someone (never otherwise). */
  texto?: string;
}

/** Everything read, by source. */
export interface Lecturas {
  hoy: string;
  /** Days shown, today included. */
  dias: number;
  /** Index 0 is always the HQ list ("mando"); the date jar's origin is passed in `frasco`. */
  origenes: MandoOrigen[];
  /** Index of the date jar's origin in `origenes`. */
  frasco: number;
  eventos: { origen: number; evento: EventoCal }[];
  tareas: { origen: number; tarea: TareaGoogle }[];
  /** The HQ list as last read (origin 0). */
  mando: readonly TareaMando[];
  avisos: readonly AvisoFrasco[];
  /** The pharmacy room's notices (features/farmacia), under its own origin; absent when the room isn't read. */
  farmacia?: { origen: number; avisos: readonly AvisoFarmaciaHQ[] };
}

/** A notice of the pharmacy room (features/farmacia): an intake, or a medicine running out or expiring. */
export interface AvisoFarmaciaHQ {
  clave: string;
  dia: string;
  hora?: string;
  titulo: string;
}

/** The last day shown. */
export const ultimoDia = (hoy: string, dias: number): string =>
  sumarDias(hoy, Math.max(1, dias) - 1);

/**
 * The rows of the timeline: inside the window (today and the next days), sorted by day, whole-day rows first, then
 * by hour. A row of the date jar carries only its day and hour: its title is "Hay algo" and nothing else of it is
 * kept. With `revelar` (the HQ lock open for someone), each discreet row's full text goes into that map by its key,
 * never into the row. A whole-day event that started before today shows today, while it lasts.
 */
export function armarRenglones(l: Lecturas, revelar?: Map<string, string>): MandoRenglon[] {
  const fin = ultimoDia(l.hoy, l.dias);
  const dentro = (dia: string) => dia >= l.hoy && dia <= fin;
  const out: MandoRenglon[] = [];
  let discretos = 0;
  const discreto = (dia: string, hora: string | undefined, texto?: string): MandoRenglon => {
    const clave = `frasco:${discretos++}`;
    // Only when the HQ lock is open: the full text, apart from the row (the row itself stays discreet)
    if (revelar && texto?.trim()) revelar.set(clave, texto.trim());
    return {
      clave,
      dia,
      ...(hora ? { hora } : {}),
      titulo: TITULO_DISCRETO,
      origen: l.frasco,
      discreto: true,
    };
  };

  for (const { origen, evento: e } of l.eventos) {
    let dia = e.dia;
    let hora = e.hora;
    // Still going (a trip, a whole-day event of several days): shown today, without an hour
    if (dia < l.hoy && e.diaFin >= l.hoy) {
      dia = l.hoy;
      hora = undefined;
    }
    if (!dentro(dia)) continue;
    if (e.frasco) {
      out.push(discreto(dia, hora, e.titulo));
      continue;
    }
    out.push({
      clave: `c${origen}:${e.id}`,
      dia,
      ...(hora ? { hora } : {}),
      ...(hora && e.horaFin && e.diaFin === dia && e.horaFin !== hora
        ? { horaFin: e.horaFin }
        : {}),
      titulo: e.titulo,
      origen,
    });
  }

  for (const { origen, tarea: t } of l.tareas) {
    if (t.status === 'completed' || !t.due || !dentro(t.due)) continue;
    out.push({
      clave: `l${origen}:${t.id}`,
      dia: t.due,
      titulo: t.title.trim() || SIN_TITULO,
      origen,
    });
  }

  for (const t of l.mando) {
    if (t.hecha || !t.due || !dentro(t.due)) continue;
    out.push({
      clave: `m:${t.taskId}`,
      dia: t.due,
      ...(t.marca?.h ? { hora: t.marca.h } : {}),
      titulo: t.titulo.trim() || SIN_TITULO,
      origen: 0,
    });
  }

  // A notice not seen yet: on its day, or today if it came before
  for (const a of l.avisos) {
    if (a.visto) continue;
    const d = new Date(a.cuando);
    if (Number.isNaN(d.getTime())) continue;
    const dia = diaDe(d);
    if (dia > fin) continue;
    out.push(dia < l.hoy ? discreto(l.hoy, undefined, a.texto) : discreto(dia, horaDe(d), a.texto));
  }

  // The pharmacy's notices: on their day, or today if it came before
  for (const a of l.farmacia?.avisos ?? []) {
    const dia = a.dia < l.hoy ? l.hoy : a.dia;
    if (!dentro(dia)) continue;
    out.push({
      clave: `f:${a.clave}`,
      dia,
      ...(a.hora && dia === a.dia ? { hora: a.hora } : {}),
      titulo: a.titulo,
      origen: l.farmacia?.origen ?? 0,
    });
  }

  return out.sort(
    (a, b) =>
      a.dia.localeCompare(b.dia) ||
      Number(!!a.hora) - Number(!!b.hora) ||
      (a.hora ?? '').localeCompare(b.hora ?? '') ||
      a.origen - b.origen ||
      a.titulo.localeCompare(b.titulo, 'es'),
  );
}
