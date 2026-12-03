import type { FurnitureInstance } from '../../../../webview-ui/src/office/types.js';
import { mandoStore } from '../mandoStore.js';
import { agentesOficina } from './agentesOficina.js';
import { type AnclaGuia, escenaMando, GUIA_HABLA_SEC } from './escena.js';

/**
 * La capa viva del HQ para la oficina: la pieza del guía del plano marca el lugar (`anclarGuia`, al armar los
 * muebles) y cada cuadro la oficina pide los personajes (`mandoVivos`). Al abrir el panel, el guía habla un momento.
 */

let ancla: AnclaGuia | null = null;
let hablaHasta = -1;
let pideHablar = false;
let panelAbierto = mandoStore.get().open;

mandoStore.subscribe(() => {
  const { open } = mandoStore.get();
  if (open && !panelAbierto) pideHablar = true;
  panelAbierto = open;
});

/** Dónde está la pieza del guía en el piso que se ve (null: este piso no la tiene). */
export function anclarGuia(a: AnclaGuia | null): void {
  ancla = a;
}

/** Los personajes vivos del HQ en este instante (nada si el piso que se ve no es el HQ). */
export function mandoVivos(timeSec: number): FurnitureInstance[] {
  if (pideHablar) {
    hablaHasta = timeSec + GUIA_HABLA_SEC;
    pideHablar = false;
  }
  const s = mandoStore.get();
  const escena = escenaMando({
    ancla,
    timeSec,
    agentes: agentesOficina(),
    lista: s.lista,
    abierto: s.abierto,
    hablando: timeSec < hablaHasta,
    local: s.ayudantes.local,
  });
  mandoStore.setAyudantesInfo(escena.ayudantes);
  return escena.instancias;
}
