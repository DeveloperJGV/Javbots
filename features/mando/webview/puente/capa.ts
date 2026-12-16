import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_BRIDGE_CABLE,
  MANDO_BRIDGE_DOOR,
  MANDO_BRIDGE_FLOOR,
  MANDO_BRIDGE_SPACE,
  MANDO_CANAL,
  MANDO_MAIN_CONSOLE,
} from '../constants.js';
import { Lienzo } from '../personajes/lienzo.js';
import { CANAL_CAJA, type CanalMesa, drawCanal } from './canal.js';
import {
  CABLE_CAJA,
  CONS_CUADRADO,
  drawLetreroHQ,
  drawPuertaVestibulo,
  drawRotuloTaller,
  fondoCuadrado,
  LETRERO_HQ,
  MAIN_CUADRADO,
  PUERTA_VESTIBULO,
  ROTULO_TALLER,
  SOCKET_CUADRADO,
} from './cuadrado.js';
import { CONSOLAS, datoConsola, type FuentesPuente } from './datos.js';
import {
  drawCable,
  drawConsole,
  drawMain,
  pantallaConsola,
  pantallaGrande,
  roca,
} from './dibujo.js';

/**
 * El Puente en la oficina: el piso del cuarto cuadrado y sus muebles vivos, cada uno con su propia
 * profundidad para que los personajes pasen por delante o por detrás. `o` es la esquina de la capa en el mundo.
 */

/** Hasta abajo de todo lo del piso: el espacio, luego el fondo del Puente, luego el cable. */
const Z_ESPACIO = -1_000_002;
const Z_FONDO = -1_000_001;
const Z_CABLE = -1_000_000;

const TILE = 16;

export interface EntradaPuente {
  o: { x: number; y: number };
  /** Cuadro de la animación (uno cada 80 ms). */
  t: number;
  fuentes: FuentesPuente;
  /** La hora de la oficina, HH:MM. */
  hora: string;
  avisando: boolean;
  /** Con el candado abierto: lo que le queda (m:ss); si no, null. */
  candado: string | null;
  /** Dónde está la espalda del ayudante de ruedas cuando trabaja conectado (coordenadas de la capa), o null. */
  cable: { x: number; y: number } | null;
  /** La mesa del canal de los ayudantes (sin ella: el plano no tiene el cuarto de abajo, o no hay canal). */
  canal?: CanalMesa | null;
}

let fondo: SpriteData | null = null;
function fondoFijo(): SpriteData {
  fondo ??= fondoCuadrado().sprite();
  return fondo;
}

/** Un mueble en coordenadas de la capa: dibuja con `dib` en un lienzo de w x h cuya esquina es (x, y). */
function pieza(
  o: { x: number; y: number },
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  zY: number,
  dib: (c: Lienzo) => void,
): FurnitureInstance {
  const c = new Lienzo(w, h);
  dib(desplazado(c, x, y));
  return { type, sprite: c.sprite(), x: o.x + x, y: o.y + y, zY };
}

/** Un lienzo que recibe coordenadas de la capa y pinta en el suyo (corrido x, y). */
function desplazado(c: Lienzo, dx: number, dy: number): Lienzo {
  return new Proxy(c, {
    get(target, prop, recv) {
      if (prop === 'p') return (x: number, y: number, col: string) => target.p(x - dx, y - dy, col);
      if (prop === 'r')
        return (x: number, y: number, w: number, h: number, col: string) =>
          target.r(x - dx, y - dy, w, h, col);
      const v = Reflect.get(target, prop, recv) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(recv) : v;
    },
  });
}

/** Las capas y los muebles del Puente en este cuadro: el piso cuadrado, las seis consolas, la consola grande, el cable,
 *  el rótulo del Taller y la puerta del vestíbulo con su letrero. Las ventanas, el tablero y el taller son muebles del
 *  plano. */
export function capaPuente(e: EntradaPuente): FurnitureInstance[] {
  const { o, t, fuentes } = e;
  const out: FurnitureInstance[] = [
    { type: MANDO_BRIDGE_FLOOR, sprite: fondoFijo(), x: o.x, y: o.y, zY: Z_FONDO },
    pieza(
      o,
      MANDO_BRIDGE_FLOOR,
      ROTULO_TALLER.x,
      ROTULO_TALLER.y,
      24,
      5,
      Z_FONDO,
      drawRotuloTaller,
    ),
  ];
  const cable = e.cable;
  if (cable) {
    const k = CABLE_CAJA;
    out.push(
      pieza(o, MANDO_BRIDGE_CABLE, k.x, k.y, k.w, k.h, Z_CABLE, (c) =>
        drawCable(c, cable.x, cable.y, SOCKET_CUADRADO),
      ),
    );
  }
  CONSOLAS.forEach((k, i) => {
    const { x, y } = CONS_CUADRADO[i];
    const d = datoConsola(k.rol, fuentes);
    out.push(
      pieza(o, k.tipo, x, y - 4, 19, 19, o.y + y + 13, (c) => {
        drawConsole(c, x, y);
        pantallaConsola(c, x, y, t, i, d.n ?? 0, d.alerta);
      }),
    );
  });
  const M = MAIN_CUADRADO;
  out.push(
    pieza(o, MANDO_MAIN_CONSOLE, M.x, M.y - 4, 29, 18, o.y + M.y + 12, (c) => {
      drawMain(c, M.x, M.y);
      pantallaGrande(c, M.x, M.y, t, e.hora, e.avisando, e.candado);
    }),
  );
  const mesa = e.canal;
  if (mesa) {
    const K = CANAL_CAJA;
    out.push(
      pieza(o, MANDO_CANAL, K.x, K.y, K.w, K.h, o.y + K.y + K.h, (c) =>
        drawCanal(c, K.x, K.y, t, mesa),
      ),
    );
  }
  // La puerta y el letrero van en la cara del muro de abajo: por delante de él
  const P = PUERTA_VESTIBULO;
  const zMuro = o.y + P.y + P.h + 0.5;
  out.push(
    pieza(o, MANDO_BRIDGE_DOOR, P.x - 2, P.y, P.w + 4, P.h, zMuro, (c) =>
      drawPuertaVestibulo(c, t),
    ),
  );
  const L = LETRERO_HQ;
  out.push(pieza(o, MANDO_BRIDGE_DOOR, L.x, L.y, L.w, L.h, zMuro, (c) => drawLetreroHQ(c, t)));
  return out;
}

/** La roca en las losetas vacías del piso (fuera de los cuartos), como afuera del octágono: es el sótano. */
let espacio: { mapa: TileType[][]; sprite: SpriteData } | null = null;
export function espacioPiso(mapa: TileType[][]): FurnitureInstance | null {
  const rows = mapa.length;
  const cols = mapa[0]?.length ?? 0;
  if (!rows || !cols) return null;
  if (espacio?.mapa !== mapa) {
    const c = new Lienzo(cols * TILE, rows * TILE);
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < cols; k++) {
        if (mapa[r][k] !== TileType.VOID) continue;
        for (let y = 0; y < TILE; y++)
          for (let x = 0; x < TILE; x++) {
            const X = k * TILE + x;
            const Y = r * TILE + y;
            c.p(X, Y, roca(X, Y));
          }
      }
    espacio = { mapa, sprite: c.sprite() };
  }
  return { type: MANDO_BRIDGE_SPACE, sprite: espacio.sprite, x: 0, y: 0, zY: Z_ESPACIO };
}
