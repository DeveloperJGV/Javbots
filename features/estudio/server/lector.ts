import * as fs from 'fs';
import * as path from 'path';

import { pendientesDePlan } from '../../mando/core/proyectos.js';
import { MANDO_PLAN_FILES } from '../../mando/server/constants.js';
import {
  archivoSinEnlaces,
  carpetaReal,
  huella,
  leerInicio,
} from '../../mando/server/proyectos.js';
import {
  esInforme,
  esPreguntas,
  etapaDeTrabajo,
  type EtapaTrabajo,
  grabacionesNombradas,
  nombreGrabacion,
  preguntasAbiertas,
  VIDEO_EXT_RE,
} from '../core/estudio.js';
import {
  ESTUDIO_CHANNEL_MAX,
  ESTUDIO_DEFAULT_ORDERS_DIR,
  ESTUDIO_DEFAULT_OUTPUT_DIR,
  ESTUDIO_DEFAULT_SIGN,
  ESTUDIO_DEPTH,
  ESTUDIO_DISCARDED_RE,
  ESTUDIO_ENTRIES_MAX,
  ESTUDIO_JSON_BYTES_MAX,
  ESTUDIO_JSON_FILES_MAX,
  ESTUDIO_ORDERS_MAX,
  ESTUDIO_OUTPUTS_MAX,
  ESTUDIO_RECORDINGS_MAX,
  ESTUDIO_SIGN_MAX,
  ESTUDIO_TEXT_BYTES_MAX,
} from './constants.js';

/** estudio.json's `ajustes`: every folder lives only there. */
export interface AjustesEstudio {
  carpeta?: string;
  grabaciones?: string;
  /** Absolute folder of the finished videos, with its catalogo.json (features/estudio's Catálogo tab). */
  terminados?: string;
  rotulo: string;
  canal?: string;
  /** Inside the project: where the work orders and the exported videos are. */
  encargos: string;
  salida: string;
}

const texto = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : undefined;
};

/** A path inside the project: relative, without `..`; anything else falls back to the default. */
const subcarpeta = (v: unknown, def: string): string => {
  const t = texto(v, 200);
  if (!t || path.isAbsolute(t) || /^[\\/]/.test(t) || /^[a-z]:/i.test(t)) return def;
  const partes = t.split(/[\\/]+/).filter(Boolean);
  return partes.length && !partes.some((p) => p === '..' || p === '.') ? partes.join('/') : def;
};

/** The settings; a missing or broken file is no error: nothing set. */
export function leerAjustesEstudio(archivo: string): AjustesEstudio {
  let a: Record<string, unknown> = {};
  try {
    const data = JSON.parse(fs.readFileSync(archivo, 'utf8')) as { ajustes?: unknown } | null;
    if (typeof data?.ajustes === 'object' && data.ajustes !== null)
      a = data.ajustes as Record<string, unknown>;
  } catch {
    // No file yet, or a broken one
  }
  const carpeta = texto(a.carpeta, 400);
  const grabaciones = texto(a.grabaciones, 400);
  const terminados = texto(a.terminados, 400);
  const canal = texto(a.canal, ESTUDIO_CHANNEL_MAX);
  return {
    ...(carpeta ? { carpeta } : {}),
    ...(grabaciones ? { grabaciones } : {}),
    ...(terminados ? { terminados } : {}),
    rotulo: texto(a.rotulo, ESTUDIO_SIGN_MAX) ?? ESTUDIO_DEFAULT_SIGN,
    ...(canal ? { canal } : {}),
    encargos: subcarpeta(a.encargos, ESTUDIO_DEFAULT_ORDERS_DIR),
    salida: subcarpeta(a.salida, ESTUDIO_DEFAULT_OUTPUT_DIR),
  };
}

/** A folder under `base` reached without any link on the way; null when it isn't there. */
async function carpetaSinEnlaces(base: string, rel: string): Promise<string | null> {
  let actual = base;
  for (const parte of rel.split('/')) {
    actual = path.join(actual, parte);
    try {
      const st = await fs.promises.lstat(actual);
      if (st.isSymbolicLink() || !st.isDirectory()) return null;
    } catch {
      return null;
    }
  }
  return actual;
}

interface Listado {
  carpetas: string[];
  archivos: string[];
  recortado: boolean;
}

/** A folder's plain subfolders and plain files (links are neither), sorted, up to ESTUDIO_ENTRIES_MAX. */
async function listar(dir: string): Promise<Listado> {
  let entradas: fs.Dirent[];
  try {
    entradas = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return { carpetas: [], archivos: [], recortado: false };
  }
  const recortado = entradas.length > ESTUDIO_ENTRIES_MAX;
  const visibles = entradas
    .filter((e) => !e.name.startsWith('.') && !e.isSymbolicLink())
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, ESTUDIO_ENTRIES_MAX);
  return {
    carpetas: visibles.filter((e) => e.isDirectory()).map((e) => e.name),
    archivos: visibles.filter((e) => e.isFile()).map((e) => e.name),
    recortado,
  };
}

/** The video files under a folder, ESTUDIO_DEPTH levels down, skipping discarded cuts, up to `max` names. */
async function videosBajo(
  dir: string,
  max: number,
): Promise<{ nombres: string[]; recortado: boolean }> {
  const nombres: string[] = [];
  let recortado = false;
  const visitar = async (d: string, nivel: number): Promise<void> => {
    const l = await listar(d);
    if (l.recortado) recortado = true;
    for (const a of l.archivos) {
      if (!VIDEO_EXT_RE.test(a)) continue;
      if (nombres.length >= max) {
        recortado = true;
        return;
      }
      nombres.push(a);
    }
    if (nivel >= ESTUDIO_DEPTH) return;
    for (const c of l.carpetas)
      if (!ESTUDIO_DISCARDED_RE.test(c)) await visitar(path.join(d, c), nivel + 1);
  };
  await visitar(dir, 1);
  return { nombres, recortado };
}

/** A small text file under `base`, never through a link; null when it can't be read. */
async function leerTexto(base: string, rel: string, max: number): Promise<string | null> {
  const st = await archivoSinEnlaces(base, rel);
  if (!st) return null;
  try {
    return (await leerInicio(path.join(base, ...rel.split('/')), st.size, max)).texto;
  } catch {
    return null;
  }
}

export interface PendienteLeido {
  clave: string;
  texto: string;
}

export interface TrabajoLeido {
  clave: string;
  carpeta: string;
  etapa: EtapaTrabajo;
  modificado: string;
  /** Which questions file each open question came from. */
  preguntas: (PendienteLeido & { archivo: string })[];
}

export interface LecturaEstudio {
  estado: 'sinAjustes' | 'falta' | 'ok';
  trabajos: TrabajoLeido[];
  salidas: { carpeta: string; videos: number }[];
  videos: number;
  grabaciones?: {
    estado: 'sinAjustes' | 'falta' | 'ok';
    total?: number;
    pendientes?: number;
    recortada?: boolean;
  };
  plan?: { archivo: string; pendientes: PendienteLeido[] };
  recortado: boolean;
  /** The project folder's name (an uploaded item's origin). */
  nombre?: string;
}

/**
 * Reads the video project named in the settings. Only reads: never follows a link nor leaves the project folder (or
 * the recordings folder), and stops at the limits in constants.ts.
 */
export async function leerEstudio(aj: AjustesEstudio): Promise<LecturaEstudio> {
  const vacio: LecturaEstudio = {
    estado: 'sinAjustes',
    trabajos: [],
    salidas: [],
    videos: 0,
    recortado: false,
  };
  if (!aj.carpeta) return vacio;
  const raiz = await carpetaReal(aj.carpeta);
  if (!raiz) return { ...vacio, estado: 'falta' };
  const out: LecturaEstudio = { ...vacio, estado: 'ok', nombre: path.basename(raiz) };
  const usadas = new Set<string>();
  let jsons = 0;

  // Work orders: their stage, open questions, and the recordings their cuts name
  const encargos = await carpetaSinEnlaces(raiz, aj.encargos);
  if (encargos) {
    const l = await listar(encargos);
    if (l.recortado || l.carpetas.length > ESTUDIO_ORDERS_MAX) out.recortado = true;
    for (const carpeta of l.carpetas.slice(0, ESTUDIO_ORDERS_MAX)) {
      const dir = path.join(encargos, carpeta);
      const f = await listar(dir);
      if (f.recortado) out.recortado = true;
      const informes: Record<string, string> = {};
      let modificado = 0;
      for (const a of f.archivos) {
        const st = await archivoSinEnlaces(dir, a);
        if (st) modificado = Math.max(modificado, st.mtimeMs);
        if (esInforme(a)) informes[a] = (await leerTexto(dir, a, ESTUDIO_TEXT_BYTES_MAX)) ?? '';
      }
      const etapa = etapaDeTrabajo(f.archivos, informes);
      if (!etapa) continue;
      const preguntas: TrabajoLeido['preguntas'] = [];
      for (const a of f.archivos.filter(esPreguntas)) {
        const t = await leerTexto(dir, a, ESTUDIO_TEXT_BYTES_MAX);
        if (t === null) continue;
        preguntasAbiertas(t).forEach((p, i) =>
          preguntas.push({ clave: `q:${carpeta}/${a}#${i}-${huella(p)}`, texto: p, archivo: a }),
        );
      }
      for (const a of f.archivos.filter((x) => /\.json$/i.test(x))) {
        if (jsons >= ESTUDIO_JSON_FILES_MAX) {
          out.recortado = true;
          break;
        }
        jsons++;
        const t = await leerTexto(dir, a, ESTUDIO_JSON_BYTES_MAX);
        if (t) for (const n of grabacionesNombradas(t)) usadas.add(n);
      }
      out.trabajos.push({
        clave: `t:${carpeta}`,
        carpeta,
        etapa,
        modificado: new Date(modificado || 0).toISOString(),
        preguntas,
      });
    }
    // The newest first: by the date the folder name starts with, then by its files' changes
    out.trabajos.sort(
      (a, b) => b.carpeta.localeCompare(a.carpeta) || b.modificado.localeCompare(a.modificado),
    );
  }

  // Exported videos, by output folder
  const salida = await carpetaSinEnlaces(raiz, aj.salida);
  if (salida) {
    const l = await listar(salida);
    if (l.recortado || l.carpetas.length > ESTUDIO_OUTPUTS_MAX) out.recortado = true;
    const sueltos = l.archivos.filter((a) => VIDEO_EXT_RE.test(a)).length;
    if (sueltos) out.salidas.push({ carpeta: '.', videos: sueltos });
    for (const carpeta of l.carpetas.slice(0, ESTUDIO_OUTPUTS_MAX)) {
      if (ESTUDIO_DISCARDED_RE.test(carpeta)) continue;
      const v = await videosBajo(path.join(salida, carpeta), ESTUDIO_ENTRIES_MAX);
      if (v.recortado) out.recortado = true;
      if (v.nombres.length) out.salidas.push({ carpeta, videos: v.nombres.length });
    }
    out.salidas.sort((a, b) => b.carpeta.localeCompare(a.carpeta));
    out.videos = out.salidas.reduce((n, s) => n + s.videos, 0);
  }

  // The plan, if the project has one (the same files and rules as the HQ's projects)
  for (const plan of MANDO_PLAN_FILES) {
    const t = await leerTexto(raiz, plan, ESTUDIO_TEXT_BYTES_MAX);
    if (t === null) continue;
    out.plan = {
      archivo: plan,
      pendientes: pendientesDePlan(t).map((p, i) => ({ clave: `p:${i}-${huella(p)}`, texto: p })),
    };
    break;
  }

  // Recordings not named by any cut yet
  if (!aj.grabaciones) out.grabaciones = { estado: 'sinAjustes' };
  else {
    const g = await carpetaReal(aj.grabaciones);
    if (!g) out.grabaciones = { estado: 'falta' };
    else {
      const v = await videosBajo(g, ESTUDIO_RECORDINGS_MAX);
      const pendientes = v.nombres.filter((n) => !usadas.has(nombreGrabacion(n))).length;
      out.grabaciones = {
        estado: 'ok',
        total: v.nombres.length,
        pendientes,
        ...(v.recortado ? { recortada: true } : {}),
      };
    }
  }
  return out;
}
