import type { HumoRecord, HumoStatus } from '../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import {
  COLOR_FRASCO,
  COLOR_ICONO,
  COLOR_POSTAL,
  DIBUJO,
  FRASCOS,
  HUMO_FRASQUITOS,
  HUMO_TENDEDERO,
  PINZAS,
  POSTAL,
} from './constants.js';
import { fotoPixeles } from './fotoPixeles.js';
import { categoriaDe } from './humoText.js';

/** Lo que cuelga del tendedero y lo que hay en la repisa, pintado sobre sus sprites vacíos. */

type Pinta = (x: number, y: number, color: string) => void;

const semilla = (id: string): number =>
  [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Una postal de papel: la foto (o el dibujo de su categoría si no tiene) y abajo sus estrellas. */
function postal(pinta: Pinta, x0: number, y0: number, r: HumoRecord, status: HumoStatus): void {
  const { w, h, fotoW, fotoH } = POSTAL;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      pinta(x0 + x, y0 + y, y === h - 1 || x === w - 1 ? COLOR_POSTAL.sombra : COLOR_POSTAL.papel);
  const foto = r.photo ? fotoPixeles(r.photo) : null;
  const icono = categoriaDe(status, r.category).icon;
  const dibujo = DIBUJO[icono];
  for (let y = 0; y < fotoH; y++)
    for (let x = 0; x < fotoW; x++) {
      const tinta = dibujo[y]?.[x - 2] === '#' ? COLOR_ICONO[icono] : COLOR_POSTAL.fondo;
      pinta(x0 + 1 + x, y0 + 1 + y, foto?.[y]?.[x] ?? tinta);
    }
  for (let i = 0; i < (r.stars ?? 0); i++) pinta(x0 + 3 + i * 2, y0 + h - 3, COLOR_POSTAL.estrella);
}

/** Un frasco con su tapa: verde si es flor, café si es tabaco; la tapa es dorada con 5 estrellas. */
function frasco(pinta: Pinta, x0: number, piso: number, r: HumoRecord): void {
  const { w, h } = FRASCOS;
  const y0 = piso - h;
  const tipos = r.category === 'tabaco' ? COLOR_FRASCO.tabaco : COLOR_FRASCO.flor;
  const n = semilla(r.id);
  const [base, luz, pizca] = tipos[n % tipos.length];
  for (let x = 1; x < w - 1; x++) {
    pinta(x0 + x, y0, r.stars === 5 ? COLOR_FRASCO.tapaOro : COLOR_FRASCO.tapa);
    pinta(x0 + x, y0 + 1, COLOR_FRASCO.orilla);
  }
  for (let y = 2; y < h; y++)
    for (let x = 0; x < w; x++) {
      const esquina = y === h - 1 && (x === 0 || x === w - 1);
      if (esquina) continue;
      const orilla = x === 0 || x === w - 1 || y === h - 1 || y === 2;
      const q = (x * 5 + y * 3 + n) % 7;
      const dentro = q === 0 ? pizca : q < 3 ? luz : base;
      pinta(x0 + x, y0 + y, orilla ? COLOR_FRASCO.vidrio : dentro);
    }
  pinta(x0 + 1, y0 + 3, COLOR_FRASCO.brillo);
  pinta(x0 + 1, y0 + 4, COLOR_FRASCO.brillo);
}

const guardados = new WeakMap<SpriteData, { clave: string; sprite: SpriteData }>();

/** El sprite con `records` encima. Se rehace solo si cambia alguno o si llegó una foto. */
function conRegistros(
  sprite: SpriteData,
  records: readonly HumoRecord[],
  pintar: (pinta: Pinta, r: HumoRecord, i: number) => void,
): SpriteData {
  if (!records.length) return sprite;
  const clave = records
    .map(
      (r) =>
        `${r.id},${r.stars ?? 0},${r.category},${r.photo && fotoPixeles(r.photo) ? r.photo : ''}`,
    )
    .join('|');
  const ya = guardados.get(sprite);
  if (ya?.clave === clave) return ya.sprite;
  const out = sprite.map((fila) => fila.slice());
  records.forEach((r, i) =>
    pintar(
      (x, y, color) => {
        if (out[y]?.[x] !== undefined) out[y][x] = color;
      },
      r,
      i,
    ),
  );
  guardados.set(sprite, { clave, sprite: out });
  return out;
}

/** Las 4 postales más nuevas en el tendedero. */
export const tendederoSprite = (sprite: SpriteData, status: HumoStatus): SpriteData =>
  conRegistros(
    sprite,
    status.records.filter((r) => !r.jar).slice(0, PINZAS.length),
    (pinta, r, i) => {
      const { x, y } = PINZAS[i];
      postal(pinta, x - Math.floor(POSTAL.w / 2), y, r, status);
      // La pinza va encima de la orilla del papel
      for (const dy of [-2, -1, 0, 1]) {
        pinta(x, y + dy, COLOR_POSTAL.pinza);
        pinta(x + 1, y + dy, COLOR_POSTAL.pinzaSombra);
      }
    },
  );

/** Los frascos más nuevos en la repisa: primero el entrepaño de arriba. */
export const frasquitosSprite = (sprite: SpriteData, status: HumoStatus): SpriteData =>
  conRegistros(
    sprite,
    status.records.filter((r) => r.jar).slice(0, FRASCOS.porFila * FRASCOS.pisos.length),
    (pinta, r, i) =>
      frasco(
        pinta,
        FRASCOS.x0 + (i % FRASCOS.porFila) * FRASCOS.paso,
        FRASCOS.pisos[Math.floor(i / FRASCOS.porFila)],
        r,
      ),
  );

/** Cuelga las postales y acomoda los frascos. Sin bitácora, el tendedero y la repisa se quedan vacíos. */
export function applyHumoFurniture(
  furniture: FurnitureInstance[],
  status: HumoStatus | undefined,
): FurnitureInstance[] {
  if (status?.state !== 'listo' || !status.records.length) return furniture;
  return furniture.map((f) => {
    const sprite =
      f.type === HUMO_TENDEDERO
        ? tendederoSprite(f.sprite, status)
        : f.type === HUMO_FRASQUITOS
          ? frasquitosSprite(f.sprite, status)
          : f.sprite;
    return sprite === f.sprite ? f : { ...f, sprite };
  });
}
