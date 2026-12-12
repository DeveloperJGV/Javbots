import { hexToRgb } from '../../../../webview-ui/src/office/effects/dayNight.js';
import type { FurnitureInstance } from '../../../../webview-ui/src/office/types.js';
import { DATOS_VIAJE, FARO, LUCES, TUBO_ABIERTO } from '../constants.js';
import { CENTRO, CONS_CUADRADO, LETRERO_HQ, MAIN_CUADRADO } from '../puente/cuadrado.js';
import type { Animo } from './animo.js';
import { CABLES, ESQUINAS, type PlanoLuces, type Tono } from './plano.js';

/** Las luces del HQ en un instante: dónde están, de qué color y qué tan fuerte según el ánimo del cuarto. */

export type Rgb = readonly [number, number, number];
export interface Luz {
  /** Su pie en el piso, y a qué altura está. */
  x: number;
  y: number;
  z: number;
  radio: number;
  /** Color ya multiplicado por su fuerza (0 a 1, puede pasarse). */
  color: Rgb;
  /** Si los muros y las consolas le hacen sombra. */
  sombra: boolean;
}
export interface TiraLuz {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  radio: number;
  color: Rgb;
}
export interface EscenaLuces {
  luces: Luz[];
  tiras: TiraLuz[];
  /** El tubo: centro de su base, y el color de su resplandor. */
  tubo: { x: number; y: number; color: Rgb; onda: number; ondaColor: Rgb };
  faro: { angulo: number; haz: number; color: Rgb };
}

const rgb = (hex: string): Rgb => {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
};
const C = Object.fromEntries(Object.entries(LUCES).map(([k, v]) => [k, rgb(v)])) as Record<
  keyof typeof LUCES,
  Rgb
>;
const ABIERTO = rgb(TUBO_ABIERTO.light);
export const por = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
export const mezcla = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

/** Un número fijo entre 0 y 1 para cada par. */
function azar(n: number, semilla: number): number {
  const v = Math.sin(n * 127.1 + semilla * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Ruido suave entre 0 y 1 que cambia `t` veces por segundo: los datos de una pantalla. */
export function parpadeo(t: number, semilla: number): number {
  const i = Math.floor(t);
  const f = t - i;
  return azar(i, semilla) + (azar(i + 1, semilla) - azar(i, semilla)) * f * f * (3 - 2 * f);
}

export const colorAlerta = (a: Animo): Rgb => mezcla(C.ambar, C.roja, a.rojo);
/** El color del tubo (con el candado abierto, el suyo). */
export const colorTubo = (abierto: boolean): Rgb => (abierto ? ABIERTO : C.cian);
let portada: Rgb | null = null;
let portadaDe: string[][] | null = null;
/** La portada de lo que suena, en pixeles (null: no hay): de ella sale el color de la música. */
export function ponerPortada(sprite: string[][] | null): void {
  if (sprite === portadaDe) return;
  portadaDe = sprite;
  portada = sprite && colorPortada(sprite);
}
/** El color más vivo de una portada, llevado a brillo de neón; null si es gris o blanco y negro. */
export function colorPortada(sprite: readonly (readonly string[])[]): Rgb | null {
  const suma = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (const fila of sprite)
    for (const hex of fila) {
      if (!hex) continue;
      const c = rgb(hex.slice(0, 7));
      const max = Math.max(...c);
      const croma = max - Math.min(...c);
      if (croma < 0.15) continue;
      const [r, g, b] = c;
      const h =
        max === r
          ? ((g - b) / croma + 6) % 6
          : max === g
            ? (b - r) / croma + 2
            : (r - g) / croma + 4;
      const s = suma[Math.floor(h * 2) % 12];
      for (let n = 0; n < 3; n++) s[n] += c[n] * croma;
      s[3] += croma;
    }
  const s = suma.reduce((a, b) => (b[3] > a[3] ? b : a));
  if (s[3] <= 0) return null;
  // Brillo a tope y sin gris: un neón
  const max = Math.max(s[0], s[1], s[2]);
  const min = Math.min(s[0], s[1], s[2]);
  const k = (v: number) => 0.15 + (0.85 * (v - min)) / Math.max(max - min, 1e-6);
  return [k(s[0]), k(s[1]), k(s[2])];
}

/** El color de una tira: el de su cuarto; con alerta, el Puente toma algo del color de aviso. */
export function colorTira(tono: Tono, a: Animo): Rgb {
  const base = C[tono];
  if (tono !== 'azul') return base;
  // Con música, el Puente toma algo del color de la portada; la alerta manda sobre todo
  const conMusica = portada ? mezcla(base, portada, a.musica * 0.95) : base;
  return mezcla(conMusica, colorAlerta(a), a.alerta);
}
/** El color del anillo y de la onda: el del tubo, o el de la portada mientras suena. */
export const colorOnda = (a: Animo, abierto: boolean): Rgb =>
  portada ? mezcla(colorTubo(abierto), portada, a.musica * 0.95) : colorTubo(abierto);
/** La fuerza de las tiras: respiran con el cuarto; con música, con la canción. */
export const fuerzaTira = (a: Animo): number =>
  0.72 + 0.12 * a.trabajo + (0.2 + 0.25 * a.musica) * (a.latido - 0.5);

/**
 * Los datos que van por cada cable: en qué pixel va cada uno (crece hacia el tubo). Salen a lugares fijos y el trabajo
 * solo decide cuántos van ocupados, para que ninguno salte al cambiar el ánimo.
 */
export function datosEnCable(i: number, a: Animo): number[] {
  const largo = CABLES[i].length;
  const ocupa =
    DATOS_VIAJE.calma + (DATOS_VIAJE.trabajo - DATOS_VIAJE.calma) * Math.sqrt(a.trabajo);
  const avance = a.t * DATOS_VIAJE.pxSec + i * 137;
  const out: number[] = [];
  const primero = Math.floor(avance / DATOS_VIAJE.separa);
  for (let n = primero; ; n--) {
    const d = avance - n * DATOS_VIAJE.separa;
    if (d >= largo || n < 0) break;
    if (azar(n, i + 40) < ocupa) out.push(Math.floor(d));
  }
  return out;
}

type Vida = 'datos' | 'fija' | 'latido' | 'brasa';
/** Los muebles del HQ que alumbran: color, radio, fuerza y cómo se mueve su luz. */
const MUEBLES: Readonly<Record<string, readonly [keyof typeof LUCES, number, number, Vida]>> = {
  MANDO_UPCOMING_BOARD: ['cian', 52, 0.6, 'datos'],
  MANDO_SPACE_WINDOW: ['azul', 34, 0.35, 'fija'],
  PROYECTOS_KANBAN: ['hielo', 58, 0.6, 'fija'],
  MANDO_PLAN_TABLE: ['cian', 46, 0.6, 'datos'],
  MANDO_WORKBENCH: ['calida', 64, 0.75, 'fija'],
  MANDO_SHELF: ['cian', 34, 0.4, 'datos'],
  CEREBRO_PRINTER: ['hielo', 30, 0.35, 'datos'],
  FREELANCE_RACK: ['verde', 42, 0.5, 'datos'],
  AGENDA_WEEK_MAP: ['agua', 58, 0.5, 'datos'],
  MANDO_CLOCK: ['cian', 32, 0.45, 'fija'],
  AGENDA_TASKS: ['agua', 44, 0.55, 'datos'],
  AGENDA_CONSOLE: ['cian', 60, 0.6, 'datos'],
  JUKEBOX_CLASSIC: ['magenta', 48, 0.6, 'latido'],
  ELEVATOR: ['calida', 36, 0.45, 'fija'],
};
/** Los que cuelgan del muro: su luz sale hacia el piso de enfrente. */
const EN_MURO = new Set([
  'MANDO_UPCOMING_BOARD',
  'MANDO_SPACE_WINDOW',
  'PROYECTOS_KANBAN',
  'AGENDA_WEEK_MAP',
  'MANDO_CLOCK',
  'AGENDA_TASKS',
]);
const sinEstado = (type: string) => type.split(':')[0].replace(/_(ON|OFF)(_\d+)?$/, '');

function vidaDe(v: Vida, a: Animo, semilla: number): number {
  if (v === 'fija') return 1;
  if (v === 'latido') return 0.85 + 0.3 * a.musica * a.latido;
  // Con trabajo, los datos corren más y se nota más
  return 1 - (0.14 + 0.3 * a.trabajo) * parpadeo(a.marcha * 2.2, semilla);
}

const TUBO_ALTO = 30;
const AGENDA_CENTRO = { x: 92, y: 312 } as const;

export function escenaLuces(
  plano: PlanoLuces,
  o: { x: number; y: number },
  muebles: readonly FurnitureInstance[],
  a: Animo,
  abierto: boolean,
): EscenaLuces {
  const aviso = colorAlerta(a);
  const tuboC = colorTubo(abierto);
  const tuboK = 0.85 + (0.22 + 0.2 * a.musica) * a.latido + 0.1 * a.trabajo;
  const cx = o.x + CENTRO.x;
  const cy = o.y + CENTRO.y;
  const luces: Luz[] = [
    { x: cx, y: cy, z: TUBO_ALTO, radio: 158, color: por(tuboC, tuboK), sombra: true },
  ];
  CONS_CUADRADO.forEach((k, i) => {
    const v = vidaDe('datos', a, i + 1);
    luces.push({
      x: o.x + k.x + 9,
      y: o.y + k.y + 11,
      z: 8,
      radio: 38 + 16 * a.trabajo,
      color: por(i % 2 ? C.azul : C.cian, (0.5 + 0.6 * a.trabajo) * v),
      sombra: false,
    });
  });
  luces.push({
    x: o.x + MAIN_CUADRADO.x + 14,
    y: o.y + MAIN_CUADRADO.y + 12,
    z: 8,
    radio: 52,
    color: por(mezcla(C.cian, aviso, a.alerta * 0.7), 0.75 * vidaDe('datos', a, 9)),
    sombra: false,
  });
  luces.push({
    x: o.x + LETRERO_HQ.x + LETRERO_HQ.w / 2,
    y: o.y + LETRERO_HQ.y + 30,
    z: 18,
    radio: 46,
    color: por(C.cian, 0.65),
    sombra: true,
  });
  // La Agenda es larga: una luz de techo para que el centro no quede en sombra
  luces.push({
    x: o.x + AGENDA_CENTRO.x,
    y: o.y + AGENDA_CENTRO.y,
    z: 30,
    radio: 110,
    color: por(C.agua, 0.3),
    sombra: false,
  });
  for (const f of muebles) {
    const base = f.type && sinEstado(f.type);
    const m = base ? MUEBLES[base] : undefined;
    if (!base || !m) continue;
    const [tono, radio, fuerza, vida] = m;
    const w = f.sprite[0]?.length ?? 0;
    const enMuro = EN_MURO.has(base);
    // «Qué viene» avisa: su tablero toma el color de la alerta
    const color = base === 'MANDO_UPCOMING_BOARD' ? mezcla(C[tono], aviso, a.alerta) : C[tono];
    luces.push({
      x: f.x + w / 2,
      y: f.y + f.sprite.length + (enMuro ? 6 : 1),
      z: enMuro ? 16 : 10,
      radio,
      color: por(color, fuerza * vidaDe(vida, a, f.x + f.y)),
      sombra: enMuro,
    });
  }
  CABLES.forEach((px, i) => {
    for (const d of datosEnCable(i, a)) {
      const [x, y] = px[d];
      luces.push({
        x: o.x + x,
        y: o.y + y,
        z: 1,
        radio: 11,
        color: por(C.hielo, 0.55),
        sombra: false,
      });
    }
  });

  const k = fuerzaTira(a);
  const tiras: TiraLuz[] = plano.tiras.map((t) => ({
    ...t,
    radio: 26,
    color: por(colorTira(t.tono, a), (t.tono === 'azul' ? 0.85 : 0.5) * k),
  }));
  for (let i = 1; i < ESQUINAS.length; i++)
    tiras.push({
      x0: o.x + ESQUINAS[i - 1][0],
      y0: o.y + ESQUINAS[i - 1][1],
      x1: o.x + ESQUINAS[i][0],
      y1: o.y + ESQUINAS[i][1],
      radio: 20,
      color: por(colorTira('azul', a), 0.65 * k),
    });
  return {
    luces,
    tiras,
    tubo: {
      x: cx,
      y: cy,
      color: por(tuboC, tuboK),
      onda: a.onda,
      ondaColor: por(colorOnda(a, abierto), 0.16 + 0.2 * a.musica),
    },
    faro: { angulo: a.faro, haz: FARO.haz, color: por(aviso, a.alerta) },
  };
}
