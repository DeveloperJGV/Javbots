import * as fs from 'fs';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import {
  SPOTIFY_BOOST_POLL_MS,
  SPOTIFY_BUDGET_FULL_MS,
  SPOTIFY_BUDGET_SLOW_MS,
  SPOTIFY_HOUR_BUDGET,
  SPOTIFY_IDLE_POLL_MS,
  SPOTIFY_PLAYING_POLL_MAX_MS,
  SPOTIFY_POLL_MIN_MS,
} from '../../server/constants.js';
import { CoverCache } from '../../server/cover.js';
import { type MusicConfig, readMusicConfig, writeMusicConfig } from '../../server/musicConfig.js';
import { createMusicFeature, waitText } from '../../server/musicFeature.js';
import { localHour, readSpotifyCount } from '../../server/rueda/ruedaFiles.js';
import type { SpicetifyRunner } from '../../server/spicetify.js';
import { idlePollMs, type RhythmInput, spotifyRhythm } from '../../server/spotifyRhythm.js';
import { createFakeSpotify } from '../dobles/fakeSpotify.js';

const TEMPLATE = path.join(__dirname, '..', '..', 'spicetify', 'javbots-musica.js');
const HOUR = 60 * 60_000;
const START = Date.UTC(2026, 11, 3, 6, 0, 0);

// ── The pure rule ────────────────────────────────────────────────────────────

function input(over: Partial<RhythmInput> = {}): RhythmInput {
  return {
    now: START,
    lastExtensionAt: 0,
    playing: null,
    boostUntil: 0,
    blockedMs: 0,
    idleMs: SPOTIFY_IDLE_POLL_MS,
    budget: { used: 0, limit: SPOTIFY_HOUR_BUDGET, hourEndsInMs: HOUR },
    ...over,
  };
}

describe('spotifyRhythm', () => {
  it('a fresh extension, playing or paused, means no question: it looks again once it would go stale', () => {
    const r = spotifyRhythm(input({ lastExtensionAt: START - 5_000 }));
    expect(r).toEqual({ delayMs: 15_001, reason: 'extension', ask: false });
    // Even right after a command or with a song playing: the extension already tells.
    expect(
      spotifyRhythm(
        input({
          lastExtensionAt: START - 19_500,
          boostUntil: START + 5_000,
          playing: { remainingMs: 2_000 },
        }),
      ),
    ).toEqual({ delayMs: SPOTIFY_POLL_MIN_MS, reason: 'extension', ask: false });
    // Stale (20 s or more): the API takes over.
    expect(spotifyRhythm(input({ lastExtensionAt: START - 20_000 })).reason).toBe('idle');
  });

  it('playing through the API: right when the song ends (+0.5 s), at most every 10 s, at least 1 s', () => {
    expect(spotifyRhythm(input({ playing: { remainingMs: 120_000 } }))).toEqual({
      delayMs: SPOTIFY_PLAYING_POLL_MAX_MS,
      reason: 'playing',
      ask: true,
    });
    expect(spotifyRhythm(input({ playing: { remainingMs: 4_200 } })).delayMs).toBe(4_700);
    expect(spotifyRhythm(input({ playing: { remainingMs: 100 } })).delayMs).toBe(
      SPOTIFY_POLL_MIN_MS,
    );
    // Overdue (the song should have ended already): still never below 1 s.
    expect(spotifyRhythm(input({ playing: { remainingMs: -3_000 } })).delayMs).toBe(
      SPOTIFY_POLL_MIN_MS,
    );
  });

  it('after a command: 1 s while the boost lasts, then back to the normal rhythm', () => {
    expect(spotifyRhythm(input({ boostUntil: START + 4_000 }))).toEqual({
      delayMs: SPOTIFY_BOOST_POLL_MS,
      reason: 'boost',
      ask: true,
    });
    expect(spotifyRhythm(input({ boostUntil: START })).reason).toBe('idle');
  });

  it('paused or silent: 15 s by default, music.json can change it within 5-60 s', () => {
    expect(spotifyRhythm(input()).delayMs).toBe(15_000);
    expect(idlePollMs(undefined)).toBe(15_000);
    expect(idlePollMs('20000')).toBe(15_000);
    expect(idlePollMs(20_000)).toBe(20_000);
    expect(idlePollMs(1_000)).toBe(5_000);
    expect(idlePollMs(600_000)).toBe(60_000);
    expect(spotifyRhythm(input({ idleMs: idlePollMs(30_000) })).delayMs).toBe(30_000);
  });

  it('blocked by a 429: what is left plus 0.5 s, before any other rule', () => {
    expect(spotifyRhythm(input({ blockedMs: 1_788_000, boostUntil: START + 5_000 }))).toMatchObject(
      { delayMs: 1_788_500, reason: 'blocked' },
    );
  });

  it('budget: from 80 % at least 20 s; at 100 % nothing until the hour turns (never past the budget)', () => {
    const at = (used: number, over: Partial<RhythmInput> = {}) =>
      spotifyRhythm(input({ budget: { used, limit: 600, hourEndsInMs: 25 * 60_000 }, ...over }));
    expect(at(479, { playing: { remainingMs: 60_000 } }).delayMs).toBe(10_000);
    expect(at(480, { playing: { remainingMs: 60_000 } }).delayMs).toBe(SPOTIFY_BUDGET_SLOW_MS);
    expect(at(480, { boostUntil: START + 5_000 }).delayMs).toBe(SPOTIFY_BUDGET_SLOW_MS);
    expect(at(480, { idleMs: 30_000 }).delayMs).toBe(30_000);
    expect(at(600)).toEqual({ delayMs: 25 * 60_000 + 1, reason: 'idle', ask: false });
    expect(
      spotifyRhythm(input({ budget: { used: 650, limit: 600, hourEndsInMs: 10_000 } })),
    ).toMatchObject({ delayMs: SPOTIFY_BUDGET_FULL_MS, ask: false });
  });
});

// ── The feature, with a Spotify double ───────────────────────────────────────

const noSpicetify: SpicetifyRunner = async () => {
  throw new Error('spicetify: not found');
};

function fakeCovers() {
  const covers = new CoverCache();
  covers.get = async () => 'data:image/jpeg;base64,AAAA';
  return covers;
}

/** Songs of invented lengths, played back to back from START. */
const SONGS = [183_000, 241_500, 150_200, 312_000, 205_700];
function songAt(t: number) {
  const loop = SONGS.reduce((a, b) => a + b, 0);
  let pos = (t - START) % loop;
  let i = 0;
  while (pos >= SONGS[i]) pos -= SONGS[i++];
  return { i, positionMs: pos, durationMs: SONGS[i] };
}

type Mode = 'idle' | 'playing';
const ruedaDir = () => process.env.JAVBOTS_RUEDA_DIR!;

function setup(opts: { mode?: Mode; config?: Partial<MusicConfig> } = {}) {
  writeMusicConfig({
    ...readMusicConfig(),
    enabled: true,
    spotifyClientId: 'cid',
    spotifyRefreshToken: 'ref',
    ...opts.config,
  });
  let clock = START;
  let mode: Mode = opts.mode ?? 'idle';
  let limited = 0;
  const fake = createFakeSpotify();
  const player: number[] = [];
  const playerCalls: string[] = [];
  const fetcher = async (
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; signal: AbortSignal },
  ) => {
    if (!url.includes('/me/player')) return fake.fetcher(url, init);
    player.push(clock);
    playerCalls.push(
      `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^.*\/v1/, '')}${new URL(url).search}`,
    );
    if (limited > 0) {
      limited--;
      return new Response(null, { status: 429, headers: { 'Retry-After': '4320' } });
    }
    if (mode === 'idle') return new Response(null, { status: 204 });
    const s = songAt(clock);
    return new Response(
      JSON.stringify({
        currently_playing_type: 'track',
        is_playing: true,
        progress_ms: s.positionMs,
        device: { name: 'Bocina', type: 'Speaker', volume_percent: 40, supports_volume: true },
        item: {
          name: `Canción ${s.i + 1}`,
          duration_ms: s.durationMs,
          artists: [{ name: 'Marea Norte' }],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };
  fs.mkdirSync(ruedaDir(), { recursive: true });
  const feature = createMusicFeature({
    templatePath: TEMPLATE,
    serverUrl: () => 'http://127.0.0.1:3198',
    run: noSpicetify,
    covers: fakeCovers(),
    now: () => clock,
    spotifyFetch: fetcher,
    pollSpotify: false,
    fetchLyrics: async () => undefined,
    rueda: { dataDir: ruedaDir(), platform: 'win32', timers: false, now: () => clock },
  });
  return {
    feature,
    player,
    playerCalls,
    get clock() {
      return clock;
    },
    set clock(v: number) {
      clock = v;
    },
    setMode: (m: Mode) => {
      mode = m;
    },
    limit: (times: number) => {
      limited = times;
    },
    /** What the timer does: ask, then wait what the rhythm says; `between` runs at every report time. */
    async runHour(between?: { everyMs: number; run: () => Promise<void> }) {
      const end = clock + HOUR;
      let next = between ? clock : Infinity;
      let pollAt = clock;
      while (Math.min(pollAt, next) < end) {
        if (next <= pollAt) {
          clock = next;
          await between!.run();
          next += between!.everyMs;
          continue;
        }
        clock = pollAt;
        await feature.pollSpotify();
        pollAt = clock + feature.spotifyPollDelay();
      }
      clock = end;
    },
  };
}

function writeWheel(spotify: Record<string, unknown> | undefined) {
  const file = path.join(ruedaDir(), 'estado.json');
  fs.mkdirSync(ruedaDir(), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({ prendido: false, ...(spotify ? { spotify } : {}) }),
    'utf8',
  );
}

afterEach(() => {
  fs.rmSync(path.join(ruedaDir(), 'estado.json'), { force: true });
  writeMusicConfig({ token: readMusicConfig().token });
});

describe('an hour of calls', () => {
  it('nothing playing and Spotify closed here: at most 240 in the hour', async () => {
    const s = setup({ mode: 'idle' });
    await s.runHour();
    expect(s.player.length).toBeLessThanOrEqual(240);
    expect(s.player.length).toBeGreaterThanOrEqual(230);
    s.feature.dispose?.();
  });

  it('playing through the API: at most 400 in the hour, and every song change is seen within 0.5-10 s', async () => {
    const s = setup({ mode: 'playing' });
    await s.runHour();
    expect(s.player.length).toBeLessThanOrEqual(400);
    // The question right after each song's end lands within 0.5 s of it (not up to 10 s later).
    const ends: number[] = [];
    for (let t = START, i = 0; t < START + HOUR; t += SONGS[i++ % SONGS.length]) ends.push(t);
    for (const end of ends.slice(1)) {
      const after = s.player.find((at) => at >= end)!;
      expect(after - end).toBeLessThanOrEqual(SPOTIFY_PLAYING_POLL_MAX_MS);
    }
    const late = ends
      .slice(1)
      .map((end) => s.player.find((at) => at >= end)! - end)
      .filter((d) => d > 600);
    expect(late).toEqual([]);
    s.feature.dispose?.();
  });

  it('with the extension reporting (paused here, every 15 s): zero calls', async () => {
    const s = setup({ mode: 'playing' });
    const app = (await import('fastify')).default();
    s.feature.registerRoutes?.(app);
    await app.ready();
    const token = readMusicConfig().token;
    await s.runHour({
      everyMs: 15_000,
      run: async () => {
        await app.inject({
          method: 'POST',
          url: '/api/music',
          headers: { authorization: `Bearer ${token}` },
          payload: {
            track: { title: 'Aquí', artist: 'PC', isPaused: true, positionMs: 0, durationMs: 1 },
          },
        });
      },
    });
    expect(s.player).toEqual([]);
    s.feature.dispose?.();
    await app.close();
  });

  it('never past the budget, even with the idle rhythm set to its fastest', async () => {
    const s = setup({ mode: 'idle', config: { spotifyIdlePollMs: 1_000 } });
    await s.runHour();
    // 5 s until 80 % (480), then 20 s: 480 + 60.
    expect(s.player.length).toBeLessThanOrEqual(SPOTIFY_HOUR_BUDGET);
    expect(s.player.length).toBe(540);
    s.feature.dispose?.();
  });

  it('after a command: every second for 5 s, then back to 15 s', async () => {
    const s = setup({ mode: 'idle' });
    await s.feature.pollSpotify();
    expect(s.feature.spotifyPollDelay()).toBe(15_000);
    await s.feature.runControl('next');
    expect(s.feature.spotifyRhythm()).toMatchObject({ reason: 'boost', delayMs: 1_000 });
    s.clock += 5_000;
    expect(s.feature.spotifyRhythm()).toMatchObject({ reason: 'idle', delayMs: 15_000 });
    s.feature.dispose?.();
  });
});

describe('GET /api/music/now on the office server', () => {
  it('needs the music token, keeps the old fields and adds source, updatedAt, fresh, blockedUntil, positionAt and now', async () => {
    const s = setup({ mode: 'playing' });
    const app = (await import('fastify')).default();
    s.feature.registerRoutes?.(app);
    await app.ready();
    const token = readMusicConfig().token;
    const get = (auth?: string) =>
      app.inject({
        method: 'GET',
        url: '/api/music/now',
        headers: auth ? { authorization: auth } : {},
      });
    expect((await get()).statusCode).toBe(401);
    expect((await get('Bearer otro-token-que-no-es')).statusCode).toBe(401);

    // Nothing known yet.
    let body = (await get(`Bearer ${token}`)).json();
    expect(body).toMatchObject({
      track: null,
      lyrics: null,
      lyricsLoading: false,
      source: null,
      updatedAt: 0,
      fresh: false,
      blockedUntil: 0,
      positionAt: START,
      now: START,
    });

    // The API answers: fresh for 30 s, source "api", position true at positionAt.
    s.clock += 30_000;
    await s.feature.pollSpotify();
    const polledAt = s.clock;
    s.clock += 4_000;
    const res = await get(`Bearer ${token}`);
    expect(res.headers['cache-control']).toBe('no-store');
    body = res.json();
    expect(body.track).toMatchObject({
      title: 'Canción 1',
      isPaused: false,
      volume: 0.4,
      supportsVolume: true,
    });
    expect(body.track.positionMs).toBe(songAt(polledAt).positionMs + 4_000);
    expect(body).toMatchObject({
      source: 'api',
      updatedAt: polledAt,
      fresh: true,
      blockedUntil: 0,
      positionAt: s.clock,
      now: s.clock,
    });
    // Playing: next question within 10 s, so fresh until 10 + 15 s after the answer.
    s.clock = polledAt + 24_000;
    expect((await get(`Bearer ${token}`)).json().fresh).toBe(true);
    s.clock = polledAt + 26_000;
    expect((await get(`Bearer ${token}`)).json().fresh).toBe(false);

    // The extension reports: source "extension", fresh for 20 s.
    await app.inject({
      method: 'POST',
      url: '/api/music',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        track: {
          title: 'Aquí',
          artist: 'PC',
          isPaused: true,
          positionMs: 1_000,
          durationMs: 9_000,
        },
      },
    });
    body = (await get(`Bearer ${token}`)).json();
    expect(body).toMatchObject({ source: 'extension', fresh: true, updatedAt: s.clock });
    // The extension doesn't know whether the device takes volume: the field is left out.
    expect(body.track).not.toHaveProperty('supportsVolume');

    // A long 429: blockedUntil says until when nobody with the app should ask.
    s.clock += 21_000;
    s.limit(1);
    await s.feature.pollSpotify();
    body = (await get(`Bearer ${token}`)).json();
    expect(body.blockedUntil).toBe(s.clock + 4_320_000);
    s.feature.dispose?.();
    await app.close();
  });
});

describe('fresh through the API follows the scheduled rhythm', () => {
  it('with the budget spent, the last answer stays fresh until the next question is due (+15 s)', async () => {
    const s = setup({ mode: 'playing' });
    for (let i = 0; i < SPOTIFY_HOUR_BUDGET; i++) await s.feature.pollSpotify();
    expect(s.player).toHaveLength(SPOTIFY_HOUR_BUDGET);
    // Spent: nothing more this hour, and the next question waits until the hour turns.
    await s.feature.pollSpotify();
    expect(s.player).toHaveLength(SPOTIFY_HOUR_BUDGET);
    const delay = s.feature.spotifyPollDelay();
    expect(delay).toBeGreaterThan(50 * 60_000);
    // A fixed 30 s would call it stale and send the wheel back to asking Spotify itself.
    s.clock += 50 * 60_000;
    expect(s.feature.screenState().fresh).toBe(true);
    s.clock = START + delay + 15_000;
    expect(s.feature.screenState().fresh).toBe(false);
    s.feature.dispose?.();
  });
});

describe('the volume wheel count (estado.json)', () => {
  it('reads the field when it is there, tolerates it missing, and an old hour counts zero', () => {
    const dir = ruedaDir();
    writeWheel(undefined);
    expect(readSpotifyCount(dir, START)).toBeNull();
    fs.writeFileSync(path.join(dir, 'estado.json'), 'no es json', 'utf8');
    expect(readSpotifyCount(dir, START)).toBeNull();
    writeWheel({
      hora: localHour(START),
      total: 12,
      sondeo: 0,
      volumen: 12,
      r429: 0,
      bloqueado_hasta: 0,
      fuente: 'oficina',
    });
    expect(readSpotifyCount(dir, START)).toEqual({
      hour: localHour(START),
      total: 12,
      r429: 0,
      blockedUntil: 0,
      source: 'oficina',
    });
    expect(readSpotifyCount(dir, START + HOUR)).toMatchObject({ total: 0, r429: 0 });
    writeWheel({ hora: localHour(START), total: -3, r429: 'x', bloqueado_hasta: 1_796_300_000 });
    expect(readSpotifyCount(dir, START)).toEqual({
      hour: localHour(START),
      total: 0,
      r429: 0,
      blockedUntil: 1_796_300_000_000,
    });
  });

  it('a wait Spotify gave the wheel stops the office too (the same app)', async () => {
    const s = setup({ mode: 'idle' });
    writeWheel({
      hora: localHour(START),
      total: 3,
      r429: 1,
      bloqueado_hasta: (START + 600_000) / 1000,
    });
    expect(s.feature.spotifyRhythm()).toMatchObject({ reason: 'blocked', delayMs: 600_500 });
    await s.feature.pollSpotify();
    expect(s.player).toEqual([]);
    expect(s.feature.screenState().blockedUntil).toBe(START + 600_000);
    s.feature.dispose?.();
  });
});

describe('the Spotify Web API light (connections)', () => {
  const light = (s: ReturnType<typeof setup>) =>
    s.feature.connections!().find((c) => c.id === 'spotify-web-api')!;

  it('green: the hour count of the office and the wheel, with its bar', async () => {
    const s = setup({ mode: 'idle' });
    for (let i = 0; i < 34; i++) await s.feature.pollSpotify();
    writeWheel({ hora: localHour(START), total: 12, r429: 0, bloqueado_hasta: 0 });
    expect(light(s)).toMatchObject({
      state: 'ok',
      detail: 'Esta hora: oficina 34 · rueda 12 de 600',
      usage: {
        parts: [
          { label: 'oficina', count: 34 },
          { label: 'rueda', count: 12 },
        ],
        limit: 600,
      },
    });
    // Without the wheel's field, only the office.
    writeWheel(undefined);
    expect(light(s).detail).toBe('Esta hora: oficina 34 de 600');
    s.feature.dispose?.();
  });

  it('amber: above 70 % of the budget, or a 429 within the hour', async () => {
    const s = setup({ mode: 'idle' });
    await s.feature.pollSpotify();
    writeWheel({ hora: localHour(START), total: 420, r429: 0, bloqueado_hasta: 0 });
    expect(light(s)).toMatchObject({
      state: 'warn',
      detail: 'Cerca del tope de la hora. Esta hora: oficina 1 · rueda 420 de 600',
    });
    writeWheel({ hora: localHour(START), total: 5, r429: 1, bloqueado_hasta: 0 });
    expect(light(s).state).toBe('warn');
    expect(light(s).detail).toContain('Spotify pidió esperar hace poco');
    s.feature.dispose?.();
  });

  it('red while Spotify asks to wait, with the time left; green once it is over and the 429 is an hour old', async () => {
    const s = setup({ mode: 'idle' });
    s.limit(1);
    await s.feature.pollSpotify();
    expect(light(s)).toMatchObject({ state: 'off' });
    expect(light(s).detail).toBe(
      'Spotify pidió esperar: falta 1 h 12 min. Esta hora: oficina 1 de 600',
    );
    s.clock += 4_320_000;
    // The wait is over but the 429 was 72 min ago: green again (outside the hour).
    expect(light(s).state).toBe('ok');
    s.clock -= 3_000_000;
    expect(light(s).state).toBe('off');
    s.feature.dispose?.();
  });

  it('the wait in words never says less than what is left', () => {
    expect(waitText(400)).toBe('1 s');
    expect(waitText(40_000)).toBe('40 s');
    expect(waitText(7 * 60_000 + 1)).toBe('8 min');
    expect(waitText(72 * 60_000)).toBe('1 h 12 min');
    expect(waitText(2 * HOUR)).toBe('2 h');
  });
});

describe('setVolume', () => {
  it('goes to the extension with its exact percent, and refuses a value out of 0-100', () => {
    const s = setup({ mode: 'idle' });
    const sent: string[] = [];
    s.feature.attachControl({ send: (d) => sent.push(d), close: () => {}, on: () => {} });
    expect(s.feature.runControl('setVolume', 33)).toBeDefined();
    expect(JSON.parse(sent[0])).toMatchObject({ action: 'setVolume', value: 33 });
    expect(s.feature.runControl('setVolume', 101)).toBeUndefined();
    expect(s.feature.runControl('setVolume', 2.5)).toBeUndefined();
    expect(s.feature.runControl('setVolume')).toBeUndefined();
    expect(sent).toHaveLength(1);
    s.feature.dispose?.();
  });

  it('without the extension, the Web API sets that percent', async () => {
    const s = setup({ mode: 'idle' });
    expect(await s.feature.runControl('setVolume', 42)).toEqual({ ok: true });
    expect(s.playerCalls).toEqual(['PUT /me/player/volume?volume_percent=42']);
    s.feature.dispose?.();
  });
});
