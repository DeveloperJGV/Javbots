import type { MandoLista } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import { MANDO_GUIDE, MANDO_HELPER_A, MANDO_HELPER_B } from '../constants.js';
import { PARK } from '../puente/dibujo.js';
import { drawFlotante, drawJavbot, drawRodante } from './ayudantes.js';
import {
  type AgenteResumen,
  flotantePose,
  type HelperEstado,
  type HelperId,
  type HelperInfo,
  helperInfo,
  JAVBOTS_MAX,
  rodantePose,
  tareasVencidas,
} from './estados.js';
import { GUIA_H, guiaSprite } from './guia.js';
import { Lienzo } from './lienzo.js';

/**
 * Los personajes vivos del piso HQ, cuadro por cuadro: el guía en su tubo (en el lugar de la pieza MANDO_GUIDE del
 * plano) y los dos ayudantes a sus lados, con los Javbots de los agentes de esta oficina. Todo se acomoda respecto al
 * guía, así que si el plano lo mueve, ellos lo siguen.
 */

/** Un cuadro de animación cada 80 ms, como la maqueta. */
export const CUADRO_SEC = 0.08;
/** Cuánto mueve la boca el guía al abrir su panel. */
export const GUIA_HABLA_SEC = 1.8;

/** En el Puente: dónde empieza el sprite del guía en la capa de la maqueta y la profundidad de su plataforma. */
const PUENTE_GUIA: readonly [number, number] = [51, 22];
const PUENTE_GUIA_Z = 88;

/** Medidas de la pieza del guía en el plano (48 x 64): el sprite vivo apoya su base en la misma orilla de abajo. */
const PIEZA_GUIA_H = 64;
/** El alto: sus pies, respecto a la esquina de la pieza del guía (una loseta y media a su izquierda). */
const FLOTANTE_PIES: readonly [number, number] = [-24, 62];
const FLOTANTE_W = 24;
const FLOTANTE_H = 31;
const FLOTANTE_X = 12;
const FLOTANTE_Y = 29;
/** El bajito: sus pies, a la derecha del tapete; sus Javbots salen a su derecha, en fila. */
const RODANTE_PIES: readonly [number, number] = [88, 78];
const RODANTE_W = 44;
const RODANTE_H = 20;
const RODANTE_X = 8;
const RODANTE_Y = 18;
const JAVBOT_X0 = 18;
const JAVBOT_PASO = 5;

/** Dónde quedó la pieza del guía en el piso que se ve (null: el piso no tiene guía). */
export interface AnclaGuia {
  x: number;
  y: number;
  zY: number;
}

export interface EscenaEntrada {
  ancla: AnclaGuia | null;
  timeSec: number;
  agentes: readonly AgenteResumen[];
  lista?: MandoLista;
  /** El HQ abierto (lentes abajo, tubo magenta). */
  abierto: boolean;
  /** Mueve la boca. */
  hablando: boolean;
  /** Qué ayudante es el de esta oficina. */
  local: HelperId;
  /** La esquina del Puente de la maqueta en el mundo: el guía y sus ayudantes van en sus lugares de la maqueta. */
  puente?: { x: number; y: number } | null;
  /** Las chispas del tubo (el ajuste de partículas de la oficina). */
  chispas?: boolean;
}

export interface Escena {
  instancias: FurnitureInstance[];
  ayudantes: Record<HelperId, HelperInfo>;
}

/** Javbots que se dibujan (uno por agente activo, hasta el tope) y cuáles llevan chispa (tienen sub-agentes). */
export function javbotsDe(agentes: readonly AgenteResumen[]): boolean[] {
  return agentes
    .filter((a) => a.activo)
    .slice(0, JAVBOTS_MAX)
    .map((a) => a.subagentes > 0);
}

export function flotanteSprite(
  estado: HelperEstado,
  t: number,
  chispas: readonly boolean[],
): SpriteData {
  const c = new Lienzo(FLOTANTE_W, FLOTANTE_H);
  drawFlotante(c, FLOTANTE_X, FLOTANTE_Y, flotantePose(estado, t, chispas.length, chispas));
  return c.sprite();
}

export function rodanteSprite(
  estado: HelperEstado,
  t: number,
  chispas: readonly boolean[],
): SpriteData {
  const c = new Lienzo(RODANTE_W, RODANTE_H);
  drawRodante(c, RODANTE_X, RODANTE_Y, rodantePose(estado, t, chispas.length));
  if (estado !== 'esperando')
    chispas.forEach((chispa, i) =>
      drawJavbot(c, RODANTE_X + JAVBOT_X0 + i * JAVBOT_PASO, RODANTE_Y, t + i * 3, false, chispa),
    );
  return c.sprite();
}

let ultima: { clave: string; escena: Escena } | null = null;

/** Los personajes del cuadro. Mismo cuadro y mismo estado: las mismas instancias (no se redibuja). */
export function escenaMando(e: EscenaEntrada): Escena {
  const vencidas = tareasVencidas(e.lista);
  const ayudantes = {
    a: helperInfo('a', e.local, e.agentes, vencidas),
    b: helperInfo('b', e.local, e.agentes, vencidas),
  };
  if (!e.ancla) return { instancias: [], ayudantes };
  const t = Math.floor(e.timeSec / CUADRO_SEC);
  const bots = javbotsDe(e.agentes);
  const chispas = { a: e.local === 'a' ? bots : [], b: e.local === 'b' ? bots : [] };
  const clave = JSON.stringify([
    t,
    e.ancla,
    e.abierto,
    e.hablando,
    ayudantes,
    chispas,
    e.puente ?? null,
    e.chispas ?? true,
  ]);
  if (ultima?.clave === clave) return ultima.escena;

  const { x, y, zY } = e.ancla;
  const o = e.puente;
  // En el Puente de la maqueta: el tubo en su lugar (su sprite empieza en 51, 22) y los ayudantes estacionados
  const gx = o ? o.x + PUENTE_GUIA[0] : x;
  const gy = o ? o.y + PUENTE_GUIA[1] : y + PIEZA_GUIA_H - GUIA_H;
  const fx = o ? o.x + PARK.a.x : x + FLOTANTE_PIES[0];
  const fy = o ? o.y + PARK.a.y : y + FLOTANTE_PIES[1];
  const rx = o ? o.x + PARK.b.x : x + RODANTE_PIES[0];
  const ry = o ? o.y + PARK.b.y : y + RODANTE_PIES[1];
  const instancias: FurnitureInstance[] = [
    {
      type: MANDO_GUIDE,
      sprite: guiaSprite({
        t,
        open: e.abierto,
        talk: e.hablando,
        blink: t % 48 < 2,
        chispas: e.chispas ?? true,
      }),
      x: gx,
      y: gy,
      zY: o ? o.y + PUENTE_GUIA_Z : zY,
    },
    {
      type: MANDO_HELPER_A,
      sprite: flotanteSprite(ayudantes.a.estado, t, chispas.a),
      x: fx - FLOTANTE_X,
      y: fy - FLOTANTE_Y,
      zY: fy,
    },
    {
      type: MANDO_HELPER_B,
      sprite: rodanteSprite(ayudantes.b.estado, t, chispas.b),
      x: rx - RODANTE_X,
      y: ry - RODANTE_Y,
      zY: ry,
    },
  ];
  const escena = { instancias, ayudantes };
  ultima = { clave, escena };
  return escena;
}
