import type { ClientMessage, EstudioStatus } from '../../../core/src/messages.js';
import { ESTUDIO_MICRO, ESTUDIO_TYPES } from './constants.js';

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

export type EstudioTab = 'trabajo' | 'pendientes';

export interface EstudioState {
  /** Undefined until the server sends it (tokened pages only). */
  status?: EstudioStatus;
  open: boolean;
  tab: EstudioTab;
}

type Send = (msg: ClientMessage) => void;

/** The video studio (features/estudio), outside React: the panel reads it, OfficeState draws the room from it. */
class EstudioStore {
  private state: EstudioState = { open: false, tab: 'trabajo' };
  private listeners = new Set<() => void>();
  private send: Send | undefined;

  get = (): EstudioState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<EstudioState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  /** How the store asks the server (set by useEstudio). */
  setSender(send: Send | undefined): void {
    this.send = send;
  }

  setStatus(status: EstudioStatus): void {
    this.set({ status });
  }

  /** Asks the server to read the project again (and the list, to know what is up there already). */
  actualizar(): void {
    this.send?.({ type: 'refreshEstudio' });
  }

  subir(clave: string): void {
    this.send?.({ type: 'subirEstudioPendiente', clave });
  }

  /** Opens the panel and reads the project again: it is never read by itself after the first time. */
  open(tab?: EstudioTab): void {
    if (!this.state.status) return;
    this.set({ open: true, tab: tab ?? this.state.tab });
    this.actualizar();
  }

  /** The microphone opens the open questions; every other piece, the work. */
  openFor(type: string | undefined): void {
    this.open(baseType(type) === ESTUDIO_MICRO ? 'pendientes' : 'trabajo');
  }

  setTab(tab: EstudioTab): void {
    this.set({ tab });
  }

  close(): void {
    this.set({ open: false });
  }
}

export const estudioStore = new EstudioStore();

export const isEstudioFurniture = (type: string | undefined): boolean =>
  ESTUDIO_TYPES.includes(baseType(type));
