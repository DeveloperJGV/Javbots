import type { FarmaciaCuarto, FarmaciaStatus } from '../../../core/src/messages.js';
import { getCatalogEntry } from '../../../webview-ui/src/office/layout/furnitureCatalog.js';
import type { FurnitureInstance, SpriteData } from '../../../webview-ui/src/office/types.js';
import {
  COLOR_AMBAR,
  COLOR_AZUL,
  COLOR_BLANCO_SOMBRA,
  COLOR_GRIS,
  COLOR_ROJO,
  ESTANTES_EN_ORDEN,
  FARMACIA_ANAQUEL_LLENO,
  FARMACIA_ANAQUEL_MEDIO,
  FARMACIA_ANAQUEL_VACIO,
  FARMACIA_ANAQUELES,
  FARMACIA_CRUZ_GRANDE_OFF,
  FARMACIA_CRUZ_GRANDE_ON,
  FARMACIA_CRUZ_OFF,
  FARMACIA_CRUZ_ON,
  FARMACIA_FRASCO,
  FARMACIA_FRASCO_ALERTA,
  FARMACIA_LISTA,
  FARMACIA_PASTILLERO,
  FARMACIA_PLATO,
  FRASCO_PARPADEO_SEC,
  LETRERO_BORDE,
  LETRERO_FONDO,
  LETRERO_GLIFOS,
  LETRERO_LETRA,
  LETRERO_TEXTO,
  LETRERO_TIPO,
  LISTA_MARCAS,
  PASTILLERO_CAJAS,
  PASTILLERO_PARPADEO_SEC,
  PLATO_PASTILLAS,
} from './constants.js';

const baseType = (type: string | undefined) => (type ?? '').split(':')[0];
type Rect = { x: number; y: number; w: number; h: number };

const ANAQUEL_DE = {
  lleno: FARMACIA_ANAQUEL_LLENO,
  medio: FARMACIA_ANAQUEL_MEDIO,
  vacio: FARMACIA_ANAQUEL_VACIO,
};

/** A copy of a sprite with some rectangles painted (cached per sprite and key: only the current one is kept). */
const pintadas = new WeakMap<SpriteData, { key: string; out: SpriteData }>();
function pintar(
  sprite: SpriteData,
  key: string,
  rects: readonly (Rect & { color: string })[],
): SpriteData {
  const hit = pintadas.get(sprite);
  if (hit?.key === key) return hit.out;
  const out = sprite.map((row) => row.slice());
  for (const r of rects)
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) if (out[y]?.[x] !== undefined) out[y][x] = r.color;
  pintadas.set(sprite, { key, out });
  return out;
}

/** The colors of the pill box's 7 days: done blue, missed red, nothing grey; today amber (blinking while late). */
export function coloresPastillero(
  semana: FarmaciaCuarto['semana'],
  tarde: boolean,
  timeSec: number,
): string[] {
  return semana.map((d, i) => {
    if (d === 'completo') return COLOR_AZUL;
    if (d === 'incompleto') return COLOR_ROJO;
    if (d === 'hoy' || i === semana.length - 1) {
      if (d === 'nada') return COLOR_BLANCO_SOMBRA;
      return tarde && Math.floor(timeSec / PASTILLERO_PARPADEO_SEC) % 2 === 0
        ? COLOR_ROJO
        : COLOR_AMBAR;
    }
    return COLOR_BLANCO_SOMBRA;
  });
}

function cambiarA(f: FurnitureInstance, tipo: string): FurnitureInstance {
  if (baseType(f.type) === tipo) return f;
  const sprite = getCatalogEntry(tipo)?.sprite;
  return sprite ? { ...f, sprite, type: tipo } : f;
}

let letrero: SpriteData | null = null;
/** «SIN CONECTAR» on a dark plate with a blue rim. */
function letreroSprite(): SpriteData {
  if (letrero) return letrero;
  const w = LETRERO_TEXTO.length * 4 + 5;
  const h = 11;
  const out: SpriteData = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? LETRERO_BORDE : LETRERO_FONDO,
    ),
  );
  [...LETRERO_TEXTO].forEach((letra, i) =>
    LETRERO_GLIFOS[letra]?.forEach((fila, y) =>
      [...fila].forEach((p, x) => {
        if (p === 'X') out[3 + y][3 + i * 4 + x] = LETRERO_LETRA;
      }),
    ),
  );
  letrero = out;
  return out;
}

/** The sign, centered across the shelves and in front of them. */
function letreroSobre(anaqueles: readonly FurnitureInstance[]): FurnitureInstance {
  const sprite = letreroSprite();
  const izq = Math.min(...anaqueles.map((f) => f.x));
  const der = Math.max(...anaqueles.map((f) => f.x + (f.sprite[0]?.length ?? 0)));
  const arriba = Math.min(...anaqueles.map((f) => f.y));
  const alto = Math.max(...anaqueles.map((f) => f.sprite.length));
  return {
    type: LETRERO_TIPO,
    sprite,
    x: Math.round((izq + der - sprite[0].length) / 2),
    y: arriba + Math.round((alto - sprite.length) / 2),
    zY: Math.max(...anaqueles.map((f) => f.zY)) + 0.1,
  };
}

/**
 * The pharmacy room follows the cabinet: each shelf (the owner's, the pets', the house's, left to right) shows how
 * full it is, the jar blinks red while something expires, the big cross lights up while the cabinet is read, the
 * shopping list gets a red mark per thing to buy, the pill box shows the week, and the pet's bowl has pills while a
 * pet's intake is pending. With no cabinet to read (not connected, or it failed), the shelves are empty under a «sin
 * conectar» sign. Without a status (a page without the office token), everything looks as drawn.
 */
export function applyFarmaciaFurniture(
  instances: FurnitureInstance[],
  status: FarmaciaStatus | undefined,
  timeSec: number,
): FurnitureInstance[] {
  if (!status) return instances;
  const conectada = status.estado === 'ok';
  const sinDatos = status.estado !== 'ok' && status.estado !== 'cargando';
  const c = status.cuarto;
  // Shelves left to right (ties by row): which one is whose
  const anaqueles = instances
    .filter((f) => FARMACIA_ANAQUELES.includes(baseType(f.type)))
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const rol = new Map(
    anaqueles.map((f, i) => [f, ESTANTES_EN_ORDEN[i % ESTANTES_EN_ORDEN.length]]),
  );

  const sala = instances.map((f) => {
    const type = baseType(f.type);
    const estante = rol.get(f);
    if (estante) {
      if (sinDatos) return cambiarA(f, FARMACIA_ANAQUEL_VACIO);
      return conectada ? cambiarA(f, ANAQUEL_DE[c.anaqueles[estante]]) : f;
    }
    if (type === FARMACIA_FRASCO || type === FARMACIA_FRASCO_ALERTA) {
      const roja = conectada && c.alerta && Math.floor(timeSec / FRASCO_PARPADEO_SEC) % 2 === 0;
      return cambiarA(f, roja ? FARMACIA_FRASCO_ALERTA : FARMACIA_FRASCO);
    }
    if (type === FARMACIA_CRUZ_GRANDE_ON || type === FARMACIA_CRUZ_GRANDE_OFF)
      return cambiarA(f, conectada ? FARMACIA_CRUZ_GRANDE_ON : FARMACIA_CRUZ_GRANDE_OFF);
    if (type === FARMACIA_CRUZ_ON || type === FARMACIA_CRUZ_OFF)
      return cambiarA(f, conectada ? FARMACIA_CRUZ_ON : FARMACIA_CRUZ_OFF);
    if (type === FARMACIA_LISTA) {
      const n = conectada ? Math.min(LISTA_MARCAS.length, c.porComprar) : 0;
      const sprite = pintar(
        f.sprite,
        `lista:${n}`,
        LISTA_MARCAS.map((r, i) => ({ ...r, color: i < n ? COLOR_ROJO : COLOR_GRIS })),
      );
      return { ...f, sprite };
    }
    if (type === FARMACIA_PASTILLERO) {
      const colores = conectada
        ? coloresPastillero(c.semana, c.tomaPendiente, timeSec)
        : PASTILLERO_CAJAS.map(() => COLOR_BLANCO_SOMBRA);
      const sprite = pintar(
        f.sprite,
        `pastillero:${colores.join()}`,
        PASTILLERO_CAJAS.map((r, i) => ({ ...r, color: colores[i] })),
      );
      return { ...f, sprite };
    }
    if (type === FARMACIA_PLATO) {
      const con = conectada && c.mascotaPendiente;
      const sprite = pintar(
        f.sprite,
        `plato:${con}`,
        PLATO_PASTILLAS.map((p) => ({ ...p, color: con ? p.color : '' })),
      );
      return { ...f, sprite };
    }
    return f;
  });
  return sinDatos && anaqueles.length ? [...sala, letreroSobre(anaqueles)] : sala;
}
