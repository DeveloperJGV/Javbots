import * as fs from 'fs';
import * as path from 'path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import { CoverCache } from '../../server/cover.js';
import { readMusicConfig, writeMusicConfig } from '../../server/musicConfig.js';
import { createMusicFeature } from '../../server/musicFeature.js';
import { createMusicLog, musicLogPath } from '../../server/musicLog.js';
import type { SpicetifyRunner } from '../../server/spicetify.js';
import { createFakeSpotify } from '../dobles/fakeSpotify.js';

// Spotify's Web API sometimes keeps answering the same song, "playing", without moving (seen on 5-dec-2026 stuck at
// 4:08 of 4:08 for minutes). These tests count the office's calls in that case and around it, on a fake clock.

const TEMPLATE = path.join(__dirname, '..', '..', 'spicetify', 'javbots-musica.js');
const START = Date.UTC(2026, 11, 5, 0, 0, 0);
const MIN = 60_000;
const SONG_MS = 248_000;

/** What the fake Spotify answers to "what's playing" at a given time. */
type Answer =
  | { status: 200; title: string; positionMs: number; durationMs: number; playing: boolean }
  | { status: 204 | 500 }
  | { status: 429; retryAfterSec: number };

const noSpicetify: SpicetifyRunner = async () => {
  throw new Error('spicetify: not found');
};

/** Calls per scenario, printed at the end (the report quotes them). */
const counts: string[] = [];

function setup(script: (t: number) => Answer, opts: { log?: (line: string) => void } = {}) {
  writeMusicConfig({
    ...readMusicConfig(),
    enabled: true,
    spotifyClientId: 'cid',
    spotifyRefreshToken: 'ref',
  });
  let clock = START;
  const fake = createFakeSpotify();
  const calls: number[] = [];
  const fetcher = async (
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; signal: AbortSignal },
  ) => {
    if (!url.includes('/me/player')) return fake.fetcher(url, init);
    calls.push(clock);
    const a = script(clock);
    if (a.status === 429)
      return new Response(null, {
        status: 429,
        headers: { 'Retry-After': String(a.retryAfterSec) },
      });
    if (a.status !== 200) return new Response(null, { status: a.status });
    return new Response(
      JSON.stringify({
        currently_playing_type: 'track',
        is_playing: a.playing,
        progress_ms: a.positionMs,
        device: { name: 'Bocina', type: 'Speaker', volume_percent: 40, supports_volume: true },
        item: { name: a.title, duration_ms: a.durationMs, artists: [{ name: 'Marea Norte' }] },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  const ruedaDir = process.env.JAVBOTS_RUEDA_DIR!;
  fs.mkdirSync(ruedaDir, { recursive: true });
  const covers = new CoverCache();
  covers.get = async () => 'data:image/jpeg;base64,AAAA';
  const feature = createMusicFeature({
    templatePath: TEMPLATE,
    serverUrl: () => 'http://127.0.0.1:3198',
    run: noSpicetify,
    covers,
    now: () => clock,
    spotifyFetch: fetcher,
    pollSpotify: false,
    fetchLyrics: async () => undefined,
    rueda: { dataDir: ruedaDir, platform: 'win32', timers: false, now: () => clock },
    ...(opts.log ? { log: opts.log } : {}),
  });
  const reasons: string[] = [];
  return {
    feature,
    calls,
    reasons,
    get clock() {
      return clock;
    },
    set clock(v: number) {
      clock = v;
    },
    /** What the timer does, for `ms`: ask, then wait what the rhythm says. */
    async runFor(ms: number) {
      const end = clock + ms;
      while (clock < end) {
        await feature.pollSpotify();
        const r = feature.spotifyRhythm();
        reasons.push(r.reason);
        clock = Math.min(end, clock + r.delayMs);
      }
    },
    /** Calls made in [from, to). */
    between: (from: number, to: number) => calls.filter((t) => t >= from && t < to).length,
  };
}

const stuckAt = (positionMs: number) => (): Answer => ({
  status: 200,
  title: 'La que se clavó',
  positionMs,
  durationMs: SONG_MS,
  playing: true,
});

afterEach(() => {
  writeMusicConfig({ token: readMusicConfig().token });
});

afterAll(() => {
  console.log(`[CLAVADA]\n${counts.join('\n')}`);
});

describe('Spotify stuck on the same answer', () => {
  it('stuck at its very end for 5 min: not one call per second, about 25 in all', async () => {
    const s = setup(stuckAt(SONG_MS));
    await s.runFor(5 * MIN);
    counts.push(
      `clavada en el final, 5 min: ${s.calls.length} llamadas; último minuto: ${s.between(START + 4 * MIN, START + 5 * MIN)}`,
    );
    // Before the fix: ~300 (one per second). Now: 1 s, 2 s, 5 s, then every 15 s.
    expect(s.calls.length).toBeLessThanOrEqual(25);
    expect(s.between(START + 4 * MIN, START + 5 * MIN)).toBeLessThanOrEqual(4);
    expect(s.reasons.at(-1)).toBe('stuck');
    s.feature.dispose?.();
  });

  it('stuck 3 s before its end for 5 min: the same spacing', async () => {
    const s = setup(stuckAt(SONG_MS - 3_000));
    await s.runFor(5 * MIN);
    counts.push(`clavada a 3 s del final, 5 min: ${s.calls.length} llamadas`);
    expect(s.calls.length).toBeLessThanOrEqual(25);
    s.feature.dispose?.();
  });

  it('stuck mid-song for 5 min: no more than a normal song (every 10 s or slower)', async () => {
    const s = setup(stuckAt(60_000));
    await s.runFor(5 * MIN);
    counts.push(`clavada a media canción, 5 min: ${s.calls.length} llamadas`);
    expect(s.calls.length).toBeLessThanOrEqual(31);
    s.feature.dispose?.();
  });

  it('once it moves on (a new song), the change is seen within 15 s and the normal rhythm is back', async () => {
    const turn = START + 5 * MIN;
    const s = setup((t) =>
      t < turn
        ? stuckAt(SONG_MS)()
        : {
            status: 200,
            title: 'La siguiente',
            positionMs: t - turn,
            durationMs: 200_000,
            playing: true,
          },
    );
    await s.runFor(6 * MIN);
    const seen = s.calls.find((t) => t >= turn)!;
    counts.push(`cambio de canción tras 5 min clavada: se nota a los ${(seen - turn) / 1000} s`);
    expect(seen - turn).toBeLessThanOrEqual(15_000);
    expect(s.feature.current()?.title).toBe('La siguiente');
    expect(s.feature.spotifyRhythm().reason).toBe('playing');
    s.feature.dispose?.();
  });

  it('a song end Spotify takes 2 s to turn: the next song is seen at most ~2 s after the turn', async () => {
    // A plays from START; Spotify still says "A at its end" for 2 s past its end, then B from 0.
    const aEnd = START + SONG_MS;
    const turn = aEnd + 2_000;
    const s = setup((t) =>
      t < aEnd
        ? { status: 200, title: 'A', positionMs: t - START, durationMs: SONG_MS, playing: true }
        : t < turn
          ? { status: 200, title: 'A', positionMs: SONG_MS, durationMs: SONG_MS, playing: true }
          : { status: 200, title: 'B', positionMs: t - turn, durationMs: 200_000, playing: true },
    );
    await s.runFor(SONG_MS + 20_000);
    const seen = s.calls.find((t) => t >= turn)!;
    counts.push(
      `fin de canción con 2 s de retraso de Spotify: B se nota a los ${(seen - turn) / 1000} s`,
    );
    expect(seen - turn).toBeLessThanOrEqual(2_500);
    s.feature.dispose?.();
  });

  it('a normal song is never taken for a stuck one, and a jump back (restart) is not either', async () => {
    const restart = START + 100_000;
    const s = setup((t) => ({
      status: 200,
      title: 'Normal',
      positionMs: t < restart ? t - START + 30_000 : t - restart,
      durationMs: SONG_MS,
      playing: true,
    }));
    await s.runFor(200_000);
    expect(s.reasons).not.toContain('stuck');
    s.feature.dispose?.();
  });

  it('paused (same position, not playing): the paused rhythm, not "stuck"', async () => {
    const s = setup(() => ({
      status: 200,
      title: 'En pausa',
      positionMs: 90_000,
      durationMs: SONG_MS,
      playing: false,
    }));
    await s.runFor(5 * MIN);
    expect(s.reasons).not.toContain('stuck');
    expect(s.calls.length).toBeLessThanOrEqual(21);
    s.feature.dispose?.();
  });

  it('a command while stuck: every second for 5 s, then spaced out again', async () => {
    const s = setup(stuckAt(SONG_MS));
    await s.runFor(MIN);
    const before = s.calls.length;
    await s.feature.runControl('next');
    expect(s.feature.spotifyRhythm().reason).toBe('boost');
    await s.runFor(MIN);
    counts.push(
      `comando con la canción clavada: ${s.calls.length - before} llamadas en el minuto siguiente`,
    );
    // The command itself (1) + ~5 boost questions + the stuck spacing again.
    expect(s.calls.length - before).toBeLessThanOrEqual(14);
    expect(s.reasons.at(-1)).toBe('stuck');
    s.feature.dispose?.();
  });
});

describe('Spotify failing', () => {
  it('a song playing, then 5 min of 5xx answers: it backs off instead of asking every second', async () => {
    const failFrom = START + 10_000;
    const s = setup((t) =>
      t < failFrom
        ? {
            status: 200,
            title: 'Sonando',
            positionMs: 60_000 + (t - START),
            durationMs: SONG_MS,
            playing: true,
          }
        : { status: 500 },
    );
    await s.runFor(10_000 + 5 * MIN);
    const failing = s.between(failFrom, failFrom + 5 * MIN);
    counts.push(`5 min de errores 5xx con canción sonando: ${failing} llamadas`);
    // Before: every 10 s until the song "should have ended", then every second (~130). Now: 2, 4, 8 s, then 15 s.
    expect(failing).toBeLessThanOrEqual(30);
    s.feature.dispose?.();
  });

  it('one failed answer while playing does not change the normal rhythm', async () => {
    let fail = false;
    const s = setup((t) =>
      fail
        ? { status: 500 }
        : {
            status: 200,
            title: 'Sonando',
            positionMs: t - START,
            durationMs: SONG_MS,
            playing: true,
          },
    );
    await s.feature.pollSpotify();
    expect(s.feature.spotifyPollDelay()).toBe(10_000);
    fail = true;
    s.clock += 10_000;
    await s.feature.pollSpotify();
    expect(s.feature.spotifyPollDelay()).toBe(10_000);
    fail = false;
    s.clock += 10_000;
    await s.feature.pollSpotify();
    expect(s.feature.spotifyRhythm()).toMatchObject({ reason: 'playing', delayMs: 10_000 });
    s.feature.dispose?.();
  });
});

describe('the music log', () => {
  it('says when the song changes, when the rhythm changes and why, with no token', async () => {
    const lines: string[] = [];
    const turn = START + 2 * MIN;
    const s = setup(
      (t) =>
        t < turn
          ? stuckAt(SONG_MS)()
          : {
              status: 200,
              title: 'Otra',
              positionMs: t - turn,
              durationMs: 200_000,
              playing: true,
            },
      { log: (line) => lines.push(line) },
    );
    await s.runFor(3 * MIN);
    const text = lines.join('\n');
    expect(text).toContain('canción: La que se clavó — Marea Norte (API)');
    expect(text).toContain('ritmo: Spotify repite la misma respuesta sin avanzar');
    expect(text).toContain('canción: Otra — Marea Norte (API)');
    expect(text).toContain('ritmo: sonando');
    // A line per change, not per question.
    expect(lines.length).toBeLessThanOrEqual(8);
    expect(text).not.toContain(readMusicConfig().token);
    expect(text).not.toMatch(/Bearer|access_token|refresh/i);
    s.feature.dispose?.();
  });

  it('a 429, a long wait and the spent budget go to the log', async () => {
    const lines: string[] = [];
    let answer: Answer = { status: 429, retryAfterSec: 3 };
    const s = setup(() => answer, { log: (line) => lines.push(line) });
    await s.feature.pollSpotify();
    expect(lines.join('\n')).toContain('429: Spotify pidió esperar 3 s');
    answer = { status: 429, retryAfterSec: 600 };
    await s.feature.pollSpotify();
    expect(lines.join('\n')).toContain('ritmo: Spotify pidió esperar');
    // Ten minutes later the wait is over; then the hour's budget is spent with commands.
    s.clock += 10 * MIN + 1_000;
    answer = { status: 204 };
    for (let i = 0; i < 600; i++) await s.feature.runControl('next');
    await s.feature.pollSpotify();
    expect(lines.join('\n')).toMatch(/tope de la hora alcanzado \(esta hora \d+ de 600\)/);
    s.feature.dispose?.();
  });

  it('the file stays small: past its size it moves to .1 and starts over', () => {
    const file = path.join(path.dirname(musicLogPath()), 'prueba-bitacora.log');
    fs.rmSync(file, { force: true });
    fs.rmSync(`${file}.1`, { force: true });
    const log = createMusicLog({ file, now: () => START, maxBytes: 1_000 });
    for (let i = 0; i < 100; i++) log(`renglón ${i} con algo de texto para llenar`);
    expect(fs.statSync(file).size).toBeLessThanOrEqual(1_000);
    expect(fs.statSync(`${file}.1`).size).toBeLessThanOrEqual(1_000);
    expect(fs.readFileSync(file, 'utf8')).toContain('renglón 99');
    fs.rmSync(file, { force: true });
    fs.rmSync(`${file}.1`, { force: true });
  });
});
