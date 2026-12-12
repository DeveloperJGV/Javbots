import { LUCES_BANDAS, LUZ_PAREJA, SOMBRA_PASOS } from '../constants.js';
import type { EscenaLuces } from './fuentes.js';
import { type PlanoLuces, Superficie } from './plano.js';
import type { LuzPareja } from './shader.js';

/**
 * La misma luz sin tarjeta de video: las cuentas del shader (shader.ts) hechas aquí, para una escena quieta. Cuesta
 * una fracción de segundo, así que solo se hace cuando cambia el estado del cuarto (pintar.ts), no en cada cuadro.
 */

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const RECIBE = [0.08, 1, 0.95, 0.4, 0.08];

/** RGBA de `ancho` x dos veces `alto`: arriba lo que multiplica a la escena, abajo lo que se le suma. */
export function luzCpu(
  p: PlanoLuces,
  e: EscenaLuces,
  base: LuzPareja = LUZ_PAREJA,
): Uint8ClampedArray<ArrayBuffer> {
  const { ancho, alto, origenY, datos } = p;
  const pareja = [base.roca, base.piso, base.cara, base.alto, base.fuera];
  const out = new Uint8ClampedArray(ancho * alto * 2 * 4);
  const tapa = (x: number, y: number) => {
    const X = Math.floor(x);
    const Y = Math.floor(y - origenY);
    return X >= 0 && Y >= 0 && X < ancho && Y < alto && datos[(Y * ancho + X) * 4 + 2] > 127;
  };
  const pasa = (x: number, y: number, lx: number, ly: number, ruido: number) => {
    for (let i = 0; i < SOMBRA_PASOS; i++) {
      const f = (i + ruido) / SOMBRA_PASOS;
      if (tapa(x + (lx - x) * f, y + (ly - y) * f)) return false;
    }
    return true;
  };
  const poner = (i: number, c: number[], d: number) => {
    const m = Math.max(c[0], c[1], c[2]);
    const k = m > 0 ? Math.floor(m * LUCES_BANDAS + d) / LUCES_BANDAS / m : 0;
    for (let n = 0; n < 3; n++) out[i + n] = Math.min(1, c[n] * k) * 255;
    out[i + 3] = 255;
  };
  for (let fila = 0; fila < alto; fila++)
    for (let x = 0; x < ancho; x++) {
      const i = (fila * ancho + x) * 4;
      const s = datos[i];
      const h = datos[i + 1];
      const wx = x + 0.5;
      const wy = fila + 0.5 + origenY;
      if (s === Superficie.CIELO || (s === Superficie.ROCA && wy < 0)) continue;
      const d = (BAYER[(fila & 3) * 4 + (x & 3)] + 0.5) / 16;
      const luz = [...pareja[s]];
      const brillo = [0, 0, 0];
      const pared = s === Superficie.CARA || s === Superficie.ALTO || s === Superficie.FUERA;
      const py = pared ? wy + h + 1 : wy;
      for (const l of e.luces) {
        const vx = l.x - wx;
        const vy = l.y - (s === Superficie.ALTO ? wy : py);
        const dz = pared ? l.z - h : l.z * 0.35;
        const r = Math.sqrt(vx * vx + vy * vy + dz * dz) / l.radio;
        if (r >= 1) continue;
        let c = (1 - r) * (1 - r) * (1 + r);
        if (s === Superficie.CARA) {
          const f = Math.min(1, Math.max(0, (vy + 14) / 36));
          c *= f * f * (3 - 2 * f);
        }
        if (
          l.sombra &&
          (s === Superficie.PISO || s === Superficie.CARA) &&
          !pasa(wx, py, l.x, l.y, d)
        )
          continue;
        for (let n = 0; n < 3; n++) {
          luz[n] += l.color[n] * c * RECIBE[s];
          brillo[n] += l.color[n] * c * RECIBE[s] * (s === Superficie.CARA ? 0.3 : 0.2);
        }
      }
      for (const t of e.tiras) {
        const bx = t.x1 - t.x0;
        const by = t.y1 - t.y0;
        const qx = wx - t.x0;
        const qy = wy - t.y0;
        const f = Math.min(1, Math.max(0, (qx * bx + qy * by) / Math.max(bx * bx + by * by, 1)));
        const r = Math.hypot(qx - bx * f, qy - by * f) / t.radio;
        if (r >= 1) continue;
        const c = (1 - r) * (1 - r);
        for (let n = 0; n < 3; n++) {
          luz[n] += t.color[n] * c * [0.3, 1.1, 1.1, 0.6, 0.3][s];
          brillo[n] += t.color[n] * c * c * [0.1, 0.36, 0.36, 0.18, 0.1][s];
        }
      }
      poner(i, luz, d);
      for (let n = 0; n < 3; n++) brillo[n] += Math.max(0, luz[n] - 1) * 0.1;
      poner(i + ancho * alto * 4, brillo, d);
    }
  return out;
}
