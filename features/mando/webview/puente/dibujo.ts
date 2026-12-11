import { PUENTE, PUENTE_MAQUETA, ROCA, TALLER_DETALLE, TALLER_FORMAS, TUBO } from '../constants.js';
import { hash, Lienzo } from '../personajes/lienzo.js';

/**
 * El Puente como en la maqueta, pixel por pixel: las mismas funciones de dibujo con las mismas medidas, en coordenadas
 * de la maqueta (192x144, la esquina de arriba a la izquierda es la pieza MANDO_BRIDGE del plano). Lo fijo va en
 * `fondoPuente`; lo que cambia con el tiempo o con los datos se dibuja aparte, cada cuadro (capa.ts).
 */

const p = PUENTE;
const m = PUENTE_MAQUETA;

/** Lo que mide la capa del Puente: 12 x 9 losetas. */
export const HW = 192;
export const HH = 144;

/** Las seis consolas alrededor del guía, en el orden de la maqueta (las tres de la izquierda, luego las de la derecha). */
export const CONS: readonly { x: number; y: number }[] = [
  { x: 24, y: 44 },
  { x: 18, y: 72 },
  { x: 26, y: 100 },
  { x: 108, y: 44 },
  { x: 114, y: 72 },
  { x: 106, y: 100 },
];
/** La consola grande de abajo. */
export const MAIN = { x: 61, y: 120 } as const;
/** La pantalla ancha de arriba: x, y, ancho. */
export const WS = [52, 7, 46] as const;
/** Las dos ventanas al espacio (x de cada una; y 8, 19x10). */
export const VENTANAS = [26, 106] as const;
/** El tubo del guía: centro, arriba y abajo; su plataforma. */
export const TUBO_CX = 75;
export const TUBO_TOP = 22;
export const TUBO_BOT = 78;
/**
 * Dónde se para cada ayudante (sus pies), cada uno en su consola: el que flota en la de en medio de la izquierda y el
 * de ruedas en la de en medio de la derecha. Y el enchufe del cable del de ruedas.
 */
export const PARK = { a: { x: 45, y: 88 }, b: { x: 105, y: 88 } } as const;
export const SOCKET = { x: 91, y: 83 } as const;

/**
 * La roca alrededor de la base (el HQ es el sótano): capas onduladas, motas, grietas y, muy de vez en cuando, un
 * cristal. Fija por posición: la misma roca en cada cuadro.
 */
export function roca(x: number, y: number): string {
  const h = hash(x, y);
  if (h > 0.9993) return ROCA.cristal;
  if (h > 0.94) return ROCA.mota;
  // Grietas: diagonales cortas que salen de pocos puntos
  const g = hash((x - y) >> 3, (x + y) >> 4);
  if (g > 0.92 && (x - y) % 8 === 0) return ROCA.grieta;
  const capa = Math.floor((y + Math.sin(x / 9) * 2 + Math.sin(x / 23) * 3) / 7);
  return ROCA.capas[((capa % 3) + 3) % 3];
}

/** Qué hay afuera del Puente: la roca del sótano (lo de siempre) o el espacio de la maqueta original. */
export type AfueraPuente = 'roca' | 'espacio';

/** Dentro de un octágono de esquinas cortadas `k` pixeles. */
export function octIn(
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  k: number,
): boolean {
  return (
    x >= x0 &&
    x <= x1 &&
    y >= y0 &&
    y <= y1 &&
    x - x0 + (y - y0) >= k &&
    x1 - x + (y - y0) >= k &&
    x - x0 + (y1 - y) >= k &&
    x1 - x + (y1 - y) >= k
  );
}
/** El piso del octágono y su muro por fuera. */
export const inF = (x: number, y: number): boolean => octIn(x, y, 7, 7, 143, 137, 22);
export const inO = (x: number, y: number): boolean => octIn(x, y, 4, 4, 146, 140, 24);
/** El piso del taller y su muro. */
export const shopF = (x: number, y: number): boolean => x >= 153 && x <= 187 && y >= 7 && y <= 137;
export const shopO = (x: number, y: number): boolean => x >= 150 && x <= 190 && y >= 4 && y <= 140;

/** Un pixel de un paso entre cuartos, como el de la maqueta entre el octágono y el taller: muro a los lados (con su
 *  orilla) y el piso del taller en medio. `a` es la distancia a un lado del paso y `n` su ancho menos uno. */
function pasoColor(x: number, y: number, a: number, n: number): string {
  if (a < 3 || a > n - 3) return a === 0 || a === n ? p.wallEdge : p.wall;
  return (x + y) % 4 === 0 && (x - y) % 4 === 0 ? p.shop2 : p.shop;
}

/** Los pasos del Puente (maqueta: solo el del taller; el elevador de la izquierda es la puerta a Proyectos). */
export interface PasosPuente {
  /** El paso de la izquierda, a Proyectos (en lugar del elevador). */
  izquierda: boolean;
  /** La columna de loseta (0-11) del paso de abajo, a la Agenda; null: sin paso. */
  abajo: number | null;
}
export const PASOS_MAQUETA: PasosPuente = { izquierda: false, abajo: null };
export const PASOS_PISO: PasosPuente = { izquierda: true, abajo: 6 };

/**
 * Lo fijo del Puente (buildStatic de la maqueta sin los muebles, que van aparte): espacio con estrellas, el octágono
 * con su piso, la cuadrícula y el anillo, los muros, la cara del muro de arriba, el taller (cuarto, tablero de
 * herramientas y rótulo), el enchufe del cable y los pasos.
 */
export function fondoPuente(
  pasos: PasosPuente = PASOS_PISO,
  afuera: AfueraPuente = 'roca',
): Lienzo {
  const c = new Lienzo(HW, HH);
  for (let y = 0; y < HH; y++)
    for (let x = 0; x < HW; x++) {
      const h = hash(x, y);
      let col: string;
      if (shopO(x, y)) {
        if (!shopF(x, y)) col = !shopO(x, y - 1) || !shopO(x - 1, y) ? p.wallEdge : p.wall;
        else if (y <= 18) col = y === 18 ? p.face2 : p.face;
        else col = (x + y) % 4 === 0 && (x - y) % 4 === 0 ? p.shop2 : p.shop;
      } else if (!inO(x, y)) col = afuera === 'roca' ? roca(x, y) : h > 0.985 ? p.star : p.bg;
      else if (!inF(x, y))
        col = !inO(x, y - 1) || !inO(x - 1, y) || !inO(x + 1, y) ? p.wallEdge : p.wall;
      else if (y <= 19) col = y === 19 ? m.faceLine : y % 5 === 0 ? p.face2 : p.face;
      else {
        const d = Math.sqrt((x - 75) ** 2 + ((y - 86) * 1.6) ** 2);
        if (d >= 33 && d < 34.5 && (x + y) & 1) col = p.ring;
        else if (x % 8 === 3 || y % 8 === 3) col = p.floorLine;
        else col = h < 0.08 ? p.floor2 : p.floor;
      }
      c.p(x, y, col);
    }
  for (let y = 64; y <= 83; y++)
    for (let x = 144; x <= 152; x++)
      c.p(
        x,
        y,
        y < 67 || y > 80
          ? y === 64 || y === 83
            ? p.wallEdge
            : p.wall
          : (x + y) % 4 === 0 && (x - y) % 4 === 0
            ? p.shop2
            : p.shop,
      );
  if (pasos.izquierda)
    for (let y = 64; y <= 83; y++)
      for (let x = 0; x <= 8; x++) c.p(x, y, pasoColor(x, y, y - 64, 19));
  else {
    // El elevador de la maqueta
    c.r(3, 64, 5, 17, p.metalD);
    c.r(4, 65, 3, 15, p.metal);
    c.r(4, 72, 3, 1, p.metalD);
    c.p(5, 67, p.on);
  }
  if (pasos.abajo !== null) {
    const x0 = pasos.abajo * 16;
    for (let y = 128; y < HH; y++)
      for (let x = x0; x < x0 + 16; x++) if (!inF(x, y)) c.p(x, y, pasoColor(x, y, x - x0, 15));
  }
  // El enchufe del cable del ayudante de ruedas
  c.r(90, 82, 3, 2, p.metalD);
  c.p(91, 82, p.on);
  dibujaTallerFijo(c);
  return c;
}

/** Lo fijo del taller que no se toca: el tablero de herramientas del muro y el rótulo del piso. */
function dibujaTallerFijo(c: Lienzo): void {
  for (let y = 9; y < 17; y += 2) for (let x = 155; x < 187; x += 3) c.p(x, y, p.metalD);
  c.r(158, 9, 1, 6, p.metal);
  c.r(157, 9, 3, 2, p.metal);
  c.r(164, 9, 1, 4, p.metalL);
  c.r(164, 13, 1, 3, p.on2);
  c.r(170, 10, 5, 4, p.metal);
  c.r(171, 11, 3, 1, p.screen);
  c.r(178, 9, 1, 7, p.metal);
  c.r(180, 9, 1, 7, p.metal);
  c.r(178, 9, 3, 1, p.metal);
  c.txt('TALLER', 158, 126, p.label);
}

/* ============================ muebles ============================ */

/** Una consola: escritorio con su monitor (sin la imagen de la pantalla). */
export function drawConsole(c: Lienzo, x: number, y: number): void {
  c.r(x + 1, y + 13, 18, 2, p.shadow);
  c.r(x + 3, y - 4, 12, 8, p.metalD);
  c.r(x + 4, y - 3, 10, 6, p.screen);
  c.r(x + 8, y + 4, 2, 1, p.metalD);
  c.r(x, y + 4, 18, 5, p.conTop);
  c.r(x, y + 4, 18, 1, p.conEdge);
  c.r(x, y + 9, 18, 4, p.conFront);
  c.r(x + 4, y + 6, 10, 2, p.conFront);
  for (let i = 0; i < 5; i++) c.p(x + 5 + i * 2, y + 6, p.metal);
}

/** La pantalla de una consola como la maqueta: encendida (cuadritos que brillan) o en espera (uno que recorre). */
export function drawConsoleScreen(
  c: Lienzo,
  x: number,
  y: number,
  t: number,
  k: number,
  lit: boolean,
  night: boolean,
): void {
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 3; i++)
      c.r(
        x + 5 + i * 3,
        y - 2 + j * 3,
        2,
        2,
        lit ? ((i + j + (t >> 1)) % 3 ? p.on : m.shimmer) : p.dim,
      );
  if (!lit) {
    const hot = (k + ((t / 6) | 0)) % 6;
    if (!night || k % 2) c.r(x + 5 + (hot % 3) * 3, y - 2 + (((hot / 3) | 0) % 2) * 3, 2, 2, p.on);
    if (((t >> 3) + k) % 3 === 0) c.p(x + 13, y - 3, p.on2);
  }
}

/**
 * La pantalla de una consola con su dato: tantos cuadritos encendidos como cosas (hasta 6), con el brillo de la
 * maqueta; sin nada, el cuadrito de la espera que recorre. El punto magenta parpadea solo si hay algo que atender.
 */
export function pantallaConsola(
  c: Lienzo,
  x: number,
  y: number,
  t: number,
  k: number,
  n: number,
  alerta: boolean,
): void {
  const lit = Math.max(0, Math.min(6, n));
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 3; i++)
      c.r(
        x + 5 + i * 3,
        y - 2 + j * 3,
        2,
        2,
        j * 3 + i < lit ? ((i + j + (t >> 1)) % 3 ? p.on : m.shimmer) : p.dim,
      );
  if (lit === 0) {
    const hot = (k + ((t / 6) | 0)) % 6;
    c.r(x + 5 + (hot % 3) * 3, y - 2 + (((hot / 3) | 0) % 2) * 3, 2, 2, p.on);
  }
  if (alerta && ((t >> 3) + k) % 3 === 0) c.p(x + 13, y - 3, p.on2);
}

/** La consola grande de abajo (sin la imagen de su pantalla). */
export function drawMain(c: Lienzo, x: number, y: number): void {
  c.r(x + 1, y + 12, 28, 2, p.shadow);
  c.r(x, y + 3, 28, 5, p.conTop);
  c.r(x, y + 3, 28, 1, p.conEdge);
  c.r(x, y + 8, 28, 4, p.conFront);
  c.r(x + 4, y - 4, 20, 7, p.metalD);
  c.r(x + 5, y - 3, 18, 5, p.screen);
  for (let i = 0; i < 4; i++) c.p(x + 6 + i * 5, y + 5, p.metal);
}

/** La pantalla grande como la maqueta: el conteo con sus rayitas; con el candado abierto, lo que le queda. */
export function drawMainScreen(
  c: Lienzo,
  x: number,
  y: number,
  t: number,
  count: number,
  avisando: boolean,
  abierto: string | null,
): void {
  if (abierto !== null) {
    c.txt(abierto, x + 6, y - 3, (t >> 2) & 1 ? p.on2 : m.lockPink);
    return;
  }
  const col = avisando && (t >> 1) & 1 ? p.on2 : p.on;
  c.txt(String(count), x + 6, y - 3, col);
  for (let i = 0; i < count; i++) c.r(x + 11 + i * 2, y - 1, 1, 3, col);
  if ((t >> 3) & 1) c.r(x + 21, y - 3, 1, 5, col);
}

/**
 * La pantalla grande con la hora real en la letra de puntos de la maqueta (HH:MM, los dos puntos parpadean como el
 * cursor de la maqueta); avisando parpadea en magenta; con el candado abierto, lo que le queda, como la maqueta.
 */
export function pantallaGrande(
  c: Lienzo,
  x: number,
  y: number,
  t: number,
  hora: string,
  avisando: boolean,
  abierto: string | null,
): void {
  if (abierto !== null) {
    c.txt(abierto, x + 6, y - 3, (t >> 2) & 1 ? p.on2 : m.lockPink);
    return;
  }
  const col = avisando && (t >> 1) & 1 ? p.on2 : p.on;
  c.txt(hora.slice(0, 2), x + 5, y - 3, col);
  if ((t >> 3) & 1) {
    c.p(x + 13, y - 2, col);
    c.p(x + 13, y, col);
  }
  c.txt(hora.slice(3, 5), x + 15, y - 3, col);
}

/** El marco de la pantalla ancha. */
export function drawWallScreen(c: Lienzo, x: number, y: number, w: number): void {
  c.r(x, y, w, 10, p.metalD);
  c.r(x + 1, y + 1, w - 2, 8, p.screen);
}

/** Un renglón de la pantalla ancha: qué tan largo (0 a 1; 0 es un punto) y su color; su viñeta. */
export interface RenglonPantalla {
  largo: number;
  color: string | null;
  vineta: string;
}

/** Los renglones de la maqueta (el tercero es el privado: magenta solo con el candado abierto). */
export function renglonesMaqueta(open: boolean): RenglonPantalla[] {
  return [
    { largo: 0.62, color: p.on, vineta: p.on },
    { largo: 0.4, color: p.on, vineta: p.on },
    { largo: open ? 0.7 : 0, color: open ? p.on2 : null, vineta: p.on2 },
    { largo: 0.55, color: p.dim, vineta: p.on },
  ];
}

/** Los renglones de la pantalla ancha y la rayita que la recorre. */
export function drawWallScreenRows(
  c: Lienzo,
  x: number,
  y: number,
  w: number,
  t: number,
  rows: readonly RenglonPantalla[],
): void {
  for (let i = 0; i < 4; i++) {
    const ry = y + 2 + i * 2;
    const r = rows[i];
    c.r(x + 3, ry, 2, 1, r ? r.vineta : p.dim);
    if (r?.color) c.r(x + 7, ry, Math.round((w - 14) * r.largo), 1, r.color);
    else c.p(x + 7, ry, p.dim);
    c.r(x + w - 6, ry, 3, 1, p.dim);
  }
  if ((t >> 2) & 1) c.r(x + 3 + ((t >> 3) % (((w - 8) / 2) | 0)) * 2, y + 1, 2, 1, p.on);
}

/** El marco de una ventana del muro y, tras el vidrio, el túnel (roca y un tubo que lo cruza) o el espacio. */
export function drawVentana(c: Lienzo, wx: number, afuera: AfueraPuente = 'roca'): void {
  c.r(wx, 8, 19, 10, p.metalD);
  if (afuera === 'espacio') {
    c.r(wx + 1, 9, 17, 8, m.glass);
    return;
  }
  for (let y = 9; y < 17; y++) for (let x = wx + 1; x < wx + 18; x++) c.p(x, y, roca(x, y));
  c.r(wx + 1, 15, 17, 1, ROCA.tuboTunel);
}

/** Las 16 estrellas de las ventanas, como la maqueta: [x, y, fase]. */
export const ESTRELLAS: readonly (readonly [number, number, number])[] = Array.from(
  { length: 16 },
  (_, i) => [((i * 37) % 17) + 1 + (i % 2 ? 106 : 26), 9 + ((i * 13) % 8), i] as const,
);

/**
 * Lo que se mueve tras las ventanas: en el sótano, las lámparas del túnel, que se prenden en fila una tras otra; en
 * el espacio, las 16 estrellas que titilan.
 */
export function drawEstrellas(c: Lienzo, t: number, afuera: AfueraPuente = 'roca'): void {
  if (afuera === 'espacio') {
    for (const s of ESTRELLAS)
      if (((t >> 2) + s[2]) % 5) c.p(s[0], s[1], ((t >> 3) + s[2]) % 3 ? p.star : m.starHi);
    return;
  }
  for (const wx of VENTANAS)
    for (let i = 0; i < 4; i++) {
      const x = wx + 3 + i * 4;
      const on = ((t >> 3) & 3) === i;
      c.p(x, 11, on ? ROCA.lampara : ROCA.lamparaApagada);
      if (on) c.p(x, 12, ROCA.lamparaApagada);
    }
}

/* ============================ el taller ============================ */

/** Un aparato del estante: dónde va y cómo se dibuja. */
export interface AparatoDibujo {
  x: number;
  y: number;
  w: number;
  h: number;
  b: string;
  sc: string;
  forma?: 'pi' | 'cam' | 'round';
}

/** Un aparato en el estilo de la maqueta. */
export function drawDevice(c: Lienzo, d: AparatoDibujo): void {
  const { x, y, w, h } = d;
  c.r(x, y, w, h, d.b);
  if (d.forma === 'pi') {
    c.r(x + 1, y + 1, 2, 2, m.piChip);
    c.r(x + 4, y + 1, 2, 1, m.piChip);
    c.r(x + 4, y + 2, 1, 1, TALLER_DETALLE.conector);
    c.p(x + 6, y + 3, m.piChip);
    return;
  }
  if (d.forma === 'cam') {
    c.r(x, y, w, 3, d.b);
    c.p(x + 1, y + 1, TALLER_DETALLE.lente);
    c.p(x + 3, y, d.sc);
    c.r(x + 1, y + 3, 2, 2, TALLER_DETALLE.cuerpoCam);
    return;
  }
  if (d.forma === 'round') {
    c.r(x + 1, y + 1, w - 2, 1, d.sc);
    c.p(x + 2, y + 3, TALLER_DETALLE.luzRedonda);
    return;
  }
  if (h === 7) {
    c.r(x + 1, y + 1, w - 2, h - 3, d.sc);
    c.p(x + (w >> 1), y + h - 1, TALLER_DETALLE.boton);
    return;
  }
  if (h === 3) {
    c.r(x + 1, y + 1, w - 2, 1, d.sc);
    return;
  }
  c.r(x + 1, y + 1, w - 2, 1, d.sc);
  c.p(x + 1, y + h - 2, TALLER_DETALLE.luzRouter);
}

/** Los tres renglones del estante: su base, y de dónde a dónde caben aparatos. */
const ESTANTE_BASE = [29, 39, 49] as const;
const ESTANTE_X0 = 156;
const ESTANTE_X1 = 186;

/**
 * Acomoda los aparatos en el estante como la maqueta: cada uno en su renglón (por tipo), de izquierda a derecha con un
 * pixel entre ellos; si su renglón ya no tiene lugar, va al siguiente que tenga. Los que no caben no se dibujan.
 */
export function acomodaEstante<T extends { tipo: string }>(
  aparatos: readonly T[],
): (AparatoDibujo & { de: T })[] {
  const xs = [ESTANTE_X0, ESTANTE_X0, ESTANTE_X0];
  const out: (AparatoDibujo & { de: T })[] = [];
  for (const a of aparatos) {
    const f = TALLER_FORMAS[a.tipo] ?? TALLER_FORMAS.otro;
    for (let k = 0; k < 3; k++) {
      const row = (f.row + k) % 3;
      if (xs[row] + f.w > ESTANTE_X1) continue;
      out.push({
        x: xs[row],
        y: ESTANTE_BASE[row] - f.h,
        w: f.w,
        h: f.h,
        b: f.b,
        sc: f.sc,
        ...(f.forma ? { forma: f.forma } : {}),
        de: a,
      });
      xs[row] += f.w + 1;
      break;
    }
  }
  return out;
}

/** El estante (el mueble, sin aparatos). */
export function drawEstante(c: Lienzo): void {
  c.r(154, 19, 33, 32, p.metalD);
  c.r(155, 20, 31, 30, p.shop2);
  for (const by of ESTANTE_BASE) c.r(154, by, 33, 2, p.metal);
  c.r(154, 19, 1, 32, p.metal);
  c.r(186, 19, 1, 32, p.metal);
  c.r(154, 51, 33, 1, p.shadow);
}

/** Lo que está sobre el banco: una placa plana (el aparato por probar), como la de la maqueta. */
export interface EnBanco {
  b: string;
  sc: string;
}
/** La placa que la maqueta tiene en el banco. */
export const PLACA_MAQUETA: EnBanco = { b: m.piBoard, sc: m.piChip };

/** El banco con su lámpara y su banco para sentarse; encima, el aparato por probar (o nada). */
export function drawBanco(c: Lienzo, sobre: EnBanco | null): void {
  c.r(156, 99, 30, 2, p.shadow);
  c.r(156, 88, 30, 5, p.conTop);
  c.r(156, 88, 30, 1, p.conEdge);
  c.r(156, 93, 30, 5, p.conFront);
  c.r(157, 98, 2, 2, p.metalD);
  c.r(183, 98, 2, 2, p.metalD);
  c.r(159, 89, 18, 3, p.dim);
  if (sobre) {
    c.r(163, 89, 6, 2, sobre.b);
    c.p(164, 89, sobre.sc);
    c.p(167, 90, sobre.sc);
  }
  c.r(172, 90, 3, 1, p.metal);
  c.r(172, 89, 1, 1, p.on2);
  c.r(183, 79, 1, 10, p.metal);
  c.r(176, 78, 8, 1, p.metal);
  c.r(173, 78, 4, 2, p.metalL);
  c.r(167, 106, 7, 3, p.conTop);
  c.r(168, 109, 1, 3, p.metalD);
  c.r(172, 109, 1, 3, p.metalD);
}

/** La luz de la lámpara del banco (se apaga uno de cada seis ratos). */
export function drawLuzBanco(c: Lienzo, t: number): void {
  if ((t >> 4) % 6) for (let i = 0; i < 4; i++) c.p(172 + i * 2, 81 + (i & 1), TUBO.light);
}

/** El cable del ayudante de ruedas: del enchufe a su espalda, con su comba. */
export function drawCable(
  c: Lienzo,
  x1: number,
  y1: number,
  enchufe: { x: number; y: number } = SOCKET,
): void {
  const x0: number = enchufe.x;
  const y0: number = enchufe.y;
  const mx = (x0 + x1) / 2;
  const my = Math.max(y0, y1) + 6;
  let lx: number = x0;
  let ly: number = y0;
  for (let i = 1; i <= 24; i++) {
    const k = i / 24;
    const a = (1 - k) * (1 - k);
    const b = 2 * (1 - k) * k;
    const d = k * k;
    const qx = Math.round(a * x0 + b * mx + d * x1);
    const qy = Math.round(a * y0 + b * my + d * y1);
    c.line(lx, ly, qx, qy, m.cable);
    lx = qx;
    ly = qy;
  }
}
