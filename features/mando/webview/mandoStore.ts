import type {
  MandoCanal,
  MandoCandado,
  MandoLista,
  MandoProyectos,
  MandoQueViene,
  MandoStatus,
  MandoTaller,
  OtraOficina,
} from '../../../core/src/messages.js';
import type { FurnitureInstance } from '../../../webview-ui/src/office/types.js';
import { agendaStore } from '../../agenda/webview/agendaStore.js';
import { connectionsStore } from '../../conexiones/webview/connectionsStore.js';
import { canalLetrero } from './canalTexto.js';
import {
  CANAL_AVISO_MS,
  MANDO_CANAL,
  MANDO_CONSOLE_AGENDA,
  MANDO_DEFAULT_GUIDE_NAME,
  MANDO_DEFAULT_HELPERS,
  MANDO_GUIDE,
  MANDO_HELPER_TYPES,
  MANDO_HELPER_VISITA_TYPES,
  MANDO_SPACE_WINDOW,
  MANDO_TAB_OF,
  MANDO_TABS,
  type MandoTab,
  VISITA_MARGEN,
} from './constants.js';
import { type CieloVentana, letreroVentana } from './monitorAzotea.js';
import { ayudanteDeOtraOficina } from './otraOficinaAyudante.js';
import { clearHelperState, type HelperId, setHelperState } from './personajes/estados.js';
import { pedirGlobo } from './personajes/globo.js';
import { CONSOLAS, datoConsola, type FuentesPuente, hoyLocal } from './puente/datos.js';

const baseType = (type: string | undefined): string => (type ?? '').split(':')[0];

/** The two helpers' visible names and which one is this office's machine (mando.json, ajustes.ayudantes). */
export interface MandoAyudantes {
  a: string;
  b: string;
  local: 'a' | 'b';
}

/** What each helper is doing, as last drawn (personajes/vivo.ts). */
export type MandoAyudantesInfo = Record<'a' | 'b', { estado: string; detalle: string }>;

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
  /** The helpers' channel: who and when; the texts only while the server sends them to this page. */
  canal?: MandoCanal;
  /** A message just came: its piece blinks until then, in this page's clock. */
  canalAvisaHasta?: number;
  /** The other office as the connections board last checked it (features/conexiones). */
  otraOficina?: OtraOficina;
  /** The guide's reminder that Google is still connected, only while it is due. */
  avisoGoogle?: { desde: string };
  /** The HQ is open (the guide lowers its glasses, its tube turns magenta). The lock that sets it comes later. */
  abierto: boolean;
  /** The helpers' names and which one is this office's. */
  ayudantes: MandoAyudantes;
}

/** The HQ floor (features/mando), outside React: the panel reads it, the office asks it what a click opens. */
class MandoStore {
  private state: MandoState = {
    guia: MANDO_DEFAULT_GUIDE_NAME,
    open: false,
    tab: 'lista',
    enviando: false,
    revelados: {},
    abierto: false,
    ayudantes: { ...MANDO_DEFAULT_HELPERS },
  };
  private ayudantesInfo: MandoAyudantesInfo | null = null;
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
    // What was there when the page opened isn't news; only a message newer than the last one seen
    const visto = this.state.canal && (this.state.canal.mensajes.at(-1)?.ts ?? 0);
    const nuevo = visto !== undefined && (status.canal?.mensajes.at(-1)?.ts ?? 0) > visto;
    this.set({
      // Always what came last: closed, the server sends no texts and none stay here
      canal: status.canal,
      ...(nuevo && !(this.state.open && this.state.tab === 'canal')
        ? { canalAvisaHasta: Date.now() + CANAL_AVISO_MS }
        : {}),
      guia: status.guia || MANDO_DEFAULT_GUIDE_NAME,
      ...(status.lista ? { lista: status.lista } : {}),
      ...(status.queViene ? { queViene: status.queViene } : {}),
      ...(status.proyectos ? { proyectos: status.proyectos } : {}),
      ...(status.ayudantes ? { ayudantes: status.ayudantes } : {}),
      ...(status.taller ? { taller: status.taller } : {}),
      ...(status.candado
        ? {
            candado: status.candado,
            // The guide's open face follows the lock as the server sees it for this page
            abierto: status.candado.abierto,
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
      avisoGoogle: status.avisoGoogle,
    });
    if (status.ayudantes) this.alimentarOtra();
  }

  /** The other office, as the connections board last checked it. */
  setOtraOficina(otraOficina: OtraOficina | undefined): void {
    if (JSON.stringify(otraOficina) === JSON.stringify(this.state.otraOficina)) return;
    this.set({ otraOficina });
    this.alimentarOtra();
  }

  /** The helper that isn't this office's: fed by the board's check of the other office, once there is one. */
  private ayudanteOtra: HelperId | null = null;
  private alimentarOtra(): void {
    const o = this.state.otraOficina;
    if (!o) return;
    const id: HelperId = this.state.ayudantes.local === 'a' ? 'b' : 'a';
    if (this.ayudanteOtra && this.ayudanteOtra !== id) clearHelperState(this.ayudanteOtra);
    this.ayudanteOtra = id;
    const { estado, detalle } = ayudanteDeOtraOficina(o);
    setHelperState(id, estado, detalle);
  }

  /** A change went to the server: the panel waits for the list again. */
  sent(): void {
    this.set({ enviando: true });
  }

  open(tab?: MandoTab): void {
    this.set({ open: true, tab: tab ?? this.state.tab });
    this.canalVisto();
  }

  /** Opens the panel for a clicked piece, on its part's tab. */
  openFor(type: string | undefined): void {
    // A helper visiting another floor only says how it is: no panel, so the lock stays as it is
    const visita = MANDO_HELPER_VISITA_TYPES[baseType(type)];
    if (visita) {
      pedirGlobo(visita);
      return;
    }
    // The bridge's agenda console opens the agenda's own panel (its room is down the bridge's door)
    if (baseType(type) === MANDO_CONSOLE_AGENDA) {
      this.close();
      agendaStore.open();
      return;
    }
    const tab = MANDO_TAB_OF[baseType(type)];
    // The workshop's own pieces open its list, not the last device seen
    this.set({
      open: true,
      tab: tab ?? this.state.tab,
      ...(tab === 'taller' ? { aparato: undefined } : {}),
    });
    this.canalVisto();
  }

  /** Opens the workshop tab on a device's page (a device clicked in the room). */
  abrirAparato(id: string): void {
    this.set({ open: true, tab: 'taller', aparato: id });
  }

  /** The workshop tab shows a device's page, or the list (undefined). */
  verAparato(id: string | undefined): void {
    this.set({ aparato: id });
  }

  /** Opens or closes the HQ (the guide's open face). */
  setAbierto(abierto: boolean): void {
    if (abierto !== this.state.abierto) this.set({ abierto });
  }

  /** What the helpers are doing now (no listeners: it changes with every frame drawn). */
  setAyudantesInfo(info: MandoAyudantesInfo): void {
    this.ayudantesInfo = info;
  }

  /** What a helper says on hover: its name, what it is doing and why. */
  ayudanteHint(id: 'a' | 'b'): string {
    const nombre = this.state.ayudantes[id];
    const info = this.ayudantesInfo?.[id];
    return info ? `${nombre} · ${info.estado} (${info.detalle})` : nombre;
  }

  setTab(tab: MandoTab): void {
    this.set({ tab });
    this.canalVisto();
  }

  /** The channel is on screen: its piece stops blinking. */
  private canalVisto(): void {
    if (this.state.open && this.state.tab === 'canal' && this.state.canalAvisaHasta)
      this.set({ canalAvisaHasta: undefined });
  }

  close(): void {
    this.set({ open: false });
  }
}

export const mandoStore = new MandoStore();

/** A piece that opens the panel: the guide, a helper, the main piece of a part of the floor or a bridge window. */
/** A helper drawn as visiting another floor (the roof). */
export const isMandoVisita = (type: string | undefined): boolean =>
  baseType(type) in MANDO_HELPER_VISITA_TYPES;

/** A visiting helper walks, and runs when it leaves: a click anywhere on its box (and a little around) is on it. */
export function tocaVisita(
  f: Pick<FurnitureInstance, 'type' | 'x' | 'y' | 'sprite'>,
  worldX: number,
  worldY: number,
): boolean {
  if (!isMandoVisita(f.type)) return false;
  const m = VISITA_MARGEN;
  const w = f.sprite[0]?.length ?? 0;
  return (
    worldX >= f.x - m &&
    worldX < f.x + w + m &&
    worldY >= f.y - m &&
    worldY < f.y + f.sprite.length + m
  );
}

export const isMandoFurniture = (type: string | undefined): boolean =>
  baseType(type) in MANDO_TAB_OF ||
  baseType(type) in MANDO_HELPER_TYPES ||
  baseType(type) in MANDO_HELPER_VISITA_TYPES ||
  baseType(type) === MANDO_SPACE_WINDOW ||
  baseType(type) === MANDO_CONSOLE_AGENDA;

/** What the bridge's consoles count: the HQ's parts, the connections board and the agenda, as they are now. */
export function fuentesPuente(): FuentesPuente {
  const s = mandoStore.get();
  return {
    lista: s.lista,
    queViene: s.queViene,
    proyectos: s.proyectos,
    taller: s.taller,
    tablero: connectionsStore.get().tablero,
    agenda: agendaStore.get().status,
    hoy: hoyLocal(),
  };
}

/** The hover sign of a device in the workshop: its name. */
export const aparatoHint = (id: string): string =>
  mandoStore.get().taller?.aparatos.find((a) => a.id === id)?.nombre ?? 'Taller';

/** The hover sign of a piece: the guide says its name, the others what their part is. */
export function mandoHint(type: string, guia: string, cielo: CieloVentana = 'day'): string {
  const base = baseType(type);
  if (base === MANDO_GUIDE) return guia;
  if (base === MANDO_SPACE_WINDOW) return letreroVentana(cielo);
  const consola = CONSOLAS.find((k) => k.tipo === base);
  if (consola) return datoConsola(consola.rol, fuentesPuente()).texto;
  // Visiting: only its name; what it has pending stays in the HQ
  const visita = MANDO_HELPER_VISITA_TYPES[base];
  if (visita) return mandoStore.get().ayudantes[visita];
  if (base === MANDO_CANAL) {
    const { canal, ayudantes } = mandoStore.get();
    return canalLetrero(canal, ayudantes);
  }
  const helper = MANDO_HELPER_TYPES[base];
  if (helper) return mandoStore.ayudanteHint(helper);
  const tab = MANDO_TAB_OF[base];
  return MANDO_TABS.find((t) => t.id === tab)?.hint ?? guia;
}
