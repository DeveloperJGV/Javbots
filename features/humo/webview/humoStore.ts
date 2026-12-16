import type { HumoStatus } from '../../../core/src/messages.js';
import { HUMO_PIEZAS, type HumoVista } from './constants.js';
import { delMes, mesDe } from './humoText.js';

const tipoBase = (type: string | undefined): string => (type ?? '').split(':')[0];

export interface HumoState {
  /** Sin nada hasta que el servidor lo manda (solo a páginas con token). */
  status?: HumoStatus;
  open: boolean;
  vista: HumoVista;
  /** La categoría elegida, o null si van todas. */
  categoria: string | null;
  /** El registro cuya ficha está abierta. */
  ficha: string | null;
}

/** La bitácora (features/humo) fuera de React: el panel la lee, y la azotea dibuja con ella. */
class HumoStore {
  private state: HumoState = {
    open: false,
    vista: 'registros',
    categoria: null,
    ficha: null,
  };
  private listeners = new Set<() => void>();

  get = (): HumoState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<HumoState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  setStatus(status: HumoStatus): void {
    this.set({ status });
  }

  /** Abre el panel en la pestaña de la pieza que se tocó. */
  openFor(type: string | undefined): void {
    this.set({
      open: true,
      vista: HUMO_PIEZAS[tipoBase(type)] ?? 'registros',
      categoria: null,
      ficha: null,
    });
  }

  ver(vista: HumoVista): void {
    this.set({ vista, categoria: null, ficha: null });
  }

  elegir(categoria: string | null): void {
    this.set({ categoria });
  }

  verFicha(ficha: string | null): void {
    this.set({ ficha });
  }

  close(): void {
    this.set({ open: false });
  }
}

export const humoStore = new HumoStore();

export const isHumoFurniture = (type: string | undefined): boolean =>
  Object.hasOwn(HUMO_PIEZAS, tipoBase(type));

let contado: { status: HumoStatus; mes: number; lista: ReturnType<typeof delMes> } | null = null;

/** Los registros de este mes, o null si no hay bitácora (entonces la azotea se queda como siempre). */
export function registrosDelMes(ahora = Date.now()): ReturnType<typeof delMes> | null {
  const { status } = humoStore.get();
  if (status?.state !== 'listo') return null;
  const mes = mesDe(ahora);
  if (contado?.status !== status || contado.mes !== mes)
    contado = { status, mes, lista: delMes(status.records, mes) };
  return contado.lista;
}
