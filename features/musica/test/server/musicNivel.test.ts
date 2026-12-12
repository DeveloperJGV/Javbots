import Fastify from 'fastify';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MUSIC_CONFIG_FILE } from '../../server/constants.js';
import { CoverCache } from '../../server/cover.js';
import { readMusicConfig, writeMusicConfig } from '../../server/musicConfig.js';
import { createMusicFeature } from '../../server/musicFeature.js';
import type { SpicetifyRunner } from '../../server/spicetify.js';
import { createTranslator, looksSpanish } from '../../server/translate.js';

// The music's next level (6-dec-2026): a Spotify answer that doesn't move stops counting as alive, the reason why
// there are no lyrics, the optional read-only second account, and the lyrics in Spanish. All on a fake clock and a
// fake Spotify: no real call goes out.

const TEMPLATE = path.join(__dirname, '..', '..', 'spicetify', 'javbots-musica.js');
const START = Date.UTC(2026, 11, 6, 0, 0, 0);
const SONG_MS = 248_000;

const noSpicetify: SpicetifyRunner = async () => {
  throw new Error('spicetify: not found');
};

/** What an account answers to "what's playing" at a given time. */
type Answer =
  | { status: 200; title: string; positionMs: number; playing: boolean; artist?: string }
  | { status: 204 | 500 }
  | { status: 429; retryAfterSec: number };

const playing = (title: string, positionMs: number): Answer => ({
  status: 200,
  title,
  positionMs,
  playing: true,
});
const paused = (title: string, positionMs: number): Answer => ({
  status: 200,
  title,
  positionMs,
  playing: false,
});

const LINES = [
  'I walk alone across the city lights tonight',
  '',
  'And every song reminds me of your eyes',
  '♪',
  'Hold on, the morning comes',
];

function setup(
  script: { main: (t: number) => Answer; guest?: (t: number) => Answer },
  opts: {
    translator?: Parameters<typeof createMusicFeature>[0]['translator'];
    lyrics?: boolean;
    labels?: { main?: string; guest?: string };
  } = {},
) {
  writeMusicConfig({
    ...readMusicConfig(),
    enabled: true,
    spotifyClientId: 'cid',
    spotifyRefreshToken: 'ref-main',
    ...(script.guest ? { spotifyGuestRefreshToken: 'ref-guest' } : {}),
    ...(opts.labels?.main ? { spotifyMainLabel: opts.labels.main } : {}),
    ...(opts.labels?.guest ? { spotifyGuestLabel: opts.labels.guest } : {}),
  });
  let clock = START;
  const calls = { main: [] as number[], guest: [] as number[], other: [] as string[] };
  const fetcher = async (
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string; signal: AbortSignal },
  ) => {
    if (url.endsWith('/api/token')) {
      const form = new URLSearchParams(init.body ?? '');
      if (form.get('grant_type') === 'authorization_code')
        return Response.json({
          access_token: 'acc-login',
          expires_in: 3600,
          refresh_token: 'ref-nueva',
        });
      const refresh = form.get('refresh_token') ?? 'nuevo';
      return Response.json({ access_token: `acc-${refresh}`, expires_in: 3600 });
    }
    if (!url.includes('/me/player?')) {
      calls.other.push(`${init.method ?? 'GET'} ${url}`);
      return new Response(null, { status: 204 });
    }
    const who = init.headers?.Authorization === 'Bearer acc-ref-guest' ? 'guest' : 'main';
    calls[who].push(clock);
    const a = (who === 'guest' ? script.guest! : script.main)(clock);
    if (a.status === 429)
      return new Response(null, {
        status: 429,
        headers: { 'Retry-After': String(a.retryAfterSec) },
      });
    if (a.status !== 200) return new Response(null, { status: a.status });
    return Response.json({
      currently_playing_type: 'track',
      is_playing: a.playing,
      progress_ms: a.positionMs,
      device: { name: 'Bocina', type: 'Speaker', volume_percent: 40, supports_volume: true },
      item: { name: a.title, duration_ms: SONG_MS, artists: [{ name: a.artist ?? 'Marea Norte' }] },
    });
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
    log: null,
    translator: opts.translator ?? null,
    fetchLyrics: async () =>
      opts.lyrics
        ? { synced: false, source: 'lrclib', lines: LINES.map((text) => ({ text })) }
        : undefined,
    rueda: { dataDir: ruedaDir, platform: 'win32', timers: false, now: () => clock },
  });
  return {
    feature,
    calls,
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
        clock = Math.min(end, clock + feature.spotifyRhythm().delayMs);
      }
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  writeMusicConfig({ token: readMusicConfig().token });
});

describe('canción congelada: deja de darse por viva', () => {
  it('clavada en el final: en unos segundos fresh es falso y el motivo dice que Spotify no avanza', async () => {
    const s = setup({ main: () => playing('La que se clavó', SONG_MS) });
    await s.feature.pollSpotify();
    expect(s.feature.screenState().fresh).toBe(true);
    expect(s.feature.screenState().reason?.code).not.toBe('frozen');
    await s.runFor(10_000);
    const st = s.feature.screenState();
    expect(st.fresh).toBe(false);
    expect(st.reason).toEqual({
      code: 'frozen',
      text: 'Spotify no avanza: repite la misma posición',
    });
    // The song and its lyrics stay: the screens keep what they show, only "alive" changes.
    expect(st.track?.title).toBe('La que se clavó');
    const row = s.feature.connections!().find((c) => c.id === 'spotify-web-api');
    expect(row?.state).toBe('warn');
    expect(row?.detail).toContain('Ahora: Spotify no avanza');
    expect(st.source).toBe('api');
    // No extra calls for it: the stuck rhythm (2 s, 5 s, then the paused one) is the same as before.
    // 0 s (twice: the test's own first question), 1 s, 3 s, 8 s: nothing beyond the stuck rhythm.
    expect(s.calls.main.length).toBe(5);
  });

  it('clavada a media canción: igual', async () => {
    const s = setup({ main: () => playing('A media', 100_000) });
    await s.runFor(12_000);
    const st = s.feature.screenState();
    expect(st.fresh).toBe(false);
    expect(st.reason?.code).toBe('frozen');
  });

  it('el fin de canción normal (Spotify tarda 2 s en pasar a la siguiente) no cuenta como congelada', async () => {
    const s = setup({
      main: (t) =>
        t < START + 2_000 ? playing('Una', SONG_MS) : playing('Otra', t - START - 2_000),
    });
    for (let i = 0; i < 5; i++) {
      await s.feature.pollSpotify();
      expect(s.feature.screenState().reason?.code).not.toBe('frozen');
      s.clock += s.feature.spotifyRhythm().delayMs;
    }
    expect(s.feature.screenState().fresh).toBe(true);
  });

  it('una pausa de verdad no cuenta: sigue fresca y sin motivo de congelada', async () => {
    const s = setup({ main: () => paused('En pausa', 60_000) });
    await s.runFor(60_000);
    const st = s.feature.screenState();
    expect(st.fresh).toBe(true);
    expect(st.reason?.code).not.toBe('frozen');
    expect(st.track?.isPaused).toBe(true);
  });

  it('cuando vuelve a avanzar, vuelve a estar viva', async () => {
    let stuck = true;
    const s = setup({
      main: (t) => (stuck ? playing('Vuelve', 50_000) : playing('Vuelve', 50_000 + (t - START))),
    });
    await s.runFor(12_000);
    expect(s.feature.screenState().fresh).toBe(false);
    stuck = false;
    await s.runFor(40_000);
    expect(s.feature.screenState().fresh).toBe(true);
    expect(s.feature.screenState().reason?.code).not.toBe('frozen');
  });
});

describe('motivo', () => {
  it('nada sonando', async () => {
    const s = setup({ main: () => ({ status: 204 }) });
    await s.feature.pollSpotify();
    expect(s.feature.screenState().reason).toEqual({ code: 'nothing', text: 'Nada sonando' });
  });

  it('Spotify no contesta (dos respuestas fallidas seguidas)', async () => {
    const s = setup({ main: () => ({ status: 500 }) });
    await s.feature.pollSpotify();
    expect(s.feature.screenState().reason?.code).not.toBe('no-answer');
    s.clock += 5_000;
    await s.feature.pollSpotify();
    expect(s.feature.screenState().reason).toEqual({
      code: 'no-answer',
      text: 'Spotify no contesta',
    });
  });

  it('Spotify pidió esperar: hasta qué hora, en reloj digital', async () => {
    const s = setup({ main: () => ({ status: 429, retryAfterSec: 600 }) });
    await s.feature.pollSpotify();
    const r = s.feature.screenState().reason;
    expect(r?.code).toBe('wait');
    expect(r?.until).toBe(START + 600_000);
    expect(r?.text).toMatch(/^Spotify pidió esperar hasta las \d\d:\d\d$/);
  });

  it('pausa por tope de llamadas hasta HH:MM', async () => {
    const s = setup({ main: () => playing('Muchas', 1_000) });
    // Commands keep the rhythm at 1 s: the hour's 600 run out (a stand-in for a long busy hour).
    for (let i = 0; i < 700; i++) {
      await s.feature.pollSpotify();
      s.clock += 1;
    }
    expect(s.calls.main.length).toBe(600);
    const r = s.feature.screenState().reason;
    expect(r?.code).toBe('budget');
    expect(r?.text).toMatch(/^Pausa por tope de llamadas hasta las \d\d:\d\d$/);
    expect(r?.until).toBeGreaterThan(s.clock);
    // The connections row says it too.
    const row = s.feature.connections!().find((c) => c.id === 'spotify-web-api');
    expect(row?.detail).toContain('Pausa por tope de llamadas');
  });

  it('sin letra para esta canción', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s = setup({ main: (t) => playing('Sin letra', t - START) });
    await s.feature.pollSpotify();
    expect(s.feature.screenState().reason).toBeUndefined(); // still looking
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.feature.screenState().reason).toEqual({
      code: 'no-lyrics',
      text: 'Sin letra para esta canción',
    });
    // Not on the Web API's connections row: that one only tells Spotify's own trouble.
    const row = s.feature.connections!().find((c) => c.id === 'spotify-web-api');
    expect(row?.detail).not.toContain('Sin letra');
  });

  it('con letra y todo bien no hay motivo', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const s = setup({ main: (t) => playing('Con letra', t - START) }, { lyrics: true });
    await s.feature.pollSpotify();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(s.feature.screenState().lyrics?.lines.length).toBe(LINES.length);
    expect(s.feature.screenState().reason).toBeUndefined();
  });
});

describe('segunda cuenta (solo lectura)', () => {
  it('con la principal viva, a la segunda no se le pregunta nunca', async () => {
    const s = setup({
      main: (t) => playing('Mía', (t - START) % SONG_MS),
      guest: () => playing('De la sala', 10_000),
    });
    await s.runFor(10 * 60_000);
    expect(s.calls.guest.length).toBe(0);
    expect(s.feature.screenState().account).toBe('principal');
  });

  it('principal en pausa, la segunda suena: la oficina sigue a la segunda; luego regresa a la principal', async () => {
    let mainPlays = false;
    const s = setup({
      main: (t) => (mainPlays ? playing('Mía', t - START) : paused('Mía', 30_000)),
      guest: (t) => playing('De la sala', t - START),
    });
    await s.feature.pollSpotify();
    let st = s.feature.screenState();
    expect(st.track?.title).toBe('De la sala');
    expect(st.account).toBe('invitada');
    expect(st.fresh).toBe(true);
    // The second account's device takes no command: no volume offered.
    expect(st.track?.supportsVolume).toBeUndefined();
    await s.runFor(2 * 60_000);
    // While the second one plays, the main one is still checked, about once a minute.
    const mainDuring = s.calls.main.length;
    expect(mainDuring).toBeGreaterThanOrEqual(2);
    expect(mainDuring).toBeLessThanOrEqual(4);
    mainPlays = true;
    await s.runFor(70_000);
    st = s.feature.screenState();
    expect(st.track?.title).toBe('Mía');
    expect(st.account).toBe('principal');
    // Back on the main one, the second one isn't asked any more.
    const guestBefore = s.calls.guest.length;
    await s.runFor(5 * 60_000);
    expect(s.calls.guest.length).toBe(guestBefore);
  });

  it('la principal congelada y la segunda sonando: gana la que avanza', async () => {
    const s = setup({
      main: () => playing('Clavada', SONG_MS),
      guest: (t) => playing('Viva', t - START),
    });
    await s.runFor(30_000);
    const st = s.feature.screenState();
    expect(st.track?.title).toBe('Viva');
    expect(st.account).toBe('invitada');
    expect(st.fresh).toBe(true);
  });

  it('el presupuesto de 600 cuenta las dos cuentas', async () => {
    const s = setup({
      main: () => ({ status: 204 }),
      guest: (t) => playing('Viva', (t - START) % SONG_MS),
    });
    await s.runFor(30 * 60_000);
    const total = s.calls.main.length + s.calls.guest.length;
    expect(s.calls.guest.length).toBeGreaterThan(0);
    const row = s.feature.connections!().find((c) => c.id === 'spotify-web-api');
    expect(row?.usage?.parts[0]).toEqual({ label: 'oficina', count: total });
    expect(row?.detail).toContain('(2 cuentas)');
    // A busy half hour on the second account stays well under half the budget.
    expect(total).toBeLessThanOrEqual(300);
  });

  it('ambas quietas: la segunda se pregunta a lo más cada 30 s', async () => {
    const s = setup({ main: () => ({ status: 204 }), guest: () => ({ status: 204 }) });
    await s.runFor(10 * 60_000);
    expect(s.calls.guest.length).toBeLessThanOrEqual(21);
    expect(s.calls.main.length).toBeLessThanOrEqual(41);
  });

  it('con la segunda sonando, los botones no mandan nada a nadie', async () => {
    const s = setup({
      main: () => ({ status: 204 }),
      guest: (t) => playing('Viva', t - START),
    });
    await s.feature.pollSpotify();
    const outcome = await s.feature.runControl('next');
    expect(outcome).toEqual({
      ok: false,
      reason: 'Suena la otra cuenta: los botones solo mandan a la principal',
    });
    expect(s.calls.other).toEqual([]);
  });

  it('la etiqueta sale de music.json, nunca un nombre real en el código', async () => {
    const s = setup(
      { main: () => ({ status: 204 }), guest: (t) => playing('Viva', t - START) },
      { labels: { guest: 'sala' } },
    );
    await s.feature.pollSpotify();
    expect(s.feature.screenState().account).toBe('sala');
  });

  it('conectar otra cuenta pide solo permisos de lectura; desconectarla borra solo su sesión', async () => {
    const s = setup({ main: () => ({ status: 204 }) });
    const token = readMusicConfig().token;
    const app = Fastify();
    s.feature.registerRoutes?.(app);
    const res = await app.inject({
      method: 'GET',
      url: `/api/music/spotify/login?account=guest&token=${token}`,
    });
    expect(res.statusCode).toBe(302);
    const scope = new URL(res.headers.location as string).searchParams.get('scope');
    expect(scope).toBe('user-read-playback-state user-read-currently-playing');
    const main = await app.inject({
      method: 'GET',
      url: `/api/music/spotify/login?token=${token}`,
    });
    expect(new URL(main.headers.location as string).searchParams.get('scope')).toContain(
      'user-modify-playback-state',
    );
    // The callback with the second login's state lands in the second session, apart from the main one.
    const state = new URL(res.headers.location as string).searchParams.get('state');
    const back = await app.inject({
      method: 'GET',
      url: `/api/music/spotify/callback?code=abc&state=${state}`,
    });
    expect(back.body).toContain('otra cuenta');
    const saved = JSON.parse(
      fs.readFileSync(path.join(os.homedir(), '.pixel-agents', MUSIC_CONFIG_FILE), 'utf-8'),
    ) as Record<string, unknown>;
    expect(saved.spotifyRefreshToken).toBe('ref-main');
    expect(typeof saved.spotifyGuestRefreshToken).toBe('string');
    // Disconnect only the second one.
    const sent: Record<string, unknown>[] = [];
    const client = { privileged: true, send: (m: Record<string, unknown>) => sent.push(m) };
    s.feature.handleClientMessage?.(
      { type: 'disconnectSpotify', account: 'guest' },
      client as never,
    );
    const after = readMusicConfig();
    expect(after.spotifyRefreshToken).toBe('ref-main');
    expect(after.spotifyGuestRefreshToken).toBeUndefined();
    await app.close();
  });
});

describe('traducción', () => {
  const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'trad-'));
  const google = (lines: string[], from = 'en') =>
    Response.json([lines.map((l, i) => [l + (i < lines.length - 1 ? '\n' : ''), 'x']), null, from]);

  it('buena: un texto por renglón, mismos índices, renglones vacíos y ♪ vacíos', async () => {
    let calls = 0;
    const t = createTranslator({
      dir: dir(),
      fetcher: async (_url, init) => {
        calls++;
        const q = new URLSearchParams(init.body).get('q')!;
        return google(q.split('\n').map((l) => `ES:${l}`));
      },
    });
    const out = await t.translate('k', LINES);
    expect(out?.from).toBe('en');
    expect(out?.to).toBe('es');
    expect(out?.lines).toEqual([`ES:${LINES[0]}`, '', `ES:${LINES[2]}`, '', `ES:${LINES[4]}`]);
    expect(calls).toBe(1);
  });

  it('caché en disco: la segunda vez no pregunta', async () => {
    const d = dir();
    let calls = 0;
    const fetcher = async (_url: string, init: { body: string }) => {
      calls++;
      const q = new URLSearchParams(init.body).get('q')!;
      return google(q.split('\n'));
    };
    await createTranslator({ dir: d, fetcher }).translate('k', LINES);
    const again = await createTranslator({ dir: d, fetcher }).translate('k', LINES);
    expect(again?.lines.length).toBe(LINES.length);
    expect(calls).toBe(1);
  });

  it('error: sin traducción y sin reintentar', async () => {
    let calls = 0;
    const t = createTranslator({
      dir: dir(),
      fetcher: async () => {
        calls++;
        return new Response('nope', { status: 503 });
      },
    });
    expect(await t.translate('k', LINES)).toBeUndefined();
    expect(calls).toBe(1);
    expect(t.lastFailedAt()).toBeGreaterThan(0);
  });

  it('tiempo límite: se rinde y la letra sigue sin traducción', async () => {
    const t = createTranslator({
      dir: dir(),
      timeoutMs: 30,
      fetcher: (_url, init) =>
        new Promise((_, reject) =>
          init.signal.addEventListener('abort', () =>
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          ),
        ),
    });
    expect(await t.translate('k', LINES)).toBeUndefined();
  });

  it('renglones que no cuadran: mejor nada que una traducción chueca', async () => {
    const t = createTranslator({ dir: dir(), fetcher: async () => google(['una sola']) });
    expect(await t.translate('k', LINES)).toBeUndefined();
  });

  it('letra ya en español: no se pregunta nada', async () => {
    let calls = 0;
    const t = createTranslator({
      dir: dir(),
      fetcher: async () => {
        calls++;
        return google([]);
      },
    });
    const es = [
      'Te quiero más que a mi vida',
      'y no hay nada que yo pueda hacer',
      'cuando estás aquí',
    ];
    expect(looksSpanish(es)).toBe(true);
    expect(looksSpanish(LINES)).toBe(false);
    expect(await t.translate('k', es)).toBeNull();
    expect(calls).toBe(0);
  });

  it('Google detecta español: se guarda así y no se vuelve a preguntar', async () => {
    const d = dir();
    let calls = 0;
    const fetcher = async () => {
      calls++;
      return google(['a', 'b', 'c'], 'es');
    };
    const odd = ['Ojalá', 'Quizás', 'Mañana'];
    expect(await createTranslator({ dir: d, fetcher }).translate('k', odd)).toBeNull();
    expect(await createTranslator({ dir: d, fetcher }).translate('k', odd)).toBeNull();
    expect(calls).toBe(1);
  });

  it('va junto con la letra en /api/music/now, una vez por canción', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let calls = 0;
    const translator = createTranslator({
      dir: dir(),
      fetcher: async (_url, init) => {
        calls++;
        const q = new URLSearchParams(init.body).get('q')!;
        return google(q.split('\n').map((l) => `ES:${l}`));
      },
    });
    const s = setup({ main: (t) => playing('Con letra', t - START) }, { lyrics: true, translator });
    await s.feature.pollSpotify();
    await vi.advanceTimersByTimeAsync(5_000);
    await vi.waitFor(() => expect(s.feature.screenState().translation).toBeDefined());
    const st = s.feature.screenState();
    expect(st.translation?.lines.length).toBe(st.lyrics?.lines.length);
    expect(st.translation?.lines[2]).toBe(`ES:${LINES[2]}`);
    for (let i = 0; i < 5; i++) {
      s.clock += 5_000;
      await s.feature.pollSpotify();
    }
    expect(calls).toBe(1);
  });
});

describe('la forma vieja de /api/music/now sigue igual', () => {
  it('mismos campos y tipos; lo nuevo solo se agrega', async () => {
    const s = setup({ main: (t) => playing('Forma', t - START) });
    await s.feature.pollSpotify();
    const st = s.feature.screenState() as unknown as Record<string, unknown>;
    for (const key of [
      'track',
      'lyrics',
      'lyricsLoading',
      'source',
      'updatedAt',
      'fresh',
      'blockedUntil',
      'positionAt',
      'now',
    ])
      expect(st).toHaveProperty(key);
    const track = st.track as Record<string, unknown>;
    for (const key of [
      'key',
      'title',
      'artist',
      'isPaused',
      'positionMs',
      'durationMs',
      'hasCover',
    ])
      expect(track).toHaveProperty(key);
    expect(typeof st.fresh).toBe('boolean');
    expect(st.source).toBe('api');
    const extra = Object.keys(st).filter(
      (k) =>
        ![
          'track',
          'lyrics',
          'lyricsLoading',
          'lastControl',
          'source',
          'updatedAt',
          'fresh',
          'blockedUntil',
          'positionAt',
          'now',
        ].includes(k),
    );
    for (const k of extra) expect(['reason', 'account', 'translation']).toContain(k);
  });
});
