import { TILE_SIZE } from '../../../../webview-ui/src/constants.js';
import { areParticlesEnabled } from '../../../../webview-ui/src/office/effects/effectsSettings.js';
import {
  buttonPath,
  cabinPoint,
  type ElevatorCar,
} from '../../../../webview-ui/src/office/elevator/elevatorCar.js';
import type {
  FurnitureInstance,
  PlacedFurniture,
  TileType,
} from '../../../../webview-ui/src/office/types.js';
import { floorButtonOf, floorsOf, officesStore } from '../../../../webview-ui/src/offices.js';
import { musicStore } from '../../../musica/webview/musicStore.js';
import {
  AMBIENTE_BASE,
  AYUDANTES_PISO_AZOTEA,
  AYUDANTES_PISO_HQ,
  AYUDANTES_RINCON,
  GLOBO_SEG,
  MANDO_GUIDE,
} from '../constants.js';
import { lucesHQ } from '../luces/luces.js';
import { fuentesPuente, mandoStore } from '../mandoStore.js';
import { ambienteBase } from '../puente/ambiente.js';
import { hayLugarCanal, mesaDelCanal } from '../puente/canal.js';
import { capaPuente, espacioPiso } from '../puente/capa.js';
import { PARK_CUADRADO as PARK } from '../puente/cuadrado.js';
import { agentesOficina } from './agentesOficina.js';
import { guiaCanta, guiaDeSilbido, guiaSilba } from './canta.js';
import {
  type AnclaGuia,
  casaJuntoGuia,
  CUADRO_SEC,
  escenaMando,
  GUIA_HABLA_SEC,
} from './escena.js';
import { clearHelperState, type HelperEstado, type HelperId, setHelperState } from './estados.js';
import { globosEn } from './globo.js';
import { GUIA_BOCA, GUIA_MEJILLA, GUIA_W } from './guia.js';
import { type ElevadorPaseo, type Losa, PaseoAyudantes, type PoseAyudante } from './paseo.js';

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
/** La cabeza del guía en el mundo, como se dibujó en el último cuadro (null: no está en el piso que se ve). */
let cabezaGuia: { x: number; y: number } | null = null;

export function lugarGuia(): { x: number; y: number } | null {
  return cabezaGuia;
}

/** El guía habla un momento (lo usa su globo de aviso). */
export function pedirQueHable(): void {
  pideHablar = true;
}

mandoStore.subscribe(() => {
  const { open } = mandoStore.get();
  if (open && !panelAbierto) pideHablar = true;
  panelAbierto = open;
});

/** Dónde está la pieza del guía en el piso que se ve (null: este piso no la tiene). */
export function anclarGuia(a: AnclaGuia | null): void {
  ancla = a;
  if (!a) cabezaGuia = null;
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

/** Lo que la oficina le pasa al paseo de los ayudantes: los muebles que estorban y la puerta del elevador. */
export interface MundoOficina {
  bloqueadas: Set<string>;
  puerta: () => Losa | null;
  /** El elevador del piso (office/elevator), si el plano tiene la pieza. */
  elevador?: ElevatorCar | null;
  /** Los muebles del plano: en la azotea, sus rincones. */
  muebles?: readonly PlacedFurniture[];
}

/** El elevador de la oficina, visto desde el paseo (pisos por su id; la pantalla usa sus botones). */
function elevadorPaseo(car: ElevatorCar): ElevadorPaseo {
  const botones = () => car.buttons();
  return {
    pedir: (quien) => car.hold(quien),
    soltar: (quien) => car.release(quien),
    abierto: () => car.isOpen(),
    cerrado: () => car.isShut(),
    cabina: (lugar) => cabinPoint(car.spot, lugar),
    zCabina: (car.spot.row + car.spot.h) * 16 + 3,
    traer: (desde) => {
      const de = floorButtonOf(desde);
      if (de) car.comeFrom(buttonPath(botones(), de, car.here));
    },
    enviar: (piso) => {
      const a = floorButtonOf(piso);
      car.sendTo(a ? buttonPath(botones(), car.here, a) : [], () => {});
    },
  };
}
let elevadorDe: { car: ElevatorCar; paseo: ElevadorPaseo } | null = null;

const paseo = new PaseoAyudantes();
let antesSec: number | null = null;
let mundoDe: { mapa: TileType[][]; bloqueadas: Set<string>; puerta: Losa | null } | null = null;

/** Dónde andan los ayudantes en este cuadro (null: en el HQ sin paseo, cada uno parado en su consola). */
function posesAyudantes(
  timeSec: number,
  mapa: TileType[][] | undefined,
  mundo: MundoOficina | undefined,
  estados: Record<HelperId, HelperEstado>,
): { poses: Record<HelperId, PoseAyudante | null>; piso: string } | null {
  const dt = antesSec === null ? 0 : Math.max(0, timeSec - antesSec);
  antesSec = timeSec;
  if (!mapa || !mundo) return null;
  const of = officesStore.get();
  const pisos = floorsOf(of, of.current).map((f) => f.id);
  // Solo en el edificio del HQ, y solo en el HQ y en la azotea
  if (!pisos.includes(AYUDANTES_PISO_HQ)) return null;
  const piso = of.floor;
  if (piso !== AYUDANTES_PISO_HQ && piso !== AYUDANTES_PISO_AZOTEA) return null;
  const enHQ = piso === AYUDANTES_PISO_HQ;
  if (enHQ && !ancla) return null;
  // Las mismas losetas que el dueño y las mascotas: en el Puente, el plano ya deja vacío lo pintado
  if (mundoDe?.mapa !== mapa || mundoDe.bloqueadas !== mundo.bloqueadas) {
    mundoDe = { mapa, bloqueadas: mundo.bloqueadas, puerta: mundo.puerta() };
  }
  const casa = enHQ ? casaAyudantes() : rinconesAzotea(mundo.muebles ?? []);
  const poses = paseo.update(
    quieto() ? 0 : dt,
    {
      piso,
      mapa,
      bloqueadas: mundoDe.bloqueadas,
      puerta: mundoDe.puerta,
      elevador: mundo.elevador
        ? elevadorDe?.car === mundo.elevador
          ? elevadorDe.paseo
          : (elevadorDe = { car: mundo.elevador, paseo: elevadorPaseo(mundo.elevador) }).paseo
        : null,
      casa,
      hayAzotea: pisos.includes(AYUDANTES_PISO_AZOTEA),
      ahora: relojAyudantes(),
    },
    estados,
  );
  ultimasPoses = poses;
  return { poses, piso };
}

let ultimasPoses: Record<HelperId, PoseAyudante | null> | null = null;

/** Dónde se para cada uno en su consola: en el Puente, su lugar de la maqueta; sin Puente, junto al guía. */
function casaAyudantes(): Record<HelperId, { x: number; y: number }> | null {
  if (puente)
    return {
      a: { x: puente.x + PARK.a.x, y: puente.y + PARK.a.y },
      b: { x: puente.x + PARK.b.x, y: puente.y + PARK.b.y },
    };
  return ancla ? casaJuntoGuia(ancla) : null;
}

/** Dónde descansa cada uno en la azotea: el que flota en su percha y el de ruedas en su estación de carga. */
export function rinconesAzotea(
  muebles: readonly PlacedFurniture[],
): Record<HelperId, { x: number; y: number }> | null {
  const lugar = ({ pieza, x, y }: (typeof AYUDANTES_RINCON)[HelperId]) => {
    const f = muebles.find((m) => m.type === pieza);
    return f ? { x: f.col * TILE_SIZE + x, y: f.row * TILE_SIZE + y } : null;
  };
  const a = lugar(AYUDANTES_RINCON.a);
  const b = lugar(AYUDANTES_RINCON.b);
  return a && b ? { a, b } : null;
}

/** El reloj del turno en la azotea (las pruebas y las capturas lo adelantan con `relojAyudantesPrueba`). */
let corrimientoMs = 0;
function relojAyudantes(): Date {
  return new Date(Date.now() + corrimientoMs);
}
/** Solo para pruebas y capturas: adelanta (o atrasa) el reloj de los turnos. */
export function relojAyudantesPrueba(ms: number): void {
  corrimientoMs = ms;
}

/**
 * El guía como cantante, para el globito de la letra (features/musica): dónde tiene la boca (mundo, en pixeles) y si
 * la canción es de las que silba. null fuera del HQ; sin boca si el guía no está dibujado.
 */
export function guiaCantante(
  muebles: readonly FurnitureInstance[],
): { boca: { x: number; y: number } | null; mejilla: number; silbando: boolean } | null {
  if (officesStore.get().floor !== AYUDANTES_PISO_HQ) return null;
  const guia = muebles.find((f) => f.type === MANDO_GUIDE);
  return {
    boca: guia ? { x: guia.x + GUIA_BOCA.x, y: guia.y + GUIA_BOCA.y } : null,
    mejilla: GUIA_MEJILLA,
    silbando: !quieto() && guiaDeSilbido(musicStore.get()),
  };
}

/** Los personajes vivos del HQ en este instante (nada si el piso que se ve no es el HQ). */
export function mandoVivos(
  timeSec: number,
  mapa?: TileType[][],
  mundo?: MundoOficina,
): FurnitureInstance[] {
  if (pideHablar) {
    hablaHasta = timeSec + GUIA_HABLA_SEC;
    pideHablar = false;
  }
  const s = mandoStore.get();
  const tSec = quieto() ? CUADRO_QUIETO * CUADRO_SEC : timeSec;
  const entrada = {
    ancla,
    timeSec: tSec,
    agentes: agentesOficina(),
    lista: s.lista,
    abierto: s.abierto,
    hablando: timeSec < hablaHasta,
    cantando: quieto() ? null : guiaCanta(musicStore.get()),
    silbando: !quieto() && guiaSilba(musicStore.get()),
    local: s.ayudantes.local,
    puente,
    chispas: areParticlesEnabled(),
  };
  // Primero el estado de cada uno (decide en qué piso anda); luego dónde está
  const estados = escenaMando({ ...entrada, ancla: null }).ayudantes;
  const paso = posesAyudantes(timeSec, mapa, mundo, { a: estados.a.estado, b: estados.b.estado });
  const escena = escenaMando({
    ...entrada,
    ...(paso ? { poses: paso.poses, visita: paso.piso !== AYUDANTES_PISO_HQ } : {}),
    globos: globosEn(timeSec, GLOBO_SEG),
  });
  mandoStore.setAyudantesInfo(escena.ayudantes);
  const guia = escena.instancias.find((f) => f.type === MANDO_GUIDE);
  cabezaGuia = guia ? { x: guia.x + GUIA_W / 2, y: guia.y } : null;
  const neon = lucesHQ(timeSec, puente, mapa, {
    quieto: quieto() || !areParticlesEnabled(),
    abierto: s.abierto,
  });
  if (!puente) return escena.instancias;

  const ahora = new Date();
  const t = Math.floor(tSec / CUADRO_SEC);
  const hora = `${dd(ahora.getHours())}:${dd(ahora.getMinutes())}`;
  const fuentes = fuentesPuente();
  const lock = s.abierto ? candado(s.candadoHasta, ahora.getTime()) : null;
  const avisando =
    escena.ayudantes.a.estado === 'avisando' || escena.ayudantes.b.estado === 'avisando';
  // El cable del de ruedas solo cuando trabaja parado en su consola
  const bEnCasa = !paso || !!paso.poses.b?.enCasa;
  const cable =
    escena.ayudantes.b.estado === 'trabajando' && bEnCasa
      ? { x: PARK.b.x - 6, y: PARK.b.y - 2 }
      : null;
  const canal =
    mapa && hayLugarCanal(mapa, puente)
      ? mesaDelCanal(s.canal, (s.canalAvisaHasta ?? 0) > ahora.getTime())
      : null;
  const clave = JSON.stringify([t, puente, hora, lock, avisando, !!cable, canal]);
  const cambio = cambiaron(fuentes);
  if (ultima?.clave !== clave || cambio) {
    ultima = {
      clave,
      capa: capaPuente({ o: puente, t, fuentes, hora, avisando, candado: lock, cable, canal }),
    };
  }
  const espacio = mapa ? espacioPiso(mapa) : null;
  // Los personajes primero: un clic sobre uno que está delante de una consola es suyo
  const ambiente = AMBIENTE_BASE && mapa ? ambienteBase(mapa, puente) : null;
  return [
    ...escena.instancias,
    ...(espacio ? [espacio] : []),
    ...ultima.capa,
    ...neon,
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

/**
 * Solo en las pruebas de punta a punta (`__PIXEL_AGENTS_E2E`): mover el reloj de los turnos, poner o quitar un aviso
 * y leer dónde anda cada ayudante, para grabar el paseo sin esperar una hora.
 */
if (
  typeof window !== 'undefined' &&
  (window as { __PIXEL_AGENTS_E2E?: boolean }).__PIXEL_AGENTS_E2E
) {
  const inicial = (window as { __mandoAyudantesReloj?: number }).__mandoAyudantesReloj;
  if (typeof inicial === 'number') relojAyudantesPrueba(inicial);
  (window as unknown as { __mandoAyudantes: unknown }).__mandoAyudantes = {
    reloj: (ms: number) => relojAyudantesPrueba(ms),
    aviso: (id: HelperId, detalle: string | null) =>
      detalle ? setHelperState(id, 'avisando', detalle) : clearHelperState(id),
    poses: () => ultimasPoses,
  };
}
