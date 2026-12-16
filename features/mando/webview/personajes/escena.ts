import type { MandoLista } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_GLOBO,
  MANDO_GUIDE,
  MANDO_HELPER_A,
  MANDO_HELPER_B,
  MANDO_HELPER_VISITA_A,
  MANDO_HELPER_VISITA_B,
} from '../constants.js';
import { GUIA_CUADRADO, PARK_CUADRADO as PARK } from '../puente/cuadrado.js';
import { drawFlotante, drawJavbot, drawRodante } from './ayudantes.js';
import type { Canto } from './canta.js';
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
import { fraseGlobo, GLOBO_H, globoSprite } from './globo.js';
import { GUIA_H, guiaSprite } from './guia.js';
import { Lienzo } from './lienzo.js';
import type { PoseAyudante } from './paseo.js';

/**
 * Los personajes vivos del piso HQ, cuadro por cuadro: el guía en su tubo (en el lugar de la pieza MANDO_GUIDE del
 * plano) y los dos ayudantes a sus lados, con los Javbots de los agentes de esta oficina. Todo se acomoda respecto al
 * guía, así que si el plano lo mueve, ellos lo siguen.
 */

/** Un cuadro de animación cada 80 ms, como la maqueta. */
export const CUADRO_SEC = 0.08;
/** Cuánto mueve la boca el guía al abrir su panel. */
export const GUIA_HABLA_SEC = 1.8;

/** En el Puente: dónde empieza el sprite del guía en la capa y la profundidad de su plataforma. */
const PUENTE_GUIA: readonly [number, number] = [GUIA_CUADRADO.x, GUIA_CUADRADO.y];
const PUENTE_GUIA_Z = GUIA_CUADRADO.z;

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

/** Sin el Puente de la maqueta: dónde se para cada ayudante junto a la pieza del guía (sus pies). */
export function casaJuntoGuia(a: {
  x: number;
  y: number;
}): Record<HelperId, { x: number; y: number }> {
  return {
    a: { x: a.x + FLOTANTE_PIES[0], y: a.y + FLOTANTE_PIES[1] },
    b: { x: a.x + RODANTE_PIES[0], y: a.y + RODANTE_PIES[1] },
  };
}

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
  /** Canta (música con letra y tiempos). */
  cantando?: Canto | null;
  /** Silba (música sin letra). */
  silbando?: boolean;
  /** Qué ayudante es el de esta oficina. */
  local: HelperId;
  /** La esquina del Puente de la maqueta en el mundo: el guía y sus ayudantes van en sus lugares de la maqueta. */
  puente?: { x: number; y: number } | null;
  /** Las chispas del tubo (el ajuste de partículas de la oficina). */
  chispas?: boolean;
  /**
   * Dónde anda cada ayudante (personajes/paseo.ts; null: en otro piso). Sin esto, cada uno parado en su consola, como
   * antes.
   */
  poses?: Record<HelperId, PoseAyudante | null>;
  /** Fuera del HQ (la azotea): se ven, pero un clic no abre el panel del HQ. */
  visita?: boolean;
  /** De visita: quién tiene su globito abierto (personajes/globo.ts). */
  globos?: Record<HelperId, boolean>;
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

/** Andando: hacia dónde va y si corre. */
export interface Andar {
  dir: 1 | -1;
  prisa: boolean;
}

export function flotanteSprite(
  estado: HelperEstado,
  t: number,
  chispas: readonly boolean[],
  andar?: Andar | null,
): SpriteData {
  const c = new Lienzo(FLOTANTE_W, FLOTANTE_H);
  const pose = flotantePose(estado, t, chispas.length, chispas);
  // Al andar flota: sube y baja más, ladea la cabeza hacia donde va y deja una estela
  if (andar) Object.assign(pose, { still: false, tilt: andar.dir, glide: andar.dir });
  drawFlotante(c, FLOTANTE_X, FLOTANTE_Y, pose);
  return c.sprite();
}

/** El lienzo del de ruedas cuando anda: ancho, para que sus Javbots lo sigan por detrás hacia cualquier lado. */
const RODANTE_ANDA_W = 80;
const RODANTE_ANDA_X = 40;

export function rodanteSprite(
  estado: HelperEstado,
  t: number,
  chispas: readonly boolean[],
  andar?: Andar | null,
): SpriteData {
  if (!andar) {
    const c = new Lienzo(RODANTE_W, RODANTE_H);
    drawRodante(c, RODANTE_X, RODANTE_Y, rodantePose(estado, t, chispas.length));
    if (estado !== 'esperando')
      chispas.forEach((chispa, i) =>
        drawJavbot(c, RODANTE_X + JAVBOT_X0 + i * JAVBOT_PASO, RODANTE_Y, t + i * 3, false, chispa),
      );
    return c.sprite();
  }
  // Al andar rueda: las ruedas giran, mira hacia donde va y guarda la lupa; sus Javbots van detrás, caminando
  const c = new Lienzo(RODANTE_ANDA_W, RODANTE_H);
  const pose = rodantePose(estado, t, chispas.length);
  drawRodante(c, RODANTE_ANDA_X, RODANTE_Y, {
    ...pose,
    screen: pose.screen === 'blocks' ? 'eyes' : pose.screen,
    look: [andar.dir, 0],
    dir: andar.dir,
    lupa: 0,
    moving: true,
  });
  if (estado !== 'esperando')
    chispas.forEach((chispa, i) =>
      drawJavbot(
        c,
        RODANTE_ANDA_X - andar.dir * (JAVBOT_X0 - 6 + i * JAVBOT_PASO),
        RODANTE_Y,
        t + i * 3,
        true,
        chispa,
      ),
    );
  return c.sprite();
}

/** Medio aparecer: solo una parte de los pixeles, en un tramado fijo (como si se materializara). */
const TRAMA = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
export function desvanecer(s: SpriteData, visible: number): SpriteData {
  if (visible >= 1) return s;
  const k = Math.max(0, visible) * 16;
  return s.map((fila, y) => fila.map((col, x) => (TRAMA[y & 3][x & 3] < k ? col : '')));
}

let ultima: { clave: string; escena: Escena } | null = null;

/** Los personajes del cuadro. Mismo cuadro y mismo estado: las mismas instancias (no se redibuja). */
export function escenaMando(e: EscenaEntrada): Escena {
  const vencidas = tareasVencidas(e.lista);
  const ayudantes = {
    a: helperInfo('a', e.local, e.agentes, vencidas),
    b: helperInfo('b', e.local, e.agentes, vencidas),
  };
  if (!e.ancla && !e.poses) return { instancias: [], ayudantes };
  const t = Math.floor(e.timeSec / CUADRO_SEC);
  const bots = javbotsDe(e.agentes);
  const chispas = { a: e.local === 'a' ? bots : [], b: e.local === 'b' ? bots : [] };
  const clave = JSON.stringify([
    t,
    e.ancla,
    e.abierto,
    e.hablando,
    e.cantando ?? null,
    e.silbando ?? false,
    ayudantes,
    chispas,
    e.puente ?? null,
    e.chispas ?? true,
    e.poses ?? null,
    e.visita ?? false,
    e.visita ? (e.globos ?? null) : null,
  ]);
  if (ultima?.clave === clave) return ultima.escena;

  const instancias: FurnitureInstance[] = [];
  const o = e.puente;
  // Dónde se para cada uno en su consola (sin paseo, o mientras está en ella)
  let parado: Record<HelperId, { x: number; y: number }> | null = null;
  if (e.ancla) {
    const { x, y, zY } = e.ancla;
    // En el Puente: el tubo al centro y los ayudantes estacionados
    const gx = o ? o.x + PUENTE_GUIA[0] : x;
    const gy = o ? o.y + PUENTE_GUIA[1] : y + PIEZA_GUIA_H - GUIA_H;
    parado = {
      a: o ? { x: o.x + PARK.a.x, y: o.y + PARK.a.y } : casaJuntoGuia({ x, y }).a,
      b: o ? { x: o.x + PARK.b.x, y: o.y + PARK.b.y } : casaJuntoGuia({ x, y }).b,
    };
    instancias.push({
      type: MANDO_GUIDE,
      sprite: guiaSprite({
        t,
        open: e.abierto,
        talk: e.hablando,
        sing: e.cantando,
        whistle: e.silbando,
        blink: t % 48 < 2,
        chispas: e.chispas ?? true,
      }),
      x: gx,
      y: gy,
      zY: o ? o.y + PUENTE_GUIA_Z : zY,
    });
  }
  const donde = (id: HelperId) => {
    if (!e.poses) return parado ? { ...parado[id], andar: null, visible: 1, z: undefined } : null;
    const p = e.poses[id];
    if (!p) return null;
    return {
      x: p.x,
      y: p.y,
      andar: p.moviendo ? { dir: p.dir, prisa: p.prisa } : null,
      visible: p.visible,
      z: p.z,
    };
  };
  const fa = donde('a');
  if (fa)
    instancias.push({
      type: e.visita ? MANDO_HELPER_VISITA_A : MANDO_HELPER_A,
      sprite: desvanecer(flotanteSprite(ayudantes.a.estado, t, chispas.a, fa.andar), fa.visible),
      x: fa.x - FLOTANTE_X,
      y: fa.y - FLOTANTE_Y,
      zY: fa.z ?? fa.y,
    });
  const rb = donde('b');
  if (rb) {
    const x0 = rb.andar ? RODANTE_ANDA_X : RODANTE_X;
    instancias.push({
      type: e.visita ? MANDO_HELPER_VISITA_B : MANDO_HELPER_B,
      sprite: desvanecer(rodanteSprite(ayudantes.b.estado, t, chispas.b, rb.andar), rb.visible),
      x: rb.x - x0,
      y: rb.y - RODANTE_Y,
      zY: rb.z ?? rb.y,
    });
  }
  // De visita, un clic les abre un globito: si tienen algo pendiente o si todo está en orden
  if (e.visita)
    for (const id of ['a', 'b'] as const) {
      const cuerpo = instancias.find(
        (f) => f.type === (id === 'a' ? MANDO_HELPER_VISITA_A : MANDO_HELPER_VISITA_B),
      );
      if (!e.globos?.[id] || !cuerpo) continue;
      const sprite = globoSprite(fraseGlobo(ayudantes[id].estado));
      const tope = Math.max(
        0,
        cuerpo.sprite.findIndex((fila) => fila.some((c) => c !== '')),
      );
      const pies = id === 'a' ? fa : rb;
      instancias.push({
        type: MANDO_GLOBO,
        sprite,
        x: Math.round((pies?.x ?? cuerpo.x) - sprite[0].length / 2),
        y: cuerpo.y + tope - GLOBO_H - 1,
        zY: Number.MAX_SAFE_INTEGER,
      });
    }
  const escena = { instancias, ayudantes };
  ultima = { clave, escena };
  return escena;
}
