/** Dates and repeats of the "Mando" list (FORMATO-MANDO v1 §2 and §5). Days are local YYYY-MM-DD strings. */

const pad = (n: number): string => String(n).padStart(2, '0');

export const diaDe = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Today's local day at a given time. */
export const hoyDe = (ms: number): string => diaDe(new Date(ms));

export function esDia(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
}

export function sumarDias(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number);
  return diaDe(new Date(y, m - 1, d + n));
}

/** Adds months; a day the target month lacks becomes its last (Jan 31 + 1 month = Feb 28/29). */
export function sumarMeses(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number);
  const ultimo = new Date(y, m - 1 + n + 1, 0).getDate();
  return diaDe(new Date(y, m - 1 + n, Math.min(d, ultimo)));
}

/** One step of a repeat (d<N>, s<N>, m<N>, a1). */
export function sumarRepeticion(dia: string, r: string): string {
  const n = Number(r.slice(1));
  switch (r[0]) {
    case 'd':
      return sumarDias(dia, n);
    case 's':
      return sumarDias(dia, 7 * n);
    case 'm':
      return sumarMeses(dia, n);
    case 'a':
      return sumarMeses(dia, 12 * n);
    default:
      throw new Error(`repetición desconocida: ${r}`);
  }
}

/** Longest catch-up (a daily task forgotten for years still ends). */
const MAX_PASOS = 5000;

/**
 * The next round's day: the previous `due` plus one step; if that already passed, the first one from today on
 * (today counts: a day that is today hasn't passed). No previous `due`: from today.
 */
export function siguienteDia(due: string | undefined, r: string, hoy: string): string {
  let dia = sumarRepeticion(due ?? hoy, r);
  for (let i = 0; dia < hoy && i < MAX_PASOS; i++) dia = sumarRepeticion(dia, r);
  return dia < hoy ? hoy : dia;
}

/** How a repeat reads in the panel. */
export function textoRepeticion(r: string | undefined): string {
  if (!r) return '';
  const n = Number(r.slice(1));
  switch (r[0]) {
    case 'd':
      return n === 1 ? 'cada día' : `cada ${n} días`;
    case 's':
      return n === 1 ? 'cada semana' : `cada ${n} semanas`;
    case 'm':
      return n === 1 ? 'cada mes' : `cada ${n} meses`;
    case 'a':
      return 'cada año';
    default:
      return '';
  }
}
