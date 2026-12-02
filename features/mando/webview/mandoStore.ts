import type {
  MandoCandado,
  MandoLista,
  MandoProyectos,
  MandoQueViene,
  MandoStatus,
  MandoTaller,
  OtraOficina,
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
  /** The "sin censura" lock as the server sees it for this page (never the code). */
  candado?: MandoCandado;
  /** When the lock's countdown ends, in this page's clock (from the seconds the server said were left). */
  candadoHasta?: number;
  /** When the wait after wrong codes ends, in this page's clock. */
  esperaHasta?: number;
  /** Only with the lock open for this page: the discreet rows' full texts, by key. */
  revelados: Readonly<Record<string, string>>;
  /** The other office as the connections board last checked it (features/conexiones). */
  otraOficina?: OtraOficina;
}

/** The HQ floor (features/mando), outside React: the panel reads it, the office asks it what a click opens. */
class MandoStore {
  private state: MandoState = {
    guia: MANDO_DEFAULT_GUIDE_NAME,
    open: false,
    tab: 'lista',
    enviando: false,
    revelados: {},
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
      ...(status.candado
        ? {
            candado: status.candado,
            candadoHasta:
              status.candado.abierto && status.candado.restante !== undefined
                ? Date.now() + status.candado.restante * 1000
                : undefined,
            esperaHasta: status.candado.espera
              ? Date.now() + status.candado.espera * 1000
              : undefined,
          }
        : {}),
      // Closed (or never opened) for this page: nothing to show; the texts go with the status that says it's open
      revelados:
        status.candado?.abierto && status.revelados
          ? Object.fromEntries(status.revelados.map((r) => [r.clave, r.titulo]))
          : {},
      enviando: false,
    });
  }

  /** The other office, as the connections board last checked it. */
  setOtraOficina(otraOficina: OtraOficina | undefined): void {
    if (JSON.stringify(otraOficina) === JSON.stringify(this.state.otraOficina)) return;
    this.set({ otraOficina });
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
