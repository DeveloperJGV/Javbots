import type { HumoCategory, HumoRecord, HumoStatus } from '../../../core/src/messages.js';
import { HUMO_FOTO_PATH } from './constants.js';

/** Las cuentas y los textos de la bitácora. Lo del mes se cuenta aquí, con la fecha de quien mira. */

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** El mes de una fecha, como número corrido (para compararlo y moverse de uno en uno). */
export const mesDe = (ms: number): number => {
  const d = new Date(ms);
  return d.getFullYear() * 12 + d.getMonth();
};
export const nombreMes = (mes: number): string => `${MESES[mes % 12]} de ${Math.floor(mes / 12)}`;

/** Los registros de un mes, del más viejo al más nuevo (como se van prendiendo). */
export const delMes = (records: readonly HumoRecord[], mes: number): HumoRecord[] =>
  records.filter((r) => mesDe(r.at) === mes).sort((a, b) => a.at - b.at);

export const pesos = (cents: number): string =>
  (cents / 100).toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  });
export const fecha = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
};

export interface ResumenMes {
  cuantos: number;
  gasto: number;
  /** Promedio de estrellas de los que tienen, o null. */
  promedio: number | null;
  mejor: HumoRecord | null;
  porCategoria: { categoria: HumoCategory; cuantos: number }[];
}

export function resumen(records: readonly HumoRecord[], cats: readonly HumoCategory[]): ResumenMes {
  const con = records.filter((r) => r.stars);
  const mejor = con.reduce<HumoRecord | null>((m, r) => (!m || r.stars! >= m.stars! ? r : m), null);
  return {
    cuantos: records.length,
    gasto: records.reduce((s, r) => s + (r.priceCents ?? 0), 0),
    promedio: con.length ? con.reduce((s, r) => s + r.stars!, 0) / con.length : null,
    mejor,
    porCategoria: cats
      .map((categoria) => ({
        categoria,
        cuantos: records.filter((r) => r.category === categoria.id).length,
      }))
      .filter((c) => c.cuantos > 0)
      .sort((a, b) => b.cuantos - a.cuantos),
  };
}

/** Lo que enseña la lista: todo o solo lo que va en frasco, y de una categoría si se eligió. */
export const filtrar = (
  records: readonly HumoRecord[],
  soloFrascos: boolean,
  categoria: string | null,
): HumoRecord[] =>
  records.filter(
    (r) => (!soloFrascos || r.jar) && (categoria === null || r.category === categoria),
  );

export const categoriaDe = (status: HumoStatus, id: string): HumoCategory =>
  status.categories.find((c) => c.id === id) ?? { id, name: 'Otra', icon: 'generico' };

/** La dirección de una foto (pide el token de la oficina). */
export const fotoUrl = (photo: string, token: string | null): string =>
  `${HUMO_FOTO_PATH}${encodeURIComponent(photo)}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
