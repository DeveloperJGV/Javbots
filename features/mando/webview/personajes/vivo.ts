import { areParticlesEnabled } from '../../../../webview-ui/src/office/effects/effectsSettings.js';
import type { FurnitureInstance, TileType } from '../../../../webview-ui/src/office/types.js';
import { AMBIENTE_BASE } from '../constants.js';
import { fuentesPuente, mandoStore } from '../mandoStore.js';
import { ambienteBase } from '../puente/ambiente.js';
import { capaPuente, espacioPiso } from '../puente/capa.js';
import { PARK } from '../puente/dibujo.js';
import { agentesOficina } from './agentesOficina.js';
import { type AnclaGuia, CUADRO_SEC, escenaMando, GUIA_HABLA_SEC } from './escena.js';

/**
 * La capa viva del HQ para la oficina: la pieza del guía del plano marca el lugar (`anclarGuia`, al armar los
 * muebles) y cada cuadro la oficina pide los personajes (`mandoVivos`). Al abrir el panel, el guía habla un momento.
 * Si el plano tiene el Puente de la maqueta (`anclarPuente`), también su capa: fondo, consolas, pantallas y taller.
 */

let ancla: AnclaGuia | null = null;
let puente: { x: number; y: number } | null = null;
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

/** Dónde empieza el Puente de la maqueta en el piso que se ve (null: este piso no lo tiene). */
export function anclarPuente(o: { x: number; y: number } | null): void {
  puente = o;
}

/** Con el movimiento reducido del sistema, la animación se queda quieta en un cuadro (con la hora a la vista). */
const CUADRO_QUIETO = 8;
function quieto(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const dd = (n: number) => String(n).padStart(2, '0');

/** Lo que le queda al candado abierto (m:ss), o null si está cerrado. */
function candado(hasta: number | undefined, ahora: number): string | null {
  if (!hasta || hasta <= ahora) return null;
  const s = Math.ceil((hasta - ahora) / 1000);
  return `${Math.floor(s / 60)}:${dd(s % 60)}`;
}

let ultima: { clave: string; capa: FurnitureInstance[] } | null = null;

/** Los personajes vivos del HQ en este instante (nada si el piso que se ve no es el HQ). */
export function mandoVivos(timeSec: number, mapa?: TileType[][]): FurnitureInstance[] {
  if (pideHablar) {
    hablaHasta = timeSec + GUIA_HABLA_SEC;
    pideHablar = false;
  }
  const s = mandoStore.get();
  const tSec = quieto() ? CUADRO_QUIETO * CUADRO_SEC : timeSec;
  const escena = escenaMando({
    ancla,
    timeSec: tSec,
    agentes: agentesOficina(),
    lista: s.lista,
    abierto: s.abierto,
    hablando: timeSec < hablaHasta,
    local: s.ayudantes.local,
    puente,
    chispas: areParticlesEnabled(),
  });
  mandoStore.setAyudantesInfo(escena.ayudantes);
  if (!puente) return escena.instancias;

  const ahora = new Date();
  const t = Math.floor(tSec / CUADRO_SEC);
  const hora = `${dd(ahora.getHours())}:${dd(ahora.getMinutes())}`;
  const fuentes = fuentesPuente();
  const lock = s.abierto ? candado(s.candadoHasta, ahora.getTime()) : null;
  const avisando =
    escena.ayudantes.a.estado === 'avisando' || escena.ayudantes.b.estado === 'avisando';
  const cable =
    escena.ayudantes.b.estado === 'trabajando' ? { x: PARK.b.x - 6, y: PARK.b.y - 2 } : null;
  const clave = JSON.stringify([t, puente, hora, lock, avisando, !!cable]);
  const cambio = cambiaron(fuentes);
  if (ultima?.clave !== clave || cambio) {
    ultima = {
      clave,
      capa: capaPuente({ o: puente, t, fuentes, hora, avisando, candado: lock, cable }),
    };
  }
  const espacio = mapa ? espacioPiso(mapa) : null;
  // Los personajes primero: un clic sobre uno que está delante de una consola es suyo
  const ambiente = AMBIENTE_BASE && mapa ? ambienteBase(mapa, puente) : null;
  return [
    ...escena.instancias,
    ...(espacio ? [espacio] : []),
    ...ultima.capa,
    ...(ambiente ? [ambiente] : []),
  ];
}

/** Si cambió alguna de las partes que cuentan las consolas desde el último cuadro dibujado. */
let antes: unknown[] = [];
function cambiaron(f: ReturnType<typeof fuentesPuente>): boolean {
  const ahora = [f.lista, f.queViene, f.proyectos, f.taller, f.tablero, f.agenda, f.hoy];
  const distinto = ahora.some((v, i) => v !== antes[i]);
  antes = ahora;
  return distinto;
}
