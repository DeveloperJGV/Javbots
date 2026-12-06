import {
  SPOTIFY_BOOST_POLL_MS,
  SPOTIFY_BUDGET_FULL_MS,
  SPOTIFY_BUDGET_SLOW_AT,
  SPOTIFY_BUDGET_SLOW_MS,
  SPOTIFY_EXTENSION_FRESH_MS,
  SPOTIFY_IDLE_POLL_MAX_MS,
  SPOTIFY_IDLE_POLL_MIN_MS,
  SPOTIFY_IDLE_POLL_MS,
  SPOTIFY_PLAYING_POLL_MAX_MS,
  SPOTIFY_POLL_MIN_MS,
  SPOTIFY_SONG_END_MARGIN_MS,
  SPOTIFY_STUCK_STEPS_MS,
} from './constants.js';

/** What the office knows when it decides when to ask Spotify's Web API again. */
export interface RhythmInput {
  /** ms epoch. */
  now: number;
  /** Last report from the extension (ms epoch, 0 = never). */
  lastExtensionAt: number;
  /** The song playing and how much of it is left, or null when paused or nothing plays. */
  playing: { remainingMs: number } | null;
  /** Answers in a row that repeated the same song without moving while it says "playing" (0 = it moves). */
  stuck?: number;
  /** Questions in a row that got no good answer (5xx, network, short 429): each doubles the wait, up to idleMs. */
  failures?: number;
  /** A command was just given: ask fast until then (ms epoch). */
  boostUntil: number;
  /** How long Spotify still asks to wait (a 429), in ms. */
  blockedMs: number;
  /** Paused or nothing playing (already bounded, see idlePollMs). */
  idleMs: number;
  /** The office's calls this hour, its budget and how long until the hour turns. */
  budget: { used: number; limit: number; hourEndsInMs: number };
}

/** Why the next question waits what it waits (tests and the log read it). */
export type RhythmReason = 'blocked' | 'extension' | 'boost' | 'stuck' | 'playing' | 'idle';

export interface Rhythm {
  delayMs: number;
  reason: RhythmReason;
  /** False when the next round must not call the API (the extension is the source, or the budget is spent). */
  ask: boolean;
}

/** music.json `spotifyIdlePollMs`, bounded; the default when it is missing or not a number. */
export function idlePollMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return SPOTIFY_IDLE_POLL_MS;
  return Math.round(Math.min(SPOTIFY_IDLE_POLL_MAX_MS, Math.max(SPOTIFY_IDLE_POLL_MIN_MS, value)));
}

/**
 * When to ask Spotify's Web API again, and whether to ask at all. The extension, while it reports (in any state),
 * is the source and nothing is asked; a 429 is waited out whole; right after a command it asks every second for a
 * moment; while a song plays it asks right when it ends (at most every 10 s); paused or silent, every idleMs.
 * When Spotify keeps answering the same song without moving (stuck, even at its end), it waits 2 s, 5 s, then idleMs:
 * otherwise "what is left" never drops and it would ask every second for as long as Spotify stays stuck.
 * Failed questions in a row wait at least 2 s, 4 s, 8 s… up to idleMs: a song that "should have ended" while
 * Spotify fails no longer means a question every second.
 * The hour's budget comes last: from 80 % on at least 20 s, and once spent, nothing until the hour turns.
 */
export function spotifyRhythm(i: RhythmInput): Rhythm {
  if (i.blockedMs > 0)
    return {
      delayMs: Math.max(SPOTIFY_POLL_MIN_MS, i.blockedMs + SPOTIFY_SONG_END_MARGIN_MS),
      reason: 'blocked',
      ask: true,
    };
  const extensionAge = i.now - i.lastExtensionAt;
  if (i.lastExtensionAt > 0 && extensionAge < SPOTIFY_EXTENSION_FRESH_MS)
    // Look again right after it would go stale: if it keeps reporting, still nothing is asked.
    return {
      delayMs: Math.max(SPOTIFY_POLL_MIN_MS, SPOTIFY_EXTENSION_FRESH_MS - extensionAge + 1),
      reason: 'extension',
      ask: false,
    };
  let delayMs: number;
  let reason: RhythmReason;
  if (i.boostUntil > i.now) {
    delayMs = SPOTIFY_BOOST_POLL_MS;
    reason = 'boost';
  } else if (i.playing && i.stuck && i.stuck > 0) {
    delayMs =
      i.stuck <= SPOTIFY_STUCK_STEPS_MS.length ? SPOTIFY_STUCK_STEPS_MS[i.stuck - 1] : i.idleMs;
    reason = 'stuck';
  } else if (i.playing) {
    delayMs = Math.max(
      SPOTIFY_POLL_MIN_MS,
      Math.min(i.playing.remainingMs + SPOTIFY_SONG_END_MARGIN_MS, SPOTIFY_PLAYING_POLL_MAX_MS),
    );
    reason = 'playing';
  } else {
    delayMs = i.idleMs;
    reason = 'idle';
  }
  if (i.failures && i.failures > 0)
    delayMs = Math.max(delayMs, Math.min(i.idleMs, SPOTIFY_POLL_MIN_MS * 2 ** i.failures));
  const share = i.budget.limit > 0 ? i.budget.used / i.budget.limit : 1;
  if (share >= 1)
    return {
      delayMs: Math.max(delayMs, SPOTIFY_BUDGET_FULL_MS, i.budget.hourEndsInMs + 1),
      reason,
      ask: false,
    };
  if (share >= SPOTIFY_BUDGET_SLOW_AT) delayMs = Math.max(delayMs, SPOTIFY_BUDGET_SLOW_MS);
  return { delayMs, reason, ask: true };
}
