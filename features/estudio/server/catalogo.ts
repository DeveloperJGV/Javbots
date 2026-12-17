import { timingSafeEqual } from 'crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import * as fs from 'fs';
import * as path from 'path';

import type { CatalogoRespuesta, CatalogoVideo } from '../core/catalogo.js';
import {
  CATALOGO_ARCHIVO,
  CATALOGO_BYTES_MAX,
  CATALOGO_ID_RE,
  CATALOGO_MINIATURA_BYTES_MAX,
  CATALOGO_MINIATURA_EXT,
  CATALOGO_VIDEO_EXT,
  CATALOGO_VIDEOS_MAX,
  LOG_PREFIX,
  ROUTE_CATALOGO,
  ROUTE_MINIATURA,
  ROUTE_VIDEO,
} from './constants.js';
import type { AjustesEstudio } from './lector.js';

interface Entrada {
  video: CatalogoVideo;
  /** Relative paths as the catalog says them; checked again on every request. */
  archivo: string;
  miniatura?: string;
}

const txt = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, max) : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined;

const sameToken = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** `?token=` or `Authorization: Bearer`, against the office token (the same rule the other features' routes use). */
function authorized(request: FastifyRequest, officeToken: string | null): boolean {
  if (!officeToken) return false;
  const query = String((request.query as Record<string, unknown> | undefined)?.token ?? '');
  const header = String(request.headers.authorization ?? '');
  const bearer = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  return (
    (query !== '' && sameToken(query, officeToken)) ||
    (bearer !== '' && sameToken(bearer, officeToken))
  );
}

/** A relative path inside the folder: no drive, no leading slash, no `.`/`..` pieces. null when it isn't. */
function partesSeguras(rel: string): string[] | null {
  if (
    !rel ||
    path.isAbsolute(rel) ||
    /^[\\/]/.test(rel) ||
    /^[a-z]:/i.test(rel) ||
    rel.includes('\0')
  )
    return null;
  const partes = rel.split(/[\\/]+/).filter(Boolean);
  return partes.length && !partes.some((p) => p === '..' || p === '.') ? partes : null;
}

/**
 * The file this relative path names inside `base`, only if every step is a plain folder or file (no link on the way)
 * and the end result stays inside `base`. null otherwise, or when it is not there.
 */
export async function archivoDentro(
  base: string,
  rel: string,
  extensiones: Readonly<Record<string, string>>,
): Promise<{ ruta: string; size: number; mime: string } | null> {
  const partes = partesSeguras(rel);
  if (!partes) return null;
  const ext = path.extname(partes[partes.length - 1]).toLowerCase();
  const mime = extensiones[ext];
  if (!mime) return null;
  let actual = base;
  try {
    for (let i = 0; i < partes.length; i++) {
      actual = path.join(actual, partes[i]);
      const st = await fs.promises.lstat(actual);
      if (st.isSymbolicLink()) return null;
      if (i < partes.length - 1 ? !st.isDirectory() : !st.isFile()) return null;
    }
    const [real, realBase] = await Promise.all([
      fs.promises.realpath(actual),
      fs.promises.realpath(base),
    ]);
    const dentro = path.relative(realBase, real);
    if (!dentro || dentro.startsWith('..') || path.isAbsolute(dentro)) return null;
    const st = await fs.promises.stat(real);
    return { ruta: real, size: st.size, mime };
  } catch {
    return null;
  }
}

/** The `Range` header's first range as [start, end] over `size` bytes; null = whole file, 'mal' = not satisfiable. */
export function leerRango(
  header: string | undefined,
  size: number,
): [number, number] | null | 'mal' {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null; // not a single range: serve it all
  let start: number;
  let end: number;
  if (m[1] === '') {
    const n = Number(m[2]);
    if (n === 0) return 'mal';
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (!Number.isSafeInteger(start) || start >= size || end < start) return 'mal';
  return [start, end];
}

const mediaHeaders = (reply: FastifyReply, cache: string): FastifyReply =>
  reply
    .header('Cache-Control', cache)
    .header('X-Content-Type-Options', 'nosniff')
    .header('Content-Security-Policy', "default-src 'none'; sandbox")
    .header('Cross-Origin-Resource-Policy', 'same-origin');

export interface CatalogoOptions {
  ajustes: () => AjustesEstudio;
  officeToken?: () => string | null;
}

/** The catalog of finished videos: reads catalogo.json and serves thumbnails and videos by id, read only. */
export function createCatalogo(opts: CatalogoOptions) {
  const guard = (request: FastifyRequest, reply: FastifyReply): boolean => {
    if (authorized(request, opts.officeToken?.() ?? null)) return true;
    void reply.code(401).send({ error: 'unauthorized' });
    return false;
  };

  /** The catalog as the file says it now; ids and paths are only ever taken from here. */
  async function cargar(): Promise<{
    estado: CatalogoRespuesta['estado'];
    base?: string;
    hecho?: string;
    entradas: Entrada[];
  }> {
    const base = opts.ajustes().terminados;
    if (!base || !path.isAbsolute(base)) return { estado: 'sinAjustes', entradas: [] };
    const f = await archivoDentro(base, CATALOGO_ARCHIVO, { '.json': 'application/json' });
    if (!f || f.size > CATALOGO_BYTES_MAX) return { estado: 'falta', entradas: [] };
    let datos: unknown;
    try {
      datos = JSON.parse(await fs.promises.readFile(f.ruta, 'utf8'));
    } catch {
      return { estado: 'falta', entradas: [] };
    }
    const lista = (datos as { videos?: unknown } | null)?.videos;
    if (!Array.isArray(lista)) return { estado: 'falta', entradas: [] };
    const vistos = new Set<string>();
    const entradas: Entrada[] = [];
    for (const raw of lista.slice(0, CATALOGO_VIDEOS_MAX)) {
      if (typeof raw !== 'object' || raw === null) continue;
      const r = raw as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id : '';
      const archivo = txt(r.archivo, 400);
      if (!CATALOGO_ID_RE.test(id) || vistos.has(id) || !archivo) continue;
      vistos.add(id);
      const miniatura = txt(r.miniatura, 400);
      const video: CatalogoVideo = {
        id,
        seccion: txt(r.seccion, 60) ?? 'Otros',
        nombre: txt(r.nombre, 200) ?? path.basename(archivo),
        existe: false,
        miniatura: false,
      };
      const grupo = txt(r.grupo, 60);
      if (grupo) video.grupo = grupo;
      for (const k of ['duracion', 'ancho', 'alto', 'peso'] as const) {
        const n = num(r[k]);
        if (n !== undefined) video[k] = n;
      }
      entradas.push({ video, archivo, ...(miniatura ? { miniatura } : {}) });
    }
    const hecho = txt((datos as { hecho?: unknown }).hecho, 40);
    return { estado: 'ok', base, ...(hecho ? { hecho } : {}), entradas };
  }

  async function respuesta(): Promise<CatalogoRespuesta> {
    const c = await cargar();
    if (c.estado !== 'ok' || !c.base) return { estado: c.estado, videos: [] };
    const base = c.base;
    const videos = await Promise.all(
      c.entradas.map(async (e) => {
        const [v, m] = await Promise.all([
          archivoDentro(base, e.archivo, CATALOGO_VIDEO_EXT),
          e.miniatura ? archivoDentro(base, e.miniatura, CATALOGO_MINIATURA_EXT) : null,
        ]);
        return {
          ...e.video,
          existe: !!v,
          miniatura: !!m && m.size <= CATALOGO_MINIATURA_BYTES_MAX,
        };
      }),
    );
    return { estado: 'ok', ...(c.hecho ? { hecho: c.hecho } : {}), videos };
  }

  async function buscar(id: string) {
    if (!CATALOGO_ID_RE.test(id)) return null;
    const c = await cargar();
    const e = c.entradas.find((x) => x.video.id === id);
    return c.base && e ? { base: c.base, e } : null;
  }

  function registerRoutes(app: FastifyInstance): void {
    app.get(ROUTE_CATALOGO, async (request, reply) => {
      if (!guard(request, reply)) return reply;
      try {
        return mediaHeaders(reply, 'no-store')
          .type('application/json')
          .send(await respuesta());
      } catch (err) {
        console.warn(`${LOG_PREFIX} No pude leer el catálogo:`, (err as Error).message);
        return reply.code(500).send({ error: 'catalog unavailable' });
      }
    });

    app.get(ROUTE_MINIATURA, async (request, reply) => {
      if (!guard(request, reply)) return reply;
      const hit = await buscar(String((request.params as Record<string, unknown>).id ?? ''));
      const f =
        hit?.e.miniatura &&
        (await archivoDentro(hit.base, hit.e.miniatura, CATALOGO_MINIATURA_EXT));
      if (!f || f.size > CATALOGO_MINIATURA_BYTES_MAX)
        return reply.code(404).send({ error: 'not found' });
      return mediaHeaders(reply, 'private, max-age=3600')
        .type(f.mime)
        .header('Content-Length', f.size)
        .send(fs.createReadStream(f.ruta));
    });

    app.get(ROUTE_VIDEO, async (request, reply) => {
      if (!guard(request, reply)) return reply;
      const hit = await buscar(String((request.params as Record<string, unknown>).id ?? ''));
      const f = hit && (await archivoDentro(hit.base, hit.e.archivo, CATALOGO_VIDEO_EXT));
      if (!f) return reply.code(404).send({ error: 'not found' });
      const rango = leerRango(
        typeof request.headers.range === 'string' ? request.headers.range : undefined,
        f.size,
      );
      mediaHeaders(reply, 'private, max-age=0').type(f.mime).header('Accept-Ranges', 'bytes');
      if (rango === 'mal')
        return reply.code(416).header('Content-Range', `bytes */${f.size}`).send();
      if (!rango) return reply.header('Content-Length', f.size).send(fs.createReadStream(f.ruta));
      const [start, end] = rango;
      return reply
        .code(206)
        .header('Content-Range', `bytes ${start}-${end}/${f.size}`)
        .header('Content-Length', end - start + 1)
        .send(fs.createReadStream(f.ruta, { start, end }));
    });
  }

  return { registerRoutes, respuesta };
}
