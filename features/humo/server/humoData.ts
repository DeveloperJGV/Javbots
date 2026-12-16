import * as fs from 'fs';
import * as path from 'path';

import type { HumoCategory, HumoDetail, HumoIcon, HumoRecord } from '../../../core/src/messages.js';
import {
  HUMO_DETAIL_MAX,
  HUMO_FILE,
  HUMO_FILE_MAX_BYTES,
  HUMO_FORMAT,
  HUMO_MAX_CATEGORIES,
  HUMO_MAX_DETAILS,
  HUMO_MAX_RECORDS,
  HUMO_NAME_MAX,
  HUMO_PHOTO_MAX_BYTES,
  HUMO_PHOTOS_DIR,
  HUMO_REVIEW_MAX,
} from './constants.js';

/**
 * Reads the log's backup (the same files the app writes: bitacora.json and fotos/). Nothing in it is trusted: each
 * field is checked and cut, a record that can't be read is skipped and counted, and nothing outside the folder is
 * ever opened, not even through a link. This module never writes.
 */

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Characters that don't belong in a text: controls and the odd line separators. Line breaks are kept apart. */
const isControl = (c: string): boolean => {
  const n = c.charCodeAt(0);
  return n < 32 || n === 127 || n === 0x2028 || n === 0x2029;
};
const clean = (v: string, keepBreaks: boolean): string =>
  [...v].map((c) => (isControl(c) && !(keepBreaks && c === '\n') ? ' ' : c)).join('');

/** One line of text, without control characters, cut to `max`. Undefined when there's nothing left. */
function line(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = clean(v.slice(0, max * 4), false)
    .replace(/\s+/g, ' ')
    .trim();
  return s ? s.slice(0, max) : undefined;
}

/** A longer text that keeps its line breaks. */
function paragraph(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined;
  const s = clean(v.slice(0, max * 2).replace(/\r\n?/g, '\n'), true).trim();
  return s ? s.slice(0, max) : undefined;
}

const number = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined;

const PHOTO_RE = /^[A-Za-z0-9_-]{1,64}\.jpg$/;
export const isHumoPhoto = (name: unknown): name is string =>
  typeof name === 'string' && PHOTO_RE.test(name);

const BUILTIN: readonly HumoCategory[] = [
  { id: '420', name: '420', icon: 'hoja' },
  { id: 'vapes', name: 'Vapes', icon: 'nube' },
  { id: 'tabaco', name: 'Tabaco', icon: 'flama' },
  { id: 'cremas', name: 'Cremas', icon: 'gota' },
  { id: 'comida', name: 'Comida', icon: 'taco' },
];
const ICONS: Readonly<Record<string, HumoIcon>> = {
  HOJA: 'hoja',
  NUBE: 'nube',
  FLAMA: 'flama',
  GOTA: 'gota',
  TACO: 'taco',
  GENERICO: 'generico',
};

const SHAPE: Readonly<Record<string, string>> = {
  FLOR: 'Flor',
  PRERROLADO: 'Prerrolado',
  COMESTIBLE: 'Comestible',
  EXTRACTO: 'Extracto',
  OTRO: 'Otro',
};
const STRAIN: Readonly<Record<string, string>> = {
  INDICA: 'Indica',
  SATIVA: 'Sativa',
  HIBRIDA: 'Híbrida',
};
const UNIT: Readonly<Record<string, string>> = {
  PORCENTAJE: '%',
  MG_POR_ML: ' mg/ml',
  MG: ' mg',
};
const REFILL: Readonly<Record<string, string>> = {
  DESECHABLE: 'Desechable',
  RECARGABLE: 'Recargable',
};
const own = (map: Readonly<Record<string, string>>, v: unknown): string | undefined =>
  typeof v === 'string' && Object.hasOwn(map, v) ? map[v] : undefined;

const list = (v: unknown): string | undefined =>
  Array.isArray(v)
    ? line(
        v
          .map((x) => line(x, 40))
          .filter(Boolean)
          .slice(0, 12)
          .join(', '),
        HUMO_DETAIL_MAX,
      )
    : undefined;

/** What the app's special cards say, plus the free fields, as label and text. */
function detailsOf(raw: Json, extra: Json): HumoDetail[] {
  const out: HumoDetail[] = [];
  const add = (label: string, value: string | undefined) => {
    if (value && out.length < HUMO_MAX_DETAILS) out.push({ label, value });
  };
  const amount = (v: unknown, unit: string) => {
    const n = number(v, 0, 1_000_000);
    return n === undefined ? undefined : `${n}${unit}`;
  };
  if (extra.tipo === 'cannabis') {
    add('Forma', own(SHAPE, extra.forma));
    add('Cepa', line(extra.cepa, HUMO_DETAIL_MAX));
    add('Tipo', own(STRAIN, extra.tipoCepa));
    add('THC', amount(extra.thc, '%'));
    add('CBD', amount(extra.cbd, '%'));
    add('Cantidad', number(extra.gramos, 0.001, 100_000) ? amount(extra.gramos, ' g') : undefined);
    add('Efectos', list(extra.efectos));
    add('Sabores', list(extra.sabores));
  } else if (extra.tipo === 'nicotina') {
    add('Sabor', line(extra.sabor, HUMO_DETAIL_MAX));
    add('Nicotina', amount(extra.nicotina, own(UNIT, extra.unidad) ?? ''));
    add('Cantidad', line(extra.cantidad, HUMO_DETAIL_MAX) ?? amount(extra.cantidad, ''));
    add('Recarga', own(REFILL, extra.recarga));
  }
  if (isObject(raw.datosLibres))
    for (const [k, v] of Object.entries(raw.datosLibres))
      add(line(k, 40) ?? '', line(v, HUMO_DETAIL_MAX));
  return out.filter((d) => d.label);
}

/** Tobacco and 420 flower are kept in a jar; everything else is a postcard. Worked out when reading, not stored. */
const goesInJar = (category: string, extra: Json): boolean =>
  category === 'tabaco' || (category === '420' && extra.forma === 'FLOR');

/** One record of the backup, or null when it lacks what it needs to be shown. */
export function readRecord(raw: unknown): HumoRecord | null {
  if (!isObject(raw)) return null;
  const id = line(raw.id, 64);
  const name = line(raw.queEs, HUMO_NAME_MAX);
  const at = number(raw.fechaMs, 0, 8_640_000_000_000_000);
  const category = line(raw.categoria, 64);
  if (!id || !name || at === undefined || !category) return null;
  const extra = isObject(raw.extra) ? raw.extra : {};
  const price = number(raw.precioCentavos, 0, 1_000_000_000);
  const grams = extra.tipo === 'cannabis' ? number(extra.gramos, 0.001, 100_000) : undefined;
  const stars = number(raw.estrellas, 1, 5);
  const photo =
    isObject(raw.foto) && isHumoPhoto(raw.foto.original) ? raw.foto.original : undefined;
  const brand = line(raw.marca, HUMO_NAME_MAX);
  const review = paragraph(raw.resena, HUMO_REVIEW_MAX);
  const place = isObject(raw.lugar) ? line(raw.lugar.nombre, HUMO_NAME_MAX) : undefined;
  return {
    id,
    name,
    category,
    at: Math.round(at),
    jar: goesInJar(category, extra),
    details: detailsOf(raw, extra),
    ...(brand ? { brand } : {}),
    ...(price === undefined ? {} : { priceCents: Math.round(price) }),
    ...(price === undefined || grams === undefined
      ? {}
      : { pricePerGramCents: Math.round(price / grams) }),
    ...(stars === undefined ? {} : { stars: Math.round(stars) }),
    ...(review ? { review } : {}),
    ...(photo ? { photo } : {}),
    ...(place ? { place } : {}),
  };
}

/** The built-in categories, the backup's own ones, and a plain one for any id a record names without defining it. */
function readCategories(raw: unknown, records: readonly HumoRecord[]): HumoCategory[] {
  const out = new Map(BUILTIN.map((c) => [c.id, c]));
  for (const c of Array.isArray(raw) ? raw : []) {
    if (!isObject(c) || out.size >= HUMO_MAX_CATEGORIES) continue;
    const id = line(c.id, 64);
    const name = line(c.nombre, 40);
    const icon = typeof c.icono === 'string' && Object.hasOwn(ICONS, c.icono) ? c.icono : '';
    if (id && name && !out.has(id)) out.set(id, { id, name, icon: ICONS[icon] ?? 'generico' });
  }
  for (const r of records)
    if (!out.has(r.category))
      out.set(r.category, { id: r.category, name: 'Otra', icon: 'generico' });
  return [...out.values()];
}

export interface HumoLog {
  records: HumoRecord[];
  categories: HumoCategory[];
  /** Records that could not be read. */
  skipped: number;
}

/** The parsed backup, newest record first. Throws an Error with a text for the person when it isn't one. */
export function readLog(json: unknown): HumoLog {
  if (!isObject(json) || !Array.isArray(json.registros))
    throw new Error('El archivo no parece un respaldo de la bitácora.');
  const format = number(json.formato, 1, 1000);
  if (format === undefined) throw new Error('El respaldo no dice qué formato usa.');
  if (format > HUMO_FORMAT)
    throw new Error('El respaldo es de una versión más nueva de la app: actualiza la oficina.');
  const seen = new Set<string>();
  const records: HumoRecord[] = [];
  let skipped = 0;
  for (const raw of json.registros) {
    const r = readRecord(raw);
    if (!r || seen.has(r.id)) {
      skipped++;
      continue;
    }
    seen.add(r.id);
    records.push(r);
  }
  records.sort((a, b) => b.at - a.at);
  const shown = records.slice(0, HUMO_MAX_RECORDS);
  return { records: shown, categories: readCategories(json.categorias, shown), skipped };
}

/**
 * The real path of a file inside `dir`, or null: it must exist, be a regular file within the size, and stay inside the
 * folder once every link is followed. The folder itself may be a link (a cloned backup, for example).
 */
export function fileInside(dir: string, relative: string, maxBytes: number): string | null {
  try {
    const root = fs.realpathSync(dir);
    const full = fs.realpathSync(path.join(root, relative));
    if (!full.startsWith(root + path.sep)) return null;
    const stat = fs.statSync(full);
    return stat.isFile() && stat.size <= maxBytes ? full : null;
  } catch {
    return null;
  }
}

/** A photo's bytes, or null: a name the app would write, inside fotos/, that really is a JPEG. */
export function readPhoto(dir: string, name: unknown): Buffer | null {
  if (!isHumoPhoto(name)) return null;
  const full = fileInside(dir, path.join(HUMO_PHOTOS_DIR, name), HUMO_PHOTO_MAX_BYTES);
  if (!full) return null;
  try {
    const bytes = fs.readFileSync(full);
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null;
  } catch {
    return null;
  }
}

export type HumoRead =
  { state: 'vacio' } | { state: 'error'; error: string } | ({ state: 'listo' } & HumoLog);

/** Reads the log of a folder. Without the file it's empty, never an example. */
export function readFolder(dir: string): HumoRead {
  if (!fs.existsSync(path.join(dir, HUMO_FILE))) return { state: 'vacio' };
  const full = fileInside(dir, HUMO_FILE, HUMO_FILE_MAX_BYTES);
  if (!full) return { state: 'error', error: 'bitacora.json no se puede leer o es muy grande.' };
  let json: unknown;
  try {
    const text = fs.readFileSync(full, 'utf-8');
    // Some editors leave a byte order mark at the start
    json = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return { state: 'error', error: 'bitacora.json está incompleto o no es JSON.' };
  }
  try {
    return { state: 'listo', ...readLog(json) };
  } catch (e) {
    return { state: 'error', error: e instanceof Error ? e.message : 'No se pudo leer.' };
  }
}
