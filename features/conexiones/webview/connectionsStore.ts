import type { ConnectionInfo, TableroConexiones } from '../../../core/src/messages.js';

/** The board's two views: by group, or as the start-up walk (what the others need first). */
export type VistaTablero = 'grupos' | 'encendido';

export interface ConnectionsState {
  /** Undefined until the server sends it (tokened pages only). */
  connections?: ConnectionInfo[];
  /** The HQ board: every piece checked, with its time. */
  tablero?: TableroConexiones;
  vista: VistaTablero;
  /** The piece whose guide is open. */
  seleccion?: string;
  /** Ids checked again on request whose answer hasn't come yet. */
  revisando: string[];
}

/** The connections board, outside React: the HQ panel reads it through useSyncExternalStore, OfficeState every tick. */
class ConnectionsStore {
  private state: ConnectionsState = { vista: 'grupos', revisando: [] };
  private listeners = new Set<() => void>();

  get = (): ConnectionsState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<ConnectionsState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  setConnections(connections: ConnectionInfo[], tablero?: TableroConexiones): void {
    this.set({ connections, ...(tablero ? { tablero, revisando: [] } : {}) });
  }

  setVista(vista: VistaTablero): void {
    this.set({ vista });
  }

  /** Opens a piece's guide (or closes it, clicked again). */
  seleccionar(id: string | undefined): void {
    this.set({ seleccion: this.state.seleccion === id ? undefined : id });
  }

  /** A check was asked for (one piece, or '*' for all): its button waits for the answer. */
  revisando(id: string): void {
    this.set({ revisando: [...this.state.revisando, id] });
  }
}

export const connectionsStore = new ConnectionsStore();
