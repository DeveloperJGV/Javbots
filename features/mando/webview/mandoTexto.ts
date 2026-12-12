/** How the HQ list reads (features/mando): dates, repeats and the form's fields. Pure. */
import type { MandoTarea, MandoTareaEntrada } from '../../../core/src/messages.js';
import { sumarDias } from '../core/repeticion.js';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "Hoy", "Mañana", "Ayer", or "vie 4 dic" (with the year when it isn't this one's). */
export function textoFecha(dia: string, hoy: string): string {
  if (dia === hoy) return 'Hoy';
  if (dia === sumarDias(hoy, 1)) return 'Mañana';
  if (dia === sumarDias(hoy, -1)) return 'Ayer';
  const [y, m, d] = dia.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  const anio = dia.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${y}`;
  return `${DIAS[t.getDay()]} ${d} ${MESES[m - 1]}${anio}`;
}

/** Days between two local days (b − a). */
export function diasEntre(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}

/** The units of the repeat picker. */
export type UnidadRepeticion = '' | 'd' | 's' | 'm' | 'a';

export const UNIDADES: readonly { id: UnidadRepeticion; label: string }[] = [
  { id: '', label: 'No se repite' },
  { id: 'd', label: 'Días' },
  { id: 's', label: 'Semanas' },
  { id: 'm', label: 'Meses' },
  { id: 'a', label: 'Cada año' },
];

/** Longest "every N" the picker allows. */
export const MAX_CADA = 999;

/** What the form holds while it is being filled. */
export interface Borrador {
  titulo: string;
  notas: string;
  due: string;
  h: string;
  unidad: UnidadRepeticion;
  cada: string;
}

export const borradorVacio = (): Borrador => ({
  titulo: '',
  notas: '',
  due: '',
  h: '',
  unidad: '',
  cada: '1',
});

export function borradorDe(t: MandoTarea): Borrador {
  const r = t.r ?? '';
  return {
    titulo: t.titulo,
    notas: t.notas,
    due: t.due ?? '',
    h: t.h ?? '',
    unidad: (r[0] ?? '') as UnidadRepeticion,
    cada: r ? r.slice(1) : '1',
  };
}

export const HORA_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "9:5" or "930" typed by hand, as HH:MM; undefined when it can't be one. */
export function normalizarHora(v: string): string | undefined {
  const s = v.trim();
  if (!s) return '';
  let m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (!m && /^\d{3,4}$/.test(s)) m = /^(\d{1,2})(\d{2})$/.exec(s);
  if (!m) return undefined;
  const hh = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  const out = `${hh}:${mm}`;
  return HORA_RE.test(out) ? out : undefined;
}

/** The repeat code of the picker (d3, s1, m1, a1), or null. */
export function repeticionDe(b: Borrador): string | null {
  if (!b.unidad) return null;
  if (b.unidad === 'a') return 'a1';
  const n = Math.floor(Number(b.cada));
  if (!Number.isFinite(n) || n < 1 || n > MAX_CADA) return null;
  return `${b.unidad}${n}`;
}

/** The form, checked: the task to send, or what's wrong with it. */
export function entradaDe(b: Borrador): { entrada?: MandoTareaEntrada; error?: string } {
  const titulo = b.titulo.trim();
  if (!titulo) return { error: 'Escribe qué hay que hacer.' };
  const h = normalizarHora(b.h);
  if (h === undefined) return { error: 'La hora va como 09:30 (de 00:00 a 23:59).' };
  if (h && !b.due) return { error: 'Para ponerle hora, ponle también fecha.' };
  if (b.unidad && b.unidad !== 'a' && repeticionDe(b) === null)
    return { error: `Repite cada 1 a ${MAX_CADA}.` };
  return {
    entrada: {
      titulo,
      notas: b.notas,
      due: b.due || null,
      h: h || null,
      r: repeticionDe(b),
    },
  };
}

/** The origin of a task that didn't start on the list (a project, the workshop, a note), as a short tag. */
export function etiquetaOrigen(origen: string | undefined): string | undefined {
  if (!origen || origen === 'suelta') return undefined;
  const [tipo] = origen.split(':');
  const nombre = { taller: 'Taller', proyecto: 'Proyecto', cerebro: 'Nota' }[tipo];
  if (!nombre) return undefined;
  // Names with spaces travel as %XX in the mark (features/mando/core/proyectos.ts codificarNombre)
  let legible = origen.slice(tipo.length + 1);
  try {
    legible = decodeURIComponent(legible);
  } catch {
    // Not encoded: as it is
  }
  return `${nombre}: ${legible}`;
}

/** Lo que dice el guía: «Google sigue conectado desde el 3 de noviembre.» (con año si no es el de hoy). */
export function fraseAvisoGoogle(desde: string, hoy: Date): string {
  const [y, m, d] = desde.split('-').map(Number);
  const fecha = new Date(y, m - 1, d).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'long',
    ...(y === hoy.getFullYear() ? {} : { year: 'numeric' }),
  });
  return `Google sigue conectado desde el ${fecha}.`;
}
