import { ARTE_DISFRACES, DISFRAZ_ISAAC_X, DISFRAZ_ISAAC_Y } from '../sprites/isaacDisfracesArte.js';
import type { FurnitureInstance, SpriteData } from '../types.js';
import {
  disfracesDeArchivos,
  type DisfrazIsaac,
  disfrazPuesto,
  type EleccionDisfraz,
  siguienteDisfraz,
} from './isaacDisfraces.js';

/**
 * Isaac in costume: which costume he wears and how it is drawn. OfficeState draws him with
 * vestirIsaac and sends the clicks to siguiente(); the catalog of finished videos feeds setCortinillas.
 *
 * Plug for the catalog (not in this branch yet): when the studio reads its catalog, pass the file names of the
 * sections of the «Cortinillas» group, newest first, to `isaacDisfraces.setCortinillas(nombres)`. Until then (and
 * whenever the catalog has no known family) Isaac looks as drawn.
 */
class IsaacDisfraces {
  private disponibles: DisfrazIsaac[] = [];
  private eleccion: EleccionDisfraz = undefined;

  /** The curtain files of the catalog, newest first (an empty list takes the costumes away). */
  setCortinillas(nombres: readonly string[]): void {
    this.disponibles = disfracesDeArchivos(nombres);
  }

  /** The costumes he can wear now, the default first. */
  getDisponibles(): readonly DisfrazIsaac[] {
    return this.disponibles;
  }

  /** The costume he wears, or null (Isaac as drawn). */
  puesto(): DisfrazIsaac | null {
    return disfrazPuesto(this.disponibles, this.eleccion);
  }

  /** A click on Isaac: the next costume, none after the last. Returns whether what he wears changed. */
  siguiente(): boolean {
    const antes = this.puesto();
    this.eleccion = siguienteDisfraz(this.disponibles, this.eleccion);
    return this.puesto() !== antes;
  }

  /** Back to no catalog and no choice (tests). */
  reset(): void {
    this.disponibles = [];
    this.eleccion = undefined;
  }
}

export const isaacDisfraces = new IsaacDisfraces();

const sprites = new Map<DisfrazIsaac, SpriteData>();
/** The symbols of the generated rows, in palette order (as arte/isaac/disfraces.py writes them). */
const SIMBOLOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** The drawing of a costume (Isaac included), as the engine draws sprites. */
export function spriteDeDisfraz(clave: DisfrazIsaac): SpriteData {
  const hit = sprites.get(clave);
  if (hit) return hit;
  const { paleta, filas } = ARTE_DISFRACES[clave];
  const sprite = filas.map((fila) =>
    [...fila].map((c) => (c === '.' ? '' : (paleta[SIMBOLOS.indexOf(c)] ?? ''))),
  );
  sprites.set(clave, sprite);
  return sprite;
}

/**
 * Isaac's piece wearing a costume. The drawing is bigger than Isaac, so it moves up and left by where Isaac sits in
 * it: he stays on the same pixels. `pose` is the dance's hop and turn (the drawing is centered on him,
 * so mirroring it keeps him in place too). Its depth (zY) stays the piece's own.
 */
export function vestirIsaac(
  f: FurnitureInstance,
  clave: DisfrazIsaac,
  pose?: { dy: number; mirrored: boolean },
): FurnitureInstance {
  return {
    ...f,
    sprite: spriteDeDisfraz(clave),
    x: f.x - DISFRAZ_ISAAC_X,
    y: f.y - DISFRAZ_ISAAC_Y + (pose?.dy ?? 0),
    mirrored: pose ? pose.mirrored : f.mirrored,
  };
}

/**
 * Only in the end-to-end tests (`__PIXEL_AGENTS_E2E`): feed a test catalog of curtain files (newest first) without the
 * studio's catalog, to see the costumes on screen. The office rebuilds the room on its next animation frame.
 */
if (
  typeof window !== 'undefined' &&
  (window as { __PIXEL_AGENTS_E2E?: boolean }).__PIXEL_AGENTS_E2E
) {
  (window as unknown as { __isaacDisfraces: unknown }).__isaacDisfraces = {
    cortinillas: (nombres: string[]) => isaacDisfraces.setCortinillas(nombres),
    puesto: () => isaacDisfraces.puesto(),
    siguiente: () => isaacDisfraces.siguiente(),
  };
}
