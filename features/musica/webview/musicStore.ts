import type { MusicLyrics, MusicStatus, MusicTrack } from '../../../core/src/messages.js';
import {
  LYRIC_BUBBLE_HIDDEN_KEY,
  LYRIC_LEAD_MS,
  LYRIC_NOTE,
  MUSIC_COLUMN_HIDDEN_KEY,
  MUSIC_PAUSE_HIDE_SEC,
} from './constants.js';
import { rememberPlayerShown } from './playerFloors.js';

type SpriteData = string[][];

export interface MusicState {
  status?: MusicStatus;
  track?: MusicTrack;
  /** When the current report arrived (ms): the progress bar runs from here. */
  receivedAt: number;
  /** The jukebox whose style menu is open (its uid in the layout), if any. */
  jukeboxPickerUid?: string;
  /** Since when the track has been paused (ms), for hiding the column. */
  pausedSince?: number;
  /** The cover reduced to pixel art for the office's ALBUM_FRAME (null while decoding / none). */
  coverSprite: SpriteData | null;
  /** The viewer hid the column with a click on the turntable (remembered in this browser). */
  columnHidden: boolean;
  /** The viewer turned off the lyric bubble in Settings (remembered in this browser; on by default). */
  lyricBubbleHidden?: boolean;
  /** Grows when a floor's player is turned on or off, or the layout editor opens or closes: the office redraws. */
  playersVersion?: number;
  /** The layout editor is open: every player is drawn, so nothing gets placed on top of a hidden one. */
  editingLayout?: boolean;
  /** Lyrics of the current track (none until they arrive, or when there aren't any). */
  lyrics?: MusicLyrics;
}

function readFlag(key: string): boolean {
  try {
    return globalThis.localStorage?.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    if (on) globalThis.localStorage?.setItem(key, '1');
    else globalThis.localStorage?.removeItem(key);
  } catch {
    // no storage (private window, tests): it just isn't remembered
  }
}

/**
 * The music state, outside React: the column reads it through
 * useSyncExternalStore and OfficeState reads it every furniture tick.
 */
class MusicStore {
  private state: MusicState = {
    receivedAt: 0,
    coverSprite: null,
    columnHidden: readFlag(MUSIC_COLUMN_HIDDEN_KEY),
    lyricBubbleHidden: readFlag(LYRIC_BUBBLE_HIDDEN_KEY),
  };
  private listeners = new Set<() => void>();
  private coverOf: string | undefined;

  get = (): MusicState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(next: Partial<MusicState>): void {
    this.state = { ...this.state, ...next };
    for (const l of this.listeners) l();
  }

  /** Open / close the jukebox style menu (a click on a jukebox). */
  openJukeboxPicker(uid: string): void {
    this.set({ jukeboxPickerUid: uid });
  }

  closeJukeboxPicker(): void {
    this.set({ jukeboxPickerUid: undefined });
  }

  /** Show / hide the column (a click on the turntable). */
  toggleColumn(): void {
    const columnHidden = !this.state.columnHidden;
    writeFlag(MUSIC_COLUMN_HIDDEN_KEY, columnHidden);
    this.set({ columnHidden });
  }

  /** Turn the lyric bubble on / off (Settings → music). */
  toggleLyricBubble(): void {
    const lyricBubbleHidden = !this.state.lyricBubbleHidden;
    writeFlag(LYRIC_BUBBLE_HIDDEN_KEY, lyricBubbleHidden);
    this.set({ lyricBubbleHidden });
  }

  /** Show or take away a floor's music player (Settings, or the player's own menu). */
  setPlayerShown(office: string, floor: string, shown: boolean): void {
    rememberPlayerShown(office, floor, shown);
    this.set({ playersVersion: (this.state.playersVersion ?? 0) + 1 });
  }

  setEditingLayout(editingLayout: boolean): void {
    if (editingLayout === Boolean(this.state.editingLayout)) return;
    this.set({ editingLayout, playersVersion: (this.state.playersVersion ?? 0) + 1 });
  }

  /** Kept even without lines: "still looking" and "there are none" matter too (loader / message). */
  setLyrics(lyrics: MusicLyrics): void {
    this.set({ lyrics: lyrics.title !== undefined ? lyrics : undefined });
  }

  setStatus(status: MusicStatus): void {
    this.set({ status });
  }

  setTrack(track: MusicTrack | undefined, nowMs = Date.now()): void {
    const pausedSince = track?.isPaused
      ? this.state.track?.isPaused
        ? this.state.pausedSince
        : nowMs
      : undefined;
    this.set({ track, receivedAt: nowMs, pausedSince });
    const cover = track?.cover;
    if (cover === this.coverOf) return;
    this.coverOf = cover;
    if (!cover) {
      this.set({ coverSprite: null });
      return;
    }
    void decodeCover(cover).then((sprite) => {
      if (this.coverOf === cover) this.set({ coverSprite: sprite });
    });
  }
}

export const musicStore = new MusicStore();

/** Playing right now (not paused): the turntable spins and notes rise. */
export function isMusicPlaying(state: MusicState): boolean {
  return Boolean(state.status?.enabled !== false && state.track && !state.track.isPaused);
}

/** The column shows while something plays, and for a little while after a pause. */
export function isColumnVisible(state: MusicState, nowMs = Date.now()): boolean {
  if (!state.track || state.status?.enabled === false || state.columnHidden) return false;
  if (!state.track.isPaused) return true;
  return nowMs - (state.pausedSince ?? nowMs) < MUSIC_PAUSE_HIDE_SEC * 1000;
}

/** Where the song is now: the reported position plus the time since, while playing. */
export function playbackPositionMs(state: MusicState, nowMs = Date.now()): number {
  const t = state.track;
  if (!t) return 0;
  const pos = t.isPaused ? t.positionMs : t.positionMs + (nowMs - state.receivedAt);
  return t.durationMs > 0 ? Math.min(pos, t.durationMs) : pos;
}

/** Lyrics that belong to the track on screen (a late message from the previous song never shows). */
export function currentLyrics(state: MusicState): MusicLyrics | undefined {
  const { lyrics, track } = state;
  if (!lyrics?.lines?.length || !track) return undefined;
  return lyrics.title === track.title && lyrics.artist === track.artist ? lyrics : undefined;
}

/** Where the lyrics of the track on screen stand: on their way, here, an instrumental, or nowhere to be found. */
export function lyricsStatus(
  state: MusicState,
): 'loading' | 'ready' | 'instrumental' | 'none' | undefined {
  const { lyrics, track } = state;
  if (!track) return undefined;
  // Nothing yet about THIS song (a new one just started): they're on their way.
  if (!lyrics || lyrics.title !== track.title || lyrics.artist !== track.artist) return 'loading';
  if (lyrics.lines?.length) return 'ready';
  if (lyrics.instrumental) return 'instrumental';
  return lyrics.loading ? 'loading' : 'none';
}

/** Index of the synced line being sung now (-1 before the first one, or when not synced). */
export function currentLyricIndex(state: MusicState, nowMs = Date.now()): number {
  const lyrics = currentLyrics(state);
  if (!lyrics?.synced || !lyrics.lines) return -1;
  const pos = playbackPositionMs(state, nowMs) + LYRIC_LEAD_MS;
  let lo = 0;
  let hi = lyrics.lines.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((lyrics.lines[mid].timeMs ?? 0) <= pos) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/**
 * What the lyric bubble says right now: the synced line being sung, a note between lines (intro, solos) and for an
 * instrumental song, or null for no bubble (nothing playing, no synced lyrics, or turned off in Settings).
 */
export function lyricBubbleText(state: MusicState, nowMs = Date.now()): string | null {
  if (state.lyricBubbleHidden || !isMusicPlaying(state)) return null;
  if (lyricsStatus(state) === 'instrumental') return LYRIC_NOTE;
  const lyrics = currentLyrics(state);
  if (!lyrics?.synced || !lyrics.lines) return null;
  const idx = currentLyricIndex(state, nowMs);
  const text = idx >= 0 ? lyrics.lines[idx]?.text.trim() : '';
  return text || LYRIC_NOTE;
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Reduce a data-URL cover to the frame's pixel art (browser only; resolves null if it can't decode). */
async function decodeCover(dataUrl: string): Promise<SpriteData | null> {
  if (!('document' in globalThis)) return null;
  const { coverToSprite } = await import('./coverSprite.js');
  return coverToSprite(dataUrl);
}
