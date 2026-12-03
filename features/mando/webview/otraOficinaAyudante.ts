import type { OtraOficina } from '../../../core/src/messages.js';
import type { HelperInfo } from './personajes/estados.js';

/**
 * What the other machine's helper shows, from the connections board's check of the other office
 * (features/conexiones): up, working; with something to look at or down, warning; with no address, waiting.
 */
export function ayudanteDeOtraOficina(o: OtraOficina): HelperInfo {
  if (!o.configurada) return { estado: 'esperando', detalle: `${o.nombre} sin configurar` };
  if (o.estado === 'ok') return { estado: 'trabajando', detalle: `${o.nombre} en línea` };
  if (o.estado === 'warn') return { estado: 'avisando', detalle: `${o.nombre}: revisa el tablero` };
  return { estado: 'avisando', detalle: `${o.nombre} no responde` };
}
