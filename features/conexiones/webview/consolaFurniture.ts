import type { TableroConexiones } from '../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import { conteo } from './connectionsText.js';
import { DIGITOS } from './consolaFuente.js';
import {
  CONNECTIONS_CONSOLE_TYPE,
  CONSOLE_BUTTON_HERE,
  CONSOLE_BUTTON_OTHER,
  CONSOLE_COUNT_RED,
  CONSOLE_COUNT_YELLOW,
  CONSOLE_DIGIT_DIM,
  CONSOLE_HERE,
  CONSOLE_SCREEN,
  CONSOLE_UNSET,
  STATE_COLORS,
  STATE_SHINE,
} from './constants.js';

export const isConnectionsConsole = (type: string | undefined): boolean =>
  (type ?? '').split(':')[0] === CONNECTIONS_CONSOLE_TYPE;

/** What the console shows: red and yellow counts, and the other office's button color. */
export interface ConsolaVista {
  rojo: number;
  amarillo: number;
  otra: string;
}

export function consolaVista(t: TableroConexiones): ConsolaVista {
  const c = conteo(t.piezas);
  return {
    rojo: c.rojo,
    amarillo: c.amarillo,
    otra: t.otraOficina.configurada ? STATE_COLORS[t.otraOficina.estado] : CONSOLE_UNSET,
  };
}

/** Which part of the console a sprite pixel is: one of the two buttons, or the rest (the screen and the desk). */
export function parteDeConsola(x: number, y: number): 'aqui' | 'otra' | 'pantalla' {
  const dentro = ([x0, y0, x1, y1]: readonly number[]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  if (dentro(CONSOLE_BUTTON_HERE)) return 'aqui';
  if (dentro(CONSOLE_BUTTON_OTHER)) return 'otra';
  return 'pantalla';
}

function pintarNumero(
  out: SpriteData,
  [x0, y0]: readonly [number, number],
  n: number,
  color: string,
): void {
  const texto = String(Math.min(99, Math.max(0, n))).padStart(2, '0');
  const tinta = n > 0 ? color : CONSOLE_DIGIT_DIM;
  [...texto].forEach((ch, i) => {
    const filas = DIGITOS[ch];
    const xi = x0 + i * 4;
    for (let dy = 0; dy < 5; dy++) {
      const row = out[y0 + dy];
      if (!row) continue;
      for (let dx = 0; dx < 3; dx++) {
        if (xi + dx >= row.length) continue;
        row[xi + dx] = filas[dy][dx] === '#' ? tinta : CONSOLE_SCREEN;
      }
    }
  });
}

function pintarBoton(out: SpriteData, [x0, y0, x1, y1]: readonly number[], color: string): void {
  const shine = Object.entries(STATE_COLORS).find(([, c]) => c === color)?.[0] as
    keyof typeof STATE_SHINE | undefined;
  for (let y = y0; y <= y1; y++) {
    const row = out[y];
    if (!row) continue;
    for (let x = x0; x <= x1 && x < row.length; x++)
      row[x] = y === y0 && shine ? STATE_SHINE[shine] : color;
  }
}

const cache = new WeakMap<SpriteData, Map<string, SpriteData>>();

/** The console with its counts and buttons painted in. */
export function consolaSprite(sprite: SpriteData, v: ConsolaVista): SpriteData {
  const key = `${v.rojo}|${v.amarillo}|${v.otra}`;
  let byKey = cache.get(sprite);
  if (!byKey) {
    byKey = new Map();
    cache.set(sprite, byKey);
  }
  const hit = byKey.get(key);
  if (hit) return hit;
  const out = sprite.map((row) => row.slice());
  pintarNumero(out, CONSOLE_COUNT_RED, v.rojo, STATE_COLORS.off);
  pintarNumero(out, CONSOLE_COUNT_YELLOW, v.amarillo, STATE_COLORS.warn);
  pintarBoton(out, CONSOLE_BUTTON_HERE, CONSOLE_HERE);
  pintarBoton(out, CONSOLE_BUTTON_OTHER, v.otra);
  byKey.set(key, out);
  return out;
}

/** The HQ's connections console (features/conexiones): how many pieces are red and yellow, and the two offices. */
export function applyConsolaFurniture(
  instances: FurnitureInstance[],
  tablero: TableroConexiones | undefined,
): FurnitureInstance[] {
  if (!tablero || !instances.some((f) => isConnectionsConsole(f.type))) return instances;
  const v = consolaVista(tablero);
  return instances.map((f) =>
    isConnectionsConsole(f.type) ? { ...f, sprite: consolaSprite(f.sprite, v) } : f,
  );
}
