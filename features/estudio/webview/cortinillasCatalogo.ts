import type { CatalogoRespuesta, CatalogoVideo } from '../core/catalogo.js';
import { catalogoUrl } from './catalogoUrls.js';

/** The section of the catalog where the curtains live. */
export const SECCION_CORTINILLAS = 'Cortinillas';

/** The names of the curtains still in the folder: what Isaac's wardrobe reads to know which families exist. */
export function nombresDeCortinillas(videos: readonly CatalogoVideo[]): string[] {
  return videos.filter((v) => v.seccion === SECCION_CORTINILLAS && v.existe).map((v) => v.nombre);
}

type Pedir = (url: string, init: { headers: Record<string, string> }) => Promise<Response>;

/**
 * Asks the office for the catalog and gives the curtain names. Null when it could not be read (no key, no network, a
 * broken answer): the caller keeps what it had instead of undressing Isaac for a hiccup.
 */
export async function leerCortinillas(
  token: string | null,
  pedir: Pedir = (url, init) => fetch(url, init),
): Promise<string[] | null> {
  try {
    const r = await pedir(catalogoUrl(), {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!r.ok) return null;
    const datos = (await r.json()) as CatalogoRespuesta;
    if (!datos || !Array.isArray(datos.videos)) return null;
    return nombresDeCortinillas(datos.videos);
  } catch {
    return null;
  }
}
