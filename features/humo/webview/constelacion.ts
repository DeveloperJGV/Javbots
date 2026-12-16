import type { HumoRecord } from '../../../core/src/messages.js';
import { seeded } from '../../jardin/webview/ambiente/azar.js';
import { CONSTELACION } from './constants.js';
import { registrosDelMes } from './humoStore.js';

/**
 * La constelación del mes: una estrella por registro, en el orden en que pasaron, y más brillo con más estrellas.
 * Cada una cae siempre en el mismo lugar (sale de su id), así que crece sin que las demás brinquen de altura.
 */

export interface Estrella {
  id: string;
  x: number;
  y: number;
  /** 0 (sin calificar) a 5. */
  brillo: number;
}
export interface Constelacion {
  estrellas: Estrella[];
}

const semilla = (id: string): number =>
  [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Reparte las estrellas en un cuadro de `w` x `h`. Pocas van juntas al centro, no regadas de orilla a orilla. */
export function armarConstelacion(
  records: readonly Pick<HumoRecord, 'id' | 'stars'>[],
  w: number,
  h: number,
  junta: number,
): Constelacion {
  const van = records.slice(-CONSTELACION.max);
  const paso = Math.min(junta, w / Math.max(1, van.length));
  const x0 = (w - paso * van.length) / 2;
  let antes = h / 2;
  const estrellas = van.map((r, i) => {
    const azar = seeded(semilla(r.id));
    let y = Math.round(azar() * (h - 1));
    // Dos seguidas a la misma altura hacen una raya: se separan
    if (Math.abs(y - antes) < h * 0.2) y = Math.round((y + h * 0.45) % (h - 1));
    antes = y;
    return {
      id: r.id,
      x: Math.round(x0 + paso * (i + 0.25 + azar() * 0.5)),
      y,
      brillo: r.stars ?? 0,
    };
  });
  return { estrellas };
}

let ultima: { de: unknown; c: Constelacion } | null = null;
/** La de este mes en el cielo de la azotea, o null sin bitácora o sin registros. */
export function constelacionDelCielo(): Constelacion | null {
  const records = registrosDelMes();
  if (!records?.length) return null;
  if (ultima?.de !== records) {
    const { x, y, w, h, junta } = CONSTELACION;
    const { estrellas } = armarConstelacion(records, w, h, junta);
    ultima = {
      de: records,
      c: { estrellas: estrellas.map((e) => ({ ...e, x: e.x + x, y: e.y + y })) },
    };
  }
  return ultima.c;
}
