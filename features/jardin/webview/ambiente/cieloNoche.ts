import { hexToRgb, type Rgb } from '../../../../webview-ui/src/office/effects/dayNight.js';
import { COLOR_CIELO } from '../../../humo/webview/constants.js';
import type { Constelacion } from '../../../humo/webview/constelacion.js';
import { AZ_CIELO, AZ_CONSTELACIONES, skyCss } from '../constants.js';
import { seeded } from './azar.js';

/**
 * Las capas que le dan fondo al cielo de noche: polvo de estrellas, estrellas chicas, constelaciones, el halo de la
 * luna y nubes delgadas que le pasan por enfrente. Las estrellas y los edificios de cielo.ts no cambian de lugar.
 */

type Pinta = (x: number, y: number, w: number, h: number) => void;
type Par = readonly [number, number];

export interface Capas {
  ancho: number;
  alto: number;
  polvo: { x: number; y: number; alfa: number }[];
  chicas: { x: number; y: number; tono: number; sec: number; fase: number }[];
  constelaciones: { estrellas: Par[]; lineas: Par[] }[];
}

/** Los pixeles de una línea, salteados, sin tocar las estrellas de las puntas. */
function punteada(a: Par, b: Par): Par[] {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  const out: Par[] = [];
  for (let i = 2; i < n - 1; i += 2)
    out.push([
      Math.round(a[0] + ((b[0] - a[0]) * i) / n),
      Math.round(a[1] + ((b[1] - a[1]) * i) / n),
    ]);
  return out;
}

export function capasCielo(ancho: number, alto: number): Capas {
  const r = seeded(ancho * 17 + alto * 3 + 99);
  return {
    ancho,
    alto,
    // Una franja inclinada que cruza el cielo, más densa en medio
    polvo: Array.from({ length: AZ_CIELO.polvo }, () => {
      const x = r();
      const lejos = (r() + r() + r()) / 1.5 - 1;
      return {
        x: Math.floor(x * ancho),
        y: Math.round(alto * (0.36 - 0.28 * x + lejos * 0.2)),
        alfa: AZ_CIELO.polvoAlfa * (0.4 + 0.6 * r()) * (1 - Math.abs(lejos) * 0.6),
      };
    }).filter((p) => p.y >= 0),
    chicas: Array.from({ length: AZ_CIELO.chicas }, () => ({
      x: Math.floor(r() * ancho),
      y: Math.floor(r() * alto * 0.6),
      tono: Math.floor(r() * AZ_CIELO.tonos.length),
      sec: 3 + r() * 5,
      fase: r() * 6.28,
    })),
    constelaciones: AZ_CONSTELACIONES.map((c) => {
      const x0 = Math.round(c.x * ancho);
      const estrellas = c.estrellas.map(([x, y]): Par => [x0 + x, c.y + y]);
      return {
        estrellas,
        lineas: c.lineas.flatMap(([a, b]) => punteada(estrellas[a], estrellas[b])),
      };
    }),
  };
}

const TONOS = AZ_CIELO.tonos.map(hexToRgb);
const LINEA = hexToRgb(AZ_CIELO.linea);
const HALO = hexToRgb(AZ_CIELO.haloLuna);
const NUBE = hexToRgb(AZ_CIELO.nube);
const ROJA = hexToRgb(AZ_CIELO.haloAntena);
const MEJOR = hexToRgb(COLOR_CIELO.mejor);
let guardadas: Capas | null = null;

/** Un resplandor redondo en escalones, como el resto del arte. */
function halo(
  ctx: CanvasRenderingContext2D,
  px: Pinta,
  c: { x: number; y: number },
  radios: readonly number[],
  color: Rgb,
  alfa: number,
): void {
  ctx.fillStyle = skyCss(color, alfa);
  for (const r of radios)
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy));
      px(c.x - w, c.y + dy, w * 2 + 1, 1);
    }
}

/** Lo que no se mueve del cielo, dibujado una sola vez: el polvo, las líneas y el halo de la luna. */
let fijo: { capas: Capas; lienzo: HTMLCanvasElement; conLineas: boolean } | null = null;
function lienzoFijo(
  c: Capas,
  luna: { x: number; y: number },
  conLineas: boolean,
): HTMLCanvasElement {
  if (fijo?.capas === c && fijo.conLineas === conLineas) return fijo.lienzo;
  const lienzo = document.createElement('canvas');
  lienzo.width = c.ancho;
  lienzo.height = c.alto;
  const ctx = lienzo.getContext('2d')!;
  const px: Pinta = (x, y, w, h) => ctx.fillRect(x, y, w, h);
  for (const p of c.polvo) {
    ctx.fillStyle = skyCss(TONOS[1], p.alfa);
    px(p.x, p.y, 1, 1);
  }
  ctx.fillStyle = skyCss(LINEA, AZ_CIELO.lineaAlfa);
  if (conLineas) for (const q of c.constelaciones) for (const [x, y] of q.lineas) px(x, y, 1, 1);
  halo(ctx, px, luna, [9, 13, 18, 25], HALO, 0.055);
  fijo = { capas: c, lienzo, conLineas };
  return lienzo;
}

/** La constelación del mes: más brillo, y brazos más largos, con más estrellas. */
function pintarMes(
  ctx: CanvasRenderingContext2D,
  px: Pinta,
  { estrellas }: Constelacion,
  t: number,
  k: number,
): void {
  ctx.fillStyle = skyCss(LINEA, AZ_CIELO.lineaAlfa * k);
  for (let i = 1; i < estrellas.length; i++) {
    const a = estrellas[i - 1];
    const b = estrellas[i];
    for (const [x, y] of punteada([a.x, a.y], [b.x, b.y])) px(x, y, 1, 1);
  }
  estrellas.forEach(({ x, y, brillo }, i) => {
    const late = 0.85 + 0.15 * Math.sin(t * 0.9 + i * 2);
    const fuerza = k * late * (0.45 + 0.11 * brillo);
    const brazo = brillo >= 5 ? 3 : brillo >= 3 ? 2 : brillo >= 1 ? 1 : 0;
    ctx.fillStyle = skyCss(brillo === 5 ? MEJOR : TONOS[0], fuerza * 0.4);
    if (brazo) {
      px(x - brazo, y, brazo * 2 + 1, 1);
      px(x, y - brazo, 1, brazo * 2 + 1);
    }
    if (brillo >= 4) px(x - 1, y - 1, 3, 3);
    ctx.fillStyle = skyCss(brillo === 5 ? MEJOR : TONOS[0], fuerza);
    px(x, y, 1, 1);
  });
}

/** Detrás de las estrellas de siempre y de la luna. `k` es qué tan de noche es (0 a 1). */
export function fondoNoche(
  ctx: CanvasRenderingContext2D,
  px: Pinta,
  en: { x: number; y: number; zoom: number },
  ancho: number,
  alto: number,
  luna: { x: number; y: number },
  t: number,
  k: number,
  mes: Constelacion | null = null,
): void {
  if (guardadas?.ancho !== ancho || guardadas.alto !== alto) guardadas = capasCielo(ancho, alto);
  const c = guardadas;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = k;
  ctx.drawImage(lienzoFijo(c, luna, !mes), en.x, en.y, ancho * en.zoom, alto * en.zoom);
  ctx.restore();
  for (const s of c.chicas) {
    const b = 0.45 + 0.3 * Math.sin((t / s.sec) * 6.283 + s.fase);
    ctx.fillStyle = skyCss(TONOS[s.tono], k * b);
    px(s.x, s.y, 1, 1);
  }
  if (mes) return pintarMes(ctx, px, mes, t, k);
  for (const q of c.constelaciones)
    q.estrellas.forEach(([x, y], i) => {
      const b = 0.85 + 0.15 * Math.sin(t * 0.9 + i * 2);
      ctx.fillStyle = skyCss(TONOS[0], k * b * 0.3);
      px(x - 1, y, 3, 1);
      px(x, y - 1, 1, 3);
      ctx.fillStyle = skyCss(TONOS[0], k * b);
      px(x, y, 1, 1);
    });
}

/** Enfrente de la luna: nubes delgadas que pasan de vez en cuando. */
export function nubesNoche(
  ctx: CanvasRenderingContext2D,
  px: Pinta,
  ancho: number,
  t: number,
  k: number,
): void {
  ctx.fillStyle = skyCss(NUBE, AZ_CIELO.nubeAlfa * k);
  const tramo = ancho + 160;
  [8, 20, 13, 27].forEach((y, i) => {
    const va = t * AZ_CIELO.nubePxSec * (1 + i * 0.2) + (i * tramo) / 4 + tramo * 0.2;
    const x = (va % tramo) - 100;
    px(x, y, 74, 1);
    px(x + 9, y - 1, 46, 1);
    px(x + 22, y + 1, 60, 1);
    px(x + 30, y - 2, 18, 1);
  });
}

/** El resplandor de la luz roja de la antena, con el mismo pulso que ella (`b`, 0 a 1). */
export function haloAntena(
  ctx: CanvasRenderingContext2D,
  px: Pinta,
  x: number,
  y: number,
  b: number,
): void {
  halo(ctx, px, { x, y }, [1, 3, 5], ROJA, 0.22 * b);
}
