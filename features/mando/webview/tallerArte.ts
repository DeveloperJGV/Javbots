import type { SpriteData } from '../../../webview-ui/src/office/types.js';
import { esTipo, type TallerTipo } from '../core/taller.js';
import { TALLER_PHOTO_PATH } from './constants.js';
import { ICONO_PALETA, ICONOS } from './tallerIconos.js';

const sprites = new Map<TallerTipo, SpriteData>();

/** A device kind's drawing as a sprite (rows of colors, '' transparent); an unknown kind gets "otro". */
export function iconoSprite(tipo: string): SpriteData {
  const t: TallerTipo = esTipo(tipo) ? tipo : 'otro';
  let s = sprites.get(t);
  if (!s) {
    s = ICONOS[t].map((fila) => [...fila].map((c) => ICONO_PALETA[c] ?? ''));
    sprites.set(t, s);
  }
  return s;
}

const urls = new Map<string, string>();

/** The drawing as an image address for the panel (a device with no photo), scaled up without blur. */
export function iconoUrl(tipo: string, escala: number): string {
  const clave = `${tipo}:${escala}`;
  const hit = urls.get(clave);
  if (hit !== undefined) return hit;
  // No page to draw on (rendered outside a browser): no image
  if (typeof document === 'undefined') return '';
  const sprite = iconoSprite(tipo);
  const canvas = document.createElement('canvas');
  canvas.width = sprite[0].length * escala;
  canvas.height = sprite.length * escala;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  sprite.forEach((fila, y) =>
    fila.forEach((color, x) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x * escala, y * escala, escala, escala);
    }),
  );
  const url = canvas.toDataURL('image/png');
  urls.set(clave, url);
  return url;
}

/** A device's photo (office token in the address; `v` changes with the photo). */
export function fotoUrl(id: string, sello: string, token: string | null): string {
  const q = new URLSearchParams();
  if (token) q.set('token', token);
  q.set('v', sello);
  return `${TALLER_PHOTO_PATH}${encodeURIComponent(id)}?${q}`;
}
