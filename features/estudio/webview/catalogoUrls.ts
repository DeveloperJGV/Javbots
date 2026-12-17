import { ROUTE_CATALOGO_PAGE, ROUTE_MINIATURA_PAGE, ROUTE_VIDEO_PAGE } from './constants.js';

const conLlave = (ruta: string, token: string | null): string => {
  if (!token) return ruta;
  const q = new URLSearchParams();
  q.set('token', token);
  return `${ruta}?${q}`;
};

/** The catalog's JSON (the page sends the token as a Bearer instead of putting it here). */
export const catalogoUrl = (): string => ROUTE_CATALOGO_PAGE;

/** A thumbnail by id (the token goes in the address because an `<img>` can't send headers). */
export const miniaturaUrl = (id: string, token: string | null): string =>
  conLlave(`${ROUTE_MINIATURA_PAGE}${encodeURIComponent(id)}`, token);

/** A video by id (same reason: a `<video>` asks with an address only). */
export const videoUrl = (id: string, token: string | null): string =>
  conLlave(`${ROUTE_VIDEO_PAGE}${encodeURIComponent(id)}`, token);
