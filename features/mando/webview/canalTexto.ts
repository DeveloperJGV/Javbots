import type { MandoCanal } from '../../../core/src/messages.js';

/** Las horas del canal van siempre en la hora de la Ciudad de México, esté donde esté la máquina. */
const ZONA = 'America/Mexico_City';
const HORA = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DIA = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** "21:31" */
export const horaCdmx = (ts: number): string => HORA.format(ts);

/** "martes, 15 de diciembre" */
export const diaCdmx = (ts: number): string => DIA.format(ts);

/** El letrero de la mesa: quién habló al último y a qué hora. Nunca lo que dijo. */
export function canalLetrero(
  canal: MandoCanal | undefined,
  nombres: { a: string; b: string },
): string {
  const m = canal?.mensajes.at(-1);
  return m ? `Canal · ${nombres[m.de]}, ${horaCdmx(m.ts)}` : 'Canal · sin mensajes';
}
