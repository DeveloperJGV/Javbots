import type {
  MandoLista,
  MandoProyectos,
  MandoQueViene,
  MandoStatus,
  MandoTaller,
} from '../../../core/src/messages.js';
import {
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_GUIDE,
  MANDO_TAB_OF,
  MANDO_TABS,
  type MandoTab,
} from './constants.js';

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

export interface MandoState {
  /** The guide's name (the server's, or the default until it speaks). */
  guia: string;
  open: boolean;
  tab: MandoTab;
  /** The list part, once the server has said how it is. */
  lista?: MandoLista;
  /** What's coming in the next days, once the server has said. */
  queViene?: MandoQueViene;
  /** Projects' pending items and pending notes, once the server has read them. */
  proyectos?: MandoProyectos;
  /** The workshop's devices, once the server has read its file. */
  taller?: MandoTaller;
  /** The device whose page the workshop tab shows (none: the list). */
  aparato?: string;
  /** A change was sent and its answer hasn't come yet. */
  enviando: boolean;
}

/** The HQ floor (features/mando), outside React: the panel reads it, the office asks it what a click opens. */
class MandoStore {
  private state: MandoState = {
    guia: MANDO_DEFAULT_GUIDE_NAME,
    open: false,
    tab: 'lista',
    enviando: false,
  };
  private listeners = new Set<() => void>();

  get = (): MandoState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<MandoState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  setStatus(status: MandoStatus): void {
    this.set({
      guia: status.guia || MANDO_DEFAULT_GUIDE_NAME,
      ...(status.lista ? { lista: status.lista } : {}),
      ...(status.queViene ? { queViene: status.queViene } : {}),
      ...(status.proyectos ? { proyectos: status.proyectos } : {}),
      ...(status.taller ? { taller: status.taller } : {}),
      enviando: false,
    });
  }

  /** A change went to the server: the panel waits for the list again. */
  sent(): void {
    this.set({ enviando: true });
  }

  open(tab?: MandoTab): void {
    this.set({ open: true, tab: tab ?? this.state.tab });
  }

  /** Opens the panel for a clicked piece, on its part's tab. */
  openFor(type: string | undefined): void {
    const tab = MANDO_TAB_OF[baseType(type)];
    // The workshop's own pieces open its list, not the last device seen
    this.set({
      open: true,
      tab: tab ?? this.state.tab,
      ...(tab === 'taller' ? { aparato: undefined } : {}),
    });
  }

  /** Opens the workshop tab on a device's page (a device clicked in the room). */
  abrirAparato(id: string): void {
    this.set({ open: true, tab: 'taller', aparato: id });
  }

  /** The workshop tab shows a device's page, or the list (undefined). */
  verAparato(id: string | undefined): void {
    this.set({ aparato: id });
  }

  setTab(tab: MandoTab): void {
    this.set({ tab });
  }

  close(): void {
    this.set({ open: false });
  }
}

export const mandoStore = new MandoStore();

/** A piece that opens the panel: the guide or the main piece of a part of the floor. */
export const isMandoFurniture = (type: string | undefined): boolean =>
  baseType(type) in MANDO_TAB_OF;

/** The hover sign of a device in the workshop: its name. */
export const aparatoHint = (id: string): string =>
  mandoStore.get().taller?.aparatos.find((a) => a.id === id)?.nombre ?? 'Taller';

/** The hover sign of a piece: the guide says its name, the others what their part is. */
export function mandoHint(type: string, guia: string): string {
  const base = baseType(type);
  if (base === MANDO_GUIDE) return guia;
  const tab = MANDO_TAB_OF[base];
  return MANDO_TABS.find((t) => t.id === tab)?.hint ?? guia;
}
