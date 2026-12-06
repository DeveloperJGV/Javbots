import type { FarmaciaStatus } from '../../../core/src/messages.js';
import { FARMACIA_TAB_OF, type FarmaciaTab } from './constants.js';

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

export interface FarmaciaState {
  /** Undefined until the server sends it (tokened pages only). */
  status?: FarmaciaStatus;
  open: boolean;
  tab: FarmaciaTab;
  /** The cabinet's filters: a patient (or all) and an expiry state (or all). */
  paciente: string | null;
  caducidad: 'todas' | 'pronto' | 'caducadas';
  /** The upload to the HQ list was asked for and its answer hasn't come. */
  subiendo: boolean;
}

/** The pharmacy room (features/farmacia), outside React: the panel reads it, OfficeState draws the room from it. */
class FarmaciaStore {
  private state: FarmaciaState = {
    open: false,
    tab: 'botiquin',
    paciente: null,
    caducidad: 'todas',
    subiendo: false,
  };
  private listeners = new Set<() => void>();

  get = (): FarmaciaState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<FarmaciaState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  setStatus(status: FarmaciaStatus): void {
    // The server answers an upload with a fresh status: the wait ends there
    this.set({ status, subiendo: false });
  }

  open(tab?: FarmaciaTab): void {
    this.set({ open: true, tab: tab ?? this.state.tab });
  }

  /** The tab a piece of furniture opens (undefined: not one of the pharmacy's). */
  tabOf(type: string | undefined): FarmaciaTab | undefined {
    return FARMACIA_TAB_OF[baseType(type)];
  }

  /** Opens the panel for a clicked piece of furniture, on its tab. */
  openFor(type: string | undefined): void {
    this.open(this.tabOf(type));
  }

  setTab(tab: FarmaciaTab): void {
    this.set({ tab });
  }

  setPaciente(paciente: string | null): void {
    this.set({ paciente });
  }

  setCaducidad(caducidad: FarmaciaState['caducidad']): void {
    this.set({ caducidad });
  }

  setSubiendo(subiendo: boolean): void {
    this.set({ subiendo });
  }

  close(): void {
    this.set({ open: false, subiendo: false });
  }
}

export const farmaciaStore = new FarmaciaStore();

/** A piece that opens the panel. */
export const isFarmaciaFurniture = (type: string | undefined): boolean =>
  baseType(type) in FARMACIA_TAB_OF;
