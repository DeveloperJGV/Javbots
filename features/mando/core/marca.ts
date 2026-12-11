/**
 * The mark of a task of the "Mando" list (FORMATO-MANDO v1): the last line of its notes, alone,
 *
 *     [mando:v1 id=<id> n=<n> o=<origin> r=<repeat> h=<HH:MM>]
 *
 * Everything above it is the owner's own text and is never touched. Pure: no files, no network.
 */

/** Length and alphabet of a series id. */
export const MANDO_ID_LENGTH = 10;
export const MANDO_ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

const ID_RE = /^[a-z0-9]{10}$/;
const N_RE = /^[1-9]\d{0,5}$/;
const ORIGIN_RE = /^(suelta|(taller|proyecto|cerebro|farmacia):[^\s\]]+)$/;
const REPEAT_RE = /^([dsm][1-9]\d{0,2}|a1)$/;
const HOUR_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const MARK_LINE_RE = /^\[mando:v1( [a-z]+=[^\s\]]+)*\]$/;
/** Any mark-looking line (another version, or a broken one): kept as it is, never rewritten. */
const FOREIGN_LINE_RE = /^\[mando:[^\]]*\]$/;

export interface MandoMarca {
  /** The series: made by whoever creates the task, never changes. */
  id: string;
  /** Round of the series, from 1. id + n name one task. */
  n: number;
  /** Where it comes from: suelta | taller:<x> | proyecto:<x> | cerebro:<x>. */
  o: string;
  /** Repeat: d<N> days, s<N> weeks, m<N> months, a1 every year. */
  r?: string;
  /** Local hour shown with the task, 24 h. */
  h?: string;
}

export interface NotasLeidas {
  /** The owner's free text (the notes without the mark line). */
  texto: string;
  marca?: MandoMarca;
  /** A mark line this code doesn't understand: kept as it is under the text, and the task is left unmarked. */
  ajena?: string;
}

export const esId = (v: string): boolean => ID_RE.test(v);
export const esRepeticion = (v: string): boolean => REPEAT_RE.test(v);
export const esHora = (v: string): boolean => HOUR_RE.test(v);
export const esOrigen = (v: string): boolean => ORIGIN_RE.test(v);

/** "<id>#<n>": one concrete task of a series (also the key in mando.json). */
export const claveDe = (m: Pick<MandoMarca, 'id' | 'n'>): string => `${m.id}#${m.n}`;

/** Reads a mark line; undefined when it isn't a valid v1 mark. */
export function leerMarca(linea: string): MandoMarca | undefined {
  if (!MARK_LINE_RE.test(linea)) return undefined;
  const campos = new Map<string, string>();
  for (const par of linea.slice('[mando:v1'.length, -1).trim().split(' ')) {
    if (!par) continue;
    const eq = par.indexOf('=');
    const k = par.slice(0, eq);
    if (campos.has(k)) return undefined;
    campos.set(k, par.slice(eq + 1));
  }
  const id = campos.get('id') ?? '';
  const n = campos.get('n') ?? '';
  const o = campos.get('o') ?? '';
  const r = campos.get('r');
  const h = campos.get('h');
  if (!esId(id) || !N_RE.test(n) || !esOrigen(o)) return undefined;
  if (r !== undefined && !esRepeticion(r)) return undefined;
  if (h !== undefined && !esHora(h)) return undefined;
  for (const k of campos.keys()) if (!['id', 'n', 'o', 'r', 'h'].includes(k)) return undefined;
  return { id, n: Number(n), o, ...(r ? { r } : {}), ...(h ? { h } : {}) };
}

/** Writes a mark line, always in the same order. */
export function escribirMarca(m: MandoMarca): string {
  let s = `[mando:v1 id=${m.id} n=${m.n} o=${m.o}`;
  if (m.r) s += ` r=${m.r}`;
  if (m.h) s += ` h=${m.h}`;
  return `${s}]`;
}

/** Splits a task's notes into the owner's text and the mark (if its last line is one). */
export function leerNotas(notas: string | undefined): NotasLeidas {
  const limpio = (notas ?? '').replace(/\r\n/g, '\n').replace(/\s+$/, '');
  const corte = limpio.lastIndexOf('\n');
  const ultima = limpio.slice(corte + 1).trim();
  const texto = corte < 0 ? '' : limpio.slice(0, corte).replace(/\s+$/, '');
  const marca = leerMarca(ultima);
  if (marca) return { texto, marca };
  if (FOREIGN_LINE_RE.test(ultima)) return { texto, ajena: ultima };
  return { texto: limpio };
}

/** The notes again: the owner's text, then the mark (or the foreign mark line) as the last line. */
export function escribirNotas(texto: string, marca?: MandoMarca, ajena?: string): string {
  const libre = texto.replace(/\r\n/g, '\n').replace(/\s+$/, '');
  const ultima = marca ? escribirMarca(marca) : (ajena ?? '');
  if (!ultima) return libre;
  return libre ? `${libre}\n${ultima}` : ultima;
}

/** A new series id: MANDO_ID_LENGTH characters of a-z0-9. */
export function nuevoId(random: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < MANDO_ID_LENGTH; i++)
    s +=
      MANDO_ID_ALPHABET[Math.floor(random() * MANDO_ID_ALPHABET.length) % MANDO_ID_ALPHABET.length];
  return s;
}

/** The mark a task written by hand gets when it is first seen. */
export const marcaDeAdopcion = (random?: () => number): MandoMarca => ({
  id: nuevoId(random),
  n: 1,
  o: 'suelta',
});
