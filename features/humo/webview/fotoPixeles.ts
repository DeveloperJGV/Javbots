import type { SpriteData } from '../../../webview-ui/src/office/types.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { POSTAL } from './constants.js';
import { fotoUrl } from './humoText.js';

/** Las fotos de las últimas postales, reducidas al tamaño de su papel. Solo se guardan los pixeles, no la foto. */

const MAX = 12;
const listas = new Map<string, SpriteData | null>();

const hex = (n: number) => n.toString(16).padStart(2, '0');

async function reducir(photo: string): Promise<SpriteData> {
  const img = new Image();
  img.decoding = 'async';
  img.src = fotoUrl(photo, officeToken());
  await img.decode();
  const { fotoW: w, fotoH: h } = POSTAL;
  const lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  // Recortada al centro, para que no se estire
  const k = Math.min(img.naturalWidth / w, img.naturalHeight / h);
  const sw = w * k;
  const sh = h * k;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      const i = (y * w + x) * 4;
      return `#${hex(data[i])}${hex(data[i + 1])}${hex(data[i + 2])}`;
    }),
  );
}

/** Los pixeles de una foto, o null mientras llega (o si no se pudo leer). La primera vez la pide. */
export function fotoPixeles(photo: string): SpriteData | null {
  const ya = listas.get(photo);
  if (ya !== undefined) return ya;
  if (typeof Image === 'undefined') return null;
  listas.set(photo, null);
  for (const vieja of listas.keys()) {
    if (listas.size <= MAX) break;
    listas.delete(vieja);
  }
  reducir(photo).then(
    (pixeles) => listas.set(photo, pixeles),
    () => {}, // sin foto se queda el dibujo de la categoría
  );
  return null;
}
