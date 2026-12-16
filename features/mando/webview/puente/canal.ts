import type { MandoCanal } from '../../../../core/src/messages.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import { horaCdmx } from '../canalTexto.js';
import { CANAL_COLOR, DESTELLO, DORMIDO, PUENTE, RODANTE } from '../constants.js';
import { drawFlotante, drawRodante } from '../personajes/ayudantes.js';
import { Lienzo, mix } from '../personajes/lienzo.js';

/**
 * El canal de los ayudantes en el piso: una mesa con los dos en holograma, uno en cada plato. Se prende el que habló al
 * último y su luz corre hacia el otro; abajo, la hora. Al llegar un mensaje parpadea y un sobre cruza la mesa. Nunca
 * lleva texto de los mensajes: solo quién y cuándo.
 */

/** Su lugar en la capa del Puente: el cuarto de abajo, a la derecha de la puerta y a la altura de la consola. */
export const CANAL_CAJA = { x: 100, y: 256, w: 60, h: 48 } as const;

const TILE = 16;

export interface CanalMesa {
  /** Quién habló al último (null: nadie todavía). */
  ultimo: 'a' | 'b' | null;
  /** A qué hora, HH:MM de la Ciudad de México. */
  hora: string | null;
  /** Acaba de llegar un mensaje. */
  avisa: boolean;
}

export function mesaDelCanal(canal: MandoCanal | undefined, avisa: boolean): CanalMesa | null {
  if (!canal) return null;
  const m = canal.mensajes.at(-1);
  return { ultimo: m?.de ?? null, hora: m ? horaCdmx(m.ts) : null, avisa: !!m && avisa };
}

/** Si el plano tiene piso donde va la mesa (uno guardado de antes puede no tener ese cuarto). */
export function hayLugarCanal(mapa: TileType[][], o: { x: number; y: number }): boolean {
  const { x, y, w, h } = CANAL_CAJA;
  const fila = mapa[Math.floor((o.y + y + h - 1) / TILE)];
  for (let px = o.x + x; px < o.x + x + w; px += TILE / 2) {
    const loseta = fila?.[Math.floor(px / TILE)];
    if (loseta === undefined || loseta === TileType.VOID || loseta === TileType.WALL) return false;
  }
  return true;
}

const LUZ = { a: CANAL_COLOR.a.luz, b: CANAL_COLOR.b.luz } as const;
const PLATO = { a: 13, b: 46 } as const;
/** El piso de los platos. */
const SUELO = 35;

/** Los pixeles de un personaje, apagados hacia la sombra (el que no habló al último). */
function apagado(c: Lienzo, x: number, y: number, dib: (c: Lienzo) => void, k: number): void {
  const l = new Lienzo(CANAL_CAJA.w, CANAL_CAJA.h);
  dib(l);
  l.px.forEach((fila, j) =>
    fila.forEach((col, i) => {
      if (col) c.p(x + i, y + j, k ? mix(col, DORMIDO, k) : col);
    }),
  );
}

/** (x, y): la esquina de su caja. */
export function drawCanal(c: Lienzo, x: number, y: number, t: number, m: CanalMesa): void {
  const p = PUENTE;
  const { w, h } = CANAL_CAJA;
  const prende = m.avisa && ((t >> 2) & 1) === 0;

  // El cristal oscuro de atrás: su orilla toma el color del que habló, y su lado queda un poco más claro
  const orilla = m.ultimo ? (prende ? DESTELLO : mix(LUZ[m.ultimo], p.conFront, 0.35)) : p.metalD;
  c.r(x + 1, y + 3, w - 2, SUELO - 4, p.metalD);
  c.r(x + 2, y + 3, w - 4, 1, orilla);
  c.r(x + 2, y + 4, w - 4, SUELO - 5, RODANTE.K);
  if (m.ultimo)
    for (let j = 4; j < SUELO - 1; j++)
      for (let i = -11; i <= 11; i++)
        if ((i + j) % 2 === 0)
          c.p(x + PLATO[m.ultimo] + i, y + j, mix(LUZ[m.ultimo], RODANTE.K, 0.8));
  // El foco de arriba
  c.r(x + w / 2 - 2, y + 1, 4, 2, p.metalD);
  c.r(x + w / 2 - 1, y + 1, 2, 1, prende ? DESTELLO : m.ultimo ? LUZ[m.ultimo] : p.dim);

  // La mesa: cubierta, frente y patas
  c.r(x + 1, y + h - 1, w - 2, 1, p.shadow);
  c.r(x, y + SUELO - 2, w, 5, p.conTop);
  c.r(x, y + SUELO - 2, w, 1, p.conEdge);
  c.r(x, y + SUELO + 3, w, 8, p.conFront);
  c.r(x, y + SUELO + 3, w, 1, p.metalD);
  c.r(x + 2, y + SUELO + 11, 4, 1, p.metalD);
  c.r(x + w - 6, y + SUELO + 11, 4, 1, p.metalD);

  // Los dos platos, y la luz que sube del que habló al último
  for (const id of ['a', 'b'] as const) {
    const cx = x + PLATO[id];
    const vivo = m.ultimo === id;
    const luz = LUZ[id];
    c.r(cx - 8, y + SUELO - 1, 17, 3, p.metalD);
    c.r(cx - 7, y + SUELO, 15, 1, vivo ? (prende ? DESTELLO : luz) : mix(luz, p.conTop, 0.75));
    if (vivo)
      for (let j = 0; j < 24; j++)
        for (const lado of [-9, 9])
          if ((j + 400 - (t >> 1)) % 4 === 0)
            c.p(cx + lado, y + SUELO - 3 - j, mix(luz, RODANTE.K, j / 30));
    // Su foco en el frente de la mesa
    c.r(cx - 1, y + SUELO + 6, 3, 2, vivo ? (prende ? DESTELLO : luz) : p.dim);
    if (id === 'b') c.p(cx + 2, y + SUELO + 6, vivo ? p.on2 : mix(p.on2, p.conFront, 0.7));
  }

  // El hilo entre los dos: la luz va del que habló al otro; con un mensaje nuevo, un sobre
  const x0 = x + PLATO.a + 10;
  const x1 = x + PLATO.b - 10;
  const yh = y + 24;
  for (let i = x0; i <= x1; i += 3) c.p(i, yh, p.dim);
  if (m.ultimo) {
    const largo = x1 - x0;
    const va = (d: number) => (m.ultimo === 'a' ? x0 + d : x1 - d);
    if (m.avisa) sobre(c, va((t >> 1) % (largo + 1)), yh, prende);
    else c.r(va(Math.floor(t / 3) % (largo + 1)), yh, 1, 1, LUZ[m.ultimo]);
  }

  // Ellos
  const tenue = (id: 'a' | 'b') => (m.ultimo === id ? 0 : 0.35);
  apagado(
    c,
    x,
    y,
    (l) =>
      drawFlotante(l, PLATO.a, SUELO - 1, {
        t,
        alert: m.avisa && m.ultimo === 'a',
        orbit: m.ultimo === 'a' ? 2 : 0,
        sleep: !m.ultimo,
      }),
    tenue('a'),
  );
  apagado(
    c,
    x,
    y,
    (l) =>
      drawRodante(l, PLATO.b, SUELO - 1, {
        t,
        screen: !m.ultimo ? 'sleep' : m.ultimo === 'b' ? 'talk' : 'eyes',
        look: m.ultimo === 'a' ? [-1, 0] : [0, 0],
        flash: m.avisa && m.ultimo === 'b',
        blink: m.ultimo === 'b',
      }),
    tenue('b'),
  );

  // La hora del último, en la pantallita del frente
  const px = x + 18;
  const py = y + SUELO + 3;
  c.r(px, py, 23, 8, prende && m.ultimo ? LUZ[m.ultimo] : p.metalD);
  c.r(px + 1, py + 1, 21, 6, RODANTE.K);
  c.txt(m.hora ?? '--:--', px + 2, py + 1, m.ultimo ? LUZ[m.ultimo] : p.dim);
}

/** Un sobre de 7 x 5 con su solapa, centrado en (x, y). */
function sobre(c: Lienzo, x: number, y: number, prende: boolean): void {
  const papel = prende ? DESTELLO : PUENTE.metalL;
  c.r(x - 3, y - 2, 7, 5, papel);
  for (const d of [-2, 2]) c.p(x + d, y - 1, PUENTE.conFront);
  for (const d of [-1, 1]) c.p(x + d, y, PUENTE.conFront);
  c.p(x, y + 1, PUENTE.on2);
}
