import type {
  FrascoAviso,
  FrascoCita,
  FrascoCuenta,
  FrascoFecha,
  FrascoIdea,
  FrascoRecuerdo,
  FrascoSalidaPreview,
} from '../../../core/src/messages.js';
import { FOTO_MAX_BYTES, FOTO_PATH, FOTO_TYPES } from './constants.js';

/** The panel's pure bits (features/frasco): filters, texts and the records it sends back to the server. */

export type FiltroIdeas = 'vigentes' | 'revisar' | 'archivadas';
export const FILTROS_IDEAS: ReadonlyArray<{ id: FiltroIdeas; label: string }> = [
  { id: 'vigentes', label: 'Vigentes' },
  { id: 'revisar', label: 'Por revisar' },
  { id: 'archivadas', label: 'Archivadas' },
];

/** Ideas for a filter, the newest first: the live ones (decided), the ones to decide, or the ones put away / used. */
export function filtrarIdeas(ideas: readonly FrascoIdea[], filtro: FiltroIdeas): FrascoIdea[] {
  const keep = (i: FrascoIdea): boolean => {
    if (filtro === 'archivadas') return i.estado !== 'vigente';
    if (i.estado !== 'vigente') return false;
    return filtro === 'revisar' ? i.esCita === 'revisar' : i.esCita !== 'revisar';
  };
  return ideas.filter(keep).sort((a, b) => b.llego.localeCompare(a.llego));
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-12-05" → "5 dic" (with the year when it isn't `anioActual`). */
export function fechaCorta(fecha: string | null | undefined, anioActual?: string): string {
  if (!fecha) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);
  if (!m) return fecha;
  const texto = `${Number(m[3])} ${MESES[Number(m[2]) - 1] ?? m[2]}`;
  return anioActual && anioActual !== m[1] ? `${texto} ${m[1]}` : texto;
}

const enDias = (dias: number): string =>
  dias <= 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;

/** The header's line about the next date. */
export function proximaCitaFrase(c: FrascoCuenta | undefined): string {
  if (!c) return 'Sin cita en puerta';
  return dias0(c.dias) === 0 ? `Cita hoy: ${c.titulo}` : `Próxima cita ${enDias(c.dias)}`;
}

/** The header's line about the next special day. */
export function proximaFechaFrase(c: FrascoCuenta | undefined): string | null {
  if (!c) return null;
  return `${c.titulo} ${enDias(c.dias)}`;
}

const dias0 = (n: number): number => (n <= 0 ? 0 : n);

/** Days from `hoy` (AAAA-MM-DD) to the next time a special day comes (this year or the next, or this month). */
export function diasHasta(
  fecha: Pick<FrascoFecha, 'fecha' | 'repite'>,
  hoy: string,
): number | null {
  const d = parseDia(fecha.fecha);
  const h = parseDia(hoy);
  if (!d || !h) return null;
  const day = (y: number, m: number, dd: number) => Date.UTC(y, m, dd);
  const today = day(h.y, h.m, h.d);
  let next: number;
  if (fecha.repite === 'anual') {
    next = day(h.y, d.m, d.d);
    if (next < today) next = day(h.y + 1, d.m, d.d);
  } else if (fecha.repite === 'mensual') {
    next = day(h.y, h.m, d.d);
    if (next < today) next = day(h.y, h.m + 1, d.d);
  } else {
    next = day(d.y, d.m, d.d);
    if (next < today) return null;
  }
  return Math.round((next - today) / 86_400_000);
}

function parseDia(s: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
}

/** A fresh id for a record the panel creates (`i-…`, `c-…`); the random part comes in for tests. */
export function nuevoId(prefijo: string, ahoraMs = Date.now(), azar = Math.random()): string {
  return `${prefijo}-${ahoraMs.toString(36)}${Math.floor(azar * 1296)
    .toString(36)
    .padStart(2, '0')}`;
}

/** An idea written by hand: it is a date idea and goes straight into the jar. */
export function ideaNueva(
  datos: Pick<FrascoIdea, 'titulo'> & Partial<FrascoIdea>,
  hoy: string,
  ahora: string,
  id = nuevoId('i'),
): FrascoIdea {
  return {
    id,
    link: null,
    autor: null,
    lugar: null,
    tipo: null,
    precio: null,
    porQue: null,
    nota: null,
    ...datos,
    titulo: datos.titulo.trim(),
    origen: 'manual',
    llego: hoy,
    esCita: 'si',
    estado: 'vigente',
    actualizado: ahora,
  };
}

/** A date proposed from a slip of the jar. */
export function citaDeIdea(idea: FrascoIdea, ahora: string, id = nuevoId('c')): FrascoCita {
  return {
    id,
    ideaId: idea.id,
    titulo: idea.titulo,
    estado: 'propuesta',
    fecha: null,
    hora: null,
    lugar: idea.lugar ?? null,
    eventoId: null,
    estrellas: null,
    nota: null,
    foto: null,
    pasos: { propuesta: ahora },
    actualizado: ahora,
  };
}

/** The date moved to `estado`, with when it happened noted in its steps (plus any fields that go with it). */
export function pasarCita(
  cita: FrascoCita,
  estado: FrascoCita['estado'],
  ahora: string,
  cambios: Partial<FrascoCita> = {},
): FrascoCita {
  return {
    ...cita,
    ...cambios,
    estado,
    pasos: { ...cita.pasos, [estado]: ahora },
    actualizado: ahora,
  };
}

/** Where a date goes from each step (the panel's main button). */
export const SIGUIENTE_ESTADO: Partial<Record<FrascoCita['estado'], FrascoCita['estado']>> = {
  propuesta: 'aprobada',
  aprobada: 'hecha',
  hecha: 'calificada',
};
export const ESTADO_CITA_LABEL: Record<FrascoCita['estado'], string> = {
  propuesta: 'Propuesta',
  aprobada: 'Aprobada',
  hecha: 'Hecha',
  calificada: 'Calificada',
  cancelada: 'Cancelada',
};
/** Order of the dates list: what needs a hand first, the finished ones last. */
const ORDEN_CITA: Record<FrascoCita['estado'], number> = {
  aprobada: 0,
  propuesta: 1,
  hecha: 2,
  calificada: 3,
  cancelada: 4,
};
export function citasOrdenadas(citas: readonly FrascoCita[]): FrascoCita[] {
  return [...citas].sort(
    (a, b) =>
      ORDEN_CITA[a.estado] - ORDEN_CITA[b.estado] ||
      (b.fecha ?? '').localeCompare(a.fecha ?? '') ||
      (b.actualizado ?? '').localeCompare(a.actualizado ?? ''),
  );
}

/** Whether the calendar event of an approved date can be asked for (it has a day and none was made yet). */
export const puedeCrearSalida = (c: FrascoCita): boolean =>
  c.estado === 'aprobada' && !!c.fecha && !c.eventoId;

/** The preview the server prepared for this date, if it is the last one it sent. */
export const previewDe = (
  preview: FrascoSalidaPreview | undefined,
  citaId: string,
): FrascoSalidaPreview | undefined => (preview?.citaId === citaId ? preview : undefined);

/** "★★★☆☆" */
export const estrellasTexto = (n: number | null | undefined, max = 5): string => {
  const k = Math.max(0, Math.min(max, Math.round(n ?? 0)));
  return '★'.repeat(k) + '☆'.repeat(max - k);
};

/** Reminders: the unseen first, then the newest. */
export function avisosOrdenados(avisos: readonly FrascoAviso[]): FrascoAviso[] {
  return [...avisos].sort(
    (a, b) => Number(!!a.visto) - Number(!!b.visto) || b.cuando.localeCompare(a.cuando),
  );
}

export const avisosSinVer = (avisos: readonly FrascoAviso[]): number =>
  avisos.filter((a) => !a.visto).length;

/** The memories pinned on the cork board: the newest `n`. */
export function recuerdosDelCorcho(
  recuerdos: readonly FrascoRecuerdo[],
  n: number,
): FrascoRecuerdo[] {
  return [...recuerdos].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, n);
}

/** Address of a stored photo (the office token rides along, like the garden's photos). */
export const fotoUrl = (nombre: string, token: string | null): string =>
  `${FOTO_PATH}${encodeURIComponent(nombre)}${token ? `?token=${encodeURIComponent(token)}` : ''}`;

/** Why a photo can't go up, or null if it can. */
export function problemaFoto(file: { type: string; size: number }): string | null {
  if (!FOTO_TYPES.includes(file.type)) return 'La foto tiene que ser JPG, PNG o WebP.';
  if (file.size > FOTO_MAX_BYTES)
    return `La foto pesa más de ${Math.round(FOTO_MAX_BYTES / 1024 / 1024)} MB.`;
  return null;
}

/** The stored file's name from the upload's answer (`{ foto }`, `{ nombre }` or `{ file }`), or null. */
export function fotoDeRespuesta(json: unknown): string | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as Record<string, unknown>;
  for (const k of ['foto', 'nombre', 'file', 'name']) {
    const v = o[k];
    if (typeof v === 'string' && v) return v;
  }
  return null;
}

/** The upload's headers: the image type and the office token as a Bearer. */
export function fotoHeaders(type: string, token: string | null): Record<string, string> {
  return token
    ? { 'Content-Type': type, Authorization: `Bearer ${token}` }
    : { 'Content-Type': type };
}
