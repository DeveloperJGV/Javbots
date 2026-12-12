import { TileType } from '../../../../webview-ui/src/office/types.js';
import { LUCES_CUARTOS } from '../constants.js';
import { CENTRO, CONS_CUADRADO, OCTAGONO } from '../puente/cuadrado.js';

/**
 * El plano del HQ visto por las luces: qué es cada pixel (piso, cara o alto de un muro, roca), por dónde corren las
 * tiras de neón y los cables de datos. Se calcula una vez por plano.
 */

const TILE = 16;
/** Lo que sube la pared sobre su loseta, y cuánto de eso es la parte de arriba (lo demás es su cara). */
const MURO_SUBE = 16;
const MURO_ALTO = 8;

/** CIELO es de los pisos al aire libre: ahí la luz no toca lo dibujado. El HQ no lo usa. */
export const Superficie = { ROCA: 0, PISO: 1, CARA: 2, ALTO: 3, FUERA: 4, CIELO: 5 } as const;

export type Tono = 'azul' | (typeof LUCES_CUARTOS)[number]['tono'];
export interface Tira {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  tono: Tono;
}
export type Punto = readonly [number, number];

export interface PlanoLuces {
  /** Medida del mapa en pixeles de sprite; empieza una loseta arriba del plano (los muros suben). */
  ancho: number;
  alto: number;
  origenY: number;
  /** Cuatro bytes por pixel: superficie, altura sobre el piso, si tapa la luz, 255. */
  datos: Uint8Array;
  tiras: Tira[];
}

/** Las losetas vacías que se ven como roca: las que se alcanzan desde la orilla (las de adentro son de consolas). */
function rocaDe(mapa: TileType[][], cols: number, rows: number): boolean[] {
  const roca = Array<boolean>(cols * rows).fill(false);
  const cola: number[] = [];
  const mira = (c: number, r: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    if (roca[i] || mapa[r][c] !== TileType.VOID) return;
    roca[i] = true;
    cola.push(i);
  };
  for (let c = 0; c < cols; c++) {
    mira(c, 0);
    mira(c, rows - 1);
  }
  for (let r = 0; r < rows; r++) {
    mira(0, r);
    mira(cols - 1, r);
  }
  while (cola.length) {
    const i = cola.pop()!;
    const c = i % cols;
    const r = Math.floor(i / cols);
    mira(c - 1, r);
    mira(c + 1, r);
    mira(c, r - 1);
    mira(c, r + 1);
  }
  return roca;
}

/** El color de la tira de una loseta, según su cuarto (`o` es la esquina del Puente, en pixeles). */
function tonoDe(c: number, r: number, o: { x: number; y: number }): Tono {
  const k = c - Math.round(o.x / TILE);
  const f = r - Math.round(o.y / TILE);
  return (
    LUCES_CUARTOS.find((q) => k >= q.c0 && k <= q.c1 && f >= q.r0 && f <= q.r1)?.tono ?? 'azul'
  );
}

export function planoLuces(mapa: TileType[][], o: { x: number; y: number }): PlanoLuces {
  const rows = mapa.length;
  const cols = mapa[0]?.length ?? 0;
  const ancho = cols * TILE;
  const alto = (rows + 1) * TILE;
  const origenY = -TILE;
  const roca = rocaDe(mapa, cols, rows);
  const muro = (c: number, r: number) => mapa[r]?.[c] === TileType.WALL;
  const piso = (c: number, r: number) =>
    c >= 0 && r >= 0 && c < cols && r < rows && !muro(c, r) && !roca[r * cols + c];

  // La cara de un muro que da a la roca no recibe la luz del cuarto
  const lado = (c: number, r: number) => (piso(c, r + 1) ? Superficie.CARA : Superficie.FUERA);

  const datos = new Uint8Array(ancho * alto * 4);
  for (let r = -1; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      // La pared de abajo tapa con su parte alta la loseta de arriba
      const abajo = muro(c, r + 1);
      const aqui = muro(c, r);
      for (let y = 0; y < TILE; y++) {
        let s: number = Superficie.ROCA;
        let altura = 0;
        if (abajo) {
          const cara = !muro(c, r + 2) && y >= MURO_ALTO;
          s = cara ? lado(c, r + 1) : Superficie.ALTO;
          altura = MURO_SUBE + TILE - y;
        } else if (aqui) {
          s = lado(c, r);
          altura = TILE - y;
        } else if (piso(c, r)) s = Superficie.PISO;
        for (let x = 0; x < TILE; x++) {
          const i = (((r + 1) * TILE + y) * ancho + c * TILE + x) * 4;
          datos[i] = s;
          datos[i + 1] = altura;
          datos[i + 2] = aqui ? 255 : 0;
          datos[i + 3] = 255;
        }
      }
    }

  // Las tiras: la orilla del piso que se ve de cada cuarto (la pared de abajo tapa la última loseta)
  const tiras: Tira[] = [];
  const visible = (c: number, r: number) => piso(c, r) && !muro(c, r + 1);
  const corridas = (
    n: number,
    m: number,
    hay: (a: number, b: number) => boolean,
    tira: (a: number, b0: number, b1: number) => Tira,
  ) => {
    for (let a = 0; a < n; a++)
      for (let b = 0; b < m; b++) {
        if (!hay(a, b)) continue;
        const b0 = b;
        while (b + 1 < m && hay(a, b + 1)) b++;
        tiras.push(tira(a, b0, b + 1));
      }
  };
  corridas(
    rows,
    cols,
    (r, c) => visible(c, r) && muro(c, r - 1),
    (r, c0, c1) => ({
      x0: c0 * TILE,
      y0: r * TILE,
      x1: c1 * TILE - 1,
      y1: r * TILE,
      tono: tonoDe(c0, r, o),
    }),
  );
  corridas(
    rows,
    cols,
    (r, c) => visible(c, r) && muro(c, r + 2),
    (r, c0, c1) => ({
      x0: c0 * TILE,
      y0: (r + 1) * TILE - 1,
      x1: c1 * TILE - 1,
      y1: (r + 1) * TILE - 1,
      tono: tonoDe(c0, r, o),
    }),
  );
  for (const lado of [-1, 1])
    corridas(
      cols,
      rows,
      (c, r) => visible(c, r) && muro(c + lado, r),
      (c, r0, r1) => {
        const x = lado < 0 ? c * TILE : (c + 1) * TILE - 1;
        return { x0: x, y0: r0 * TILE, x1: x, y1: r1 * TILE - 1, tono: tonoDe(c, r0, o) };
      },
    );
  return { ancho, alto, origenY, datos, tiras };
}

/** Los pixeles de una línea quebrada, en orden y sin repetir la unión. */
export function trazo(puntos: readonly Punto[]): Punto[] {
  const out: Punto[] = [];
  for (let i = 1; i < puntos.length; i++) {
    let [x, y] = puntos[i - 1];
    const [x1, y1] = puntos[i];
    const dx = Math.abs(x1 - x);
    const dy = -Math.abs(y1 - y);
    const sx = x < x1 ? 1 : -1;
    const sy = y < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      const ult = out[out.length - 1];
      if (!ult || ult[0] !== x || ult[1] !== y) out.push([x, y]);
      if (x === x1 && y === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y += sy;
      }
    }
  }
  return out;
}

/** Las esquinas del octágono del piso, cerrado (coordenadas de la capa del Puente). */
const { a, b, e } = OCTAGONO;
export const ESQUINAS: readonly Punto[] = [
  [CENTRO.x - a + e, CENTRO.y - b],
  [CENTRO.x + a - e, CENTRO.y - b],
  [CENTRO.x + a, CENTRO.y - b + e],
  [CENTRO.x + a, CENTRO.y + b - e],
  [CENTRO.x + a - e, CENTRO.y + b],
  [CENTRO.x - a + e, CENTRO.y + b],
  [CENTRO.x - a, CENTRO.y + b - e],
  [CENTRO.x - a, CENTRO.y - b + e],
  [CENTRO.x - a + e, CENTRO.y - b],
];
export const OCTAGONO_PX = trazo(ESQUINAS).slice(0, -1);

/** Los cables de datos del piso, uno por consola: salen de su lado de adentro y llegan a la base del tubo. */
export const CABLES: readonly (readonly Punto[])[] = CONS_CUADRADO.map(({ x, y }) => {
  const izq = x < CENTRO.x;
  const sx = izq ? x + 18 : x - 1;
  const sy = y + 9;
  const fx = CENTRO.x + (izq ? -24 : 24);
  const fy = CENTRO.y + Math.sign(sy - CENTRO.y) * 5;
  // Derecho, y en diagonal lo que falta para llegar a su altura
  const salto = Math.abs(fy - sy);
  const codo = fx + (izq ? -salto : salto);
  const libre = izq ? codo > sx : codo < sx;
  return trazo(
    libre
      ? [
          [sx, sy],
          [codo, sy],
          [fx, fy],
        ]
      : [
          [sx, sy],
          [fx, fy],
        ],
  );
});
