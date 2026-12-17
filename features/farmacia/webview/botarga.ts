import {
  BOTARGA_BAILE_CUADROS,
  BOTARGA_CUADRO,
  BOTARGA_GRACIA_SEC,
  BOTARGA_OYE_SEC,
  BOTARGA_PARPADEO_CADA_SEC,
  BOTARGA_PARPADEO_SEC,
  BOTARGA_PASO_SEC,
  BOTARGA_PIE_SEC,
  BOTARGA_REMATE_SEC,
  BOTARGA_VELOCIDAD,
} from './constants.js';

/**
 * La botarga de la farmacia: guardada en su rincón mientras no hay música; cuando suena, tarda un instante, sale de
 * golpe a un lugar libre del cuarto y baila; cuando se calla, remata con los brazos arriba y regresa a guardarse.
 * Nunca baila sin música (solo aguanta un hueco corto, el del cambio de canción). Lógica pura, sin DOM: el reloj, el
 * mapa y el dibujo los pone botargaVivo.ts.
 */

export type FaseBotarga = 'guardada' | 'oye' | 'sale' | 'baila' | 'remata' | 'regresa';

export interface Punto {
  x: number;
  y: number;
}

export interface Losa {
  col: number;
  row: number;
}

export interface Botarga {
  fase: FaseBotarga;
  /** Reloj en que empezó la fase. */
  desde: number;
  /** Sus pies, en pixeles. */
  pies: Punto;
  /** Lo que le falta por caminar (pies de cada loseta), al salir o al regresar. */
  ruta: Punto[];
  /** La última vez que oyó música (-Infinity: nunca). */
  oyoMusica: number;
}

/** Lo que necesita en cada paso: el reloj, si hay música, dónde se guarda y las rutas a la pista y de vuelta. */
export interface EntornoBotarga {
  t: number;
  dt: number;
  musica: boolean;
  /** Sus pies cuando está guardada. */
  casa: Punto;
  /** La ruta de donde está a un lugar libre para bailar ([] si no hay o ya está ahí). */
  rutaPista: (desde: Punto) => Punto[];
  /** La ruta de donde está de vuelta a su rincón. */
  rutaCasa: (desde: Punto) => Punto[];
}

export function crearBotarga(casa: Punto, t = 0): Botarga {
  return { fase: 'guardada', desde: t, pies: { ...casa }, ruta: [], oyoMusica: -Infinity };
}

function cambiar(b: Botarga, fase: FaseBotarga, t: number, ruta: Punto[] = []): void {
  b.fase = fase;
  b.desde = t;
  b.ruta = ruta;
}

/** Camina hacia el siguiente punto de la ruta; true cuando ya no le queda ruta. */
function caminar(b: Botarga, dt: number): boolean {
  let paso = BOTARGA_VELOCIDAD * dt;
  while (paso > 0 && b.ruta.length > 0) {
    const meta = b.ruta[0];
    const dx = meta.x - b.pies.x;
    const dy = meta.y - b.pies.y;
    const d = Math.hypot(dx, dy);
    if (d <= paso) {
      b.pies = { ...meta };
      b.ruta.shift();
      paso -= d;
    } else {
      b.pies = { x: b.pies.x + (dx / d) * paso, y: b.pies.y + (dy / d) * paso };
      paso = 0;
    }
  }
  return b.ruta.length === 0;
}

/** Un paso del reloj. */
export function pasoBotarga(b: Botarga, e: EntornoBotarga): void {
  if (e.musica) b.oyoMusica = e.t;
  const suena = e.musica || e.t - b.oyoMusica < BOTARGA_GRACIA_SEC;
  switch (b.fase) {
    case 'guardada':
      // Guardada no se mueve de su rincón (si la cambian de lugar en el editor, se va con él)
      b.pies = { ...e.casa };
      if (e.musica) cambiar(b, 'oye', e.t);
      break;
    case 'oye':
      b.pies = { ...e.casa };
      if (!suena) cambiar(b, 'guardada', e.t);
      // Solo sale si la música de veras suena (en el hueco entre canciones espera)
      else if (e.musica && e.t - b.desde >= BOTARGA_OYE_SEC)
        cambiar(b, 'sale', e.t, e.rutaPista(b.pies));
      break;
    case 'sale':
      if (!suena) cambiar(b, 'regresa', e.t, e.rutaCasa(b.pies));
      else if (caminar(b, e.dt)) cambiar(b, 'baila', e.t);
      break;
    case 'baila':
      if (!suena) cambiar(b, 'remata', e.t);
      break;
    case 'remata':
      if (e.musica) cambiar(b, 'baila', e.t);
      else if (e.t - b.desde >= BOTARGA_REMATE_SEC) cambiar(b, 'regresa', e.t, e.rutaCasa(b.pies));
      break;
    case 'regresa':
      if (e.musica) cambiar(b, 'sale', e.t, e.rutaPista(b.pies));
      else if (caminar(b, e.dt)) cambiar(b, 'guardada', e.t);
      break;
  }
}

/** Si en este instante está bailando (solo con música, o en el hueco corto entre canciones). */
export function estaBailando(b: Botarga): boolean {
  return b.fase === 'baila';
}

/**
 * Qué cuadro enseña: null = el mueble guardado tal cual; si no, el índice de sus cuadros (BOTARGA_CUADRO; los
 * primeros BOTARGA_BAILE_CUADROS son el baile).
 */
export function cuadroBotarga(b: Botarga, t: number): number | null {
  const en = t - b.desde;
  switch (b.fase) {
    case 'guardada':
      return t % BOTARGA_PARPADEO_CADA_SEC < BOTARGA_PARPADEO_SEC ? BOTARGA_CUADRO.parpadeo : null;
    case 'oye':
      return null;
    case 'sale':
    case 'regresa':
      return Math.floor(en / BOTARGA_PIE_SEC) % 2 === 0
        ? BOTARGA_CUADRO.caminaA
        : BOTARGA_CUADRO.caminaB;
    case 'baila':
      // Arranca de golpe: el primer cuadro ya es baile
      return Math.floor(en / BOTARGA_PASO_SEC) % BOTARGA_BAILE_CUADROS;
    case 'remata':
      return BOTARGA_CUADRO.remate;
  }
}

/**
 * Dónde bailar: de las losetas libres a las que llega caminando desde su rincón (a lo más `alcance` pasos), la que
 * tiene más espacio libre alrededor (5 x 3); a empate, la más cercana y luego la de más arriba a la izquierda. Nunca
 * la de su rincón ni una pegada a él. null si no hay ninguna.
 */
export function escogerPista(
  casa: Losa,
  libre: (col: number, row: number) => boolean,
  alcance: number,
): Losa | null {
  const k = (c: number, r: number) => `${c},${r}`;
  const dist = new Map<string, number>([[k(casa.col, casa.row), 0]]);
  const cola: Losa[] = [casa];
  let mejor: { losa: Losa; espacio: number; d: number } | null = null;
  while (cola.length > 0) {
    const cur = cola.shift() as Losa;
    const d = dist.get(k(cur.col, cur.row)) as number;
    if (d >= 2) {
      let espacio = 0;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -2; dc <= 2; dc++) if (libre(cur.col + dc, cur.row + dr)) espacio++;
      const gana =
        !mejor ||
        espacio > mejor.espacio ||
        (espacio === mejor.espacio &&
          (d < mejor.d ||
            (d === mejor.d &&
              (cur.row < mejor.losa.row ||
                (cur.row === mejor.losa.row && cur.col < mejor.losa.col)))));
      if (gana) mejor = { losa: cur, espacio, d };
    }
    if (d >= alcance) continue;
    for (const [dc, dr] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ]) {
      const c = cur.col + dc;
      const r = cur.row + dr;
      if (dist.has(k(c, r)) || !libre(c, r)) continue;
      dist.set(k(c, r), d + 1);
      cola.push({ col: c, row: r });
    }
  }
  return mejor?.losa ?? null;
}

/** Los pies de alguien parado en una loseta (al centro, abajo). */
export function piesDe(l: Losa, tile = 16): Punto {
  return { x: l.col * tile + tile / 2, y: (l.row + 1) * tile };
}

/** La loseta donde están unos pies. */
export function losaDe(p: Punto, tile = 16): Losa {
  return { col: Math.floor(p.x / tile), row: Math.ceil(p.y / tile) - 1 };
}
