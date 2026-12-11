import {
  AVISO_CLARO,
  CONTENTO,
  DESTELLO,
  DORMIDO,
  FLOTANTE_CABEZA,
  FLOTANTE_CUADRO,
  FLOTANTE_CUADRO_PECHO,
  FLOTANTE_CUADRO_SOMBRA,
  FLOTANTE_CUERPO,
  JAVBIT,
  JAVBOT,
  PUENTE,
  RODANTE,
  RODANTE_ANTENA_APAGADA,
  RODANTE_BLOQUES,
  RODANTE_BOCA,
  RODANTE_PUERTA,
  RODANTE_RUEDA_GIRA,
  RODANTE_VIDRIO,
  ZETA,
} from '../constants.js';
import { Lienzo, mix } from './lienzo.js';

/**
 * Los dos ayudantes del HQ, uno por máquina: el alto que flota (cabeza = un pixel grande; sus Javbots son cuadritos
 * en órbita) y el bajito con ruedas (cabeza de monitor, antena, lupa; sus Javbots salen de su pecho). Javbit es la
 * chispa de un pixel que gira alrededor de su Javbot.
 */

/* ============================ el alto que flota ============================ */

/** Su cuerpo (7 de ancho): W claro, w sombra, c luz. */
export const PXL: readonly string[] = [
  '..www..',
  '.wWWWc.',
  'wWWWWWc',
  'wWWWWWc',
  'wWWWWWc',
  '.wWWWc.',
  '.wWWWc.',
  '..wWc..',
  '..wc...',
  '...c...',
];

export interface FlotanteOpts {
  t: number;
  mood?: 'calm' | 'wait';
  /** La cabeza respira (cambia de tono despacio). */
  breathe?: boolean;
  /** Parpadea con un «!» encima. */
  alert?: boolean;
  /** Cuadritos (Javbots) en órbita. */
  orbit?: number;
  /** Cuadritos que descansan en su pecho (hasta 4). */
  docked?: number;
  /** Ladea la cabeza (-1, 0, 1). */
  tilt?: number;
  /** Baja hacia el piso (0..4). */
  dip?: number;
  /** Sin flotar arriba y abajo. */
  still?: boolean;
  /** Rayo de la cabeza a un punto. */
  beam?: readonly [number, number] | null;
  /** Solo la cabeza (de noche). */
  headOnly?: boolean;
  /** Un cuadrito que regresa (0..1). */
  ret?: number | null;
  /** Qué cuadritos en órbita llevan su chispa (Javbit). Sin esto, solo el primero, como en la maqueta. */
  chispas?: readonly boolean[];
  /** Contento: destellos que brincan alrededor de la cabeza. */
  happy?: boolean;
  /** Dormido: la cabeza apagada y unas «z» que suben. */
  sleep?: boolean;
  /** Se desliza hacia ese lado (-1, 1): sube y baja más y deja una estela detrás de la punta. */
  glide?: -1 | 1;
}

/** (x, y): el punto del piso bajo él. Devuelve dónde quedó la cabeza. */
export function drawFlotante(
  c: Lienzo,
  x: number,
  y: number,
  o: FlotanteOpts,
): { hx: number; top: number } {
  const t = o.t;
  const bob = o.still
    ? 0
    : o.glide
      ? Math.round(Math.sin(t / 4) * 1.6)
      : Math.round(Math.sin(t / 7) * 1);
  const fl = 4 - (o.dip || 0) + bob;
  const top = y - fl - 16;
  const L = x - 3;
  if (!o.headOnly) {
    // Sombra: no toca el piso
    const sw = fl > 4 ? 3 : 5;
    c.r(x - (sw >> 1), y, sw, 1, PUENTE.shadow);
  }
  if (o.glide && !o.headOnly) {
    // La estela: dos chispas que se quedan atrás de la punta, una más tenue
    const py = top + 6 + PXL.length - 1;
    c.p(x - o.glide * 3, py - ((t >> 1) & 1), mix(FLOTANTE_CUERPO.c, PUENTE.shadow, 0.35));
    c.p(x - o.glide * 5, py + 1 - ((t >> 2) & 1), mix(FLOTANTE_CUERPO.c, PUENTE.shadow, 0.7));
  }
  // Cuadritos (Javbots) en órbita: los de atrás primero
  const n = o.orbit || 0;
  const orb: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = t / 9 + i * ((Math.PI * 2) / n);
    orb.push([
      Math.round(x + Math.cos(a) * 7) - 1,
      Math.round(top + 11 + Math.sin(a) * 2.5) - 1,
      Math.sin(a),
      i,
    ]);
  }
  if (o.ret != null) {
    const k = o.ret;
    orb.push([Math.round(x + 8 * (1 - k) - 1), Math.round(top + 7 + 3 * k), k > 0.5 ? 1 : -1, 9]);
  }
  const conChispa = (i: number) => (o.chispas ? !!o.chispas[i] : i === 0);
  const sq = (q: [number, number, number, number]) => {
    c.r(q[0], q[1], 2, 2, FLOTANTE_CUADRO);
    c.p(q[0] + 1, q[1] + 1, FLOTANTE_CUADRO_SOMBRA);
    if (q[3] !== 9 && conChispa(q[3])) {
      const b = t / 3;
      c.p(
        q[0] + Math.round(Math.cos(b) * 2.5),
        q[1] + Math.round(Math.sin(b) * 2.5),
        (t >> 1) & 1 ? JAVBIT[0] : JAVBIT[1],
      );
    }
  };
  if (!o.headOnly) {
    for (const q of orb) if (q[2] < 0) sq(q);
    for (let r = 0; r < PXL.length; r++)
      for (let i = 0; i < 7; i++) {
        const ch = PXL[r][i];
        if (ch !== '.') c.p(L + i, top + 6 + r, FLOTANTE_CUERPO[ch]);
      }
    const dk = [
      [2, 9],
      [4, 9],
      [2, 11],
      [4, 11],
    ];
    for (let i = 0; i < Math.min(4, o.docked || 0); i++)
      c.r(L + dk[i][0], top + 6 + dk[i][1] - 1, 1, 1, FLOTANTE_CUADRO_PECHO);
  }
  // La cabeza: un pixel grande
  const hc = FLOTANTE_CABEZA[o.mood || 'calm'];
  let base: string = hc[0];
  if (o.breathe) base = mix(hc[0], hc[2], ((Math.sin(t / 9) + 1) / 2) * 0.7);
  if (o.alert && (t >> 1) & 1) base = mix(hc[0], DESTELLO, 0.35);
  if (o.sleep) base = mix(hc[0], DORMIDO, 0.65);
  const hx = L + 1 + (o.tilt || 0);
  c.r(hx, top, 5, 5, base);
  const sombra = o.sleep ? mix(hc[2], DORMIDO, 0.65) : hc[2];
  const brillo = o.sleep ? mix(hc[1], DORMIDO, 0.65) : hc[1];
  c.r(hx, top + 4, 5, 1, sombra);
  c.r(hx + 4, top, 1, 5, sombra);
  c.p(hx, top, brillo);
  c.p(hx + 1, top, brillo);
  c.p(hx, top + 1, brillo);
  if (o.happy) destellos(c, hx + 2, top + 2, t);
  if (o.sleep) zetas(c, hx + 6, top - 1, t);
  if (o.alert) c.txt('!', hx + 1, top - 7, (t >> 1) & 1 ? PUENTE.on2 : AVISO_CLARO);
  if (!o.headOnly) for (const q of orb) if (q[2] >= 0) sq(q);
  if (o.beam && !o.headOnly) {
    const [bx, by] = o.beam;
    c.line(hx + 2, top + 2, bx, by, base, 3, t % 3);
    c.p(bx, by, DESTELLO);
  }
  return { hx, top };
}

/* ============================ el bajito con ruedas ============================ */

/** Su cuerpo (13 de ancho): antena, pantalla, cuerpo y ruedas. */
export const PIXS: readonly string[] = [
  '..........M..',
  '.........a...',
  '........a....',
  '..EEEEEEEEE..',
  '..BKKKKKKKB..',
  '..BKKKKKKKB..',
  '..BKKKKKKKB..',
  '..BKKKKKKKB..',
  '..bbbbbbbbb..',
  '.....bbb.....',
  'EEEEEEEEEEEEE',
  'tBBBBBlBBBBBt',
  'tBBBBBBBBBBrt',
  'tBBBBBBBBBrBt',
  'tbbbbbbbbbbbt',
  '.kk.......kk.',
];

export interface RodanteOpts {
  t: number;
  /** La pantalla: ojos, bloques (cuando espera), hablando, contento (ojos de arco) o dormido (ojos cerrados). */
  screen?: 'eyes' | 'blocks' | 'talk' | 'happy' | 'sleep';
  look?: readonly [number, number];
  /** Brazo de la lupa (0..6). */
  lupa?: number;
  dir?: 1 | -1;
  /** La antena destella. */
  flash?: boolean;
  /** La antena parpadea. */
  blink?: boolean;
  /** Solo las luces (de noche). */
  lightsOnly?: boolean;
  /** La puerta del pecho abierta (sale un Javbot). */
  door?: boolean;
  moving?: boolean;
}

/** (x, y): el centro de abajo. */
export function drawRodante(c: Lienzo, x: number, y: number, o: RodanteOpts): void {
  const t = o.t;
  const L = x - 6;
  const top = y - 16;
  const roll = o.moving ? (t >> 1) & 1 : 0;
  if (!o.lightsOnly) {
    c.r(L + 1, y, 11, 1, PUENTE.shadow);
    for (let r = 0; r < PIXS.length; r++)
      for (let i = 0; i < 13; i++) {
        const ch = PIXS[r][i];
        if (ch === '.' || ch === 'M') continue;
        let col = RODANTE[ch];
        if (ch === 'k' && roll && (i === 1 || i === 10)) col = RODANTE_RUEDA_GIRA;
        c.p(L + i, top + r, col);
      }
    if (o.door) c.r(L + 5, top + 11, 3, 3, RODANTE_PUERTA);
  }
  // Antena: punta magenta
  let tip = RODANTE.M;
  if (o.screen === 'sleep') tip = RODANTE_ANTENA_APAGADA;
  if (o.flash) tip = (t >> 1) & 1 ? DESTELLO : AVISO_CLARO;
  if (o.blink && (t >> 2) & 1) tip = RODANTE_ANTENA_APAGADA;
  c.p(L + 10, top, tip);
  if (o.flash) {
    c.p(L + 9, top, AVISO_CLARO);
    c.p(L + 11, top, AVISO_CLARO);
    c.p(L + 10, top - 1, AVISO_CLARO);
  }
  // Pantalla 7x4 en (L+3, top+4)
  const sx = L + 3;
  const sy = top + 4;
  c.r(sx, sy, 7, 4, RODANTE.K);
  if (o.screen === 'blocks') {
    const cyc = (t >> 2) % 12;
    const col = (t >> 6) % 5;
    c.r(sx, sy + 3, 7, 1, RODANTE_BLOQUES[0]);
    c.p(sx + ((t >> 6) % 7), sy + 3, RODANTE.K);
    c.r(sx + 1, sy + 2, 2, 1, RODANTE_BLOQUES[1]);
    if (cyc < 4) c.r(sx + 1 + col, sy + Math.min(2, cyc >> 1), 2, 1, RODANTE_BLOQUES[2]);
    else c.p(sx + 6, sy, (t >> 3) & 1 ? RODANTE.E : RODANTE.K);
  } else if (o.screen === 'happy') {
    // Ojos de arco (^ ^) y una sonrisa
    for (const ex of [sx + 1, sx + 4]) {
      c.p(ex, sy + 1, RODANTE.E);
      c.p(ex + 1, sy, RODANTE.E);
      c.p(ex + 2, sy + 1, RODANTE.E);
    }
    c.r(sx + 2, sy + 3, 3, 1, RODANTE_BOCA);
    c.p(sx + 1, sy + 2, RODANTE_BOCA);
    c.p(sx + 5, sy + 2, RODANTE_BOCA);
  } else if (o.screen === 'sleep') {
    // Ojos cerrados, en la luz más baja
    const ojo = mix(RODANTE.E, RODANTE.K, 0.55);
    c.r(sx + 1, sy + 2, 2, 1, ojo);
    c.r(sx + 4, sy + 2, 2, 1, ojo);
  } else {
    const [dx, dy] = o.look || [0, 0];
    const ey = sy + 1 + (dy || 0);
    const blink = t % 40 < 2;
    if (!blink) {
      c.r(sx + 2 + dx, ey, 1, 2 - (dy < 0 ? 1 : 0), RODANTE.E);
      c.r(sx + 4 + dx, ey, 1, 2 - (dy < 0 ? 1 : 0), RODANTE.E);
    } else {
      c.p(sx + 2 + dx, ey + 1, RODANTE.E);
      c.p(sx + 4 + dx, ey + 1, RODANTE.E);
    }
    if (o.screen === 'talk' && (t >> 1) & 1) c.r(sx + 3 + dx, sy + 3, 2, 1, RODANTE_BOCA);
  }
  if (o.screen === 'happy') destellos(c, x, top - 2, t);
  if (o.screen === 'sleep') zetas(c, L + 12, top + 1, t);
  if (o.lightsOnly) return;
  // Lupa: el brazo telescópico sale del costado
  const lupa = o.lupa ?? 0;
  if (lupa > 0) {
    const d = o.dir || 1;
    const ax = d > 0 ? L + 12 : L;
    const ay = top + 12;
    for (let i = 1; i <= lupa; i++) c.p(ax + d * i, ay, i === lupa ? PUENTE.metalL : PUENTE.metal);
    if (lupa >= 5) {
      const mx = ax + d * (lupa + 2);
      const my = ay - 2;
      c.r(mx - 1, my - 2, 3, 1, PUENTE.metalL);
      c.r(mx - 1, my + 2, 3, 1, PUENTE.metalL);
      c.r(mx - 2, my - 1, 1, 3, PUENTE.metalL);
      c.r(mx + 2, my - 1, 1, 3, PUENTE.metalL);
      c.r(mx - 1, my - 1, 3, 3, RODANTE_VIDRIO);
      c.p(mx - 1, my - 1, DESTELLO);
      c.p(ax + d * (lupa + 1), ay - 1, PUENTE.metalL);
    }
  }
}

/* ============================ contento y dormido ============================ */

/** Contento: cuatro destellos que se prenden por turnos alrededor de (cx, cy). */
function destellos(c: Lienzo, cx: number, cy: number, t: number): void {
  const puntos: ReadonlyArray<readonly [number, number]> = [
    [-6, -3],
    [6, -4],
    [-5, 3],
    [7, 2],
  ];
  puntos.forEach(([dx, dy], i) => {
    const fase = ((t >> 2) + i * 2) % 8;
    if (fase > 2) return;
    const col = fase === 1 ? DESTELLO : CONTENTO;
    c.p(cx + dx, cy + dy, col);
    if (fase === 1) {
      c.p(cx + dx - 1, cy + dy, CONTENTO);
      c.p(cx + dx + 1, cy + dy, CONTENTO);
      c.p(cx + dx, cy + dy - 1, CONTENTO);
      c.p(cx + dx, cy + dy + 1, CONTENTO);
    }
  });
}

/** Dormido: dos «z» que suben desde (x, y) y se desvanecen. Quietas, si el cuadro no avanza. */
function zetas(c: Lienzo, x: number, y: number, t: number): void {
  for (let i = 0; i < 2; i++) {
    const k = (((t / 24 + i / 2) % 1) + 1) % 1;
    c.txt('z', x + Math.round(k * 4), y - Math.round(k * 8), mix(ZETA, DORMIDO, k * 0.7));
  }
}

/* ============================ Javbot y Javbit ============================ */

/** Javbot: el robotito (3 x 6) parado en (x, y). Con `chispa`, su Javbit le gira alrededor. */
export function drawJavbot(
  c: Lienzo,
  x: number,
  y: number,
  t: number,
  walk: boolean,
  chispa = true,
): void {
  const f = walk ? (t >> 1) & 1 : 0;
  c.p(x, y - 5, JAVBOT.antena);
  c.r(x - 1, y - 4, 3, 2, JAVBOT.cuerpo);
  c.p(x, y - 3, JAVBOT.ojo);
  c.r(x - 1, y - 2, 3, 1, JAVBOT.cuerpo);
  c.p(x - 1, y - 1, f ? JAVBOT.pie : JAVBOT.cuerpo);
  c.p(x + 1, y - 1, f ? JAVBOT.cuerpo : JAVBOT.pie);
  if (chispa) drawJavbit(c, x, y - 3, t);
}

/** Javbit: la chispa de un pixel que gira alrededor del punto (cx, cy). */
export function drawJavbit(c: Lienzo, cx: number, cy: number, t: number): void {
  const a = t / 2.5;
  c.p(
    cx + Math.round(Math.cos(a) * 3),
    cy + Math.round(Math.sin(a) * 2),
    (t >> 1) & 1 ? JAVBIT[0] : JAVBIT[1],
  );
}
