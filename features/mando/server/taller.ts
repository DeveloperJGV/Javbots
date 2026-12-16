import * as fs from 'fs';
import * as path from 'path';

import type { MandoTaller, MandoTallerAparato } from '../../../core/src/messages.js';
import {
  esEstado,
  esTipo,
  ID_RE,
  idDeNombre,
  origenTaller,
  type TallerEstado,
  type TallerTipo,
} from '../core/taller.js';
import {
  LOG_PREFIX,
  TALLER_DATA_FILE,
  TALLER_DATA_FILE_HQ,
  TALLER_DATA_VERSION,
  TALLER_DEVICES_MAX,
  TALLER_IDEA_MAX,
  TALLER_IDEAS_MAX,
  TALLER_NAME_MAX,
  TALLER_NOTES_MAX,
  TALLER_PHOTO_BYTES_MAX,
  TALLER_PLACE_MAX,
} from './constants.js';

/** One idea of what to do with a device. */
export interface IdeaGuardada {
  id: string;
  texto: string;
}

/** A device as ~/.pixel-agents/taller.json keeps it. Keys this code doesn't know are kept when it writes. */
export interface AparatoGuardado {
  id: string;
  nombre: string;
  tipo: TallerTipo;
  estado: TallerEstado;
  donde: string;
  notas: string;
  /** The photo's file name in taller/fotos/ (only a name, never a path). */
  foto?: string;
  ideas: IdeaGuardada[];
  [otra: string]: unknown;
}

export interface TallerArchivo {
  version: number;
  aparatos: AparatoGuardado[];
  [otra: string]: unknown;
}

/** nuevo: no file yet · ok · roto: doesn't parse (left alone) · versionMayor: newer than this code (only read). */
export type EstadoTaller = 'nuevo' | 'ok' | 'roto' | 'versionMayor';

/** A change the panel asked for that can't be made: its message is what the panel says. */
export class RechazoTaller extends Error {}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const limpio = (v: unknown, max: number): string => str(v).trim().slice(0, max);
/** Notes keep their line breaks; only the ends are trimmed. */
const notasLimpias = (v: unknown): string =>
  str(v).replace(/\r\n?/g, '\n').trim().slice(0, TALLER_NOTES_MAX);

/** A photo's file name: only these, so it can never point outside its folder. */
export const FOTO_RE = /^[a-z0-9][a-z0-9-]{0,63}\.(jpg|png|webp)$/;

/** A device read from the file, or undefined when it can't be one (no valid id or name). */
function leerAparato(raw: unknown): AparatoGuardado | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const id = str(r.id);
  const nombre = limpio(r.nombre, TALLER_NAME_MAX);
  if (!ID_RE.test(id) || !nombre) return undefined;
  const ideas: IdeaGuardada[] = [];
  if (Array.isArray(r.ideas))
    for (const i of r.ideas) {
      const o = (i ?? {}) as Record<string, unknown>;
      const texto = limpio(o.texto, TALLER_IDEA_MAX);
      if (texto && ID_RE.test(str(o.id))) ideas.push({ ...o, id: str(o.id), texto });
    }
  const foto = str(r.foto);
  const { foto: _f, ...resto } = r;
  return {
    ...resto,
    id,
    nombre,
    tipo: esTipo(r.tipo) ? r.tipo : 'otro',
    estado: esEstado(r.estado) ? r.estado : 'por-probar',
    donde: limpio(r.donde, TALLER_PLACE_MAX),
    notas: notasLimpias(r.notas),
    ...(FOTO_RE.test(foto) ? { foto } : {}),
    ideas: ideas.slice(0, TALLER_IDEAS_MAX),
  };
}

/**
 * The workshop's file in `dir`: taller.json when it is the workshop's (it has `aparatos`) or is damaged (so the panel
 * says it instead of starting empty); otherwise taller-hq.json, because another feature can own the name taller.json.
 */
export function archivoDelTaller(dir: string): string {
  const deSiempre = path.join(dir, TALLER_DATA_FILE);
  const propio = path.join(dir, TALLER_DATA_FILE_HQ);
  if (fs.existsSync(propio) || !fs.existsSync(deSiempre)) return propio;
  try {
    const raw = JSON.parse(fs.readFileSync(deSiempre, 'utf-8')) as Record<string, unknown> | null;
    return raw && typeof raw === 'object' && !('aparatos' in raw) ? propio : deSiempre;
  } catch {
    return deSiempre;
  }
}

/** Reads the workshop file: a missing one is empty, a broken one is reported (and never overwritten). */
export function leerTaller(file: string): { data: TallerArchivo; estado: EstadoTaller } {
  const vacio = (): TallerArchivo => ({ version: TALLER_DATA_VERSION, aparatos: [] });
  let texto: string;
  try {
    texto = fs.readFileSync(file, 'utf8');
  } catch {
    return { data: vacio(), estado: 'nuevo' };
  }
  try {
    const raw = JSON.parse(texto) as unknown;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
      throw new Error('no es un objeto');
    const r = raw as Record<string, unknown>;
    if (r.aparatos !== undefined && !Array.isArray(r.aparatos))
      throw new Error('aparatos no es una lista');
    const version = typeof r.version === 'number' ? r.version : TALLER_DATA_VERSION;
    const vistos = new Set<string>();
    const aparatos: AparatoGuardado[] = [];
    for (const a of (r.aparatos as unknown[] | undefined) ?? []) {
      const ap = leerAparato(a);
      if (ap && !vistos.has(ap.id)) {
        vistos.add(ap.id);
        aparatos.push(ap);
      }
    }
    return {
      data: { ...r, version, aparatos: aparatos.slice(0, TALLER_DEVICES_MAX) },
      estado: version > TALLER_DATA_VERSION ? 'versionMayor' : 'ok',
    };
  } catch {
    return { data: vacio(), estado: 'roto' };
  }
}

/** Atomic: a temporary file, then a rename (a crash never leaves half a file). */
export function escribirTaller(file: string, data: TallerArchivo): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** The kind of image the bytes are (by their first bytes, never by a name), or null. */
export function tipoDeImagen(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpg';
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => bytes[i] === b)
  )
    return 'png';
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP'
  )
    return 'webp';
  return null;
}

export const CONTENT_TYPE: Record<'jpg' | 'png' | 'webp', string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * A photo's file inside the photos folder, checked: a valid name, inside the folder once resolved (also through
 * links), a plain file (not a link) within the size cap, and an image by its bytes. Null when any of that fails.
 */
export function leerFoto(
  fotos: string,
  nombre: string,
): { bytes: Buffer; tipo: 'jpg' | 'png' | 'webp' } | null {
  if (!FOTO_RE.test(nombre)) return null;
  try {
    const base = fs.realpathSync(fotos);
    const ruta = path.join(base, nombre);
    if (path.dirname(ruta) !== base) return null;
    const st = fs.lstatSync(ruta);
    if (!st.isFile() || st.isSymbolicLink() || st.size === 0 || st.size > TALLER_PHOTO_BYTES_MAX)
      return null;
    if (path.dirname(fs.realpathSync(ruta)) !== base) return null;
    const bytes = fs.readFileSync(ruta);
    const tipo = tipoDeImagen(bytes);
    return tipo ? { bytes, tipo } : null;
  } catch {
    return null;
  }
}

/** A photo's stamp for the page (it changes when the photo does), or undefined when there's none to show. */
function sello(fotos: string, nombre: string | undefined): string | undefined {
  if (!nombre || !FOTO_RE.test(nombre)) return undefined;
  try {
    const st = fs.lstatSync(path.join(fotos, nombre));
    return st.isFile() ? String(Math.round(st.mtimeMs)) : undefined;
  } catch {
    return undefined;
  }
}

/** What the panel sends to make or change a device. */
export interface AparatoEntrada {
  id?: string;
  nombre?: string;
  tipo?: string;
  estado?: string;
  donde?: string;
  notas?: string;
}

export interface MandoTallerOptions {
  /** ~/.pixel-agents/taller.json */
  archivo: string;
  /** ~/.pixel-agents/taller/fotos/ */
  fotos: string;
  onCambio?: () => void;
}

/**
 * The workshop: its file is read on every change (so an edit by hand is never lost) and written atomically; a broken
 * file or one from a newer version is never written. Photos live next to it, named after their device.
 */
export function createMandoTaller(opts: MandoTallerOptions) {
  let aviso: string | undefined;
  const cambio = () => opts.onCambio?.();
  const avisar = (texto: string | undefined) => {
    aviso = texto;
    cambio();
  };

  /** Reads, applies a change and writes it, or throws RechazoTaller with what the panel should say. */
  function cambiar<T>(fn: (data: TallerArchivo) => T): T {
    const { data, estado } = leerTaller(opts.archivo);
    if (estado === 'roto')
      throw new RechazoTaller(
        'taller.json está dañado y no lo toco: arréglalo a mano (o muévelo) y vuelve a abrir el Taller.',
      );
    if (estado === 'versionMayor')
      throw new RechazoTaller(
        'taller.json es de una versión más nueva de la oficina: aquí solo se puede ver, no cambiar.',
      );
    const r = fn(data);
    escribirTaller(opts.archivo, data);
    return r;
  }

  /** Runs a change and says what happened on the tab; true when it was made. */
  function hacer(fn: (data: TallerArchivo) => string | undefined): boolean {
    let ok = false;
    try {
      aviso = cambiar(fn);
      ok = true;
    } catch (err) {
      aviso = err instanceof RechazoTaller ? err.message : 'No pude guardar el taller.';
      if (!(err instanceof RechazoTaller))
        console.warn(`${LOG_PREFIX} No pude guardar el taller:`, (err as Error).message);
    }
    cambio();
    return ok;
  }

  const buscar = (data: TallerArchivo, id: string): AparatoGuardado => {
    const a = data.aparatos.find((x) => x.id === id);
    if (!a) throw new RechazoTaller('Ese aparato ya no está: vuelve a abrir el Taller.');
    return a;
  };

  function borrarFoto(nombre: string | undefined): void {
    if (!nombre || !FOTO_RE.test(nombre)) return;
    try {
      const ruta = path.join(opts.fotos, nombre);
      if (fs.lstatSync(ruta).isFile()) fs.unlinkSync(ruta);
    } catch {
      // Already gone
    }
  }

  return {
    archivo: opts.archivo,
    fotos: opts.fotos,

    /** What the tab shows. `subida` says whether an idea is already in the list (by origin and title). */
    estado(subida: (origen: string, texto: string) => boolean = () => false): MandoTaller {
      const { data, estado } = leerTaller(opts.archivo);
      const aparatos: MandoTallerAparato[] = data.aparatos.map((a) => {
        const s = sello(opts.fotos, a.foto);
        return {
          id: a.id,
          nombre: a.nombre,
          tipo: a.tipo,
          estado: a.estado,
          donde: a.donde,
          notas: a.notas,
          ...(s ? { foto: s } : {}),
          ideas: a.ideas.map((i) => ({
            id: i.id,
            texto: i.texto,
            ...(subida(origenTaller(a.id), i.texto) ? { subida: true } : {}),
          })),
        };
      });
      return {
        estado,
        soloLectura: estado === 'roto' || estado === 'versionMayor',
        aparatos,
        ...(aviso ? { aviso } : {}),
      };
    },

    avisar,

    /** Makes a device (no id) or changes one; returns its id, or null when it couldn't. */
    guardarAparato(e: AparatoEntrada): string | null {
      let id: string | null = null;
      const nombre = limpio(e.nombre, TALLER_NAME_MAX);
      const ok = hacer((data) => {
        if (!nombre) throw new RechazoTaller('El aparato necesita un nombre.');
        const campos = {
          nombre,
          tipo: esTipo(e.tipo) ? e.tipo : 'otro',
          estado: esEstado(e.estado) ? e.estado : 'por-probar',
          donde: limpio(e.donde, TALLER_PLACE_MAX),
          notas: notasLimpias(e.notas),
        } as const;
        if (e.id) {
          Object.assign(buscar(data, str(e.id)), campos);
          id = str(e.id);
          return `Guardé «${nombre}».`;
        }
        if (data.aparatos.length >= TALLER_DEVICES_MAX)
          throw new RechazoTaller(`El taller ya tiene ${TALLER_DEVICES_MAX} aparatos.`);
        const base = idDeNombre(nombre);
        let nuevo = base;
        for (let n = 2; data.aparatos.some((a) => a.id === nuevo); n++) nuevo = `${base}-${n}`;
        data.aparatos.push({ id: nuevo, ...campos, ideas: [] });
        id = nuevo;
        return `Agregué «${nombre}» al taller.`;
      });
      return ok ? id : null;
    },

    borrarAparato(id: string): void {
      let foto: string | undefined;
      const ok = hacer((data) => {
        const a = buscar(data, id);
        foto = a.foto;
        data.aparatos = data.aparatos.filter((x) => x !== a);
        return `Quité «${a.nombre}» del taller.`;
      });
      if (ok) borrarFoto(foto);
    },

    /** Adds an idea (no ideaId) or changes one. */
    guardarIdea(aparatoId: string, ideaId: string, textoCrudo: unknown): void {
      const texto = limpio(textoCrudo, TALLER_IDEA_MAX).replace(/\s+/g, ' ');
      hacer((data) => {
        if (!texto) throw new RechazoTaller('La idea está vacía.');
        const a = buscar(data, aparatoId);
        if (ideaId) {
          const i = a.ideas.find((x) => x.id === ideaId);
          if (!i) throw new RechazoTaller('Esa idea ya no está: vuelve a abrir el aparato.');
          i.texto = texto;
          return 'Guardé la idea.';
        }
        if (a.ideas.length >= TALLER_IDEAS_MAX)
          throw new RechazoTaller(`«${a.nombre}» ya tiene ${TALLER_IDEAS_MAX} ideas.`);
        const n = a.ideas.reduce((m, x) => Math.max(m, Number(/^i(\d+)$/.exec(x.id)?.[1] ?? 0)), 0);
        a.ideas.push({ id: `i${n + 1}`, texto });
        return 'Agregué la idea.';
      });
    },

    borrarIdea(aparatoId: string, ideaId: string): void {
      hacer((data) => {
        const a = buscar(data, aparatoId);
        if (!a.ideas.some((x) => x.id === ideaId))
          throw new RechazoTaller('Esa idea ya no está: vuelve a abrir el aparato.');
        a.ideas = a.ideas.filter((x) => x.id !== ideaId);
        return 'Quité la idea.';
      });
    },

    /** An idea to upload to the list, with its device's origin; undefined when it's gone. */
    subida(
      aparatoId: string,
      ideaId: string,
    ): { titulo: string; texto: string; origen: string } | undefined {
      const a = leerTaller(opts.archivo).data.aparatos.find((x) => x.id === aparatoId);
      const i = a?.ideas.find((x) => x.id === ideaId);
      if (!a || !i) return undefined;
      return { titulo: i.texto, texto: `Del taller: ${a.nombre}.`, origen: origenTaller(a.id) };
    },

    /** Saves a device's photo (the bytes already checked as an image) and drops the old one. */
    ponerFoto(aparatoId: string, bytes: Uint8Array): boolean {
      const tipo = tipoDeImagen(bytes);
      if (!tipo || bytes.length > TALLER_PHOTO_BYTES_MAX) {
        avisar('Esa foto no es una imagen JPG, PNG o WEBP de hasta 5 MB.');
        return false;
      }
      const nombre = `${aparatoId}.${tipo}`;
      let vieja: string | undefined;
      const ok = hacer((data) => {
        const a = buscar(data, aparatoId);
        if (!FOTO_RE.test(nombre)) throw new RechazoTaller('Ese aparato no puede llevar foto.');
        fs.mkdirSync(opts.fotos, { recursive: true });
        const tmp = path.join(opts.fotos, `${nombre}.${process.pid}.tmp`);
        fs.writeFileSync(tmp, bytes, { mode: 0o600 });
        fs.renameSync(tmp, path.join(opts.fotos, nombre));
        if (a.foto !== nombre) vieja = a.foto;
        a.foto = nombre;
        return `Puse la foto de «${a.nombre}».`;
      });
      if (ok) borrarFoto(vieja);
      return ok;
    },

    quitarFoto(aparatoId: string): void {
      let vieja: string | undefined;
      const ok = hacer((data) => {
        const a = buscar(data, aparatoId);
        vieja = a.foto;
        delete a.foto;
        return `Quité la foto de «${a.nombre}».`;
      });
      if (ok) borrarFoto(vieja);
    },

    /** A device's photo, checked (see leerFoto), or null. */
    foto(aparatoId: string): { bytes: Buffer; tipo: 'jpg' | 'png' | 'webp' } | null {
      const a = leerTaller(opts.archivo).data.aparatos.find((x) => x.id === aparatoId);
      return a?.foto ? leerFoto(opts.fotos, a.foto) : null;
    },

    /**
     * Adds the devices of a seed file (same format) that aren't in the workshop yet, by id; their photos come from
     * the seed's folder (its `fotos/` subfolder), checked like any other. Returns how many were added.
     */
    importar(semilla: string): { agregados: number; repetidos: number } {
      const { data: s, estado } = leerTaller(semilla);
      if (estado !== 'ok')
        throw new RechazoTaller(`La semilla ${semilla} no se puede leer (${estado}).`);
      const origen = path.join(path.dirname(semilla), 'fotos');
      return cambiar((data) => {
        let agregados = 0;
        let repetidos = 0;
        for (const a of s.aparatos) {
          if (data.aparatos.some((x) => x.id === a.id)) {
            repetidos++;
            continue;
          }
          if (data.aparatos.length >= TALLER_DEVICES_MAX) break;
          const { foto, ...sinFoto } = a;
          const nuevo: AparatoGuardado = { ...sinFoto };
          const img = foto ? leerFoto(origen, foto) : null;
          if (img) {
            const nombre = `${a.id}.${img.tipo}`;
            fs.mkdirSync(opts.fotos, { recursive: true });
            fs.writeFileSync(path.join(opts.fotos, nombre), img.bytes, { mode: 0o600 });
            nuevo.foto = nombre;
          }
          data.aparatos.push(nuevo);
          agregados++;
        }
        return { agregados, repetidos };
      });
    },
  };
}

export type MandoTallerMotor = ReturnType<typeof createMandoTaller>;
