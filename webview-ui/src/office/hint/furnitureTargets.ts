import { accesosStore } from '../../../../features/accesos/webview/accesosStore.js';
import { accesosHint } from '../../../../features/accesos/webview/accesosText.js';
import { agendaStore } from '../../../../features/agenda/webview/agendaStore.js';
import { bodegaStore } from '../../../../features/bodega/webview/bodegaStore.js';
import { coleccionStore } from '../../../../features/coleccion/webview/coleccionStore.js';
import { comicsStore } from '../../../../features/comics/webview/comicsStore.js';
import { concertsStore } from '../../../../features/conciertos/webview/concertsStore.js';
import { connectionsStore } from '../../../../features/conexiones/webview/connectionsStore.js';
import { resumenTablero } from '../../../../features/conexiones/webview/connectionsText.js';
import { decksStore } from '../../../../features/decks/webview/decksStore.js';
import { directorioStore } from '../../../../features/directorio/webview/directorioStore.js';
import { estudioStore } from '../../../../features/estudio/webview/estudioStore.js';
import { hintEstudio } from '../../../../features/estudio/webview/estudioText.js';
import { farmaciaStore } from '../../../../features/farmacia/webview/farmaciaStore.js';
import { FRASCO_CORCHO, FRASCO_CUENTA } from '../../../../features/frasco/webview/constants.js';
import { frascoStore } from '../../../../features/frasco/webview/frascoStore.js';
import { freelanceStore } from '../../../../features/freelance/webview/freelanceStore.js';
import { githubStore } from '../../../../features/github/webview/githubStore.js';
import { HUMO_LETRERITO, HUMO_PIEZAS } from '../../../../features/humo/webview/constants.js';
import { humoStore } from '../../../../features/humo/webview/humoStore.js';
import { JARDIN_PANEL_SECTION } from '../../../../features/jardin/webview/constants.js';
import { jardinStore, plantOfFurniture } from '../../../../features/jardin/webview/jardinStore.js';
import { librosStore } from '../../../../features/libros/webview/librosStore.js';
import {
  aparatoHint,
  mandoHint,
  mandoStore,
} from '../../../../features/mando/webview/mandoStore.js';
import { musicStore } from '../../../../features/musica/webview/musicStore.js';
// Playlist of the day (features/musica)
import { playlistStore } from '../../../../features/musica/webview/playlists/playlistStore.js';
import { ofertasStore } from '../../../../features/ofertas/webview/ofertasStore.js';
import { perfilStore } from '../../../../features/perfil/webview/perfilStore.js';
import { pomodoroStore } from '../../../../features/pomodoro/webview/pomodoroStore.js';
import { usageStore } from '../../../../features/usage/webview/usageStore.js';
import { packClick, packHint, packHover } from '../../packs/registry.js';
import { skyPhase } from '../effects/ambientFurniture.js';
import { getDayNightMode } from '../effects/effectsSettings.js';
import { currentAmbient } from '../effects/lighting.js';
import type { OfficeState } from '../engine/officeState.js';
import { HINT_LABELS } from './constants.js';

/** A piece of furniture a click does something with. */
export interface FurnitureTarget {
  /** What the hover sign says; null = no sign (a pack that gave none, Isaac's secret). */
  hint: string | null;
  /** Whether the pointer turns into a hand over it (false only for the secret). */
  hand: boolean;
  /** What the click does. */
  open: () => void;
}

/** What the office itself (not a feature store) does on a click. */
export interface FurnitureTargetActions {
  /** The activity whiteboard's panel. */
  openBoard: () => void;
  /** Isaac started his dance (its music). */
  onIsaacDance: () => void;
}

const target = (hint: string | null, open: () => void): FurnitureTarget => ({
  hint,
  hand: true,
  open,
});

/**
 * The piece under a world point that a click opens something from, with its hover sign: the one path for the hand,
 * the sign and the click (OfficeCanvas), so the three can never disagree. Characters, pets and the owner are checked
 * before this by the caller. The order is the click priority when pieces overlap.
 */
export function furnitureTargetAt(
  os: OfficeState,
  worldX: number,
  worldY: number,
  actions: FurnitureTargetActions,
): FurnitureTarget | null {
  // A helper visiting from the HQ (features/mando) walks like a character: a click on its painted pixels is its own,
  // even in front of a garden piece. Its looser box is checked with the rest of the HQ, after the pieces.
  const visita = os.mandoVisitaAt(worldX, worldY);
  if (visita !== null)
    return target(
      mandoHint(visita, mandoStore.get().guia, skyPhase(currentAmbient(getDayNightMode()))),
      () => mandoStore.openFor(visita),
    );

  // Music player (features/musica): its menu (style, show / hide the music column).
  const playerUid = os.musicPlayerUidAt(worldX, worldY);
  if (playerUid)
    return target(HINT_LABELS.musicPlayer, () => musicStore.openJukeboxPicker(playerUid));

  // Playlist of the day (features/musica): the press and the neon open the builder, the bin its contents.
  const playlistPiece = os.playlistPieceAt(worldX, worldY);
  if (playlistPiece) {
    const bin = playlistPiece === 'bin';
    return target(bin ? HINT_LABELS.playlistBin : HINT_LABELS.playlist, () =>
      playlistStore.open(bin ? 'bote' : 'armar'),
    );
  }

  // Storage shelf (features/bodega): the stored furniture.
  if (os.isBodegaAt(worldX, worldY)) return target(HINT_LABELS.bodega, () => bodegaStore.open());

  // Concert tickets (features/conciertos): the upcoming concerts.
  if (os.isConcertTicketsAt(worldX, worldY))
    return target(HINT_LABELS.concerts, () => concertsStore.open());

  // Agenda room (features/agenda): today and this week, from the console.
  if (os.isAgendaAt(worldX, worldY)) return target(HINT_LABELS.agenda, () => agendaStore.open());

  // Roof garden (features/jardin): the control screen, the shed, or a plant's own furniture.
  const jardin = os.jardinFurnitureAt(worldX, worldY);
  if (jardin !== null) return target(jardinHint(jardin), () => jardinStore.openFor(jardin));
  // The lounge's log on the roof (features/humo): the clothesline, the jars or the telescope.
  const humo = os.humoFurnitureAt(worldX, worldY);
  if (humo !== null)
    return target(HUMO_LETRERITO[HUMO_PIEZAS[humo.split(':')[0]]], () => humoStore.openFor(humo));

  // Personality screen of the freelance room (features/perfil).
  if (os.isPerfilAt(worldX, worldY)) return target(HINT_LABELS.perfil, () => perfilStore.open());

  // Pomodoro corner of the roof (features/pomodoro): the tomato timer.
  if (os.isPomodoroAt(worldX, worldY))
    return target(HINT_LABELS.pomodoro, () => pomodoroStore.open());

  // Date jar room (features/frasco): the jar opens the ideas, the cork board the memories, the countdown the dates.
  const frasco = os.frascoFurnitureAt(worldX, worldY);
  if (frasco !== null) return target(frascoHint(frasco), () => frascoStore.openFor(frasco));

  // Pharmacy room of floor 1 (features/farmacia): each piece opens the panel on its tab.
  const farmacia = os.farmaciaFurnitureAt(worldX, worldY);
  if (farmacia !== null)
    return target(farmaciaHint(farmacia), () => farmaciaStore.openFor(farmacia));

  // Video studio of the ground floor (features/estudio): each piece says its number; the microphone opens the
  // open questions, the rest the work.
  const estudio = os.estudioFurnitureAt(worldX, worldY);
  if (estudio !== null)
    return target(hintEstudio(estudio.split(':')[0], estudioStore.get().status), () =>
      estudioStore.openFor(estudio),
    );

  // HQ floor (features/mando): a device on the workshop's bench or shelf opens its page; the guide opens the panel,
  // each part's main piece opens it on its tab.
  const aparato = os.mandoAparatoAt(worldX, worldY);
  if (aparato !== null) return target(aparatoHint(aparato), () => mandoStore.abrirAparato(aparato));
  const mando = os.mandoFurnitureAt(worldX, worldY);
  if (mando !== null)
    return target(
      mandoHint(mando, mandoStore.get().guia, skyPhase(currentAmbient(getDayNightMode()))),
      () => mandoStore.openFor(mando),
    );

  // Deals kiosk (features/ofertas): search, watch and alerts.
  if (os.isOfertasAt(worldX, worldY)) return target(HINT_LABELS.ofertas, () => ofertasStore.open());

  // Deck boxes shelf (features/decks).
  if (os.isDecksAt(worldX, worldY)) return target(HINT_LABELS.decks, () => decksStore.open());

  // Game collection shelf (features/coleccion), next to the free-time TV.
  if (os.isColeccionValuableAt(worldX, worldY))
    return target(HINT_LABELS.coleccionValuable, () => coleccionStore.openValuable());
  if (os.isColeccionAt(worldX, worldY))
    return target(HINT_LABELS.coleccion, () => coleccionStore.open());

  // Comics and manga shelf (features/comics).
  if (os.isComicsAt(worldX, worldY)) return target(HINT_LABELS.comics, () => comicsStore.open());

  // Book library shelf (features/libros).
  if (os.isLibrosAt(worldX, worldY)) return target(HINT_LABELS.libros, () => librosStore.open());

  // Map table (features/accesos): the pages that run on this computer.
  if (os.isAccesosAt(worldX, worldY))
    return target(accesosHint(accesosStore.get().status), () => accesosStore.open());

  // Directorio room (features/directorio): the front desk.
  if (os.isDirectorioAt(worldX, worldY))
    return target(HINT_LABELS.directorio, () => directorioStore.open());

  // Freelance room (features/freelance): the desk with the three screens.
  if (os.isFreelanceAt(worldX, worldY))
    return target(HINT_LABELS.freelance, () => freelanceStore.open());

  // Private packs (packs/registry.ts): their own furniture, with their own sign if they give one.
  if (packHover(worldX, worldY, os))
    return target(packHint(worldX, worldY, os), () => {
      packClick(worldX, worldY, os);
    });

  // Connections rack and console (features/conexiones), on the HQ floor: they open the HQ's connections board. The
  // console's buttons are the two offices: this one (you are here) and the other one, opened in the browser when it
  // answers (never with the token).
  const consola = os.connectionsConsoleAt(worldX, worldY);
  if (consola !== null) {
    const t = connectionsStore.get().tablero;
    const abrirTablero = () => mandoStore.open('conexiones');
    if (consola === 'aqui' && t) return target(`${t.estaOficina.nombre} · aquí`, abrirTablero);
    if (consola === 'otra' && t) {
      const url = t.otraOficina.url;
      return url
        ? target(`Abrir ${t.otraOficina.nombre}`, () =>
            window.open(url, '_blank', 'noopener,noreferrer'),
          )
        : target(
            `${t.otraOficina.nombre}: ${t.otraOficina.configurada ? 'no responde' : 'sin configurar'}`,
            abrirTablero,
          );
    }
    return target(t ? resumenTablero(t.piezas) : HINT_LABELS.connections, abrirTablero);
  }
  if (os.isConnectionsRackAt(worldX, worldY))
    return target(HINT_LABELS.connections, () => mandoStore.open('conexiones'));

  // Usage meter (features/usage): the plan limits and cost per agent.
  if (os.isUsageMeterAt(worldX, worldY))
    return target(HINT_LABELS.usage, () => usageStore.setDetailOpen(true));

  // GitHub room (features/github): the detail, with the cabinet's repository first.
  const github = os.githubAt(worldX, worldY);
  if (github) return target(github.label, () => githubStore.open(github.repo));

  // Activity whiteboard.
  if (os.isBoardAt(worldX, worldY)) return target(HINT_LABELS.board, actions.openBoard);

  // Easter egg: Isaac dances after enough clicks in a row (no hand, no sign: it is a secret).
  if (os.isIsaacAt(worldX, worldY))
    return {
      hint: null,
      hand: false,
      open: () => {
        if (os.pokeIsaac() === 'dance') actions.onIsaacDance();
      },
    };

  return null;
}

/** The garden's sign: the control screen, the shed, or "Jardín: <plant name>" for a plant's furniture. */
function jardinHint(type: string): string {
  const base = type.split(':')[0];
  const section = JARDIN_PANEL_SECTION[base];
  if (section === 'hoy') return HINT_LABELS.jardinToday;
  if (section === 'inventario') return HINT_LABELS.jardinSupplies;
  const status = jardinStore.get().status;
  const id = plantOfFurniture(type, status);
  const name = status?.plants.find((p) => p.id === id)?.name;
  return name ? `${HINT_LABELS.jardinPlantPrefix}${name}` : HINT_LABELS.jardinToday;
}

/** The pharmacy's sign: which tab the piece opens. */
function farmaciaHint(type: string): string {
  const tab = farmaciaStore.tabOf(type);
  if (tab === 'tomas') return HINT_LABELS.farmaciaTomas;
  if (tab === 'compras') return HINT_LABELS.farmaciaCompras;
  return HINT_LABELS.farmacia;
}

/** The date jar room's sign: what the piece opens. */
function frascoHint(type: string): string {
  const base = type.split(':')[0];
  if (base === FRASCO_CORCHO) return HINT_LABELS.frascoCorcho;
  if (base === FRASCO_CUENTA) return HINT_LABELS.frascoCuenta;
  return HINT_LABELS.frasco;
}
