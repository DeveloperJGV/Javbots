/**
 * The wardrobe's open/closed state, outside React (like office/hint/hintStore): OfficeCanvas says where Isaac is on
 * the screen, IsaacRopero draws the little «Ropero» tab next to him and the menu it opens.
 *
 * The tab shows while the mouse is over Isaac and for a few seconds after a tap (a phone has no hover), and the menu
 * opens from the tab or with a right click on him. None of it goes through the canvas' click, so it never counts
 * toward the dance.
 */

/** Where the wardrobe hangs: the right edge and top of Isaac's box, in CSS px of the window. */
export interface AnclaRopero {
  x: number;
  y: number;
}

export interface EstadoRopero {
  ancla: AnclaRopero | null;
  abierto: boolean;
}

/** How long the tab stays after the mouse leaves him (long enough to reach it) or after a tap. */
export const ROPERO_ADIOS_MS = 700;
export const ROPERO_TOQUE_MS = 4000;

class RoperoStore {
  private state: EstadoRopero = { ancla: null, abierto: false };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;

  get = (): EstadoRopero => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: EstadoRopero): void {
    const s = this.state;
    if (s.abierto === next.abierto && s.ancla?.x === next.ancla?.x && s.ancla?.y === next.ancla?.y)
      return;
    this.state = next;
    for (const l of this.listeners) l();
  }

  private parar(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** The mouse is over Isaac (or over the tab): show the tab, and keep it. */
  mostrar(ancla: AnclaRopero): void {
    this.parar();
    this.set({ ancla, abierto: this.state.abierto });
  }

  /** Hide the tab after `ms` unless something shows it again first. An open menu stays. */
  ocultarEn(ms: number): void {
    this.parar();
    this.timer = setTimeout(() => {
      this.timer = null;
      if (!this.state.abierto) this.set({ ancla: null, abierto: false });
    }, ms);
  }

  /** The tab, for a tap: shown for a few seconds. */
  toque(ancla: AnclaRopero): void {
    this.mostrar(ancla);
    this.ocultarEn(ROPERO_TOQUE_MS);
  }

  /** Opens the menu (right click, or the tab). */
  abrir(ancla?: AnclaRopero): void {
    this.parar();
    const a = ancla ?? this.state.ancla;
    if (a) this.set({ ancla: a, abierto: true });
  }

  cerrar(): void {
    this.parar();
    this.set({ ancla: null, abierto: false });
  }
}

export const roperoStore = new RoperoStore();
