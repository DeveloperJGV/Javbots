/**
 * The medicine cabinet's arithmetic (features/farmacia), the same the PharmaVibe app does: which days a reminder
 * rings, how long the stock lasts, the expiry state, and how amounts read. Pure: no files, no network, no clock (the
 * moment comes in). Shared by the server and the page.
 */

/** `repeatUnit` of the app's contract. */
export type UnidadRepeticion = 'DAYS' | 'WEEKS' | 'MONTHS';

/** What decides the days a medicine's reminders ring. */
export interface Repeticion {
  repeatEvery?: number | null;
  repeatUnit?: string | null;
  /** YYYY-MM-DD, or null: the day it was registered. */
  repeatStart?: string | null;
  createdAt?: number | null;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Local day of a moment, YYYY-MM-DD. */
export function diaDe(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local hour of a moment, HH:mm. */
export function horaDe(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local midnight of a moment. */
export function inicioDelDia(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

const DIA_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
export const esDia = (v: unknown): v is string => typeof v === 'string' && DIA_RE.test(v);
export const esHora = (v: unknown): v is string =>
  typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Day number (UTC calendar arithmetic, so a DST change never shifts it). */
function numeroDeDia(dia: string): number {
  const [y, m, d] = dia.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Days from `a` to `b` (negative when b is earlier). */
export const diasEntre = (a: string, b: string): number => numeroDeDia(b) - numeroDeDia(a);

/** The day `n` days after `dia`. */
export function sumarDias(dia: string, n: number): string {
  const d = new Date((numeroDeDia(dia) + n) * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const diasDelMes = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** The last day of a month (1-12), YYYY-MM-DD. */
export const ultimoDiaDelMes = (y: number, m: number): string =>
  `${y}-${pad(m)}-${pad(diasDelMes(y, m))}`;

/** The first day the reminders ring: repeatStart, or the day it was registered; null if neither can be read. */
export function primerDia(r: Repeticion): string | null {
  if (esDia(r.repeatStart)) return r.repeatStart;
  if (typeof r.createdAt === 'number' && Number.isFinite(r.createdAt)) return diaDe(r.createdAt);
  return null;
}

/**
 * Whether the reminders ring on `dia`. Every 1 DAYS = every day. Otherwise from the first day, every `repeatEvery`
 * days, weeks or months; a monthly one on a day the month doesn't have (the 31st) rings on its last day.
 */
export function tocaEl(r: Repeticion, dia: string): boolean {
  const cada =
    typeof r.repeatEvery === 'number' && r.repeatEvery >= 1 ? Math.floor(r.repeatEvery) : 1;
  const unidad = r.repeatUnit === 'WEEKS' || r.repeatUnit === 'MONTHS' ? r.repeatUnit : 'DAYS';
  const inicio = primerDia(r);
  if (cada === 1 && unidad === 'DAYS') return inicio === null || dia >= inicio;
  if (inicio === null || dia < inicio) return false;
  if (unidad === 'DAYS') return diasEntre(inicio, dia) % cada === 0;
  if (unidad === 'WEEKS') return diasEntre(inicio, dia) % (7 * cada) === 0;
  const [sy, sm, sd] = inicio.split('-').map(Number);
  const [y, m, d] = dia.split('-').map(Number);
  const meses = y * 12 + m - (sy * 12 + sm);
  if (meses % cada !== 0) return false;
  return d === Math.min(sd, diasDelMes(y, m));
}

/** The next day (from `desde`, included) the reminders ring, within `tope` days; null if none. */
export function proximoDia(r: Repeticion, desde: string, tope = 400): string | null {
  for (let i = 0; i <= tope; i++) {
    const dia = sumarDias(desde, i);
    if (tocaEl(r, dia)) return dia;
  }
  return null;
}

/** Whether the reminders are every day (nothing to say about them). */
export const esDiario = (r: Repeticion): boolean =>
  (r.repeatEvery ?? 1) === 1 && (r.repeatUnit ?? 'DAYS') === 'DAYS';

// ── Expiry ──────────────────────────────────────────────────────────────────

export type EstadoCaducidad = 'vigente' | 'pronto' | 'caducado';

/** Days before the end of the expiry month that count as "expires soon" (the app's rule since 5-dic). */
export const DIAS_CADUCA_PRONTO = 90;

/** Expired if its month is before this month; "soon" within the last 90 days before the end of its month; valid if
 *  later (like the app). */
export function estadoCaducidad(anio: number, mes: number, ahora: number): EstadoCaducidad {
  const d = new Date(ahora);
  const este = d.getFullYear() * 12 + d.getMonth();
  const suyo = anio * 12 + (mes - 1);
  if (suyo < este) return 'caducado';
  const hoy = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const finDeMes = Date.UTC(anio, mes, 0); // day 0 of the next month = the last day of its month
  return (finDeMes - hoy) / 86_400_000 <= DIAS_CADUCA_PRONTO ? 'pronto' : 'vigente';
}

// ── Stock ───────────────────────────────────────────────────────────────────

/** How much one intake uses: amountPerIntake, or 1 when it isn't set. */
export const porToma = (amountPerIntake: number | null | undefined): number =>
  typeof amountPerIntake === 'number' && amountPerIntake > 0 ? amountPerIntake : 1;

/** Whole intakes left: floor(quantity / amountPerIntake), never parseInt (quantity may be 2.5). */
export function tomasQueQuedan(quantity: number, amountPerIntake?: number | null): number {
  // The tiny epsilon keeps 1.5 / 0.5 = 3 when floating point says 2.9999…
  return Math.max(0, Math.floor(quantity / porToma(amountPerIntake) + 1e-9));
}

export interface Alcance {
  /** Whole intakes left. */
  tomas: number;
  /** Calendar days it covers, today included (0: nothing left). */
  dias: number;
  /** The last day it covers, YYYY-MM-DD; null when nothing is left. */
  hasta: string | null;
}

/**
 * How long the stock lasts: its whole intakes, spent on the reminders of the days that ring, starting with today's
 * still to come (from `ahora`). Null when there is no count, no reminders, or it isn't being taken.
 */
export function alcance(
  m: Repeticion & {
    quantity?: number | null;
    amountPerIntake?: number | null;
    reminderTimes?: readonly string[] | null;
    inTreatment?: boolean | null;
  },
  ahora: number,
  tope = 730,
): Alcance | null {
  if (typeof m.quantity !== 'number' || !Number.isFinite(m.quantity)) return null;
  const horas = (m.reminderTimes ?? []).filter(esHora);
  if (!m.inTreatment || horas.length === 0) return null;
  const tomas = tomasQueQuedan(m.quantity, m.amountPerIntake);
  const hoy = diaDe(ahora);
  if (tomas === 0) return { tomas, dias: 0, hasta: null };
  const ya = horaDe(ahora);
  let quedan = tomas;
  for (let i = 0; i <= tope; i++) {
    const dia = sumarDias(hoy, i);
    if (!tocaEl(m, dia)) continue;
    const cuantas = i === 0 ? horas.filter((h) => h >= ya).length : horas.length;
    quedan -= cuantas;
    if (quedan <= 0) return { tomas, dias: i + 1, hasta: dia };
  }
  return { tomas, dias: tope + 1, hasta: sumarDias(hoy, tope) };
}

// ── How amounts read ────────────────────────────────────────────────────────

/** A number without a trailing ".0" (4 → "4", 4.5 → "4.5", 0.333… → "0.33"). Never parseInt. */
export function numero(n: number): string {
  // String() of a number never adds ".0"; the rounding only trims long fractions
  return String(Math.round(n * 100) / 100);
}

/** A fraction the way a person writes it: ½, 1/4, 3/4 (alone or after a whole number), else the number. The half is
 *  its own character, drawn for the office's pixel font (arte/glifo_medio.py). */
export function fraccion(n: number): string {
  const entero = Math.floor(n + 1e-9);
  const resto = Math.round((n - entero) * 100) / 100;
  const simbolo = resto === 0.5 ? '½' : resto === 0.25 ? '1/4' : resto === 0.75 ? '3/4' : null;
  if (simbolo === null) return numero(n);
  if (entero === 0) return simbolo;
  return simbolo === '½' ? `${entero}½` : `${entero} ${simbolo}`;
}

const UNIDADES_CANTIDAD: Record<string, [string, string]> = {
  tablets: ['tableta', 'tabletas'],
  capsules: ['cápsula', 'cápsulas'],
  ml: ['ml', 'ml'],
  drops: ['gota', 'gotas'],
  sachets: ['sobre', 'sobres'],
  applications: ['aplicación', 'aplicaciones'],
};

/** "4.5 tabletas", "1 cápsula", "20 ml"; without a unit, just the number. */
export function cantidad(n: number, unidad?: string | null): string {
  const u = unidad ? UNIDADES_CANTIDAD[unidad] : undefined;
  if (!u) return numero(n);
  return `${numero(n)} ${n === 1 ? u[0] : u[1]}`;
}

/** "½ tableta", "1 cápsula", "2 gotas" (an amount per intake). */
export function porTomaTexto(n: number, unidad?: string | null): string {
  const u = unidad ? UNIDADES_CANTIDAD[unidad] : undefined;
  if (!u) return fraccion(n);
  return `${fraccion(n)} ${n <= 1 ? u[0] : u[1]}`;
}

const UNIDADES_DOSIS: Record<string, string> = {
  mg: 'mg',
  mcg: 'mcg',
  ml: 'ml',
  UI: 'UI',
  g: 'g',
  capsules: 'cápsulas',
  tablets: 'tabletas',
  drops: 'gotas',
  puffs: 'disparos',
  pieces: 'piezas',
};

/** The same units for exactly one ("1 tableta", not "1 tabletas"). */
const UNIDADES_DOSIS_UNA: Record<string, string> = {
  capsules: 'cápsula',
  tablets: 'tableta',
  drops: 'gota',
  puffs: 'disparo',
  pieces: 'pieza',
};

/** "500 mg", "1000 UI"; empty when the medicine has no dose. */
export function dosis(valor?: string | null, unidad?: string | null): string {
  const v = (valor ?? '').trim();
  if (!v) return '';
  const una = Number(v.replace(',', '.')) === 1;
  const u = unidad
    ? ((una ? UNIDADES_DOSIS_UNA[unidad] : undefined) ?? UNIDADES_DOSIS[unidad] ?? '')
    : '';
  return u ? `${v} ${u}` : v;
}
