import type { FrascoSalidaPreview, FrascoStatus } from '../../../core/src/messages.js';
import { FRASCO_JAR_TYPES, FRASCO_TAB_OF, type FrascoTab } from './constants.js';

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

export interface FrascoState {
  /** Undefined until the server sends it (tokened pages only). */
  status?: FrascoStatus;
  open: boolean;
  tab: FrascoTab;
  /** The slip just drawn from the jar (an idea id), shown big until it is put back. */
  papelito?: string;
  /** The last calendar text the server prepared for a date, waiting for a yes or a no. */
  preview?: FrascoSalidaPreview;
}

/** The date jar (features/frasco), outside React: the panel reads it, OfficeState draws the jar, cork and countdown. */
class FrascoStore {
  private state: FrascoState = { open: false, tab: 'ideas' };
  private listeners = new Set<() => void>();

  get = (): FrascoState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<FrascoState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  /** A slip was asked for from this page and its answer hasn't come yet. */
  private pidiendoPapelito = false;

  /** About to ask the server for a slip: only then is the one in the next status shown. */
  pedirPapelito(): void {
    this.pidiendoPapelito = true;
  }

  /**
   * A status from the server; a slip or a calendar preview in it stays until the panel lets it go. A slip shows only
   * when this page asked for one (a status that answers with an error ends the wait too).
   */
  setStatus(status: FrascoStatus): void {
    const next: Partial<FrascoState> = { status };
    if (this.pidiendoPapelito && (status.papelito || status.error)) {
      this.pidiendoPapelito = false;
      if (status.papelito) next.papelito = status.papelito;
    }
    if (status.salidaPreview) next.preview = status.salidaPreview;
    this.set(next);
  }

  open(tab?: FrascoTab): void {
    this.set({ open: true, tab: tab ?? this.state.tab });
  }

  /** Opens the panel for a clicked piece of furniture, on its tab. */
  openFor(type: string | undefined): void {
    this.open(FRASCO_TAB_OF[baseType(type)]);
  }

  setTab(tab: FrascoTab): void {
    this.set({ tab });
  }

  clearPapelito(): void {
    this.set({ papelito: undefined });
  }

  clearPreview(): void {
    this.set({ preview: undefined });
  }

  close(): void {
    this.pidiendoPapelito = false;
    this.set({ open: false, papelito: undefined, preview: undefined });
  }
}

export const frascoStore = new FrascoStore();

/** A piece that opens the panel: the jar (any look), the cork board or the countdown calendar. */
export const isFrascoFurniture = (type: string | undefined): boolean =>
  baseType(type) in FRASCO_TAB_OF;

/** Whether the piece is one of the jar's looks. */
export const isFrascoJar = (type: string | undefined): boolean =>
  FRASCO_JAR_TYPES.includes(baseType(type));
