import { createHash } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type {
  MandoNota,
  MandoPendiente,
  MandoProyecto,
  MandoProyectos,
  MandoRaiz,
} from '../../../core/src/messages.js';
import {
  descripcionDeNota,
  origenNota,
  origenProyecto,
  pendientesDePlan,
} from '../core/proyectos.js';
import {
  LOG_PREFIX,
  MANDO_NOTE_BYTES_MAX,
  MANDO_NOTES_FILES_MAX,
  MANDO_PLAN_BYTES_MAX,
  MANDO_PLAN_FILES,
  MANDO_PLAN_ITEMS_MAX,
  MANDO_PROJECT_DIRS_MAX,
  MANDO_PROJECT_ROOTS_MAX,
  MANDO_TITLE_MAX,
} from './constants.js';

/** Where projects and pending notes are read from: mando.json's `ajustes` (paths live only there). */
export interface AjustesProyectos {
  proyectos: string[];
  notas?: string;
}

/** `~` at the start is the home folder. */
export const expandirRuta = (p: string): string =>
  p === '~' || /^~[\\/]/.test(p) ? path.join(os.homedir(), p.slice(1)) : p;

const rutas = (v: unknown): string[] => {
  const xs = typeof v === 'string' ? [v] : Array.isArray(v) ? v : [];
  return [
    ...new Set(
      xs.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim()),
    ),
  ].slice(0, MANDO_PROJECT_ROOTS_MAX);
};

/** The settings of the projects tab; a missing or broken file is no error: nothing to read. */
export function leerAjustesProyectos(archivo: string): AjustesProyectos {
  let ajustes: Record<string, unknown> = {};
  try {
    const data = JSON.parse(fs.readFileSync(archivo, 'utf8')) as { ajustes?: unknown } | null;
    if (typeof data?.ajustes === 'object' && data.ajustes !== null)
      ajustes = data.ajustes as Record<string, unknown>;
  } catch {
    // No file yet, or a broken one
  }
  const notas = rutas(ajustes.notas)[0];
  return { proyectos: rutas(ajustes.proyectos), ...(notas ? { notas } : {}) };
}

/** A folder named in the settings, as its real path; null if it isn't a folder. */
export async function carpetaReal(ruta: string): Promise<string | null> {
  try {
    const real = await fs.promises.realpath(expandirRuta(ruta));
    return (await fs.promises.stat(real)).isDirectory() ? real : null;
  } catch {
    return null;
  }
}

export const dentroDe = (base: string, p: string): boolean => {
  const rel = path.relative(base, p);
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
};

/**
 * A file under `base` reached without any link on the way (every step is checked with lstat, and its real path must
 * still be inside `base`); null when it isn't there, or isn't a plain file.
 */
export async function archivoSinEnlaces(base: string, rel: string): Promise<fs.Stats | null> {
  let actual = base;
  const partes = rel.split('/');
  for (let i = 0; i < partes.length; i++) {
    actual = path.join(actual, partes[i]);
    let st: fs.Stats;
    try {
      st = await fs.promises.lstat(actual);
    } catch {
      return null;
    }
    if (st.isSymbolicLink()) return null;
    const ultimo = i === partes.length - 1;
    if (ultimo ? !st.isFile() : !st.isDirectory()) return null;
    if (ultimo) {
      try {
        if (!dentroDe(base, await fs.promises.realpath(actual))) return null;
      } catch {
        return null;
      }
      return st;
    }
  }
  return null;
}

/** Up to `max` bytes of a file, as text (a line cut at the end is dropped). */
export async function leerInicio(
  ruta: string,
  tam: number,
  max: number,
): Promise<{ texto: string; recortado: boolean }> {
  if (tam <= max) return { texto: await fs.promises.readFile(ruta, 'utf8'), recortado: false };
  const fh = await fs.promises.open(ruta, 'r');
  try {
    const buf = Buffer.alloc(max);
    const { bytesRead } = await fh.read(buf, 0, max, 0);
    const texto = buf.subarray(0, bytesRead).toString('utf8');
    const corte = texto.lastIndexOf('\n');
    return { texto: corte > 0 ? texto.slice(0, corte) : '', recortado: true };
  } finally {
    await fh.close();
  }
}

export const huella = (s: string): string =>
  createHash('sha1').update(s).digest('hex').slice(0, 12);

/** One project as read: every pending item (the page gets the first MANDO_PLAN_ITEMS_MAX). */
interface ProyectoLeido {
  clave: string;
  carpeta: string;
  raiz: string;
  plan: string;
  modificado: string;
  recortado: boolean;
  pendientes: { clave: string; texto: string }[];
}

interface NotaLeida {
  clave: string;
  nombre: string;
  descripcion?: string;
  modificado: string;
}

export interface LecturaProyectos {
  raices: MandoRaiz[];
  proyectos: ProyectoLeido[];
  notasRuta?: string;
  notasFalta?: boolean;
  notasRecortadas?: boolean;
  notas: NotaLeida[];
}

/** Reads the project roots and the notes folder. Only reads; never follows a link nor leaves a root. */
export async function leerProyectos(ajustes: AjustesProyectos): Promise<LecturaProyectos> {
  const raices: MandoRaiz[] = [];
  const proyectos: ProyectoLeido[] = [];
  for (const [ri, ruta] of ajustes.proyectos.entries()) {
    const real = await carpetaReal(ruta);
    if (!real) {
      raices.push({ ruta, falta: true });
      continue;
    }
    const raiz: MandoRaiz = { ruta };
    let entradas: fs.Dirent[] = [];
    try {
      entradas = await fs.promises.readdir(real, { withFileTypes: true });
    } catch (err) {
      console.warn(`${LOG_PREFIX} Proyectos: no pude leer una raíz:`, (err as Error).message);
      raiz.falta = true;
    }
    // A link to a folder is neither a directory here (Dirent) nor followed
    const carpetas = entradas
      .filter((e) => e.isDirectory() && !e.isSymbolicLink() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b));
    if (carpetas.length > MANDO_PROJECT_DIRS_MAX) raiz.recortada = true;
    raices.push(raiz);
    for (const carpeta of carpetas.slice(0, MANDO_PROJECT_DIRS_MAX)) {
      const dir = path.join(real, carpeta);
      for (const plan of MANDO_PLAN_FILES) {
        const st = await archivoSinEnlaces(dir, plan);
        if (!st) continue;
        let leido: { texto: string; recortado: boolean };
        try {
          leido = await leerInicio(path.join(dir, plan), st.size, MANDO_PLAN_BYTES_MAX);
        } catch (err) {
          console.warn(`${LOG_PREFIX} Proyectos: no pude leer un plan:`, (err as Error).message);
          break;
        }
        const clave = `${ri}/${carpeta}`;
        proyectos.push({
          clave,
          carpeta,
          raiz: ruta,
          plan,
          modificado: st.mtime.toISOString(),
          recortado: leido.recortado,
          pendientes: pendientesDePlan(leido.texto).map((texto, i) => ({
            clave: `${clave}#${i}-${huella(texto)}`,
            texto,
          })),
        });
        break; // The first plan found is the project's
      }
    }
  }
  proyectos.sort((a, b) => b.modificado.localeCompare(a.modificado));

  const out: LecturaProyectos = { raices, proyectos, notas: [] };
  if (ajustes.notas) {
    out.notasRuta = ajustes.notas;
    const real = await carpetaReal(ajustes.notas);
    if (!real) out.notasFalta = true;
    else {
      let nombres: string[] = [];
      try {
        nombres = (await fs.promises.readdir(real, { withFileTypes: true }))
          .filter((e) => e.isFile() && /^pendiente-.+\.md$/i.test(e.name))
          .map((e) => e.name);
      } catch {
        out.notasFalta = true;
      }
      for (const archivo of nombres) {
        const st = await archivoSinEnlaces(real, archivo);
        if (!st) continue;
        let texto = '';
        try {
          texto = (await leerInicio(path.join(real, archivo), st.size, MANDO_NOTE_BYTES_MAX)).texto;
        } catch {
          continue;
        }
        const nombre = archivo.replace(/\.md$/i, '');
        const descripcion = descripcionDeNota(texto);
        out.notas.push({
          clave: `n:${nombre}`,
          nombre,
          ...(descripcion ? { descripcion } : {}),
          modificado: st.mtime.toISOString(),
        });
      }
      out.notas.sort((a, b) => b.modificado.localeCompare(a.modificado));
      if (out.notas.length > MANDO_NOTES_FILES_MAX) {
        out.notas = out.notas.slice(0, MANDO_NOTES_FILES_MAX);
        out.notasRecortadas = true;
      }
    }
  }
  return out;
}

/** A title the list accepts: spaces collapsed and cut to its longest. */
const titulo = (t: string): string => {
  const s = t.replace(/\s+/g, ' ').trim();
  return s.length > MANDO_TITLE_MAX ? `${s.slice(0, MANDO_TITLE_MAX - 1)}…` : s;
};

/** What uploading an item writes in the HQ list. */
export interface Subida {
  titulo: string;
  texto: string;
  origen: string;
}

export interface ProyectosOptions {
  /** ~/.pixel-agents/mando.json (its ajustes). */
  archivo: string;
  now?: () => number;
  onCambio?: () => void;
}

/**
 * The HQ's projects tab: the pending items of the projects' plans and the pending notes, read from disk when asked
 * (its tab opens, or "Actualizar"). Never writes to a project or a note.
 */
export function createMandoProyectos(opts: ProyectosOptions) {
  const now = opts.now ?? Date.now;
  let lectura: LecturaProyectos | undefined;
  let leida: string | undefined;
  let aviso: string | undefined;
  let corriendo: Promise<void> | undefined;

  async function leerAhora(): Promise<void> {
    try {
      lectura = await leerProyectos(leerAjustesProyectos(opts.archivo));
    } catch (err) {
      console.warn(`${LOG_PREFIX} Proyectos: no pude leer:`, (err as Error).message);
      lectura = { raices: [], proyectos: [], notas: [] };
    }
    leida = new Date(now()).toISOString();
    opts.onCambio?.();
  }

  return {
    /** Reads again (one read at a time: a call during a read waits for it). */
    leer(): Promise<void> {
      if (!corriendo)
        corriendo = leerAhora().finally(() => {
          corriendo = undefined;
        });
      return corriendo;
    },

    /** What uploading this item writes; undefined if the last read doesn't have it. */
    subida(clave: string): Subida | undefined {
      if (!lectura) return undefined;
      if (clave.startsWith('n:')) {
        const n = lectura.notas.find((x) => x.clave === clave);
        if (!n) return undefined;
        return {
          titulo: titulo(n.descripcion ?? n.nombre),
          texto: `De la nota ${n.nombre}.`,
          origen: origenNota(n.nombre),
        };
      }
      for (const p of lectura.proyectos) {
        const it = p.pendientes.find((x) => x.clave === clave);
        if (it)
          return {
            titulo: titulo(it.texto),
            texto: `Del plan de ${p.carpeta} (${p.plan}).`,
            origen: origenProyecto(p.carpeta),
          };
      }
      return undefined;
    },

    avisar(texto: string | undefined): void {
      aviso = texto;
      opts.onCambio?.();
    },

    /** For the page; `enLista` says whether an item is already in the HQ list (by origin and title). */
    estado(enLista: (origen: string, titulo: string) => boolean): MandoProyectos {
      const ajustes = leerAjustesProyectos(opts.archivo);
      const out: MandoProyectos = {
        estado: lectura ? 'ok' : 'cargando',
        sinAjustes: !ajustes.proyectos.length && !ajustes.notas,
        raices: lectura?.raices ?? [],
        proyectos: [],
        notas: [],
      };
      if (!lectura) return out;
      out.proyectos = lectura.proyectos.map((p): MandoProyecto => {
        const origen = origenProyecto(p.carpeta);
        const pr: MandoProyecto = {
          clave: p.clave,
          carpeta: p.carpeta,
          plan: p.plan,
          modificado: p.modificado,
          total: p.pendientes.length,
          pendientes: p.pendientes.slice(0, MANDO_PLAN_ITEMS_MAX).map((it): MandoPendiente => {
            const x: MandoPendiente = { clave: it.clave, texto: it.texto };
            if (enLista(origen, titulo(it.texto))) x.subido = true;
            return x;
          }),
        };
        if (p.recortado) pr.recortado = true;
        return pr;
      });
      out.notas = lectura.notas.map((n): MandoNota => {
        const x: MandoNota = { clave: n.clave, nombre: n.nombre, modificado: n.modificado };
        if (n.descripcion) x.descripcion = n.descripcion;
        if (enLista(origenNota(n.nombre), titulo(n.descripcion ?? n.nombre))) x.subido = true;
        return x;
      });
      if (lectura.notasRuta) out.notasRuta = lectura.notasRuta;
      if (lectura.notasFalta) out.notasFalta = true;
      if (lectura.notasRecortadas) out.notasRecortadas = true;
      if (leida) out.leida = leida;
      if (aviso) out.aviso = aviso;
      return out;
    },
  };
}

export type MandoProyectosMotor = ReturnType<typeof createMandoProyectos>;
