import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import type {
  PlaylistTaste,
  PlaylistTasteKind,
  PlaylistTasteWhat,
} from '../../../../core/src/messages.js';
import {
  LOG_PREFIX,
  PLAYLIST_TASTE_TEXT_MAX,
  PLAYLIST_TASTES_FILE,
  PLAYLIST_TASTES_MAX,
} from '../constants.js';
import { fold } from './describe.js';

/**
 * What the owner likes and doesn't, remembered across lists (~/.pixel-agents/gustos-musica.json): artists, genres,
 * songs "like this one" and free notes ("nada de reggaetón", "más rock de los 90"). Every new list takes them into
 * account (Claude reads them all; the rules use the artists and genres). Songs never to play again stay in the bin
 * of playlists.json.
 */

export interface StoredTaste extends PlaylistTaste {
  /** ISO time it was learned. */
  at: string;
}

const KINDS: readonly PlaylistTasteKind[] = ['more', 'less'];
const WHATS: readonly PlaylistTasteWhat[] = ['artist', 'genre', 'song', 'other'];

function tastesPath(): string {
  return path.join(os.homedir(), '.pixel-agents', PLAYLIST_TASTES_FILE);
}

/** One line, no control characters, clipped. */
export function tasteText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLAYLIST_TASTE_TEXT_MAX);
}

const sameTaste = (a: { what: string; text: string }, b: { what: string; text: string }) =>
  a.what === b.what && fold(a.text) === fold(b.text);

function cleanTaste(raw: unknown): StoredTaste | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return null;
  const kind = r.kind as PlaylistTasteKind;
  const what = r.what as PlaylistTasteWhat;
  const text = tasteText(r.text);
  if (!KINDS.includes(kind) || !WHATS.includes(what) || !text) return null;
  return {
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : `g-${fold(text).slice(0, 20)}`,
    kind,
    what,
    text,
    at: typeof r.at === 'string' ? r.at : new Date(0).toISOString(),
  };
}

/** Reads the file; missing or unreadable → no tastes. Never throws. */
export function readTastes(): StoredTaste[] {
  try {
    const raw = JSON.parse(fs.readFileSync(tastesPath(), 'utf-8')) as Record<string, unknown>;
    const list = Array.isArray(raw.tastes) ? raw.tastes : [];
    return list
      .map(cleanTaste)
      .filter((t): t is StoredTaste => t !== null)
      .slice(0, PLAYLIST_TASTES_MAX);
  } catch {
    return [];
  }
}

/** Atomic write (tmp + rename), private to the user. Failures are logged, never thrown. */
export function writeTastes(tastes: StoredTaste[]): void {
  const file = tastesPath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, tastes }, null, 2) + '\n', { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    console.warn(`${LOG_PREFIX} No se pudo guardar ${PLAYLIST_TASTES_FILE}:`, err);
  }
}

/**
 * Adds what was learned, newest first. The same thing twice is kept once; the opposite of something remembered
 * replaces it ("más cumbia" after "nada de cumbia"). The oldest go when the list is full.
 */
export function addTastes(
  current: StoredTaste[],
  learned: Array<{ kind: PlaylistTasteKind; what: PlaylistTasteWhat; text: string }>,
  nowMs: number,
  rng: () => number,
): StoredTaste[] {
  let out = [...current];
  for (const l of learned) {
    const text = tasteText(l.text);
    if (!text || !KINDS.includes(l.kind) || !WHATS.includes(l.what)) continue;
    const t = { kind: l.kind, what: l.what, text };
    if (out.some((x) => x.kind === t.kind && sameTaste(x, t))) continue;
    out = out.filter((x) => !sameTaste(x, t));
    out.unshift({
      ...t,
      id: `g-${nowMs.toString(36)}-${Math.floor(rng() * 1e6).toString(36)}`,
      at: new Date(nowMs).toISOString(),
    });
  }
  return out.slice(0, PLAYLIST_TASTES_MAX);
}

/** The artist names of a song ("A, B" → ["a", "b"]), folded. */
const artistsOf = (artist: string) => artist.split(', ').map(fold).filter(Boolean);

/** Artists (folded) the owner wants `kind` of. */
export function tasteArtists(tastes: PlaylistTaste[], kind: PlaylistTasteKind): Set<string> {
  return new Set(
    tastes.filter((t) => t.kind === kind && t.what === 'artist').map((t) => fold(t.text)),
  );
}

/** Genres the owner ruled out, folded like describe's genres. */
export function avoidedGenres(tastes: PlaylistTaste[]): string[] {
  return tastes.filter((t) => t.kind === 'less' && t.what === 'genre').map((t) => fold(t.text));
}

/** Is any of the song's artists in the set? */
export function byArtistIn(song: { artist: string }, artists: Set<string>): boolean {
  return artists.size > 0 && artistsOf(song.artist).some((a) => artists.has(a));
}

/** What the page shows (without the date). */
export const toPageTaste = ({ at: _at, ...t }: StoredTaste): PlaylistTaste => t;
