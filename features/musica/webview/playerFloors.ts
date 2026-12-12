/**
 * Which floors show their music player (turntable or jukebox). Remembered in this browser per office and floor. A
 * floor without its player keeps it in the saved layout: it is only left out when the office draws it, so turning it
 * back on brings it to the same place.
 */
import {
  PLAYER_FLOOR_KEY_PREFIX,
  PLAYER_OFF_BY_DEFAULT_FLOORS,
  PLAYER_STYLES,
} from './constants.js';

const PLAYER_TYPES = new Set(PLAYER_STYLES.map((s) => s.type));

/** Whether a piece type (of a layout or a drawn instance) is a music player. */
export function isPlayerType(type: string | undefined): boolean {
  return PLAYER_TYPES.has((type ?? '').split(':')[0]);
}

const keyOf = (office: string, floor: string): string =>
  `${PLAYER_FLOOR_KEY_PREFIX}${office}:${floor}`;

/** Choices made in this page, so they hold even where storage is blocked. */
const chosen = new Map<string, boolean>();

export function isPlayerShown(office: string, floor: string): boolean {
  const key = keyOf(office, floor);
  const now = chosen.get(key);
  if (now !== undefined) return now;
  try {
    const stored = globalThis.localStorage?.getItem(key);
    if (stored === '1' || stored === '0') return stored === '1';
  } catch {
    // no storage (private window): the floor's default
  }
  return !PLAYER_OFF_BY_DEFAULT_FLOORS.includes(floor);
}

export function rememberPlayerShown(office: string, floor: string, shown: boolean): void {
  const key = keyOf(office, floor);
  chosen.set(key, shown);
  try {
    globalThis.localStorage?.setItem(key, shown ? '1' : '0');
  } catch {
    // it just isn't remembered
  }
}

/** Tests only: forget the choices made in this page. */
export function forgetPlayerChoices(): void {
  chosen.clear();
}
