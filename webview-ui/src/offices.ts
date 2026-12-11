/**
 * Which office (building) and floor this page shows (core/src/offices.ts). The page asks for an office with
 * `?oficina=` and a floor of it with `?piso=` (both remembered per browser, the floor per office) and the server
 * answers with officesLoaded: the offices it has, their floors, and the office and floor it gave this page (the
 * main office and the ground floor when the asked ones don't exist). Switching reloads the page. VS Code always
 * shows the main office's ground floor. Agents are only drawn on the ground floor: that's where their seats are.
 */
import type { FloorInfo, OfficeInfo } from '../../core/src/messages.js';
import {
  floorButton,
  GROUND_FLOOR,
  MAIN_OFFICE,
  sitsInOffice,
  sortFloorsTopDown,
} from '../../core/src/offices.js';
import {
  ELEVATOR_TRIP_MAX_AGE_MS,
  FLOOR_STORAGE_KEY_PREFIX,
  FLOOR_URL_PARAM,
  GROUND_FLOOR_BUTTON,
  GROUND_FLOOR_LABEL,
  OFFICE_STORAGE_KEY,
  OFFICE_URL_PARAM,
} from './constants.js';
import { isBrowserRuntime } from './runtime.js';

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage blocked
  }
}

function readRequested(): string {
  if (!isBrowserRuntime || typeof window === 'undefined') return MAIN_OFFICE; // VS Code, Node tests
  const fromUrl = new URLSearchParams(window.location.search).get(OFFICE_URL_PARAM);
  return fromUrl || (readStored(OFFICE_STORAGE_KEY) ?? MAIN_OFFICE);
}

function readRequestedFloor(office: string): string {
  if (!isBrowserRuntime || typeof window === 'undefined') return GROUND_FLOOR;
  const fromUrl = new URLSearchParams(window.location.search).get(FLOOR_URL_PARAM);
  return fromUrl || (readStored(FLOOR_STORAGE_KEY_PREFIX + office) ?? GROUND_FLOOR);
}

/** The office this page asks for (fixed for the life of the page; the server may answer with the main one). */
export const requestedOffice: string = readRequested();
/** The floor of that office this page asks for (the server may answer with the ground floor). */
export const requestedFloor: string = readRequestedFloor(requestedOffice);

export interface OfficesState {
  /** The office the server gave this page. */
  current: string;
  /** The floor of it the server gave this page. */
  floor: string;
  offices: OfficeInfo[];
  /** Floors of the main office besides the ground floor, top floor first. */
  mainFloors?: FloorInfo[];
  mainLabel?: string;
  mainTitle?: string;
}

/** An office's floors besides the ground floor, top floor first. */
export function floorsOf(state: OfficesState, office: string): FloorInfo[] {
  if (office === MAIN_OFFICE) return state.mainFloors ?? [];
  return state.offices.find((o) => o.id === office)?.floors ?? [];
}

class OfficesStore {
  private state: OfficesState = {
    current: requestedOffice,
    floor: requestedFloor,
    offices: [],
  };
  private listeners = new Set<() => void>();

  get = (): OfficesState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(next: OfficesState): void {
    this.state = next;
    for (const l of this.listeners) l();
  }

  /** Whether this page shows its office's ground floor (the only one with agents). */
  onGroundFloor(): boolean {
    return this.state.floor === GROUND_FLOOR;
  }

  /** Whether an agent of this Claude Code profile is drawn in this page (its office, on the ground floor). */
  sitsHere(profile: string | undefined): boolean {
    return this.onGroundFloor() && sitsInOffice(profile, this.state.current, this.state.offices);
  }
}

export const officesStore = new OfficesStore();

function remember(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* the URL still carries it */
  }
}

/**
 * Runs before the page leaves for another floor or office; it calls `go` when the page may leave. `toFloor` is the
 * floor it goes to in this same office, or null for another office.
 */
type BeforeLeave = (go: () => void, toFloor: string | null) => void;
let beforeLeave: BeforeLeave | null = null;
let leaving = false;

/** Lets something finish before the page changes floor or office (office/owner walks out first). */
export function setBeforeLeave(handler: BeforeLeave | null): void {
  beforeLeave = handler;
}

/** The buttons of this page's building (office/elevator's display), top floor first, with their floor ids. */
export function buildingButtons(): Array<{ id: string; button: string }> {
  const state = officesStore.get();
  const ground: FloorInfo = {
    id: GROUND_FLOOR,
    level: 0,
    button: GROUND_FLOOR_BUTTON,
    label: GROUND_FLOOR_LABEL,
  };
  return sortFloorsTopDown([ground, ...floorsOf(state, state.current)]).map((f) => ({
    id: f.id,
    button: floorButton(f),
  }));
}

/** The button of a floor of this page's building ('' when unknown). */
export function floorButtonOf(floor: string): string {
  return buildingButtons().find((f) => f.id === floor)?.button ?? '';
}

/** The ride a page leaves on, kept for the next page (office/elevator: its display counts the floors). */
const TRIP_KEY = 'pixel-agents.elevatorTrip';

function saveTrip(toOffice: string): void {
  const { current, floor } = officesStore.get();
  if (toOffice !== current) return;
  try {
    window.sessionStorage.setItem(
      TRIP_KEY,
      JSON.stringify({ office: current, from: floor, at: Date.now() }),
    );
  } catch {
    /* no trip: the next page just opens its doors */
  }
}

/** The floor this page came up or down from by elevator (read once; null after a reload or from another office). */
export function takeArrivalTrip(): string | null {
  try {
    const raw = window.sessionStorage.getItem(TRIP_KEY);
    window.sessionStorage.removeItem(TRIP_KEY);
    if (!raw) return null;
    const trip = JSON.parse(raw) as { office?: string; from?: string; at?: number };
    const { current, floor } = officesStore.get();
    if (trip.office !== current || typeof trip.from !== 'string' || trip.from === floor)
      return null;
    if (typeof trip.at !== 'number' || Date.now() - trip.at > ELEVATOR_TRIP_MAX_AGE_MS) return null;
    return trip.from;
  } catch {
    return null;
  }
}

/** Leaves through the handler, once: a second click while leaving does nothing. */
function leaveTo(url: URL): void {
  if (leaving) return;
  leaving = true;
  const toOffice = url.searchParams.get(OFFICE_URL_PARAM) ?? officesStore.get().current;
  saveTrip(toOffice);
  const toFloor =
    toOffice === officesStore.get().current
      ? (url.searchParams.get(FLOOR_URL_PARAM) ?? GROUND_FLOOR)
      : null;
  const go = () => window.location.assign(url.toString());
  if (!beforeLeave) {
    go();
    return;
  }
  try {
    beforeLeave(go, toFloor);
  } catch {
    go();
  }
}

/** Goes to another office, on the floor this browser last saw there (the ground floor the first time). */
export function switchOffice(office: string): void {
  if (office === officesStore.get().current) return;
  remember(OFFICE_STORAGE_KEY, office);
  const url = new URL(window.location.href);
  url.searchParams.set(OFFICE_URL_PARAM, office);
  url.searchParams.delete(FLOOR_URL_PARAM);
  leaveTo(url);
}

/** Goes to another floor of this page's office. */
export function switchFloor(floor: string): void {
  const { current, floor: here } = officesStore.get();
  if (floor === here) return;
  remember(FLOOR_STORAGE_KEY_PREFIX + current, floor);
  const url = new URL(window.location.href);
  url.searchParams.set(OFFICE_URL_PARAM, current);
  if (floor === GROUND_FLOOR) url.searchParams.delete(FLOOR_URL_PARAM);
  else url.searchParams.set(FLOOR_URL_PARAM, floor);
  leaveTo(url);
}
