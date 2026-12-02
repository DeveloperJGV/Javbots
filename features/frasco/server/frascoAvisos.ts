import type {
  FrascoAjustes,
  FrascoAviso,
  FrascoCita,
  FrascoCuenta,
  FrascoFecha,
  FrascoIdea,
} from '../../../core/src/messages.js';
import {
  CITA_LOOKAHEAD_DAYS,
  DETALLITOS,
  FECHA_PALABRAS,
  FRASCO_LLENO_MIN,
  FRASCO_MEDIO_MIN,
  MAX_AVISOS,
} from './constants.js';
import { fold } from './frascoData.js';

// Pure rules: no files, no Google, no clock of their own. Days are "YYYY-MM-DD" in the owner's time zone.

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const dayMs = (day: string): number => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

export const addDays = (day: string, n: number): string => fromMs(dayMs(day) + n * DAY_MS);
/** Whole days from `a` to `b` (positive when `b` is later). */
export const daysBetween = (a: string, b: string): number =>
  Math.round((dayMs(b) - dayMs(a)) / DAY_MS);
/** 0 Sunday … 6 Saturday. */
export const weekday = (day: string): number => new Date(dayMs(day)).getUTCDay();
/** The Monday of the week of `day` (weeks go Monday to Sunday). */
export const mondayOf = (day: string): string => addDays(day, -((weekday(day) + 6) % 7));

/** The day and the "HH:MM" of an instant in a time zone. */
export function zoned(ms: number, timeZone: string): { day: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

/** FNV-1a: a stable number for a text (the same week always picks the same day and the same gesture). */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// ── The jar ──

/** The ideas that can come out of the jar: current and a date. */
export const papelitos = (ideas: readonly FrascoIdea[]): FrascoIdea[] =>
  ideas.filter((i) => i.estado === 'vigente' && i.esCita === 'si');

export function nivelFrasco(ideas: readonly FrascoIdea[]): 'lleno' | 'medio' | 'vacio' {
  const n = papelitos(ideas).length;
  return n >= FRASCO_LLENO_MIN ? 'lleno' : n >= FRASCO_MEDIO_MIN ? 'medio' : 'vacio';
}

/** One idea at random from the jar, never `sinId`; null when there's none to draw. */
export function sacarPapelito(
  ideas: readonly FrascoIdea[],
  sinId: string | undefined,
  random: () => number,
): FrascoIdea | null {
  const pool = papelitos(ideas).filter((i) => i.id !== sinId);
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

// ── Important days ──

const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
const clampDay = (y: number, m: number, d: number): string =>
  `${y}-${pad(m)}-${pad(Math.min(d, daysInMonth(y, m)))}`;

/** The next time an important day comes (today included); null for a one-off already gone. */
export function proximaOcurrencia(
  fecha: Pick<FrascoFecha, 'fecha' | 'repite'>,
  hoy: string,
): string | null {
  const [, fm, fd] = fecha.fecha.split('-').map(Number);
  const [hy, hm] = hoy.split('-').map(Number);
  if (fecha.repite === 'anual') {
    // A 29 February is the 28th in the other years.
    const este = clampDay(hy, fm, fd);
    return este >= hoy ? este : clampDay(hy + 1, fm, fd);
  }
  if (fecha.repite === 'mensual') {
    const este = clampDay(hy, hm, fd);
    if (este >= hoy) return este;
    return hm === 12 ? clampDay(hy + 1, 1, fd) : clampDay(hy, hm + 1, fd);
  }
  return fecha.fecha >= hoy ? fecha.fecha : null;
}

/** An event title that looks like an important day (birthday, anniversary…). */
export function pareceFecha(titulo: string): boolean {
  const t = ` ${fold(titulo)} `;
  return FECHA_PALABRAS.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `));
}

// ── Countdowns ──

/** A date on the calendar with the date prefix (read from Google). */
export interface SalidaCalendario {
  titulo: string;
  fecha: string;
}

/** The next date: an approved one (or one in the calendar) from today on. */
export function proximaCita(
  citas: readonly FrascoCita[],
  salidas: readonly SalidaCalendario[],
  hoy: string,
): FrascoCuenta | undefined {
  const todas = [
    ...citas
      .filter((c) => c.estado === 'aprobada' && c.fecha && c.fecha >= hoy)
      .map((c) => ({ titulo: c.titulo, fecha: c.fecha as string })),
    ...salidas.filter((s) => s.fecha >= hoy),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const p = todas[0];
  return p ? { titulo: p.titulo, fecha: p.fecha, dias: daysBetween(hoy, p.fecha) } : undefined;
}

/** The next confirmed important day. */
export function proximaFecha(fechas: readonly FrascoFecha[], hoy: string): FrascoCuenta | undefined {
  let best: FrascoCuenta | undefined;
  for (const f of fechas) {
    if (!f.confirmada) continue;
    const occ = proximaOcurrencia(f, hoy);
    if (occ && (!best || occ < best.fecha))
      best = { titulo: f.que, fecha: occ, dias: daysBetween(hoy, occ) };
  }
  return best;
}

/** The day of the last date that really happened (done or rated), or null when there was none. */
export function ultimaCitaHecha(citas: readonly FrascoCita[]): string | null {
  let last: string | null = null;
  for (const c of citas) {
    if (c.estado !== 'hecha' && c.estado !== 'calificada') continue;
    const day = c.fecha ?? (c.pasos.hecha ? c.pasos.hecha.slice(0, 10) : null);
    if (day && (!last || day > last)) last = day;
  }
  return last;
}

// ── Notices ──

export interface AvisosInput {
  ajustes: FrascoAjustes;
  ideas: readonly FrascoIdea[];
  citas: readonly FrascoCita[];
  fechas: readonly FrascoFecha[];
  /** Notices already there (by id, nothing is made twice). */
  avisos: readonly FrascoAviso[];
  hoy: string;
  /** ISO of now ("cuando" of the new notices). */
  ahora: string;
  /** Dates with the prefix in the shared calendar (the ones read; empty when it couldn't be read). */
  salidas: readonly SalidaCalendario[];
  random: () => number;
}

const fmtDia = (day: string): string => {
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const [, m, d] = day.split('-').map(Number);
  return `${d} de ${meses[m - 1]}`;
};

/** Is a date already planned for the next days (in the calendar, or approved here)? */
export function hayCitaPronto(
  citas: readonly FrascoCita[],
  salidas: readonly SalidaCalendario[],
  hoy: string,
): boolean {
  const hasta = addDays(hoy, CITA_LOOKAHEAD_DAYS);
  const dentro = (f: string | null | undefined) => !!f && f >= hoy && f <= hasta;
  return (
    salidas.some((s) => dentro(s.fecha)) ||
    citas.some((c) => c.estado === 'aprobada' && dentro(c.fecha))
  );
}

/** The day of the week the weekly gesture falls on: stable for the week (a hash of its Monday). */
export const diaDetallito = (hoy: string): string => {
  const lunes = mondayOf(hoy);
  return addDays(lunes, hash(`detallito:${lunes}`) % 7);
};

/**
 * Today's new notices (never one whose id is already there). Ids are type + day, so working them out again the same
 * day makes nothing new.
 */
export function calcularAvisos(input: AvisosInput): FrascoAviso[] {
  const { ajustes, hoy, ahora } = input;
  const ya = new Set(input.avisos.map((a) => a.id));
  const out: FrascoAviso[] = [];
  const add = (a: Omit<FrascoAviso, 'cuando' | 'visto'>) => {
    if (ya.has(a.id)) return;
    ya.add(a.id);
    out.push({ ideaId: null, fechaId: null, ...a, cuando: ahora, visto: null });
  };

  // Time for a date: on the date day, enough days after the last one, and nothing planned.
  if (weekday(hoy) === ajustes.diaCita) {
    const ultima = ultimaCitaHecha(input.citas);
    const toca = !ultima || daysBetween(ultima, hoy) >= ajustes.diasEntreCitas;
    if (toca && !hayCitaPronto(input.citas, input.salidas, hoy)) {
      const p = sacarPapelito(input.ideas, undefined, input.random);
      add({
        id: `cita-${hoy}`,
        tipo: 'cita',
        texto: p
          ? `Toca cita y no hay ${ajustes.prefijoCita} esta semana. ¿Qué tal el papelito «${p.titulo}»?`
          : `Toca cita y no hay ${ajustes.prefijoCita} esta semana. El frasco está vacío: ¿le agregan una idea?`,
        ideaId: p?.id ?? null,
      });
    }
  }

  // One small gesture a week, on a day of its own (or the first day after it the office was open, same week).
  const dia = diaDetallito(hoy);
  if (hoy >= dia) {
    add({
      id: `detallito-${dia}`,
      tipo: 'detallito',
      texto: DETALLITOS[hash(`gesto:${dia}`) % DETALLITOS.length],
    });
  }

  // Important days coming up.
  for (const f of input.fechas) {
    if (!f.confirmada) continue;
    const occ = proximaOcurrencia(f, hoy);
    if (!occ) continue;
    const n = daysBetween(hoy, occ);
    if (!ajustes.diasAntesFecha.includes(n)) continue;
    const cuando = n === 0 ? 'Hoy es' : n === 1 ? 'Mañana es' : `En ${n} días es`;
    add({
      id: `fecha-${f.id}-${hoy}`,
      tipo: 'fecha',
      texto: `${cuando} «${f.que}» (${fmtDia(occ)}).`,
      fechaId: f.id,
    });
  }

  // Mondays: how the jar is doing.
  if (weekday(hoy) === 1) {
    const vigentes = input.ideas.filter((i) => i.estado === 'vigente');
    const n = vigentes.filter((i) => i.esCita === 'si').length;
    const m = vigentes.filter((i) => i.esCita === 'revisar').length;
    add({
      id: `resumen-${hoy}`,
      tipo: 'resumen',
      texto: `El frasco tiene ${n} ${n === 1 ? 'idea vigente' : 'ideas vigentes'}, ${m} por revisar.`,
    });
  }
  return out;
}

/** New notices at the end; only the newest MAX_AVISOS stay. */
export function juntarAvisos<T extends FrascoAviso>(viejos: readonly T[], nuevos: readonly T[]): T[] {
  const ids = new Set(viejos.map((a) => a.id));
  return [...viejos, ...nuevos.filter((a) => !ids.has(a.id))].slice(-MAX_AVISOS);
}

/** The jar glows while a date notice is unseen. */
export const brilla = (avisos: readonly FrascoAviso[]): boolean =>
  avisos.some((a) => a.tipo === 'cita' && !a.visto);

/** It's time to work out today's notices: past the hour, and not done yet today. */
export function tocaCalcular(
  ahoraMs: number,
  ajustes: Pick<FrascoAjustes, 'horaAvisos' | 'zonaHoraria'>,
  ultimoDia: string | null,
): boolean {
  const { day, time } = zoned(ahoraMs, ajustes.zonaHoraria);
  return day !== ultimoDia && time >= ajustes.horaAvisos;
}
