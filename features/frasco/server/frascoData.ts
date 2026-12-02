import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type {
  FrascoAjustes,
  FrascoAviso,
  FrascoCita,
  FrascoData,
  FrascoFecha,
  FrascoIdea,
  FrascoPasada,
  FrascoPasos,
  FrascoRecuerdo,
} from '../../../core/src/messages.js';
import {
  DEFAULT_CALENDARIO_CITAS,
  DEFAULT_CALENDARIOS_FECHAS,
  DEFAULT_DIA_CITA,
  DEFAULT_DIAS_ANTES_FECHA,
  DEFAULT_DIAS_ENTRE_CITAS,
  DEFAULT_HORA_AVISOS,
  DEFAULT_PREFIJO_CITA,
  DEFAULT_ZONA_HORARIA,
  FRASCO_BACKUP_SUFFIX,
  FRASCO_DATA_FILE,
  FRASCO_DIR,
  FRASCO_FORMAT_VERSION,
  FRASCO_PHOTOS_DIR,
  LOG_PREFIX,
  MAX_DIAS_ANTES,
  MAX_DIAS_ENTRE_CITAS,
  MAX_ID,
  MAX_NOTE,
  MAX_TEXT,
} from './constants.js';

export type Raw = Record<string, unknown>;
/** A record as the file has it: the known keys checked, any other key kept as it came (to write it back). */
export type Stored<T> = T & Raw;

/** The file in memory. Unknown keys (at the root, in the settings, in each record) survive every write. */
export interface FrascoArchivo {
  ajustes: Stored<FrascoAjustes>;
  ideas: Stored<FrascoIdea>[];
  citas: Stored<FrascoCita>[];
  fechas: Stored<FrascoFecha>[];
  recuerdos: Stored<FrascoRecuerdo>[];
  avisos: Stored<FrascoAviso>[];
  pasadas: Stored<FrascoPasada>[];
  /** Calendar events the owner removed from the important days: never read back in. */
  fechasIgnoradas: string[];
  /** Root keys this version doesn't know. */
  extra: Raw;
  /** Records without an id (not shown, written back untouched). */
  sobrantes: Partial<Record<Lista, unknown[]>>;
}

export type Lista = 'ideas' | 'citas' | 'fechas' | 'recuerdos' | 'avisos' | 'pasadas';
const LISTAS: readonly Lista[] = ['ideas', 'citas', 'fechas', 'recuerdos', 'avisos', 'pasadas'];
const KNOWN_ROOT = new Set<string>(['version', 'ajustes', 'fechasIgnoradas', ...LISTAS]);

export const ESCITA = ['si', 'no', 'revisar'] as const;
export const ESTADOS_IDEA = ['vigente', 'archivada', 'usada'] as const;
export const ORIGENES_IDEA = ['pasada', 'compartido', 'manual'] as const;
export const PRECIOS = ['$', '$$', '$$$', 'gratis'] as const;
export const ESTADOS_CITA = ['propuesta', 'aprobada', 'hecha', 'calificada', 'cancelada'] as const;
export const REPITE = ['anual', 'mensual', 'no'] as const;
export const ORIGENES_FECHA = ['calendario', 'manual'] as const;
export const TIPOS_AVISO = ['cita', 'detallito', 'fecha', 'resumen'] as const;

// ── Small checks ──
export const obj = (v: unknown): Raw =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {};
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max = MAX_TEXT): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
const given = (v: unknown): boolean => v !== null && v !== undefined;
const textOrNull = (v: unknown, max = MAX_TEXT): string | null => text(v, max) ?? null;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isDay = (v: unknown): v is string =>
  typeof v === 'string' && DAY_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isTime = (v: unknown): v is string => typeof v === 'string' && TIME_RE.test(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  list.includes(v as T) ? (v as T) : undefined;
const intIn = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;

export function isTimeZone(v: unknown): v is string {
  if (typeof v !== 'string' || !v) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

const PHOTO_RE = /^[a-z0-9][a-z0-9._-]{0,120}\.(jpe?g|png|webp|gif)$/i;
/** A photo file name inside fotos/ (no folders, no dots at the start). */
export const isPhotoName = (name: unknown): name is string =>
  typeof name === 'string' && PHOTO_RE.test(name) && !name.includes('..');

// ── Paths ──
export function frascoDataPath(home = os.homedir()): string {
  return path.join(home, '.pixel-agents', FRASCO_DATA_FILE);
}
export function frascoDir(home = os.homedir()): string {
  return path.join(home, '.pixel-agents', FRASCO_DIR);
}
export const frascoPhotosDir = (dir: string): string => path.join(dir, FRASCO_PHOTOS_DIR);

// ── Defaults ──
export function defaultAjustes(): FrascoAjustes {
  return {
    contacto: null,
    calendarioCitas: DEFAULT_CALENDARIO_CITAS,
    calendariosFechas: [...DEFAULT_CALENDARIOS_FECHAS],
    prefijoCita: DEFAULT_PREFIJO_CITA,
    horaAvisos: DEFAULT_HORA_AVISOS,
    zonaHoraria: DEFAULT_ZONA_HORARIA,
    diasEntreCitas: DEFAULT_DIAS_ENTRE_CITAS,
    diaCita: DEFAULT_DIA_CITA,
    diasAntesFecha: [...DEFAULT_DIAS_ANTES_FECHA],
  };
}

export const emptyArchivo = (): FrascoArchivo => ({
  ajustes: defaultAjustes() as Stored<FrascoAjustes>,
  ideas: [],
  citas: [],
  fechas: [],
  recuerdos: [],
  avisos: [],
  pasadas: [],
  fechasIgnoradas: [],
  extra: {},
  sobrantes: {},
});

/** The settings: each valid key replaces the one in `base`; the rest (and any unknown key of `raw`) is kept. */
export function readAjustes(raw: unknown, base: Stored<FrascoAjustes>): Stored<FrascoAjustes> {
  const o = obj(raw);
  const out: Stored<FrascoAjustes> = { ...base, ...o } as Stored<FrascoAjustes>;
  out.contacto = 'contacto' in o ? textOrNull(o.contacto) : (base.contacto ?? null);
  out.calendarioCitas = text(o.calendarioCitas) ?? base.calendarioCitas;
  const cals = Array.isArray(o.calendariosFechas)
    ? o.calendariosFechas.map((c) => text(c)).filter((c): c is string => !!c)
    : null;
  out.calendariosFechas = cals ?? base.calendariosFechas;
  out.prefijoCita = text(o.prefijoCita, 40) ?? base.prefijoCita;
  out.horaAvisos = isTime(o.horaAvisos) ? o.horaAvisos : base.horaAvisos;
  out.zonaHoraria = isTimeZone(o.zonaHoraria) ? o.zonaHoraria : base.zonaHoraria;
  out.diasEntreCitas = intIn(o.diasEntreCitas, 1, MAX_DIAS_ENTRE_CITAS) ?? base.diasEntreCitas;
  out.diaCita = intIn(o.diaCita, 0, 6) ?? base.diaCita;
  const antes = Array.isArray(o.diasAntesFecha)
    ? [
        ...new Set(
          o.diasAntesFecha
            .map((n) => intIn(n, 0, MAX_DIAS_ANTES))
            .filter((n): n is number => n !== undefined),
        ),
      ]
    : null;
  out.diasAntesFecha = antes ?? base.diasAntesFecha;
  return out;
}

// ── Records: `null` when unusable (no id, or what the panel sent is missing something it must have) ──

export function readIdea(raw: unknown, strict = false): Stored<FrascoIdea> | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, MAX_ID);
  const titulo = text(raw.titulo);
  if (!id || (strict && !titulo)) return null;
  const esCita = oneOf(ESCITA, raw.esCita);
  const estado = oneOf(ESTADOS_IDEA, raw.estado);
  const origen = oneOf(ORIGENES_IDEA, raw.origen);
  if (strict && (!esCita || !estado || !origen)) return null;
  const out: Stored<FrascoIdea> = {
    ...raw,
    id,
    link: textOrNull(raw.link, 1000),
    titulo: titulo ?? '(sin título)',
    autor: textOrNull(raw.autor),
    origen: origen ?? 'manual',
    llego: isDay(raw.llego) ? raw.llego : typeof raw.llego === 'string' ? raw.llego : '',
    esCita: esCita ?? 'revisar',
    lugar: textOrNull(raw.lugar),
    tipo: textOrNull(raw.tipo),
    precio: oneOf(PRECIOS, raw.precio) ?? null,
    porQue: textOrNull(raw.porQue),
    estado: estado ?? 'vigente',
    nota: textOrNull(raw.nota, MAX_NOTE),
  };
  if (typeof raw.actualizado === 'string') out.actualizado = raw.actualizado;
  else delete out.actualizado;
  return out;
}

function readPasos(raw: unknown): FrascoPasos {
  const o = obj(raw);
  const out: FrascoPasos = {};
  for (const k of ESTADOS_CITA) if (typeof o[k] === 'string') out[k] = o[k];
  return out;
}

export function readCita(raw: unknown, strict = false): Stored<FrascoCita> | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, MAX_ID);
  const titulo = text(raw.titulo);
  const estado = oneOf(ESTADOS_CITA, raw.estado);
  if (!id || (strict && (!titulo || !estado))) return null;
  if (strict && given(raw.fecha) && !isDay(raw.fecha)) return null;
  if (strict && given(raw.hora) && !isTime(raw.hora)) return null;
  const out: Stored<FrascoCita> = {
    ...raw,
    id,
    ideaId: textOrNull(raw.ideaId, MAX_ID),
    titulo: titulo ?? '(sin título)',
    estado: estado ?? 'propuesta',
    fecha: isDay(raw.fecha) ? raw.fecha : null,
    hora: isTime(raw.hora) ? raw.hora : null,
    lugar: textOrNull(raw.lugar),
    eventoId: textOrNull(raw.eventoId, 1024),
    estrellas: intIn(raw.estrellas, 1, 5) ?? null,
    nota: textOrNull(raw.nota, MAX_NOTE),
    foto: isPhotoName(raw.foto) ? raw.foto : null,
    pasos: readPasos(raw.pasos),
  };
  if (typeof raw.actualizado === 'string') out.actualizado = raw.actualizado;
  else delete out.actualizado;
  return out;
}

export function readFecha(raw: unknown, strict = false): Stored<FrascoFecha> | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, MAX_ID);
  const que = text(raw.que);
  if (!id || (strict && (!que || !isDay(raw.fecha)))) return null;
  if (!isDay(raw.fecha)) return null;
  const out: Stored<FrascoFecha> = {
    ...raw,
    id,
    que: que ?? '(sin nombre)',
    fecha: raw.fecha,
    repite: oneOf(REPITE, raw.repite) ?? 'no',
    confirmada: raw.confirmada === true,
    origen: oneOf(ORIGENES_FECHA, raw.origen) ?? 'manual',
    eventoId: textOrNull(raw.eventoId, 1024),
    nota: textOrNull(raw.nota, MAX_NOTE),
  };
  if (typeof raw.actualizado === 'string') out.actualizado = raw.actualizado;
  else delete out.actualizado;
  return out;
}

export function readRecuerdo(raw: unknown, strict = false): Stored<FrascoRecuerdo> | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, MAX_ID);
  if (!id || (strict && !isDay(raw.fecha))) return null;
  if (strict && given(raw.foto) && !isPhotoName(raw.foto)) return null;
  const out: Stored<FrascoRecuerdo> = {
    ...raw,
    id,
    citaId: textOrNull(raw.citaId, MAX_ID),
    fecha: isDay(raw.fecha) ? raw.fecha : typeof raw.fecha === 'string' ? raw.fecha : '',
    pie: text(raw.pie, 80) ?? '',
    foto: isPhotoName(raw.foto) ? raw.foto : null,
  };
  if (typeof raw.actualizado === 'string') out.actualizado = raw.actualizado;
  else delete out.actualizado;
  return out;
}

export function readAviso(raw: unknown): Stored<FrascoAviso> | null {
  if (!isObj(raw)) return null;
  const id = text(raw.id, MAX_ID * 2);
  const tipo = oneOf(TIPOS_AVISO, raw.tipo);
  if (!id || !tipo || typeof raw.texto !== 'string') return null;
  return {
    ...raw,
    id,
    tipo,
    cuando: typeof raw.cuando === 'string' ? raw.cuando : '',
    texto: raw.texto,
    ideaId: textOrNull(raw.ideaId, MAX_ID),
    fechaId: textOrNull(raw.fechaId, MAX_ID),
    visto: typeof raw.visto === 'string' ? raw.visto : null,
  };
}

export function readPasada(raw: unknown): Stored<FrascoPasada> | null {
  if (!isObj(raw) || typeof raw.cuando !== 'string') return null;
  return {
    ...raw,
    cuando: raw.cuando,
    resultado: raw.resultado === 'no-corrio' ? 'no-corrio' : 'ok',
    nuevas: intIn(raw.nuevas, 0, 1_000_000) ?? 0,
    motivo: textOrNull(raw.motivo),
  };
}

const READERS: { [K in Lista]: (raw: unknown) => Raw | null } = {
  ideas: (r) => readIdea(r),
  citas: (r) => readCita(r),
  fechas: (r) => readFecha(r),
  recuerdos: (r) => readRecuerdo(r),
  avisos: readAviso,
  pasadas: readPasada,
};

export interface Lectura {
  data: FrascoArchivo;
  /** The file is there but can't be read as JSON: nothing may be written over it. */
  roto: boolean;
  /** The file exists. */
  existe: boolean;
}

/** Reads frasco.json. A missing file is an empty jar in memory (the file is made on the first change). */
export function readFrascoData(file = frascoDataPath()): Lectura {
  const data = emptyArchivo();
  let raw: Raw;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!isObj(parsed)) throw new Error('no es un objeto');
    raw = parsed;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { data, roto: false, existe: false };
    console.warn(`${LOG_PREFIX} No pude leer ${file}:`, (err as Error).message);
    return { data, roto: true, existe: true };
  }
  data.ajustes = readAjustes(raw.ajustes, data.ajustes);
  for (const lista of LISTAS) {
    const seen = new Set<string>();
    for (const item of Array.isArray(raw[lista]) ? (raw[lista] as unknown[]) : []) {
      const rec = READERS[lista](item);
      const id = rec && typeof rec.id === 'string' ? rec.id : null;
      if (!rec || (lista !== 'pasadas' && (!id || seen.has(id)))) {
        (data.sobrantes[lista] ??= []).push(item);
        continue;
      }
      if (id) seen.add(id);
      (data[lista] as Raw[]).push(rec);
    }
  }
  if (Array.isArray(raw.fechasIgnoradas))
    data.fechasIgnoradas = raw.fechasIgnoradas.filter((x): x is string => typeof x === 'string');
  for (const [k, v] of Object.entries(raw)) if (!KNOWN_ROOT.has(k)) data.extra[k] = v;
  return { data, roto: false, existe: true };
}

/** The file's content as it will be written. */
export function serializeFrasco(data: FrascoArchivo): Raw {
  const out: Raw = { version: FRASCO_FORMAT_VERSION, ...data.extra, ajustes: data.ajustes };
  for (const lista of LISTAS) out[lista] = [...data[lista], ...(data.sobrantes[lista] ?? [])];
  if (data.fechasIgnoradas.length) out.fechasIgnoradas = data.fechasIgnoradas;
  return out;
}

/**
 * Writes frasco.json atomically (tmp + rename), 0600 because it's personal. The file as it was goes first to
 * frasco.json.bak (also 0600).
 */
export function writeFrascoData(data: FrascoArchivo, file = frascoDataPath()): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) {
    const bak = `${file}${FRASCO_BACKUP_SUFFIX}`;
    fs.copyFileSync(file, bak);
    fs.chmodSync(bak, 0o600);
  }
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(serializeFrasco(data), null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
}

// ── What the page sees: only the keys of the protocol ──
const pick = <T>(rec: Raw, keys: readonly string[]): T => {
  const out: Raw = {};
  for (const k of keys) if (rec[k] !== undefined) out[k] = rec[k];
  return out as T;
};
const IDEA_KEYS = [
  'id',
  'link',
  'titulo',
  'autor',
  'origen',
  'llego',
  'esCita',
  'lugar',
  'tipo',
  'precio',
  'porQue',
  'estado',
  'nota',
  'actualizado',
] as const;
const CITA_KEYS = [
  'id',
  'ideaId',
  'titulo',
  'estado',
  'fecha',
  'hora',
  'lugar',
  'eventoId',
  'estrellas',
  'nota',
  'foto',
  'pasos',
  'actualizado',
] as const;
const FECHA_KEYS = [
  'id',
  'que',
  'fecha',
  'repite',
  'confirmada',
  'origen',
  'eventoId',
  'nota',
  'actualizado',
] as const;
const RECUERDO_KEYS = ['id', 'citaId', 'fecha', 'pie', 'foto', 'actualizado'] as const;
const AVISO_KEYS = ['id', 'tipo', 'cuando', 'texto', 'ideaId', 'fechaId', 'visto'] as const;
const PASADA_KEYS = ['cuando', 'resultado', 'nuevas', 'motivo'] as const;
const AJUSTES_KEYS = [
  'contacto',
  'calendarioCitas',
  'calendariosFechas',
  'prefijoCita',
  'horaAvisos',
  'zonaHoraria',
  'diasEntreCitas',
  'diaCita',
  'diasAntesFecha',
] as const;

export function toProtocol(data: FrascoArchivo): FrascoData {
  return {
    ajustes: pick<FrascoAjustes>(data.ajustes, AJUSTES_KEYS),
    ideas: data.ideas.map((r) => pick<FrascoIdea>(r, IDEA_KEYS)),
    citas: data.citas.map((r) => ({
      ...pick<FrascoCita>(r, CITA_KEYS),
      pasos: readPasos(r.pasos),
    })),
    fechas: data.fechas.map((r) => pick<FrascoFecha>(r, FECHA_KEYS)),
    recuerdos: data.recuerdos.map((r) => pick<FrascoRecuerdo>(r, RECUERDO_KEYS)),
    avisos: data.avisos.map((r) => pick<FrascoAviso>(r, AVISO_KEYS)),
    pasadas: data.pasadas.map((r) => pick<FrascoPasada>(r, PASADA_KEYS)),
  };
}

/** Lowercase, no accents, words split by single spaces: how titles are compared. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** A new id that isn't taken: "<prefix>-<4 hex>" (more digits if it keeps colliding). */
export function newId(prefix: string, taken: ReadonlySet<string>, random = Math.random): string {
  for (let len = 4; ; len++) {
    for (let i = 0; i < 20; i++) {
      const id = `${prefix}-${Math.floor(random() * 16 ** len)
        .toString(16)
        .padStart(len, '0')}`;
      if (!taken.has(id)) return id;
    }
  }
}
