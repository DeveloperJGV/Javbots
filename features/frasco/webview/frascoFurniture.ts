import type { FrascoRecuerdo, FrascoStatus } from '../../../core/src/messages.js';
import { getCatalogEntry } from '../../../webview-ui/src/office/layout/furnitureCatalog.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import {
  CORCHO_SLOTS,
  CUENTA_DIGIT_GAP,
  CUENTA_DIGIT_H,
  CUENTA_DIGIT_W,
  CUENTA_DIGITS,
  CUENTA_FONT,
  CUENTA_ROWS,
  CUENTA_SCREEN,
  CUENTA_ZONE_W,
  CUENTA_ZONE_X,
  FRASCO_BRILLA_SEC,
  FRASCO_CORCHO,
  FRASCO_CUENTA,
  FRASCO_JAR_BRILLA,
  FRASCO_JAR_LLENO,
  FRASCO_JAR_MEDIO,
  FRASCO_JAR_VACIO,
  POLAROID_BORDER,
  POLAROID_FOTO,
  POLAROID_FRAME,
  POLAROID_PHOTO_COLORS,
  type SpriteRect,
} from './constants.js';
import { isFrascoJar } from './frascoStore.js';
import { recuerdosDelCorcho } from './frascoText.js';

const baseType = (type: string | undefined) => (type ?? '').split(':')[0];

/** The jar's look for this moment: how full it is, with the halo shown every other FRASCO_BRILLA_SEC when it glows. */
export function jarTypeFor(status: FrascoStatus, timeSec: number): string {
  const normal =
    status.frasco === 'lleno'
      ? FRASCO_JAR_LLENO
      : status.frasco === 'medio'
        ? FRASCO_JAR_MEDIO
        : FRASCO_JAR_VACIO;
  if (status.brilla && Math.floor(timeSec / FRASCO_BRILLA_SEC) % 2 === 0) return FRASCO_JAR_BRILLA;
  return normal;
}

/** A warm color of its own for a memory with a photo (the same one every time, picked by its id). */
export function polaroidColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return POLAROID_PHOTO_COLORS[h % POLAROID_PHOTO_COLORS.length];
}

const corchoCache = new WeakMap<SpriteData, Map<string, SpriteData>>();

/**
 * The cork board with the memories (the newest first, one per polaroid). A memory with a photo gets a fresh polaroid
 * with a warm color of its own; one without keeps the drawn polaroid, which already shows the "no photo" heart.
 */
export function corchoSprite(sprite: SpriteData, recuerdos: readonly FrascoRecuerdo[]): SpriteData {
  const shown = recuerdosDelCorcho(recuerdos, CORCHO_SLOTS.length);
  if (!shown.some((r) => r.foto)) return sprite;
  const key = shown.map((r) => (r.foto ? r.id : '-')).join('|');
  let variants = corchoCache.get(sprite);
  if (!variants) {
    variants = new Map();
    corchoCache.set(sprite, variants);
  }
  const hit = variants.get(key);
  if (hit) return hit;
  // Only the current set matters
  variants.clear();

  const out = sprite.map((row) => row.slice());
  const fill = (r: SpriteRect, color: string) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) if (out[y]?.[x] !== undefined) out[y][x] = color;
  };
  shown.forEach((r, i) => {
    if (!r.foto) return;
    const slot = CORCHO_SLOTS[i];
    fill(slot, POLAROID_BORDER);
    fill({ x: slot.x + 1, y: slot.y + 1, w: slot.w - 2, h: slot.h - 2 }, POLAROID_FRAME);
    fill(
      {
        x: slot.x + POLAROID_FOTO.x,
        y: slot.y + POLAROID_FOTO.y,
        w: POLAROID_FOTO.w,
        h: POLAROID_FOTO.h,
      },
      polaroidColor(r.id),
    );
  });
  variants.set(key, out);
  return out;
}

/** What a countdown row shows: the days (999 at most), or "--" without a date ahead. */
export function cuentaText(dias: number | undefined): string {
  if (dias === undefined || !Number.isFinite(dias) || dias < 0) return '--';
  return String(Math.min(Math.floor(dias), 10 ** CUENTA_DIGITS - 1));
}

const cuentaCache = new WeakMap<SpriteData, Map<string, SpriteData>>();

/** The countdown calendar: days to the next date on top, days to the next special day below, right-aligned. */
export function cuentaSprite(sprite: SpriteData, top: string, bottom: string): SpriteData {
  const key = `${top}/${bottom}`;
  let variants = cuentaCache.get(sprite);
  if (!variants) {
    variants = new Map();
    cuentaCache.set(sprite, variants);
  }
  const hit = variants.get(key);
  if (hit) return hit;
  variants.clear();

  const out = sprite.map((row) => row.slice());
  const set = (x: number, y: number, color: string) => {
    if (out[y]?.[x] !== undefined) out[y][x] = color;
  };
  [top, bottom].forEach((raw, i) => {
    const row = CUENTA_ROWS[i];
    if (!row) return;
    // Wipe the sample digits of the drawing (only the digit zone: the icons stay), then write ours from the right
    for (let dy = 0; dy < CUENTA_DIGIT_H; dy++)
      for (let dx = 0; dx < CUENTA_ZONE_W; dx++) set(CUENTA_ZONE_X + dx, row.y + dy, CUENTA_SCREEN);
    const text = [...raw].filter((ch) => CUENTA_FONT[ch]).slice(-CUENTA_DIGITS);
    const width = text.length * (CUENTA_DIGIT_W + CUENTA_DIGIT_GAP) - CUENTA_DIGIT_GAP;
    let x0 = CUENTA_ZONE_X + CUENTA_ZONE_W - width;
    for (const ch of text) {
      CUENTA_FONT[ch].forEach((bits, dy) => {
        for (let dx = 0; dx < bits.length; dx++)
          if (bits[dx] === '1') set(x0 + dx, row.y + dy, row.color);
      });
      x0 += CUENTA_DIGIT_W + CUENTA_DIGIT_GAP;
    }
  });
  variants.set(key, out);
  return out;
}

/**
 * The date jar room follows the jar's status: the jar shows how full it is (and glows softly, in turns, while a
 * date reminder is unseen), the cork board gets a polaroid per memory, and the countdown calendar shows the days
 * to the next date and to the next special day. Without a status (a page without the office token) everything
 * looks as drawn.
 */
export function applyFrascoFurniture(
  instances: FurnitureInstance[],
  status: FrascoStatus | undefined,
  timeSec: number,
): FurnitureInstance[] {
  if (!status) return instances;
  return instances.map((f) => {
    const type = baseType(f.type);
    if (isFrascoJar(type)) {
      const want = jarTypeFor(status, timeSec);
      if (want === type) return f;
      const sprite = getCatalogEntry(want)?.sprite;
      return sprite ? { ...f, sprite } : f;
    }
    if (type === FRASCO_CORCHO) {
      const sprite = corchoSprite(f.sprite, status.data.recuerdos);
      return sprite === f.sprite ? f : { ...f, sprite };
    }
    if (type === FRASCO_CUENTA) {
      const sprite = cuentaSprite(
        f.sprite,
        cuentaText(status.proximaCita?.dias),
        cuentaText(status.proximaFecha?.dias),
      );
      return { ...f, sprite };
    }
    return f;
  });
}
