import type { MandoLista } from '../../../../core/src/messages.js';
import type { FlotanteOpts, RodanteOpts } from './ayudantes.js';

/**
 * Qué hace cada ayudante del HQ. Cada uno representa una máquina: el de esta oficina sale de lo que la oficina ya sabe
 * (sus agentes y la Lista); el de la otra queda «esperando» hasta que alguien lo alimente con `setHelperState`.
 */

export type HelperId = 'a' | 'b';
export type HelperEstado = 'trabajando' | 'esperando' | 'avisando';

/** Lo que importa de un agente de la oficina para los ayudantes. */
export interface AgenteResumen {
  /** Trabaja ahora (no terminó su turno). */
  activo: boolean;
  /** Espera permiso para seguir. */
  permiso: boolean;
  /** Cuántos sub-agentes tiene ahora. */
  subagentes: number;
}

export interface HelperInfo {
  estado: HelperEstado;
  /** Qué dice al pasar el cursor. */
  detalle: string;
}

/** Cuadritos (Javbots) del alto y Javbots fuera del bajito: uno por agente activo, hasta este tope. */
export const JAVBOTS_MAX = 4;

/** Sin conexión con la otra oficina (hasta que llegue el tablero de conexiones). */
export const HELPER_SIN_CONEXION: HelperInfo = {
  estado: 'esperando',
  detalle: 'sin conexión con la otra oficina',
};

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Tareas vencidas de la Lista: no hechas, con fecha antes de hoy (la misma regla que el panel). */
export function tareasVencidas(lista: MandoLista | undefined): number {
  if (!lista) return 0;
  return lista.tareas.filter((t) => !t.hecha && !!t.due && t.due < lista.hoy).length;
}

/**
 * El ayudante de esta oficina: «avisando» si algún agente espera permiso o hay tareas vencidas en la Lista,
 * «trabajando» si hay agentes activos, «esperando» si no.
 */
export function estadoLocal(agentes: readonly AgenteResumen[], vencidas: number): HelperInfo {
  const permiso = agentes.filter((a) => a.permiso).length;
  const activos = agentes.filter((a) => a.activo).length;
  if (permiso > 0)
    return {
      estado: 'avisando',
      detalle: `${plural(permiso, 'agente espera', 'agentes esperan')} permiso`,
    };
  if (vencidas > 0)
    return {
      estado: 'avisando',
      detalle: `${plural(vencidas, 'tarea vencida', 'tareas vencidas')} en la Lista`,
    };
  if (activos > 0)
    return {
      estado: 'trabajando',
      detalle: `${plural(activos, 'agente activo', 'agentes activos')}`,
    };
  return { estado: 'esperando', detalle: 'sin agentes activos' };
}

/* ============================ lo que viene de fuera ============================ */

const externos = new Map<HelperId, HelperInfo>();
const oyentes = new Set<() => void>();

/**
 * Pone el estado de un ayudante desde fuera (el tablero de conexiones dirá así cómo está la otra oficina). Gana sobre
 * la regla local mientras no se limpie con `clearHelperState`.
 */
export function setHelperState(id: HelperId, estado: HelperEstado, detalle: string): void {
  externos.set(id, { estado, detalle });
  for (const f of oyentes) f();
}

export function clearHelperState(id: HelperId): void {
  if (externos.delete(id)) for (const f of oyentes) f();
}

export function onHelperState(f: () => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** El estado de un ayudante: el que se le puso, la regla local si es el de esta oficina, o sin conexión. */
export function helperInfo(
  id: HelperId,
  local: HelperId,
  agentes: readonly AgenteResumen[],
  vencidas: number,
): HelperInfo {
  return externos.get(id) ?? (id === local ? estadoLocal(agentes, vencidas) : HELPER_SIN_CONEXION);
}

/* ============================ cómo se ve cada estado ============================ */

/**
 * El alto que flota (hoja de la maqueta): trabajando, cabeza cian y sus Javbots en órbita; esperando, magenta que
 * respira con los cuadritos en el pecho; avisando, magenta con «!». Los 4 cuadritos están siempre: los que trabajan
 * orbitan y los demás descansan en el pecho. Al avisar orbita al menos uno.
 */
export function flotantePose(
  estado: HelperEstado,
  t: number,
  javbots: number,
  chispas: readonly boolean[],
): FlotanteOpts {
  const n = Math.max(0, Math.min(JAVBOTS_MAX, javbots));
  if (estado === 'trabajando') {
    const orbit = Math.max(1, n);
    return { t, mood: 'calm', orbit, docked: JAVBOTS_MAX - orbit, chispas };
  }
  if (estado === 'esperando')
    return { t, mood: 'wait', breathe: true, orbit: 0, docked: JAVBOTS_MAX, tilt: 1, still: true };
  const orbit = Math.max(1, n);
  return { t, mood: 'wait', alert: true, orbit, docked: JAVBOTS_MAX - orbit, chispas };
}

/**
 * El bajito con ruedas (hoja de la maqueta): trabajando, saca la lupa, revisa y destella; esperando, juega bloques
 * en su pantalla y a ratos levanta la vista; avisando, habla con la antena parpadeando.
 */
export function rodantePose(estado: HelperEstado, t: number, javbotsFuera: number): RodanteOpts {
  if (estado === 'trabajando') {
    const cyc = t % 60;
    const lupa = cyc < 20 ? Math.min(6, cyc >> 1) : cyc < 30 ? 6 : Math.max(0, 6 - (cyc - 30));
    return {
      t,
      screen: 'eyes',
      look: [1, 0],
      lupa,
      dir: 1,
      flash: cyc >= 24 && cyc < 34,
      door: javbotsFuera > 0,
    };
  }
  if (estado === 'esperando')
    return { t, screen: (t / 12) % 9 > 6.5 ? 'eyes' : 'blocks', look: [-1, -1] };
  return { t, screen: 'talk', look: [0, 0], blink: true, door: javbotsFuera > 0 };
}
