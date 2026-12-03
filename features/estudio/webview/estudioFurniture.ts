import type { EstudioStatus } from '../../../core/src/messages.js';
import { getCatalogEntry } from '../../../webview-ui/src/office/layout/furnitureCatalog.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import {
  ARO_PRENDIDO,
  BARRA_EN_CURSO,
  BARRA_LISTO,
  BARRA_PEDIDO,
  BARRA_VACIA,
  CABEZAL,
  CAMARA_CUENTA,
  CAMARA_REC,
  DIGITO,
  DIGITO_APAGADO,
  EDICION_PANTALLA,
  ESTUDIO_CAMARA,
  ESTUDIO_EDICION,
  ESTUDIO_LUZ,
  ESTUDIO_LUZ_APAGADA,
  ESTUDIO_MICRO,
  ESTUDIO_ROTULO,
  FUENTE,
  FUENTE_GAP,
  FUENTE_W,
  LCD,
  MICRO_ARO,
  MICRO_CUENTA,
  NEON,
  NEON_TENUE,
  PANTALLA,
  PARPADEO_SEC,
  REC,
  REC_APAGADO,
  ROTULO_CUENTA,
  ROTULO_FONDO,
  ROTULO_PASO_SEC,
  ROTULO_TEXTO,
  type Zona,
} from './constants.js';
import { cuenta, type Resumen, resumen, textoRotulo } from './estudioText.js';

const baseType = (type: string | undefined) => (type ?? '').split(':')[0];

type Pintar = (out: SpriteData) => void;

const relleno = (out: SpriteData, z: Zona, color: string) => {
  for (let y = z.y; y < z.y + z.h; y++)
    for (let x = z.x; x < z.x + z.w; x++) if (out[y]?.[x] !== undefined) out[y][x] = color;
};

/** Writes a text with the 3x5 font from x0 (pixels outside the zone are skipped). */
function escribir(out: SpriteData, z: Zona, texto: string, x0: number, color: string): void {
  let x = x0;
  for (const ch of texto) {
    const g = FUENTE[ch];
    if (g)
      g.forEach((bits, dy) => {
        for (let dx = 0; dx < bits.length; dx++) {
          const px = x + dx;
          if (bits[dx] === '1' && px >= z.x && px < z.x + z.w && out[z.y + dy]?.[px] !== undefined)
            out[z.y + dy][px] = color;
        }
      });
    x += FUENTE_W + FUENTE_GAP;
  }
}

const ancho = (texto: string) => [...texto].length * (FUENTE_W + FUENTE_GAP) - FUENTE_GAP;

/** A number right-aligned on a little screen, dim when it is unknown ("--"). */
function contador(out: SpriteData, z: Zona, texto: string): void {
  relleno(out, z, LCD);
  escribir(out, z, texto, z.x + z.w - ancho(texto), texto === '--' ? DIGITO_APAGADO : DIGITO);
}

// One cached copy per drawing and key: the room is redrawn often, the pictures change rarely
const cache = new WeakMap<SpriteData, Map<string, SpriteData>>();

function pintado(sprite: SpriteData, key: string, pintar: Pintar): SpriteData {
  let variants = cache.get(sprite);
  if (!variants) {
    variants = new Map();
    cache.set(sprite, variants);
  }
  const hit = variants.get(key);
  if (hit) return hit;
  // Only a few keys are alive at once (the sign's scroll steps): keep it small
  if (variants.size > 64) variants.clear();
  const out = sprite.map((row) => row.slice());
  pintar(out);
  variants.set(key, out);
  return out;
}

/** The sign: its text in neon (scrolling when it doesn't fit) and the finished videos on its counter. */
export function rotuloSprite(
  sprite: SpriteData,
  rotulo: string,
  r: Resumen,
  timeSec: number,
): SpriteData {
  const texto = textoRotulo(rotulo) || 'ESTUDIO';
  const w = ancho(texto);
  const z = ROTULO_TEXTO;
  let x0 = z.x + Math.floor((z.w - w) / 2);
  if (w > z.w) {
    // A marquee: the text goes by from right to left, with a gap before it comes back
    const vuelta = w + z.w;
    x0 = z.x + z.w - (Math.floor(timeSec / ROTULO_PASO_SEC) % vuelta);
  }
  const color = r.configurado ? NEON : NEON_TENUE;
  const num = cuenta(r.videos, 3);
  return pintado(sprite, `${texto}|${x0}|${color}|${num}`, (out) => {
    relleno(out, z, ROTULO_FONDO);
    escribir(out, z, texto, x0, color);
    contador(out, ROTULO_CUENTA, num);
  });
}

/** The editing monitor: a bar per stage (in progress, asked for, done) as long as its count, and a playhead. */
export function edicionSprite(sprite: SpriteData, r: Resumen, timeSec: number): SpriteData {
  const z = EDICION_PANTALLA;
  const filas: [number, string][] = [
    [r.porEtapa.enCurso, BARRA_EN_CURSO],
    [r.porEtapa.pedido, BARRA_PEDIDO],
    [r.porEtapa.listo, BARRA_LISTO],
  ];
  const max = Math.max(1, ...filas.map(([n]) => n));
  const largo = (n: number) => (n <= 0 ? 0 : Math.max(2, Math.round(((z.w - 2) * n) / max)));
  const cabezal = r.enMarcha && Math.floor(timeSec / PARPADEO_SEC) % 2 === 0;
  const cabezalX = z.x + 1 + Math.min(z.w - 3, largo(r.porEtapa.enCurso || r.porEtapa.pedido));
  const key = `${filas.map(([n]) => n).join(',')}|${r.leido}|${cabezal}`;
  return pintado(sprite, key, (out) => {
    relleno(out, z, PANTALLA);
    if (!r.leido) {
      // Nothing read: a dim dash in the middle of the screen
      escribir(out, z, '--', z.x + Math.floor((z.w - ancho('--')) / 2), DIGITO_APAGADO);
      return;
    }
    filas.forEach(([n, color], i) => {
      const y = z.y + 1 + i * 3;
      relleno(out, { x: z.x + 1, y, w: z.w - 2, h: 2 }, BARRA_VACIA);
      relleno(out, { x: z.x + 1, y, w: largo(n), h: 2 }, color);
    });
    if (cabezal) relleno(out, { x: cabezalX, y: z.y, w: 1, h: z.h }, CABEZAL);
  });
}

/** The camera: unused recordings on its screen; the recording light blinks while there are some. */
export function camaraSprite(sprite: SpriteData, r: Resumen, timeSec: number): SpriteData {
  const num = cuenta(r.grabaciones, 2);
  const rec = (r.grabaciones ?? 0) > 0 && Math.floor(timeSec / PARPADEO_SEC) % 2 === 0;
  return pintado(sprite, `${num}|${rec}`, (out) => {
    contador(out, CAMARA_CUENTA, num);
    if (out[CAMARA_REC.y]?.[CAMARA_REC.x] !== undefined)
      out[CAMARA_REC.y][CAMARA_REC.x] = rec ? REC : REC_APAGADO;
  });
}

/** The microphone: open questions on its plate; its ring lights up while there are some. */
export function microSprite(sprite: SpriteData, r: Resumen): SpriteData {
  const num = cuenta(r.preguntas, 2);
  const prendido = (r.preguntas ?? 0) > 0;
  return pintado(sprite, `${num}|${prendido}`, (out) => {
    contador(out, MICRO_CUENTA, num);
    relleno(out, MICRO_ARO, prendido ? ARO_PRENDIDO : REC_APAGADO);
  });
}

/**
 * The video studio follows its project's last read: the sign says the studio's name and counts finished videos, the
 * monitor shows the stages, the camera counts unused recordings, the microphone the open questions, and the ring
 * light is on (its own piece, with its light) while something is asked for or in progress. Without a status (a page
 * without the office token) everything looks as drawn.
 */
export function applyEstudioFurniture(
  instances: FurnitureInstance[],
  status: EstudioStatus | undefined,
  timeSec: number,
): FurnitureInstance[] {
  if (!status) return instances;
  const r = resumen(status);
  return instances.map((f) => {
    const type = baseType(f.type);
    if (type === ESTUDIO_LUZ || type === ESTUDIO_LUZ_APAGADA) {
      const want = r.enMarcha ? ESTUDIO_LUZ : ESTUDIO_LUZ_APAGADA;
      if (want === type) return f;
      const sprite = getCatalogEntry(want)?.sprite;
      // The type changes too: the lighting goes by type, and only the lit one has a light
      return sprite ? { ...f, type: want, sprite } : f;
    }
    if (type === ESTUDIO_ROTULO)
      return { ...f, sprite: rotuloSprite(f.sprite, status.rotulo, r, timeSec) };
    if (type === ESTUDIO_EDICION) return { ...f, sprite: edicionSprite(f.sprite, r, timeSec) };
    if (type === ESTUDIO_CAMARA) return { ...f, sprite: camaraSprite(f.sprite, r, timeSec) };
    if (type === ESTUDIO_MICRO) return { ...f, sprite: microSprite(f.sprite, r) };
    return f;
  });
}
