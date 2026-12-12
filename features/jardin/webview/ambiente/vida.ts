import {
  AZ_CHISPA,
  AZ_FLAMA,
  AZ_LUCIERNAGA,
  AZ_MARIPOSA,
  AZ_POLEN,
  AZ_SOMBRA_NUBE,
} from '../constants.js';
import { seeded } from './azar.js';

/**
 * Lo que se mueve en la azotea sin ser una luz: humo, luciérnagas, mariposas, polen y sombras de nubes. Nada guarda
 * estado: cada cosa está donde le toca según el segundo, así que se prueba sin pantalla.
 */

export interface Punto {
  x: number;
  y: number;
}
const azar = (n: number) => seeded(n * 7919 + 13);
const parte = (v: number) => v - Math.floor(v);

export interface Bocanada extends Punto {
  /** Su grosor en pixeles y qué tan densa es (0 a 1). */
  w: number;
  alfa: number;
  /** Qué tanto lleva de subir: 0 recién salida, 1 deshecha. */
  k: number;
}
export interface Humo {
  n: number;
  sec: number;
  sube: number;
  viento: number;
  desde: number;
  hasta: number;
  alfa: number;
}

/** Las bocanadas de una boca de humo: suben, se las lleva el viento, engordan y se deshacen. */
export function humo(boca: Punto, h: Humo, t: number, semilla: number): Bocanada[] {
  return Array.from({ length: h.n }, (_, i) => {
    const vuelta = t / h.sec + i / h.n + semilla * 0.31;
    const k = parte(vuelta);
    const r = azar(semilla * 100 + i + Math.floor(vuelta) * 17)();
    return {
      x: boca.x + h.viento * k * k + Math.sin(k * 5 + r * 6.28) * (1 + h.hasta * 0.4 * k),
      y: boca.y - h.sube * k * (0.85 + 0.3 * r),
      w: Math.round(h.desde + (h.hasta - h.desde) * k),
      alfa: h.alfa * Math.min(1, k * 6) * (1 - k),
      k,
    };
  });
}

/** El alto de la flama en cada columna, de orilla a orilla: lenguas que crecen y se mecen. */
export function flama(t: number): number[] {
  const { alto, medio, paso } = AZ_FLAMA;
  const s = Math.floor(t * paso) / paso;
  const punta = Math.sin(s * 2.3) * 1.6 + Math.sin(s * 5.1) * 0.8;
  return Array.from({ length: medio * 2 + 1 }, (_, i) => {
    const x = i - medio;
    const lejos = Math.min(1, Math.abs(x - punta * (1 - Math.abs(x) / medio)) / (medio + 0.5));
    const lengua = 0.8 + 0.2 * Math.sin(s * 9 + x * 1.3) + 0.14 * Math.sin(s * 14.3 - x * 2.1);
    return Math.max(1, alto * (1 - lejos) ** 1.25 * lengua);
  });
}

/** Chispas que suben de la fogata y se apagan en el camino. */
export function chispas(boca: Punto, t: number): (Punto & { alfa: number })[] {
  return Array.from({ length: AZ_CHISPA.n }, (_, i) => {
    const vuelta = t / AZ_CHISPA.sec + i * 0.618;
    const k = parte(vuelta);
    const r = azar(i * 31 + Math.floor(vuelta) * 7 + 3);
    const lado = (r() - 0.5) * 10;
    return {
      x: boca.x + lado * (0.5 + k) + Math.sin(k * 9 + lado) * 2.5 + 5 * k * k,
      y: boca.y - AZ_CHISPA.sube * k * (0.6 + 0.5 * r()),
      alfa: (1 - k) ** 1.4,
    };
  });
}

export interface Luciernaga extends Punto {
  brillo: number;
}

/** Luciérnagas alrededor de las plantas: vagan despacio y prenden y apagan sin prisa, cada una a su tiempo. */
export function luciernagas(plantas: readonly Punto[], t: number): Luciernaga[] {
  if (!plantas.length) return [];
  return Array.from({ length: AZ_LUCIERNAGA.n }, (_, i) => {
    const r = azar(i + 1);
    const p = plantas[Math.floor(r() * plantas.length)];
    const f = r() * 6.28;
    const sec = AZ_LUCIERNAGA.minSec + r() * (AZ_LUCIERNAGA.maxSec - AZ_LUCIERNAGA.minSec);
    const v = 0.22 + r() * 0.2;
    return {
      x: p.x + Math.sin(t * v + f) * 18 + Math.sin(t * v * 2.3 + f * 2) * 5,
      y: p.y + Math.cos(t * v * 0.8 + f * 1.7) * 12 + Math.sin(t * v * 1.9) * 3,
      brillo: Math.max(0, Math.sin((t / sec) * Math.PI * 2 + f)) ** 1.5,
    };
  });
}

export interface Mariposa extends Punto {
  color: string;
  /** Las alas abiertas o juntas. */
  abiertas: boolean;
}

/** Mariposas que van de planta en planta y se quedan un rato en cada una. */
export function mariposas(plantas: readonly Punto[], t: number): Mariposa[] {
  if (!plantas.length) return [];
  return Array.from({ length: AZ_MARIPOSA.n }, (_, i) => {
    const vuelta = t / AZ_MARIPOSA.vueloSec + i * 0.37;
    const paso = Math.floor(vuelta);
    const donde = (n: number) => plantas[Math.floor(azar(i * 1000 + n)() * plantas.length)];
    const a = donde(paso);
    const b = donde(paso + 1);
    // Vuela la mitad del tiempo; la otra mitad ronda su planta
    const k = Math.min(1, parte(vuelta) * 2);
    const s = k * k * (3 - 2 * k);
    // El revoloteo va y viene sin cortes al llegar y al salir
    const aire = Math.sin(k * Math.PI);
    return {
      x: a.x + (b.x - a.x) * s + Math.sin(t * 2.1 + i * 2) * (2 + 2 * aire),
      y: a.y + (b.y - a.y) * s + Math.sin(t * 3.3 + i) * (1 + 3 * aire) - aire * 10,
      color: AZ_MARIPOSA.colores[i % AZ_MARIPOSA.colores.length],
      abiertas: parte(t * (k < 1 ? AZ_MARIPOSA.aleteo : 0.8) + i * 0.3) < 0.55,
    };
  });
}

/** Motas de polen que flotan sobre las plantas. */
export function polen(plantas: readonly Punto[], t: number): (Punto & { alfa: number })[] {
  if (!plantas.length) return [];
  return Array.from({ length: AZ_POLEN.n }, (_, i) => {
    const vuelta = t / AZ_POLEN.sec + i / AZ_POLEN.n;
    const k = parte(vuelta);
    const r = azar(i * 50 + Math.floor(vuelta) + 5);
    const p = plantas[Math.floor(r() * plantas.length)];
    return {
      x: p.x + (r() - 0.5) * 24 + k * 14 + Math.sin(t + i) * 2,
      y: p.y + 4 - k * 16 + (r() - 0.5) * 10,
      alfa: AZ_POLEN.alfa * Math.sin(k * Math.PI),
    };
  });
}

/** Dónde va la esquina de cada sombra de nube: cruzan el piso de lado a lado y vuelven a empezar. */
export function sombrasNube(ancho: number, alto: number, t: number): Punto[] {
  const { n, pxSec, w, h } = AZ_SOMBRA_NUBE;
  const largo = ancho + w;
  return Array.from({ length: n }, (_, i) => ({
    x: ((t * pxSec * (1 + i * 0.25) + (i * largo) / n + largo * 0.35) % largo) - w,
    y: i % 2 ? alto - h * 0.9 : h * 0.05,
  }));
}

/** Las bolas que forman una nube: centro y radio, en partes de su tamaño. */
const BOLAS = [
  [0.3, 0.55, 0.26],
  [0.5, 0.4, 0.32],
  [0.7, 0.55, 0.27],
  [0.48, 0.65, 0.28],
] as const;
/** Qué tan adentro de la nube cae un punto (0 a 1 en cada lado): 0 fuera, 1 de lleno. */
export function enNube(u: number, v: number): number {
  let d = 0;
  for (const [cx, cy, r] of BOLAS) d = Math.max(d, 1 - Math.hypot((u - cx) * 1.15, v - cy) / r);
  return Math.min(1, d * 3);
}
