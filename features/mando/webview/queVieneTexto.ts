/** How "what's coming" reads in the panel and on its board (features/mando). Pure. */
import type { MandoOrigen, MandoRenglon } from '../../../core/src/messages.js';
import { sumarDias } from '../core/repeticion.js';
import { ORIGEN_COLORES, ORIGEN_FARMACIA, ORIGEN_FRASCO, ORIGEN_MANDO } from './constants.js';
import { diasEntre } from './mandoTexto.js';

/** A source's color: the HQ list cyan, the date jar grey, the others in turn. */
export function colorDeOrigen(origenes: readonly MandoOrigen[], i: number): string {
  const o = origenes[i];
  if (!o || o.tipo === 'mando') return ORIGEN_MANDO;
  if (o.tipo === 'frasco') return ORIGEN_FRASCO;
  if (o.tipo === 'farmacia') return ORIGEN_FARMACIA;
  const n = origenes
    .slice(0, i)
    .filter((x) => x.tipo === 'calendario' || x.tipo === 'lista').length;
  return ORIGEN_COLORES[n % ORIGEN_COLORES.length];
}

/** "17:00", "17:00–18:00", or "Todo el día". */
export function textoHora(r: Pick<MandoRenglon, 'hora' | 'horaFin'>): string {
  if (!r.hora) return 'Todo el día';
  return r.horaFin ? `${r.hora}–${r.horaFin}` : r.hora;
}

export interface GrupoQueViene {
  titulo: string;
  renglones: MandoRenglon[];
}

/** The last day of `hoy`'s week (weeks end on Sunday). */
export function finDeSemana(hoy: string): string {
  const [y, m, d] = hoy.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // 0 = Sunday
  return sumarDias(hoy, (7 - dow) % 7);
}

/** Today, tomorrow, the rest of this week, and later; empty groups left out. Rows keep their order. */
export function gruposQueViene(renglones: readonly MandoRenglon[], hoy: string): GrupoQueViene[] {
  const manana = sumarDias(hoy, 1);
  const fin = finDeSemana(hoy);
  const grupos: GrupoQueViene[] = [
    { titulo: 'Hoy', renglones: [] },
    { titulo: 'Mañana', renglones: [] },
    { titulo: 'Esta semana', renglones: [] },
    { titulo: 'Después', renglones: [] },
  ];
  for (const r of renglones) {
    const g = r.dia <= hoy ? 0 : r.dia === manana ? 1 : r.dia <= fin ? 2 : 3;
    grupos[g].renglones.push(r);
  }
  return grupos.filter((g) => g.renglones.length);
}

/**
 * The board's columns: today and the next days, each with the colors of its things in order (at most `max`).
 * A thing of the date jar is a short grey pill like any other.
 */
export function columnasTablero(
  renglones: readonly MandoRenglon[],
  origenes: readonly MandoOrigen[],
  hoy: string,
  dias: number,
  max: number,
): { color: string; ancho: number }[][] {
  const cols: { color: string; ancho: number }[][] = Array.from({ length: dias }, () => []);
  for (const r of renglones) {
    const i = diasEntre(hoy, r.dia);
    if (i < 0 || i >= dias || cols[i].length >= max) continue;
    cols[i].push({ color: colorDeOrigen(origenes, r.origen), ancho: anchoDe(r) });
  }
  return cols;
}

/** A pill's width (3 to 6 pixels), the same for a row every time; the date jar's are always 4. */
export function anchoDe(r: Pick<MandoRenglon, 'clave' | 'titulo' | 'discreto'>): number {
  if (r.discreto) return 4;
  let h = 0;
  for (const ch of r.clave + r.titulo) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 3 + (h % 4);
}
