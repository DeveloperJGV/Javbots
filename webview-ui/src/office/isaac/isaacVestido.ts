import { ISAAC_COSTUME_STORAGE_KEY } from '../../constants.js';
import { ARTE_DISFRACES, DISFRAZ_ISAAC_X, DISFRAZ_ISAAC_Y } from '../sprites/isaacDisfracesArte.js';
import type { FurnitureInstance, SpriteData } from '../types.js';
import {
  disfracesDeArchivos,
  disfrazDelDia,
  type DisfrazIsaac,
  disfrazPuesto,
  type EleccionDisfraz,
  esEleccion,
} from './isaacDisfraces.js';

/** What the wardrobe needs of the browser's storage (a blocked or missing one just doesn't remember). */
export interface AlmacenEleccion {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function almacenDelNavegador(): AlmacenEleccion | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // storage blocked
  }
}

/**
 * Isaac in costume: which costume he wears and how it is drawn. OfficeState draws him with
 * vestirIsaac (and redraws when puesto() changes, midnight included); the wardrobe (IsaacRopero) calls elegir();
 * the catalog of finished videos feeds setCortinillas.
 *
 * The choice is «diario» (default), «ninguno» or a costume, and it is remembered in this browser. The daily mode
 * needs the catalog: it rotates through the game costumes whose family is already there, and with none he wears
 * nothing. Plug for the catalog (not in this branch yet): when the studio reads its catalog, pass the file names of
 * the sections of the «Cortinillas» group to `isaacDisfraces.setCortinillas(nombres)`.
 */
class IsaacDisfraces {
  private disponibles: DisfrazIsaac[] = [];
  private eleccion: EleccionDisfraz = 'diario';
  private almacen: AlmacenEleccion | null = null;
  private reloj: () => Date = () => new Date();
  private version = 0;
  private listeners = new Set<() => void>();

  constructor() {
    this.usarAlmacen(almacenDelNavegador());
  }

  /** Where the choice is remembered; reads it now. A missing or unknown value is «diario». */
  usarAlmacen(almacen: AlmacenEleccion | null): void {
    this.almacen = almacen;
    let guardado: string | null = null;
    try {
      guardado = almacen?.getItem(ISAAC_COSTUME_STORAGE_KEY) ?? null;
    } catch {
      /* blocked */
    }
    this.eleccion = esEleccion(guardado) ? guardado : 'diario';
    this.avisar();
  }

  /** The clock the daily mode reads (tests). */
  usarReloj(reloj: () => Date): void {
    this.reloj = reloj;
    this.avisar();
  }

  /** The curtain files of the catalog (an empty list takes the daily costume away). */
  setCortinillas(nombres: readonly string[]): void {
    this.disponibles = disfracesDeArchivos(nombres);
    this.avisar();
  }

  /** The costumes with curtains in the catalog (the wardrobe marks them; none is hidden for lacking them). */
  getDisponibles(): readonly DisfrazIsaac[] {
    return this.disponibles;
  }

  getEleccion(): EleccionDisfraz {
    return this.eleccion;
  }

  /** The costume the daily mode gives today, or null. */
  delDia(): DisfrazIsaac | null {
    return disfrazDelDia(this.disponibles, this.reloj());
  }

  /** The costume he wears now, or null (Isaac as drawn). */
  puesto(): DisfrazIsaac | null {
    return disfrazPuesto(this.disponibles, this.eleccion, this.reloj());
  }

  /** Picks what he wears and remembers it. */
  elegir(eleccion: EleccionDisfraz): void {
    this.eleccion = eleccion;
    try {
      this.almacen?.setItem(ISAAC_COSTUME_STORAGE_KEY, eleccion);
    } catch {
      /* blocked: it lasts until the page reloads */
    }
    this.avisar();
  }

  /** For useSyncExternalStore: changes whenever the choice or the catalog does. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getVersion = (): number => this.version;

  private avisar(): void {
    this.version++;
    for (const l of this.listeners) l();
  }

  /** Back to no catalog, «diario», the real clock and no storage (tests). */
  reset(): void {
    this.disponibles = [];
    this.eleccion = 'diario';
    this.almacen = null;
    this.reloj = () => new Date();
    this.avisar();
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
    elegir: (e: string) => isaacDisfraces.elegir(e as EleccionDisfraz),
    reloj: (iso: string) => isaacDisfraces.usarReloj(() => new Date(iso)),
  };
}
