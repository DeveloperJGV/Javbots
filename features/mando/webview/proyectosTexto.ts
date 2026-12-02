/** How the HQ's projects tab reads (features/mando): when things changed, and note names. Pure. */
import { textoFecha } from './mandoTexto.js';

export const dosDigitos = (n: number) => String(n).padStart(2, '0');
export const diaLocal = (d: Date) =>
  `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
export const horaDe = (iso: string) => {
  const d = new Date(iso);
  return `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
};

/** When a plan or note last changed: "hoy 14:05", "ayer", or its day. */
export function textoCambio(iso: string, hoy: string): string {
  const d = new Date(iso);
  const dia = diaLocal(d);
  const f = textoFecha(dia, hoy);
  return dia === hoy ? `hoy ${horaDe(iso)}` : f === 'Ayer' ? 'ayer' : f;
}

/** A pending note's name as read: without its "pendiente-" prefix and with spaces for dashes. */
export const nombreNota = (nombre: string): string =>
  nombre
    .replace(/^pendiente-/i, '')
    .replace(/[-_]+/g, ' ')
    .trim() || nombre;
