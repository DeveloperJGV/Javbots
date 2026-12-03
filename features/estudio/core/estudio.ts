/**
 * The studio's reading of a video project, from the text of its files. Pure, no disk: the server lists the folders
 * and hands the texts here.
 *
 * A project is read by its own conventions (all optional):
 * - work orders, one folder each under the orders folder (by default `ia/encargos`): `ENCARGO.md` / `ENCARGO-N.md`
 *   say what is asked, `INFORME.md` / `INFORME-N.md` what was done, and an informe ends with a line `LISTO` (or
 *   `LISTO N`) when version N is finished; `PREGUNTAS.md` holds the questions waiting for an answer;
 * - exported videos, one folder each under the output folder (by default `salida`);
 * - recordings, in a folder of their own, used once a cut's JSON names them.
 */

import { limpiarPendiente } from '../../mando/core/proyectos.js';

/** Where a work order is: asked for (no report yet), in progress (reported, not finished) or finished. */
export type EtapaTrabajo = 'pedido' | 'enCurso' | 'listo';

/** Stages in the order the studio shows them. */
export const ETAPAS: readonly EtapaTrabajo[] = ['enCurso', 'pedido', 'listo'];

const ENCARGO_RE = /^ENCARGO(?:[-_ ](\d+))?\.md$/i;
const INFORME_RE = /^INFORME(?:[-_ ](\d+))?\.md$/i;
const LISTO_RE = /^\s*\**LISTO\**(?:\s+(\d+))?\s*\**\s*$/gim;
/** Files with these extensions are videos. */
export const VIDEO_EXT_RE = /\.(mp4|mov|mkv|webm|avi|m4v)$/i;

/** The version a file name carries: `ENCARGO.md` is 1, `ENCARGO-3.md` is 3. Null when it isn't one of them. */
function version(nombre: string, re: RegExp): number | null {
  const m = re.exec(nombre);
  if (!m) return null;
  return m[1] ? Number(m[1]) : 1;
}

/** The highest version a report says is finished (`LISTO` alone is 1); 0 when it says none. */
export function versionLista(texto: string): number {
  let max = 0;
  for (const m of texto.matchAll(LISTO_RE)) max = Math.max(max, m[1] ? Number(m[1]) : 1);
  return max;
}

/**
 * A work order's stage, from the names of its files and the texts of its reports (by file name). Finished when a
 * report says LISTO for the latest version asked for; in progress when there is a report; asked for when there is
 * only the order. Null when the folder has neither (it isn't a work order).
 */
export function etapaDeTrabajo(
  nombres: readonly string[],
  informes: Readonly<Record<string, string>>,
): EtapaTrabajo | null {
  let pedida = 0;
  let hayInforme = false;
  for (const n of nombres) {
    const e = version(n, ENCARGO_RE);
    if (e !== null) pedida = Math.max(pedida, e);
    if (version(n, INFORME_RE) !== null) hayInforme = true;
  }
  if (!pedida && !hayInforme) return null;
  const lista = Math.max(0, ...Object.values(informes).map(versionLista));
  if (lista > 0 && lista >= Math.max(pedida, 1)) return 'listo';
  return hayInforme ? 'enCurso' : 'pedido';
}

/** The report files of a folder (their texts are what etapaDeTrabajo reads). */
export const esInforme = (nombre: string): boolean => INFORME_RE.test(nombre);

/** A questions file: `PREGUNTAS.md` (or `PREGUNTAS-N.md`). */
export const esPreguntas = (nombre: string): boolean =>
  /^PREGUNTAS(?:[-_ ]\d+)?\.md$/i.test(nombre);

const NUMERADA_RE = /^ ?(\d+)[.)]\s+(.*)$/;
const CASILLA_RE = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;
const RESPUESTA_RE = /(contestad[ao]|respondid[ao]|resuelt[ao]|decidid[ao])/i;
const CERCA_RE = /^\s*(```|~~~)/;

/**
 * The questions still waiting for an answer: each top-level numbered item of the file, unless its own lines say it was
 * answered («Contestada», «Respondida», «Resuelta», «Decidida»), and each open checkbox. Code blocks are skipped.
 */
export function preguntasAbiertas(texto: string): string[] {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  const abiertas: string[] = [];
  let actual: { texto: string; contestada: boolean } | null = null;
  let enCodigo = false;
  const cerrar = () => {
    if (actual && !actual.contestada) {
      const t = limpiarPendiente(actual.texto);
      if (t) abiertas.push(t);
    }
    actual = null;
  };
  for (const linea of lineas) {
    if (CERCA_RE.test(linea)) {
      enCodigo = !enCodigo;
      continue;
    }
    if (enCodigo) continue;
    const casilla = CASILLA_RE.exec(linea);
    if (casilla) {
      cerrar();
      if (casilla[1] === ' ') {
        const t = limpiarPendiente(casilla[2]);
        if (t) abiertas.push(t);
      }
      continue;
    }
    const n = NUMERADA_RE.exec(linea);
    if (n) {
      cerrar();
      actual = { texto: n[2], contestada: RESPUESTA_RE.test(n[2]) };
      continue;
    }
    if (/^#{1,6}\s/.test(linea)) {
      cerrar();
      continue;
    }
    if (actual && RESPUESTA_RE.test(linea)) actual.contestada = true;
  }
  cerrar();
  return abiertas;
}

/** A recording's name as a cut's JSON may write it: its last path part, in lower case. */
export const nombreGrabacion = (ruta: string): string =>
  (ruta.split(/[\\/]/).pop() ?? '').toLowerCase();

/**
 * The recordings a cut's JSON names (any string value that ends in a video extension, at any depth), as
 * nombreGrabacion gives them. A broken JSON names none.
 */
export function grabacionesNombradas(texto: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(texto);
  } catch {
    return [];
  }
  const out = new Set<string>();
  const visitar = (v: unknown, prof: number): void => {
    if (prof > 12) return;
    if (typeof v === 'string') {
      if (VIDEO_EXT_RE.test(v)) out.add(nombreGrabacion(v));
    } else if (Array.isArray(v)) for (const x of v) visitar(x, prof + 1);
    else if (v && typeof v === 'object') for (const x of Object.values(v)) visitar(x, prof + 1);
  };
  visitar(data, 0);
  return [...out];
}

/** A work order's name without its leading date (`2026-01-05-primer-corte` → `primer corte`), for small screens. */
export function nombreCorto(carpeta: string): string {
  const sin = carpeta
    .replace(/^\d{4}-\d{2}-\d{2}[-_ ]?/, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return sin || carpeta;
}
