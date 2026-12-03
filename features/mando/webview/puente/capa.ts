import type { MandoTaller } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_BRIDGE_CABLE,
  MANDO_BRIDGE_FLOOR,
  MANDO_BRIDGE_SPACE,
  MANDO_MAIN_CONSOLE,
  MANDO_SHOP_BENCH,
  MANDO_SHOP_SHELF,
  MANDO_SPACE_WINDOW,
  MANDO_WALL_SCREEN,
  PUENTE,
  TALLER_FORMAS,
} from '../constants.js';
import { hash, Lienzo } from '../personajes/lienzo.js';
import { CONSOLAS, datoConsola, type FuentesPuente } from './datos.js';
import {
  acomodaEstante,
  CONS,
  drawBanco,
  drawCable,
  drawConsole,
  drawDevice,
  drawEstante,
  drawEstrellas,
  drawLuzBanco,
  drawMain,
  drawVentana,
  drawWallScreen,
  drawWallScreenRows,
  fondoPuente,
  MAIN,
  pantallaConsola,
  pantallaGrande,
  type RenglonPantalla,
  VENTANAS,
  WS,
} from './dibujo.js';

/**
 * El Puente en la oficina: la capa de la maqueta (fondo, muros, taller) y sus muebles vivos, cada uno con su propia
 * profundidad para que los personajes pasen por delante o por detrás. `o` es la esquina de la capa en el mundo.
 */

/** Hasta abajo de todo lo del piso: el espacio, luego el fondo del Puente, luego el cable. */
const Z_ESPACIO = -1_000_002;
const Z_FONDO = -1_000_001;
const Z_CABLE = -1_000_000;
const Z_MURO = -999_999;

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
}

let fondo: SpriteData | null = null;
function fondoFijo(): SpriteData {
  fondo ??= fondoPuente().sprite();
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

/** Los renglones de la pantalla ancha: lo que viene hoy (lo discreto solo con el candado abierto, en magenta). */
function renglones(f: FuentesPuente, abierto: boolean): RenglonPantalla[] {
  const q = f.queViene;
  if (q?.estado !== 'ok') return [];
  const out: RenglonPantalla[] = [];
  for (const r of q.renglones) {
    if (out.length === 4) break;
    const privado = !!r.discreto;
    if (privado && !abierto) {
      out.push({ largo: 0, color: null, vineta: PUENTE.on2 });
      continue;
    }
    const largo = Math.min(1, 0.25 + (r.titulo.length % 12) / 16);
    out.push({
      largo,
      color: privado ? PUENTE.on2 : r.dia === q.hoy ? PUENTE.on : PUENTE.dim,
      vineta: privado ? PUENTE.on2 : PUENTE.on,
    });
  }
  return out;
}

/** El aparato del banco (el primero por probar) y los del estante (los demás, en el orden del archivo). */
export function repartoTaller(taller: MandoTaller | undefined): {
  banco: MandoTaller['aparatos'][number] | null;
  estante: MandoTaller['aparatos'];
} {
  const aparatos = taller && taller.estado !== 'roto' ? taller.aparatos : [];
  const banco = aparatos.find((a) => a.estado === 'por-probar') ?? null;
  return { banco, estante: aparatos.filter((a) => a !== banco) };
}

/** Dónde va el estante y el banco en la capa (su esquina y su medida). */
export const ESTANTE_CAJA = { x: 152, y: 18, w: 36, h: 35 } as const;
export const BANCO_CAJA = { x: 155, y: 77, w: 32, h: 36 } as const;
/** Dónde se clica el aparato del banco (en la capa). */
export const BANCO_APARATO = { x: 162, y: 87, w: 9, h: 6 } as const;

/** El aparato del taller bajo un punto de la capa (null: ninguno). */
export function aparatoEnPuente(
  base: string,
  x: number,
  y: number,
  taller: MandoTaller | undefined,
): string | null {
  const { banco, estante } = repartoTaller(taller);
  if (base === MANDO_SHOP_BENCH) {
    const b = BANCO_APARATO;
    return banco && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h ? banco.id : null;
  }
  if (base !== MANDO_SHOP_SHELF) return null;
  const hit = acomodaEstante(estante).find(
    (d) => x >= d.x && x < d.x + d.w && y >= d.y - 1 && y < d.y + d.h + 1,
  );
  return hit?.de.id ?? null;
}

/** Las capas y los muebles del Puente en este cuadro. */
export function capaPuente(e: EntradaPuente): FurnitureInstance[] {
  const { o, t, fuentes } = e;
  const abierto = e.candado !== null;
  const out: FurnitureInstance[] = [
    { type: MANDO_BRIDGE_FLOOR, sprite: fondoFijo(), x: o.x, y: o.y, zY: Z_FONDO },
  ];
  const cable = e.cable;
  if (cable)
    out.push(
      pieza(o, MANDO_BRIDGE_CABLE, 80, 76, 40, 24, Z_CABLE, (c) => drawCable(c, cable.x, cable.y)),
    );
  for (const wx of VENTANAS)
    out.push(
      pieza(o, MANDO_SPACE_WINDOW, wx, 8, 19, 10, Z_MURO, (c) => {
        drawVentana(c, wx);
        drawEstrellas(c, t);
      }),
    );
  out.push(
    pieza(o, MANDO_WALL_SCREEN, WS[0], WS[1], WS[2], 10, Z_MURO, (c) => {
      drawWallScreen(c, WS[0], WS[1], WS[2]);
      drawWallScreenRows(c, WS[0], WS[1], WS[2], t, renglones(fuentes, abierto));
    }),
  );
  CONSOLAS.forEach((k, i) => {
    const { x, y } = CONS[i];
    const d = datoConsola(k.rol, fuentes);
    out.push(
      pieza(o, k.tipo, x, y - 4, 19, 19, o.y + y + 13, (c) => {
        drawConsole(c, x, y);
        pantallaConsola(c, x, y, t, i, d.n ?? 0, d.alerta);
      }),
    );
  });
  out.push(
    pieza(o, MANDO_MAIN_CONSOLE, MAIN.x, MAIN.y - 4, 29, 18, o.y + MAIN.y + 12, (c) => {
      drawMain(c, MAIN.x, MAIN.y);
      pantallaGrande(c, MAIN.x, MAIN.y, t, e.hora, e.avisando, e.candado);
    }),
  );
  const { banco, estante } = repartoTaller(fuentes.taller);
  const E = ESTANTE_CAJA;
  out.push(
    pieza(o, MANDO_SHOP_SHELF, E.x, E.y, E.w, E.h, o.y + 51, (c) => {
      drawEstante(c);
      for (const d of acomodaEstante(estante)) drawDevice(c, d);
    }),
  );
  const B = BANCO_CAJA;
  const forma = banco ? (TALLER_FORMAS[banco.tipo] ?? TALLER_FORMAS.otro) : null;
  out.push(
    pieza(o, MANDO_SHOP_BENCH, B.x, B.y, B.w, B.h, o.y + 100, (c) => {
      drawBanco(c, forma ? { b: forma.b, sc: forma.sc } : null);
      drawLuzBanco(c, t);
    }),
  );
  return out;
}

/** El espacio con estrellas en las losetas vacías del piso (fuera de los cuartos), como afuera del octágono. */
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
            c.p(X, Y, hash(X, Y) > 0.985 ? PUENTE.star : PUENTE.bg);
          }
      }
    espacio = { mapa, sprite: c.sprite() };
  }
  return { type: MANDO_BRIDGE_SPACE, sprite: espacio.sprite, x: 0, y: 0, zY: Z_ESPACIO };
}
