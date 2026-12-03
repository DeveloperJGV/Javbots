import { agendaStore } from '../../agenda/webview/agendaStore.js';
import { mandoStore } from './mandoStore.js';

/** The HQ panel's way into the agenda (features/agenda, its room is on this floor): closes the HQ panel, opens its own. */
export function abrirAgenda(): void {
  mandoStore.close();
  agendaStore.open();
}
