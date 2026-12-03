import type { EstudioEtapa, EstudioStatus, EstudioTrabajo } from '../../../core/src/messages.js';
import { nombreCorto } from '../core/estudio.js';
import {
  ESTUDIO_CAMARA,
  ESTUDIO_EDICION,
  ESTUDIO_LUZ,
  ESTUDIO_LUZ_APAGADA,
  ESTUDIO_MICRO,
  FUENTE,
} from './constants.js';

export { nombreCorto };

export const ETAPA_TEXTO: Readonly<Record<EstudioEtapa, string>> = {
  enCurso: 'En curso',
  pedido: 'Pedido',
  listo: 'Listo',
};

/** What the sign can draw: upper case, accents dropped (Ñ stays), only the font's characters. */
export function textoRotulo(s: string): string {
  return [...s.toUpperCase().replace(/Ñ/g, '\u0000')]
    .map((ch) => (ch === '\u0000' ? 'Ñ' : ch.normalize('NFD')[0]))
    .filter((ch) => FUENTE[ch])
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A counter's text: the number (the most its digits fit), or "--" when it isn't known. */
export function cuenta(n: number | undefined, digitos: number): string {
  if (n === undefined || !Number.isFinite(n) || n < 0) return '--';
  return String(Math.min(Math.floor(n), 10 ** digitos - 1));
}

export interface Resumen {
  configurado: boolean;
  leido: boolean;
  porEtapa: Record<EstudioEtapa, number>;
  /** Exported videos (the sign), unused recordings (the camera), open questions (the microphone). */
  videos?: number;
  grabaciones?: number;
  preguntas?: number;
  /** The light: something asked for or in progress. */
  enMarcha: boolean;
  enCurso?: EstudioTrabajo;
}

/** What the room's furniture shows, from the last status. Unknown numbers stay undefined (the counters show "--"). */
export function resumen(status: EstudioStatus | undefined): Resumen {
  const porEtapa: Record<EstudioEtapa, number> = { enCurso: 0, pedido: 0, listo: 0 };
  const leido = status?.estado === 'ok';
  if (!status || !leido)
    return {
      configurado: !!status && status.estado !== 'sinAjustes',
      leido: false,
      porEtapa,
      enMarcha: false,
    };
  for (const t of status.trabajos) porEtapa[t.etapa]++;
  const g = status.grabaciones;
  return {
    configurado: true,
    leido: true,
    porEtapa,
    videos: status.videos,
    grabaciones: g?.estado === 'ok' ? g.pendientes : undefined,
    preguntas: status.trabajos.reduce((n, t) => n + t.totalPreguntas, 0),
    enMarcha: porEtapa.enCurso + porEtapa.pedido > 0,
    enCurso: status.trabajos.find((t) => t.clave === status.enCurso),
  };
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** What each piece says under the mouse: its own number, or what is missing. */
export function hintEstudio(type: string, status: EstudioStatus | undefined): string {
  const r = resumen(status);
  if (!r.configurado) return 'Estudio: falta poner la carpeta del proyecto';
  if (!r.leido)
    return status?.estado === 'falta' ? 'Estudio: no encuentro la carpeta' : 'Estudio: leyendo…';
  if (type === ESTUDIO_EDICION)
    return r.enCurso
      ? `Edición: ${nombreCorto(r.enCurso.carpeta)} (${ETAPA_TEXTO[r.enCurso.etapa].toLowerCase()})`
      : 'Edición: nada abierto';
  if (type === ESTUDIO_CAMARA)
    return r.grabaciones === undefined
      ? 'Cámara: sin carpeta de grabaciones'
      : `Cámara: ${plural(r.grabaciones, 'grabación sin usar', 'grabaciones sin usar')}`;
  if (type === ESTUDIO_LUZ || type === ESTUDIO_LUZ_APAGADA)
    return r.enMarcha
      ? `Luz prendida: ${plural(r.porEtapa.enCurso + r.porEtapa.pedido, 'encargo abierto', 'encargos abiertos')}`
      : 'Luz apagada: nada en marcha';
  if (type === ESTUDIO_MICRO)
    return `Micrófono: ${plural(r.preguntas ?? 0, 'pregunta abierta', 'preguntas abiertas')}`;
  return `${status?.rotulo ?? 'Estudio'}: ${plural(r.videos ?? 0, 'video terminado', 'videos terminados')}`;
}

/** The time of the last read, digital (HH:MM), or undefined. */
export function horaLeida(iso: string | undefined): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
