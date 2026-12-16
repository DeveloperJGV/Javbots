/**
 * Where the medicine cabinet is read from (features/farmacia). One interface, read only, two sources:
 *
 * - seeded data: a JSON file shaped like the app's Firestore (for tests, screenshots and the demo);
 * - the Firestore emulator, through its REST API with plain fetch (no firebase-admin): GET of a collection and
 *   POST :runQuery, which only reads. Nothing here can write: there is no set, update, delete or add anywhere.
 *
 * The promise of the contract lives here: a source reads `households/{hid}/{medications,intakes,shopping}` and only
 * `households/{hid}/private/{OWNER_UID}/…`. The owner's uid is fixed when the source is made; no call takes a uid, the
 * `private` collection is never listed, and there are no collection group queries.
 */
import * as fs from 'node:fs';

import { sumarDias } from '../core/botiquin.js';

/** A document as read: its id and its fields (Firestore values already turned into plain JSON). */
export type Doc = { id: string } & Record<string, unknown>;

/** The three collections of the cabinet. */
export type Coleccion = 'medications' | 'intakes' | 'shopping';
export const COLECCIONES: readonly Coleccion[] = ['medications', 'intakes', 'shopping'];

export interface FuenteFarmacia {
  readonly tipo: 'sembrada' | 'emulador';
  /** The demo that comes with the room: made-up medicines, seen in the room but never a notice elsewhere. */
  readonly ejemplo?: boolean;
  /** The office owner's uid (PHARMAVIBE_OWNER_UID); null: only what is shared. */
  readonly dueno: string | null;
  /** `households/{hid}/{col}`; intakes only from `desde` (ms) on. */
  hogar(col: Coleccion, desde?: number): Promise<Doc[]>;
  /** `households/{hid}/private/{dueno}/{col}`, only the owner's; [] without an owner. */
  propio(col: Coleccion, desde?: number): Promise<Doc[]>;
  /** `households/{hid}/members`. */
  miembros(): Promise<Doc[]>;
}

/** Something the source couldn't do, said for the owner. */
export class FuenteError extends Error {}

// ── Seeded data ─────────────────────────────────────────────────────────────

/*
 * The seed file mirrors Firestore:
 *   { "householdId": "...", "ownerUid": "...",
 *     "households": { "<hid>": { "members": {uid: {...}}, "medications": {id: {...}}, "intakes": {...},
 *                                "shopping": {...}, "private": { "<uid>": { "medications": {...}, ... } } } } }
 * so a seed can hold another member's private space too (to prove it is never read). Values may be relative to the
 * moment it is read, so a demo never goes stale:
 *   "@hoy 07:04" / "@dia -2 08:00"  → ms at that local hour, today or N days away
 *   "@fecha -25"                    → YYYY-MM-DD, N days away
 *   "@anio +1" / "@mes +1"          → year / month (1-12) of the month N months away (for expiryYear/expiryMonth)
 */

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};

const pad = (n: number): string => String(n).padStart(2, '0');

/** One relative value of a seed, resolved against `ahora`; anything else stays as it is. */
export function resolverRelativo(v: unknown, ahora: number): unknown {
  if (typeof v !== 'string' || !v.startsWith('@')) return v;
  const d = new Date(ahora);
  const hoy = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  let m = /^@(hoy|dia ([+-]?\d+)) (\d{2}):(\d{2})$/.exec(v);
  if (m) {
    const dia = m[1] === 'hoy' ? hoy : sumarDias(hoy, Number(m[2]));
    const [y, mo, da] = dia.split('-').map(Number);
    return new Date(y, mo - 1, da, Number(m[3]), Number(m[4])).getTime();
  }
  m = /^@fecha ([+-]?\d+)$/.exec(v);
  if (m) return sumarDias(hoy, Number(m[1]));
  m = /^@(anio|mes) ([+-]?\d+)$/.exec(v);
  if (m) {
    const total = d.getFullYear() * 12 + d.getMonth() + Number(m[2]);
    return m[1] === 'anio' ? Math.floor(total / 12) : (total % 12) + 1;
  }
  return v;
}

function resolverDoc(id: string, raw: unknown, ahora: number): Doc {
  const out: Doc = { id };
  for (const [k, v] of Object.entries(obj(raw)))
    out[k] = Array.isArray(v)
      ? v.map((x) => resolverRelativo(x, ahora))
      : resolverRelativo(v, ahora);
  return out;
}

const desdeFiltro = (col: Coleccion, desde: number | undefined) => (d: Doc) =>
  col !== 'intakes' || desde === undefined || (typeof d.takenAt === 'number' && d.takenAt >= desde);

/**
 * Seeded data from a JSON file (read again on every call: editing the file shows on the next read). The owner is the
 * one given, or the file's `ownerUid`; the household, the one given, the file's `householdId`, or the only one.
 */
export function crearFuenteSembrada(opts: {
  archivo: string;
  dueno?: string | null;
  hogar?: string | null;
  now?: () => number;
}): FuenteFarmacia {
  const now = opts.now ?? Date.now;
  const leerArchivo = (): Raw => {
    try {
      return obj(JSON.parse(fs.readFileSync(opts.archivo, 'utf8')));
    } catch (err) {
      throw new FuenteError(`No pude leer los datos sembrados: ${(err as Error).message}`);
    }
  };
  // The owner is fixed once, here; a file that can't be read yet fails on each read instead (never at start)
  let raiz: Raw = {};
  try {
    raiz = leerArchivo();
  } catch {
    // Said on the first read
  }
  const dueno = opts.dueno ?? (typeof raiz.ownerUid === 'string' ? raiz.ownerUid : null);

  const casa = (): Raw => {
    const r = leerArchivo();
    const hogares = obj(r.households);
    const hid =
      opts.hogar ??
      (typeof r.householdId === 'string' ? r.householdId : undefined) ??
      (Object.keys(hogares).length === 1 ? Object.keys(hogares)[0] : undefined);
    if (!hid || !(hid in hogares))
      throw new FuenteError('Los datos sembrados no traen el hogar que se pidió.');
    return obj(hogares[hid]);
  };
  const docs = (col: Raw, ahora: number): Doc[] =>
    Object.entries(col).map(([id, raw]) => resolverDoc(id, raw, ahora));

  return {
    tipo: 'sembrada',
    dueno,
    async hogar(col, desde) {
      return docs(obj(casa()[col]), now()).filter(desdeFiltro(col, desde));
    },
    async propio(col, desde) {
      if (!dueno) return [];
      // Only the owner's own space, by the uid fixed above
      const suyo = obj(obj(casa().private)[dueno]);
      return docs(obj(suyo[col]), now()).filter(desdeFiltro(col, desde));
    },
    async miembros() {
      return docs(obj(casa().members), now());
    },
  };
}

// ── Firestore emulator (REST) ───────────────────────────────────────────────

/** A Firestore REST value turned into plain JSON (integers as numbers, maps as objects…). */
export function valorFirestore(v: unknown): unknown {
  const x = obj(v);
  if ('nullValue' in x) return null;
  if ('booleanValue' in x) return x.booleanValue === true;
  if ('integerValue' in x) return Number(x.integerValue);
  if ('doubleValue' in x) return Number(x.doubleValue);
  if ('stringValue' in x) return String(x.stringValue);
  if ('timestampValue' in x) return Date.parse(String(x.timestampValue));
  if ('arrayValue' in x) return ((obj(x.arrayValue).values as unknown[]) ?? []).map(valorFirestore);
  if ('mapValue' in x) {
    const out: Raw = {};
    for (const [k, val] of Object.entries(obj(obj(x.mapValue).fields)))
      out[k] = valorFirestore(val);
    return out;
  }
  return null;
}

/** A Firestore REST document as a Doc (its id is the last part of its name). */
export function docFirestore(raw: unknown): Doc {
  const d = obj(raw);
  const name = typeof d.name === 'string' ? d.name : '';
  const out: Doc = { id: name.slice(name.lastIndexOf('/') + 1) };
  for (const [k, v] of Object.entries(obj(d.fields))) out[k] = valorFirestore(v);
  return out;
}

/** The only fetch the emulator source uses: a GET or a POST to :runQuery. */
export type Lector = (
  url: string,
  init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const SEGMENTO_RE = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_PAGINAS = 50;

/**
 * The Firestore emulator through REST. `host` is FIRESTORE_EMULATOR_HOST (host:port, plain http: only an emulator).
 * The household is the one given, or the only one there; the owner is fixed here and only used for their own space.
 */
export function crearFuenteEmulador(opts: {
  host: string;
  proyecto: string;
  hogar?: string | null;
  dueno?: string | null;
  fetch?: Lector;
}): FuenteFarmacia {
  const lector: Lector = opts.fetch ?? ((url, init) => globalThis.fetch(url, init));
  const host = opts.host.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!/^[A-Za-z0-9.[\]:-]+$/.test(host))
    throw new FuenteError('FIRESTORE_EMULATOR_HOST no es válido.');
  if (!SEGMENTO_RE.test(opts.proyecto)) throw new FuenteError('El proyecto no es válido.');
  const dueno = opts.dueno?.trim() || null;
  if (dueno !== null && !SEGMENTO_RE.test(dueno))
    throw new FuenteError('PHARMAVIBE_OWNER_UID no es válido.');
  if (opts.hogar && !SEGMENTO_RE.test(opts.hogar))
    throw new FuenteError('PHARMAVIBE_HOUSEHOLD_ID no es válido.');
  const base = `http://${host}/v1/projects/${opts.proyecto}/databases/(default)/documents`;
  // The emulator lets "owner" read past the rules, like the Admin SDK would (only an emulator accepts it)
  const headers = { Authorization: 'Bearer owner' };

  async function pedir(url: string, body?: unknown): Promise<unknown> {
    let r;
    try {
      r = await lector(
        url,
        body === undefined
          ? { method: 'GET', headers }
          : {
              method: 'POST',
              headers: { ...headers, 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            },
      );
    } catch {
      throw new FuenteError(`No hay emulador de Firestore en ${host}.`);
    }
    if (!r.ok) throw new FuenteError(`El emulador de Firestore respondió ${r.status}.`);
    return r.json();
  }

  /** Every document of a collection (by pages). */
  async function listar(ruta: string): Promise<Doc[]> {
    const out: Doc[] = [];
    let token = '';
    for (let i = 0; i < MAX_PAGINAS; i++) {
      const url = `${base}/${ruta}?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
      const r = obj(await pedir(url));
      for (const d of (r.documents as unknown[]) ?? []) out.push(docFirestore(d));
      token = typeof r.nextPageToken === 'string' ? r.nextPageToken : '';
      if (!token) break;
    }
    return out;
  }

  /** The intakes of a collection from `desde` on (a query on that collection alone, never a collection group). */
  async function tomasDesde(padre: string, desde: number): Promise<Doc[]> {
    const r = await pedir(`${base}/${padre}:runQuery`, {
      structuredQuery: {
        from: [{ collectionId: 'intakes', allDescendants: false }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'takenAt' },
            op: 'GREATER_THAN_OR_EQUAL',
            value: { integerValue: String(desde) },
          },
        },
      },
    });
    return (Array.isArray(r) ? r : [])
      .map((x) => obj(x).document)
      .filter((d) => d !== undefined)
      .map(docFirestore);
  }

  let hid: string | null = opts.hogar ?? null;
  async function hogarId(): Promise<string> {
    if (hid) return hid;
    const r = obj(await pedir(`${base}/households?pageSize=2&mask.fieldPaths=name`));
    const docs = ((r.documents as unknown[]) ?? []).map(docFirestore);
    if (docs.length !== 1)
      throw new FuenteError(
        docs.length === 0
          ? 'El emulador no tiene ningún hogar.'
          : 'Hay más de un hogar: pon PHARMAVIBE_HOUSEHOLD_ID.',
      );
    hid = docs[0].id;
    return hid;
  }

  async function leer(padre: string, col: Coleccion, desde?: number): Promise<Doc[]> {
    if (col === 'intakes' && desde !== undefined) return tomasDesde(padre, desde);
    return listar(`${padre}/${col}`);
  }

  return {
    tipo: 'emulador',
    dueno,
    async hogar(col, desde) {
      return leer(`households/${await hogarId()}`, col, desde);
    },
    async propio(col, desde) {
      if (!dueno) return [];
      return leer(`households/${await hogarId()}/private/${dueno}`, col, desde);
    },
    async miembros() {
      return listar(`households/${await hogarId()}/members`);
    },
  };
}

// ── Which one ───────────────────────────────────────────────────────────────

/**
 * The environment with the room's saved setting: `datosDeEjemplo: true` in the settings file asks for the demo, unless
 * the variable `demo` already says something (it wins, also to turn it off). No file, or a broken one: nothing changes.
 */
export function conAjusteDeEjemplo(
  env: Record<string, string | undefined>,
  archivo: string,
  demo: string,
): Record<string, string | undefined> {
  if (env[demo]?.trim()) return env;
  try {
    const ajustes = JSON.parse(fs.readFileSync(archivo, 'utf8')) as { datosDeEjemplo?: unknown };
    if (ajustes?.datosDeEjemplo === true) return { ...env, [demo]: '1' };
  } catch {
    // Not set
  }
  return env;
}

/**
 * The source the environment asks for: the emulator when FIRESTORE_EMULATOR_HOST is set together with a PharmaVibe
 * variable (so an emulator of another project is never read by mistake), else the seeded data of
 * PIXEL_AGENTS_FARMACIA_DEMO (a path, or "1" for the room's demo; "0" turns it off), else none. Never a real
 * Firebase project.
 */
export function fuenteDelEntorno(
  env: Record<string, string | undefined>,
  demo: string,
  nombres: {
    demo: string;
    emulador: string;
    hogar: string;
    dueno: string;
    proyecto: string;
    proyectoPorDefecto: string;
  },
): FuenteFarmacia | null {
  const hogar = env[nombres.hogar]?.trim() || null;
  const dueno = env[nombres.dueno]?.trim() || null;
  const host = env[nombres.emulador]?.trim();
  if (host && (hogar || dueno))
    return crearFuenteEmulador({
      host,
      proyecto: env[nombres.proyecto]?.trim() || nombres.proyectoPorDefecto,
      hogar,
      dueno,
    });
  const semilla = env[nombres.demo]?.trim();
  if (!semilla || semilla === '0') return null;
  if (semilla === '1')
    return { ...crearFuenteSembrada({ archivo: demo, dueno, hogar }), ejemplo: true };
  return crearFuenteSembrada({ archivo: semilla, dueno, hogar });
}
