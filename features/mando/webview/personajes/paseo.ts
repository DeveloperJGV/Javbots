import { findPath, isWalkable } from '../../../../webview-ui/src/office/layout/tileMap.js';
import type { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  AYUDANTES_PISO_AZOTEA,
  AYUDANTES_PISO_HQ,
  AYUDANTES_TURNO_AZOTEA,
  PASEO_ALCANCE,
  PASEO_DESVANECER_SEC,
  PASEO_EN_CASA_SEC,
  PASEO_PARADAS,
  PASEO_PAUSA_SEC,
  PASEO_PRISA,
  PASEO_SALIDA_MAX_SEC,
  PASEO_VELOCIDAD,
} from '../constants.js';
import type { HelperEstado, HelperId } from './estados.js';

/**
 * Los ayudantes pasean libres por su piso. Cada uno tiene su consola del HQ como casa: sale a dar unas vueltas, vuelve
 * a ratos y, si tiene algo que avisar, corre a ella de inmediato. A ratos sube a la azotea (`pisoDe`): un solo piso a
 * la vez, decidido por el reloj, así dos páginas abiertas en pisos distintos nunca lo ven doble.
 */

const TILE = 16;
const IDS: readonly HelperId[] = ['a', 'b'];

export interface Losa {
  col: number;
  row: number;
}

export interface Punto {
  x: number;
  y: number;
}

/**
 * En qué piso anda cada ayudante: en el HQ si tiene algo que avisar; si no, en la azotea durante su turno de cada hora
 * (`AYUDANTES_TURNO_AZOTEA`), y en el HQ el resto. Sin azotea en el edificio, siempre en el HQ.
 */
export function pisoDe(
  id: HelperId,
  estado: HelperEstado,
  ahora: Date,
  hayAzotea: boolean,
): string {
  if (!hayAzotea || estado === 'avisando') return AYUDANTES_PISO_HQ;
  const [desde, hasta] = AYUDANTES_TURNO_AZOTEA[id];
  const m = ahora.getMinutes() + ahora.getSeconds() / 60;
  return m >= desde && m < hasta ? AYUDANTES_PISO_AZOTEA : AYUDANTES_PISO_HQ;
}

/** Lo que el paseo necesita del piso que se ve. */
export interface MundoPaseo {
  /** El piso que muestra la página. */
  piso: string;
  mapa: TileType[][];
  /** Losetas ocupadas por muebles (más las consolas pintadas del Puente). */
  bloqueadas: Set<string>;
  /** La puerta del elevador (por donde llegan y se van), o null. */
  puerta: Losa | null;
  /** Dónde se para cada uno en su consola (sus pies, en pixeles); solo en el HQ. */
  casa: Record<HelperId, Punto> | null;
  hayAzotea: boolean;
  ahora: Date;
}

/** Cómo dibujar a un ayudante en este cuadro (null: no está en este piso). */
export interface PoseAyudante {
  /** Sus pies, en pixeles del mundo. */
  x: number;
  y: number;
  moviendo: boolean;
  /** Hacia dónde mira al andar. */
  dir: 1 | -1;
  /** Corre (a avisar o al elevador). */
  prisa: boolean;
  /** 1 = se ve entero; menos, a medio aparecer o desaparecer. */
  visible: number;
  /** Parado en su consola. */
  enCasa: boolean;
}

type Fase =
  /** En su consola. */
  | 'casa'
  /** Parado en una vuelta. */
  | 'pausa'
  /** Caminando (a una parada, a su consola o al elevador). */
  | 'anda'
  /** Apareciendo en la puerta del elevador. */
  | 'entra'
  /** Desapareciendo (en la puerta, o donde se quedó). */
  | 'sale'
  /** En otro piso. */
  | 'fuera';

interface Andante {
  id: HelperId;
  fase: Fase;
  x: number;
  y: number;
  ruta: Punto[];
  /** A dónde va la caminata: una parada, su casa o el elevador. */
  meta: 'parada' | 'casa' | 'elevador';
  timer: number;
  paradas: number;
  prisa: boolean;
  dir: 1 | -1;
  visible: number;
}

const centro = (t: Losa): Punto => ({ x: t.col * TILE + TILE / 2, y: t.row * TILE + TILE - 3 });
const losaDe = (p: Punto): Losa => ({ col: Math.floor(p.x / TILE), row: Math.floor(p.y / TILE) });
const entre = (r: () => number, [a, b]: readonly [number, number]) => a + r() * (b - a);

/** La loseta libre más cercana a `t` (anillo por anillo), o null. */
export function libreCerca(
  t: Losa,
  mapa: TileType[][],
  bloqueadas: Set<string>,
  radio = 4,
): Losa | null {
  for (let r = 0; r <= radio; r++)
    for (let dr = -r; dr <= r; dr++)
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== r) continue;
        if (isWalkable(t.col + dc, t.row + dr, mapa, bloqueadas))
          return { col: t.col + dc, row: t.row + dr };
      }
  return null;
}

/** Losetas libres a las que se llega caminando desde `desde`, a lo más PASEO_ALCANCE pasos (incluye `desde`). */
function alcanzables(desde: Losa, mundo: MundoPaseo): Losa[] {
  const vistas = new Set([`${desde.col},${desde.row}`]);
  const out: Losa[] = [desde];
  let borde = [desde];
  for (let paso = 0; paso < PASEO_ALCANCE && borde.length; paso++) {
    const sig: Losa[] = [];
    for (const t of borde)
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = { col: t.col + dc, row: t.row + dr };
        const k = `${n.col},${n.row}`;
        if (vistas.has(k) || !isWalkable(n.col, n.row, mundo.mapa, mundo.bloqueadas)) continue;
        vistas.add(k);
        out.push(n);
        sig.push(n);
      }
    borde = sig;
  }
  return out;
}

export class PaseoAyudantes {
  private andantes: Record<HelperId, Andante> | null = null;
  private mapa: TileType[][] | null = null;
  private piso = '';

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  /** Avanza `dt` segundos y dice cómo va cada uno. Un piso nuevo (otro mapa) los acomoda de nuevo, sin paseo. */
  update(
    dt: number,
    mundo: MundoPaseo,
    estados: Record<HelperId, HelperEstado>,
  ): Record<HelperId, PoseAyudante | null> {
    if (!this.andantes || mundo.mapa !== this.mapa || mundo.piso !== this.piso) {
      this.mapa = mundo.mapa;
      this.piso = mundo.piso;
      this.andantes = {
        a: this.acomodar('a', mundo, estados.a),
        b: this.acomodar('b', mundo, estados.b),
      };
    }
    const out = { a: null, b: null } as Record<HelperId, PoseAyudante | null>;
    for (const id of IDS) {
      const w = this.andantes[id];
      this.paso(w, Math.min(dt, 0.25), mundo, estados[id]);
      out[id] =
        w.fase === 'fuera'
          ? null
          : {
              x: Math.round(w.x),
              y: Math.round(w.y),
              moviendo: w.fase === 'anda',
              dir: w.dir,
              prisa: w.fase === 'anda' && w.prisa,
              visible: w.visible,
              enCasa: w.fase === 'casa',
            };
    }
    return out;
  }

  private debeEstar(id: HelperId, mundo: MundoPaseo, estado: HelperEstado): boolean {
    return pisoDe(id, estado, mundo.ahora, mundo.hayAzotea) === mundo.piso;
  }

  /** Al abrir un piso: el que vive aquí ya está (en su consola del HQ, o en algún lugar de la azotea). */
  private acomodar(id: HelperId, mundo: MundoPaseo, estado: HelperEstado): Andante {
    const w: Andante = {
      id,
      fase: 'fuera',
      x: 0,
      y: 0,
      ruta: [],
      meta: 'parada',
      timer: 0,
      paradas: 0,
      prisa: false,
      dir: 1,
      visible: 1,
    };
    if (!this.debeEstar(id, mundo, estado)) return w;
    const casa = mundo.casa?.[id];
    if (casa) {
      Object.assign(w, {
        fase: 'casa',
        x: casa.x,
        y: casa.y,
        timer: entre(this.rng, PASEO_EN_CASA_SEC),
      });
      return w;
    }
    const libres = this.libres(mundo);
    if (libres.length === 0) return w;
    // En la azotea: cada uno en su mitad, para que no salgan encimados
    const mitad = libres.filter((_, i) => i < libres.length / 2 === (id === 'a'));
    const pool = mitad.length ? mitad : libres;
    const t = pool[Math.floor(this.rng() * pool.length)];
    Object.assign(w, { fase: 'pausa', ...centro(t), timer: entre(this.rng, PASEO_PAUSA_SEC) });
    w.paradas = Math.round(entre(this.rng, PASEO_PARADAS));
    return w;
  }

  private libres(mundo: MundoPaseo): Losa[] {
    const out: Losa[] = [];
    for (let r = 0; r < mundo.mapa.length; r++)
      for (let c = 0; c < (mundo.mapa[r]?.length ?? 0); c++)
        if (isWalkable(c, r, mundo.mapa, mundo.bloqueadas)) out.push({ col: c, row: r });
    return out;
  }

  private paso(w: Andante, dt: number, mundo: MundoPaseo, estado: HelperEstado): void {
    const debe = this.debeEstar(w.id, mundo, estado);
    const avisa = estado === 'avisando' && mundo.piso === AYUDANTES_PISO_HQ;

    // Llega a este piso: aparece en la puerta del elevador
    if (w.fase === 'fuera') {
      if (!debe) return;
      const llegada = mundo.puerta ?? (mundo.casa ? losaDe(mundo.casa[w.id]) : null);
      const t = llegada ? libreCerca(llegada, mundo.mapa, mundo.bloqueadas) : null;
      if (!t) return;
      Object.assign(w, { fase: 'entra', ...centro(t), visible: 0, ruta: [], prisa: avisa });
      return;
    }
    // Se va a otro piso: al elevador, y se desvanece
    if (!debe && w.fase !== 'sale' && !(w.fase === 'anda' && w.meta === 'elevador')) {
      if (!this.caminar(w, mundo, mundo.puerta, 'elevador', true)) this.empiezaSalir(w);
      else w.timer = PASEO_SALIDA_MAX_SEC;
    }
    // Algo que avisar: corre a su consola sin esperar
    if (
      debe &&
      avisa &&
      mundo.casa &&
      (w.fase === 'pausa' || (w.fase === 'anda' && w.meta !== 'casa'))
    ) {
      this.aCasa(w, mundo, true);
    }

    switch (w.fase) {
      case 'entra':
        w.visible = Math.min(1, w.visible + dt / PASEO_DESVANECER_SEC);
        if (w.visible >= 1) {
          if (mundo.casa && (avisa || this.rng() < 0.5)) this.aCasa(w, mundo, avisa);
          else this.siguienteParada(w, mundo);
        }
        return;
      case 'sale':
        w.visible = Math.max(0, w.visible - dt / PASEO_DESVANECER_SEC);
        if (w.visible <= 0) {
          w.fase = 'fuera';
          w.visible = 1;
        }
        return;
      case 'casa':
        if (avisa) return;
        w.timer -= dt;
        if (w.timer <= 0) {
          w.paradas = Math.round(entre(this.rng, PASEO_PARADAS));
          this.siguienteParada(w, mundo);
        }
        return;
      case 'pausa':
        w.timer -= dt;
        if (w.timer <= 0) this.siguienteParada(w, mundo);
        return;
      case 'anda':
        if (w.meta === 'elevador') {
          w.timer -= dt;
          if (w.timer <= 0) {
            this.empiezaSalir(w);
            return;
          }
        }
        this.mover(w, dt);
        return;
    }
  }

  private empiezaSalir(w: Andante): void {
    w.fase = 'sale';
    w.ruta = [];
  }

  /** Otra parada del paseo; sin paradas pendientes, de vuelta a su consola (en la azotea, otra vuelta). */
  private siguienteParada(w: Andante, mundo: MundoPaseo): void {
    if (w.paradas <= 0 && mundo.casa) {
      if (!this.aCasa(w, mundo, false)) this.quedarse(w, mundo);
      return;
    }
    if (w.paradas <= 0) w.paradas = Math.round(entre(this.rng, PASEO_PARADAS));
    w.paradas--;
    // Solo losetas a las que hay camino (a lo más PASEO_ALCANCE pasos): en el Puente casi todo lo cercano es de
    // otro cuarto, y elegir al azar entre todo lo dejaba en su consola
    const desde = libreCerca(losaDe(w), mundo.mapa, mundo.bloqueadas) ?? losaDe(w);
    const cerca = alcanzables(desde, mundo).filter(
      (t) => t.col !== desde.col || t.row !== desde.row,
    );
    if (cerca.length) {
      const t = cerca[Math.floor(this.rng() * cerca.length)];
      if (this.caminar(w, mundo, t, 'parada', false)) return;
    }
    this.quedarse(w, mundo);
  }

  private quedarse(w: Andante, mundo: MundoPaseo): void {
    const casa = mundo.casa?.[w.id];
    const enCasa = !!casa && Math.abs(w.x - casa.x) < 1 && Math.abs(w.y - casa.y) < 1;
    w.fase = enCasa ? 'casa' : 'pausa';
    w.timer = entre(this.rng, enCasa ? PASEO_EN_CASA_SEC : PASEO_PAUSA_SEC);
  }

  /** Camina a su consola y se para justo en su lugar. */
  private aCasa(w: Andante, mundo: MundoPaseo, prisa: boolean): boolean {
    const casa = mundo.casa?.[w.id];
    if (!casa) return false;
    const t = libreCerca(losaDe(casa), mundo.mapa, mundo.bloqueadas);
    if (!t) return false;
    if (!this.caminar(w, mundo, t, 'casa', prisa, casa)) {
      // Ya está en la loseta de su consola (o no hay camino): solo el último tramo
      w.ruta = [casa];
      w.meta = 'casa';
      w.prisa = prisa;
      w.fase = 'anda';
    }
    return true;
  }

  /** Empieza una caminata a la loseta `t` (y, si se da, a un punto exacto al final). False si no hay camino. */
  private caminar(
    w: Andante,
    mundo: MundoPaseo,
    t: Losa | null,
    meta: Andante['meta'],
    prisa: boolean,
    fin?: Punto,
  ): boolean {
    if (!t) return false;
    const desde = libreCerca(losaDe(w), mundo.mapa, mundo.bloqueadas) ?? losaDe(w);
    const libres = new Set(mundo.bloqueadas);
    libres.delete(`${desde.col},${desde.row}`);
    const camino = findPath(desde.col, desde.row, t.col, t.row, mundo.mapa, libres);
    if (camino.length === 0 && (desde.col !== t.col || desde.row !== t.row)) return false;
    const ruta = [centro(desde), ...camino.map(centro)];
    if (fin) ruta.push(fin);
    // Sin el primer punto si ya está casi encima
    if (Math.hypot(ruta[0].x - w.x, ruta[0].y - w.y) < 2) ruta.shift();
    if (ruta.length === 0) return false;
    Object.assign(w, { ruta, meta, prisa, fase: 'anda' as Fase });
    return true;
  }

  private mover(w: Andante, dt: number): void {
    let resta = PASEO_VELOCIDAD[w.id] * (w.prisa ? PASEO_PRISA : 1) * dt;
    while (resta > 0 && w.ruta.length) {
      const sig = w.ruta[0];
      const dx = sig.x - w.x;
      const dy = sig.y - w.y;
      if (Math.abs(dx) > 0.5) w.dir = dx > 0 ? 1 : -1;
      const d = Math.hypot(dx, dy);
      if (d <= resta) {
        w.x = sig.x;
        w.y = sig.y;
        w.ruta.shift();
        resta -= d;
      } else {
        w.x += (dx / d) * resta;
        w.y += (dy / d) * resta;
        resta = 0;
      }
    }
    if (w.ruta.length) return;
    // Llegó
    if (w.meta === 'elevador') this.empiezaSalir(w);
    else if (w.meta === 'casa') {
      w.fase = 'casa';
      w.dir = 1;
      w.timer = entre(this.rng, PASEO_EN_CASA_SEC);
    } else {
      w.fase = 'pausa';
      w.timer = entre(this.rng, PASEO_PAUSA_SEC);
    }
  }
}
