import type { FastifyInstance } from 'fastify';

import type {
  ConnectionInfo,
  ConnectionState,
  MusicStatus,
  MusicTrack,
} from '../../../core/src/messages.js';
import type { FeatureClient, ServerFeature } from '../../../server/src/serverFeature.js';
import type { Runner } from '../../ofertas/server/asistente/runner.js';
import {
  CONTROL_ERROR_MAX_CHARS,
  CONTROL_RESULT_TIMEOUT_MS,
  CONTROL_RESULT_TYPE,
  LOG_PREFIX,
  LYRICS_FALLBACK_MS,
  LYRICS_PENDING_SIZE,
  MUSIC_API_PATH,
  MUSIC_CONTROL_PATH,
  MUSIC_LYRICS_API_PATH,
  MUSIC_STALE_MS,
  SCREEN_NOW_PATH,
  SPOTIFY_API_FRESH_MARGIN_MS,
  SPOTIFY_BOOST_FOR_MS,
  SPOTIFY_BUDGET_SLOW_AT,
  SPOTIFY_BUDGET_WARN_AT,
  SPOTIFY_CALLBACK_PATH,
  SPOTIFY_EXTENSION_FRESH_MS,
  SPOTIFY_LOGIN_PATH,
  SPOTIFY_RECENT_429_MS,
  SPOTIFY_SCOPES,
  WEB_API_CONTROL_REJECTED,
  WS_CLOSE_POLICY,
} from './constants.js';
import { CoverCache } from './cover.js';
import { cleanLines, fetchLrclib, type Lyrics, songKey } from './lyrics.js';
import { type MusicConfig, readMusicConfig, writeMusicConfig } from './musicConfig.js';
import { createMusicLog, type MusicLog } from './musicLog.js';
import { createPlaylists, type Playlists } from './playlists/playlistFeature.js';
import { createRueda, type Rueda, type RuedaOptions } from './rueda/ruedaFeature.js';
import { type ControlOutcome, startScreenServer } from './screenServer.js';
import {
  installExtension,
  isExtensionInstalled,
  runSpicetify,
  type SpicetifyRunner,
  spicetifyUserdata,
} from './spicetify.js';
import { createSpotifyApi, type SpotifyApi, type SpotifyPlayback } from './spotifyApi.js';
import { idlePollMs, type Rhythm, spotifyRhythm } from './spotifyRhythm.js';
import { timingSafeEqual } from './token.js';
import { parseTrackReport } from './track.js';

export interface MusicFeatureOptions {
  /** Extension template (features/musica/spicetify/javbots-musica.js, copied to dist by esbuild.js). */
  templatePath: string;
  /** This server's local URL once it listens (baked into the extension). */
  serverUrl: () => string | null;
  /** Injectable for tests. */
  run?: SpicetifyRunner;
  covers?: CoverCache;
  now?: () => number;
  /** Fallback lyrics source (LRCLIB). */
  fetchLyrics?: typeof fetchLrclib;
  /** Starts the screen port when music.json has `screenPort` (off in tests). */
  startScreen?: typeof startScreenServer;
  /** Spotify's Web API over this (tests); default `fetch`. */
  spotifyFetch?: Parameters<typeof createSpotifyApi>[0]['fetcher'];
  /** Ask the account every few seconds while connected (off in tests, which call `pollSpotify()`). */
  pollSpotify?: boolean;
  /** Waits before a Spotify retry (tests); and the playlists' randomness. */
  spotifySleep?: (ms: number) => Promise<void>;
  rng?: () => number;
  /** The volume wheel program (features/musica/rueda); injectable for tests. */
  rueda?: RuedaOptions;
  /** The local Claude Code CLI the playlist talks with (tests pass one over a fake CLI). */
  playlistClaude?: (model: () => string) => Runner;
  /** The music log; default ~/.pixel-agents/musica-bitacora.log, null to keep none. */
  log?: MusicLog | null;
}

/** The rhythm's reasons, in words for the music log. */
const RHYTHM_WORDS: Record<Rhythm['reason'], string> = {
  blocked: 'Spotify pidió esperar',
  extension: 'reporta la extensión, no se pregunta a la API',
  boost: 'tras un comando',
  stuck: 'Spotify repite la misma respuesta sin avanzar',
  playing: 'sonando',
  idle: 'en pausa o sin música',
};

/** Who reported the current track. */
export type TrackSource = 'extension' | 'spotify';

/** Body of GET /api/music/now on the screen port. `positionMs` is already moved forward to "now". */
export interface ScreenState {
  track: {
    /** Changes when the song changes (title|artist). */
    key: string;
    title: string;
    artist: string;
    album?: string;
    isPaused: boolean;
    positionMs: number;
    durationMs: number;
    hasCover: boolean;
    device?: string;
    /** 0..1, when the extension reports it. */
    volume?: number;
    /** BPM, when Spotify knows it. */
    tempo?: number;
    /** The device takes a volume change: only when the Web API is the source (the extension doesn't say). */
    supportsVolume?: boolean;
  } | null;
  lyrics: Lyrics | null;
  lyricsLoading: boolean;
  /** What became of the last playback command (absent until the first one). Screens may ignore it. */
  lastControl?: LastControl;
  /** Who reported the track: Spotify here (the extension), the Web API, or nobody. */
  source: 'extension' | 'api' | null;
  /** ms epoch of the last good datum (an extension report or a good Web API answer); 0 = none yet. */
  updatedAt: number;
  /** The extension reported less than 20 s ago, or the Web API answered and its next question isn't overdue (+15 s). */
  fresh: boolean;
  /** ms epoch until when Spotify asked this app to wait (0 = no wait): nobody with the same app should ask. */
  blockedUntil: number;
  /** ms epoch at which `positionMs` was true. */
  positionAt: number;
  /** The server's clock when it answered (ms epoch): `now - positionAt` is the age, whatever the client's clock. */
  now: number;
}

/** The last playback command and its outcome, as GET /api/music/now shows it. */
export interface LastControl {
  action: string;
  ok: boolean;
  /** Spotify's reason when it didn't run it. */
  reason?: string;
  /** Nobody answered in time (an extension older than the answers, or hung): it may or may not have run. */
  unconfirmed?: boolean;
  /** ISO time it was settled. */
  at: string;
}

/** The bit of a WebSocket the control channel uses (a fake in tests). */
export interface ControlSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  /** 'close' (no args) and 'message' (the extension's answer to a command, as text or a Buffer). */
  on(event: 'close' | 'message', listener: (data?: unknown) => void): void;
}

const CONTROL_ACTIONS = new Set([
  'previous',
  'togglePlay',
  'next',
  'volumeUp',
  'volumeDown',
  'setVolume',
]);

/** "1 h 12 min", "8 min", "40 s": a wait in words (rounded up, so it never says less than what is left). */
export function waitText(ms: number): string {
  const sec = Math.max(1, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec} s`;
  const min = Math.ceil(sec / 60);
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${min} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** setVolume's percent: a whole number 0-100, else undefined. */
function volumePercent(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
    ? value
    : undefined;
}

/**
 * Music from Spotify (via a Spicetify extension) shown in the office.
 * The extension POSTs the current track to /api/music with a music-only token;
 * clients get `musicNowPlaying` (to everyone) and `musicStatus` (token and
 * install outcome to privileged clients only). Nothing is written to disk but
 * the feature's own settings file.
 */
export function createMusicFeature(opts: MusicFeatureOptions): ServerFeature & {
  /** The account's most listened artists (empty without a Spotify session). */
  topArtists(): Promise<string[]>;
  /** For tests: what clients currently see. */
  current(): MusicTrack | undefined;
  /** The extension's control channel opened (exposed for tests; the WebSocket route calls it). */
  attachControl(socket: ControlSocket): void;
  currentLyrics(): Lyrics | undefined;
  /** What other screens get from GET /api/music/now. */
  screenState(): ScreenState;
  /** A playback command from the office (no waiting); false when nobody can run it (exposed for tests). */
  sendControl(action: string, value?: unknown): boolean;
  /**
   * A playback command that waits for Spotify's outcome (the screens use it); undefined when nobody can run it.
   * `value` is setVolume's exact percent (0-100).
   */
  runControl(action: string, value?: unknown): Promise<ControlOutcome> | undefined;
  /** One round of asking Spotify's Web API what's playing (exposed for tests; the timer calls it). */
  pollSpotify(): Promise<void>;
  /** How long until the next question to Spotify, in ms (exposed for tests; the timer uses it). */
  spotifyPollDelay(): number;
  /** The whole decision behind it: the delay, why, and whether the next round asks at all. */
  spotifyRhythm(): Rhythm;
  /** "Playlist del día" (exposed for tests). */
  playlists: Playlists;
  /** The volume wheel program (exposed for tests). */
  rueda: Rueda;
} {
  const run = opts.run ?? runSpicetify;
  const covers = opts.covers ?? new CoverCache();
  const now = opts.now ?? Date.now;
  const log: MusicLog = opts.log === null ? () => {} : (opts.log ?? createMusicLog({ now }));
  let config: MusicConfig = readMusicConfig();
  let track: MusicTrack | undefined;
  /** CDN URL of the current track's cover (to tell a new cover from the same one). */
  let trackCoverUrl: string | undefined;
  let lastReportAt = 0;
  /** Last report from the extension (Spotify open on this computer): while fresh, it is the main source. */
  let lastExtensionAt = 0;
  /** Last good answer from the Web API (a song, or "nothing plays"). */
  let lastApiOkAt = 0;
  /** How long that answer stays fresh: the delay scheduled after it, plus a margin. */
  let apiFreshForMs = 0;
  /** Whether the current device takes a volume change (only the Web API says). */
  let supportsVolume: boolean | undefined;
  /** A command was just given: ask the Web API every second until then. */
  let boostUntil = 0;
  /** The last Web API answer with a song playing: to tell an answer that moves from one stuck in place. */
  let lastApiSong: { key: string; positionMs: number; at: number } | undefined;
  /** Answers in a row that repeated the same song without moving while "playing" (the rhythm spaces them out). */
  let stuckRepeats = 0;
  /** Questions in a row without a good answer (the rhythm backs off). */
  let failedPolls = 0;
  /** Last LRCLIB lookup and last cover download (the connections board shows them). */
  let lastLrclibAt = 0;
  let lastCoverAt = 0;
  let source: TrackSource | undefined;
  /** When the current track's position was reported (to move it forward while it plays). */
  let trackReportedAt = 0;
  /** Only the screens use these (the office shows neither), so they stay out of MusicTrack. */
  let volume: number | undefined;
  let tempo: number | undefined;
  let staleTimer: ReturnType<typeof setTimeout> | undefined;
  let spicetify = { found: false, installed: false };
  let lastMessage: string | undefined;
  const clients = new Set<FeatureClient>();
  /** Spotify extensions connected for playback control (normally one). */
  const controlSockets = new Set<ControlSocket>();
  /** Commands sent to the extension still waiting for its answer, by id. */
  const pendingControls = new Map<
    number,
    { action: string; timer: ReturnType<typeof setTimeout>; resolve: (o: ControlOutcome) => void }
  >();
  let controlSeq = 0;
  let lastControl: LastControl | undefined;
  // The account's playback through Spotify's Web API, when music.json has a client id: it also works with
  // Spotify closed here (a phone, an Echo…). The session (refresh token) lives in music.json.
  const spotify: SpotifyApi | undefined = config.spotifyClientId
    ? createSpotifyApi({
        clientId: config.spotifyClientId,
        redirectUri: () => `${opts.serverUrl() ?? 'http://127.0.0.1'}${SPOTIFY_CALLBACK_PATH}`,
        refreshToken: config.spotifyRefreshToken,
        scopes: config.spotifyScopes,
        fetcher: opts.spotifyFetch,
        sleep: opts.spotifySleep,
        now,
        onEvent: log,
        onRefreshToken: (refresh) => {
          const { spotifyRefreshToken: _old, spotifyScopes: scopes, ...rest } = config;
          // Spotify rotates the refresh token on every refresh: the session is the same one and keeps its
          // permissions. Without a session they go with it.
          config = refresh
            ? {
                ...rest,
                spotifyRefreshToken: refresh,
                ...(scopes ? { spotifyScopes: scopes } : {}),
              }
            : rest;
          writeMusicConfig(config);
          // Only a lost session drops what was read with it (a rotation must not wipe a preview under review).
          if (!refresh) playlists.sessionChanged();
          broadcastStatus();
          broadcastPlaylists();
          if (refresh) scheduleSpotify();
        },
        onScopes: (scopes) => {
          config = { ...config, spotifyScopes: scopes };
          writeMusicConfig(config);
          broadcastPlaylists();
        },
      })
    : undefined;
  /** "Playlist del día": only the owner (privileged clients) sees it or drives it. */
  const playlists: Playlists = createPlaylists({
    spotify,
    now,
    rng: opts.rng,
    onChange: () => broadcastPlaylists(),
    ...(opts.playlistClaude ? { claude: opts.playlistClaude } : {}),
  });
  /** The volume wheel program (features/musica/rueda): only the owner sees it or drives it. */
  const rueda = createRueda(opts.rueda);
  function broadcastPlaylists(): void {
    const msg = playlists.status() as unknown as Record<string, unknown>;
    for (const c of clients) if (c.privileged) c.send(msg);
  }
  const spotifyConnected = () => spotify?.connected() ?? false;
  let spotifyTimer: ReturnType<typeof setTimeout> | undefined;
  /** Off by default where Spicetify isn't installed (and no Spotify session): nobody sees an empty music corner. */
  const isEnabled = () => config.enabled ?? (spicetify.found || spotifyConnected());
  const fetchLyrics = opts.fetchLyrics ?? fetchLrclib;
  /** Song the current lyrics belong to (title|artist), and the lyrics themselves. */
  let songNow: string | undefined;
  let lyrics: Lyrics | undefined;
  /** Still looking for the current song's lyrics (the page shows a loader meanwhile). */
  let lyricsSearching = false;
  /** Lyrics the extension sent before (or without) the matching track report; null = Spotify has none. */
  const pendingLyrics = new Map<string, Lyrics | null>();
  const askedLrclib = new Set<string>();
  let lyricsTimer: ReturnType<typeof setTimeout> | undefined;

  const nowPlaying = (): Record<string, unknown> => ({
    type: 'musicNowPlaying',
    ...(isEnabled() && track ? { track } : {}),
  });
  const status = (client: FeatureClient): MusicStatus => ({
    type: 'musicStatus',
    enabled: isEnabled(),
    controls: controlSockets.size > 0 || spotifyConnected(),
    spicetifyFound: spicetify.found,
    extensionInstalled: spicetify.installed,
    spotifyConfigured: spotify !== undefined,
    spotifyConnected: spotifyConnected(),
    ...(track && source ? { source } : {}),
    ...(client.privileged ? { token: config.token } : {}),
    ...(client.privileged && lastMessage ? { message: lastMessage } : {}),
  });
  const lyricsMessage = (): Record<string, unknown> => {
    if (!isEnabled() || !track) return { type: 'musicLyrics' };
    const song = { type: 'musicLyrics', title: track.title, artist: track.artist };
    if (lyrics) return { ...song, ...lyrics };
    // No lines: still looking (loader), or looked everywhere and there are none.
    return lyricsSearching ? { ...song, loading: true } : song;
  };
  const broadcastLyrics = () => {
    const msg = lyricsMessage();
    for (const c of clients) c.send(msg);
  };
  const broadcastNowPlaying = () => {
    const msg = nowPlaying();
    for (const c of clients) c.send(msg);
  };
  const broadcastStatus = () => {
    for (const c of clients) c.send(status(c) as unknown as Record<string, unknown>);
  };

  async function refreshSpicetify(): Promise<void> {
    const userdata = await spicetifyUserdata(run);
    spicetify = {
      found: userdata !== null,
      installed: userdata !== null && isExtensionInstalled(userdata),
    };
  }
  void refreshSpicetify().then(broadcastStatus);

  function armStaleTimer(): void {
    if (staleTimer) clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      if (now() - lastReportAt >= MUSIC_STALE_MS && track) {
        track = undefined;
        songChanged(undefined);
        broadcastNowPlaying();
      }
    }, MUSIC_STALE_MS);
    staleTimer.unref?.();
  }

  /** LRCLIB, once per song, when Spotify had no lyrics (or didn't answer in time). */
  function askLrclib(key: string): void {
    if (!track || askedLrclib.has(key)) return;
    askedLrclib.add(key);
    const song = {
      title: track.title,
      artist: track.artist,
      album: track.album,
      durationMs: track.durationMs,
    };
    lastLrclibAt = now();
    void fetchLyrics(song).then((found) => {
      if (songNow !== key || lyrics) return;
      // Found or not, the search is over: lyrics, or the "no lyrics" message instead of the loader.
      lyrics = found;
      lyricsSearching = false;
      broadcastLyrics();
    });
  }

  /** A new song started: its lyrics may already be waiting, else give Spotify a moment, then LRCLIB. */
  function songChanged(key: string | undefined): void {
    songNow = key;
    lyrics = undefined;
    // "Once per song" means once per play: a song that comes back gets looked up again.
    askedLrclib.clear();
    if (lyricsTimer) clearTimeout(lyricsTimer);
    const waiting = key ? pendingLyrics.get(key) : undefined;
    if (waiting) {
      lyrics = waiting;
      lyricsSearching = false;
      broadcastLyrics();
      return;
    }
    lyricsSearching = Boolean(key);
    broadcastLyrics();
    if (!key) return;
    if (waiting === null) {
      askLrclib(key);
    } else {
      lyricsTimer = setTimeout(() => {
        if (songNow === key && !lyrics) askLrclib(key);
      }, LYRICS_FALLBACK_MS);
      lyricsTimer.unref?.();
    }
  }

  /** Spotify's lyrics, from the extension. */
  function receiveLyrics(body: unknown): boolean {
    if (!body || typeof body !== 'object') return false;
    const b = body as { title?: unknown; artist?: unknown; synced?: unknown; lines?: unknown };
    if (typeof b.title !== 'string') return false;
    const key = songKey(b.title, typeof b.artist === 'string' ? b.artist : '');
    const synced = b.synced === true;
    const lines = cleanLines(b.lines, synced);
    const value: Lyrics | null = lines ? { synced, source: 'spotify', lines } : null;
    pendingLyrics.set(key, value);
    while (pendingLyrics.size > LYRICS_PENDING_SIZE) {
      pendingLyrics.delete(pendingLyrics.keys().next().value as string);
    }
    if (key === songNow) {
      if (value) {
        if (lyricsTimer) clearTimeout(lyricsTimer);
        lyrics = value;
        lyricsSearching = false;
        broadcastLyrics();
      } else if (!lyrics) {
        askLrclib(key);
      }
    }
    return true;
  }

  async function report(body: unknown, from: TrackSource = 'extension'): Promise<boolean> {
    const parsed = parseTrackReport(body);
    if (parsed === undefined) return false;
    // Spotify here sees the whole account (Connect devices included): while it reports, it is the source.
    if (from === 'extension') {
      lastExtensionAt = now();
      // The API's last answer is old news now: once the extension goes quiet, it starts judging afresh.
      lastApiSong = undefined;
      stuckRepeats = 0;
    }
    lastReportAt = now();
    source = parsed ? from : undefined;
    armStaleTimer();
    if (parsed === null) {
      track = undefined;
      trackCoverUrl = undefined;
      volume = undefined;
      tempo = undefined;
      supportsVolume = undefined;
      if (songNow) {
        log(`sin canción (${from === 'extension' ? 'extensión' : 'API'})`);
        songChanged(undefined);
      }
    } else {
      // The same cover as before: keep it (no re-download, no flicker between reports).
      const sameCover = Boolean(track?.cover) && parsed.coverUrl === trackCoverUrl;
      const next: MusicTrack = {
        title: parsed.title,
        artist: parsed.artist,
        ...(parsed.album ? { album: parsed.album } : {}),
        ...(sameCover && track?.cover ? { cover: track.cover } : {}),
        isPaused: parsed.isPaused,
        positionMs: parsed.positionMs,
        durationMs: parsed.durationMs,
        ...(parsed.device ? { device: parsed.device } : {}),
      };
      track = next;
      trackReportedAt = now();
      volume = parsed.volume;
      tempo = parsed.tempo;
      supportsVolume = parsed.supportsVolume;
      trackCoverUrl = parsed.coverUrl;
      const key = songKey(parsed.title, parsed.artist);
      if (key !== songNow) {
        log(`canción: ${parsed.title} — ${parsed.artist} (${from === 'extension' ? 'extensión' : 'API'})`);
        songChanged(key);
      }
      if (parsed.coverUrl && !sameCover) {
        void covers.get(parsed.coverUrl).then((cover) => {
          if (cover) lastCoverAt = now();
          if (cover && track === next) {
            track = { ...next, cover };
            broadcastNowPlaying();
          }
        });
      }
    }
    broadcastNowPlaying();
    return true;
  }

  /** Until when nobody with this Spotify app may ask (the office's own wait or the volume wheel's). */
  function blockedUntil(): number {
    const t = now();
    const office = spotify?.stats().blockedUntil ?? 0;
    const wheel = rueda.spotifyCount()?.blockedUntil ?? 0;
    const until = Math.max(office, wheel);
    return until > t ? until : 0;
  }

  function screenState(): ScreenState {
    const t = now();
    const fresh =
      (lastExtensionAt > 0 && t - lastExtensionAt < SPOTIFY_EXTENSION_FRESH_MS) ||
      (lastApiOkAt > 0 && t - lastApiOkAt < apiFreshForMs);
    const meta = {
      ...(lastControl ? { lastControl } : {}),
      source: !isEnabled() || !track || !source ? null : source === 'spotify' ? 'api' : source,
      updatedAt: Math.max(lastExtensionAt, lastApiOkAt),
      fresh,
      blockedUntil: blockedUntil(),
      positionAt: t,
      now: t,
    } as const;
    if (!isEnabled() || !track)
      return { track: null, lyrics: null, lyricsLoading: false, ...meta, source: null };
    const elapsed = track.isPaused ? 0 : t - trackReportedAt;
    return {
      track: {
        key: songNow ?? '',
        title: track.title,
        artist: track.artist,
        ...(track.album ? { album: track.album } : {}),
        isPaused: track.isPaused,
        positionMs: Math.min(track.positionMs + elapsed, track.durationMs || Infinity),
        durationMs: track.durationMs,
        hasCover: Boolean(track.cover),
        ...(track.device ? { device: track.device } : {}),
        ...(volume !== undefined ? { volume } : {}),
        ...(tempo !== undefined ? { tempo } : {}),
        ...(source === 'spotify' && supportsVolume !== undefined ? { supportsVolume } : {}),
      },
      // Other screens keep their contract: an instrumental song still reads as "no lyrics" there.
      lyrics: lyrics && !lyrics.instrumental ? lyrics : null,
      lyricsLoading: lyricsSearching,
      ...meta,
    };
  }

  const screen = config.screenPort
    ? (opts.startScreen ?? startScreenServer)({
        port: config.screenPort,
        token: () => config.token,
        state: screenState,
        cover: () => track?.cover,
        control: runControl,
      })
    : undefined;

  /** The office's buttons don't wait for the outcome (it still reaches the log and GET /api/music/now). */
  function sendControl(action: string, value?: unknown): boolean {
    const outcome = runControl(action, value);
    void outcome;
    return outcome !== undefined;
  }

  /** Remembers how a command ended, for GET /api/music/now. */
  function recordControl(action: string, outcome: ControlOutcome): void {
    lastControl = {
      action,
      ok: outcome.ok,
      ...(outcome.ok
        ? outcome.unconfirmed
          ? { unconfirmed: true }
          : {}
        : { reason: outcome.reason }),
      at: new Date(now()).toISOString(),
    };
  }

  /**
   * Relays a playback command to the extension, or to Spotify's Web API when the extension isn't connected,
   * and settles with what Spotify did: ok, its reason for not doing it, or "unconfirmed" when nobody answered
   * within CONTROL_RESULT_TIMEOUT_MS. Undefined when it isn't a command or nobody can run it. Never rejects.
   */
  function runControl(action: string, rawValue?: unknown): Promise<ControlOutcome> | undefined {
    if (!CONTROL_ACTIONS.has(action)) return undefined;
    const value = action === 'setVolume' ? volumePercent(rawValue) : undefined;
    if (action === 'setVolume' && value === undefined) return undefined;
    // See the outcome soon: the Web API is asked every second for a moment (when it is the source).
    boostUntil = now() + SPOTIFY_BOOST_FOR_MS;
    // A command may well unstick Spotify: the next answers are judged afresh.
    stuckRepeats = 0;
    scheduleSpotify();
    if (controlSockets.size > 0) {
      const id = ++controlSeq;
      const command = JSON.stringify(value === undefined ? { action, id } : { action, id, value });
      for (const s of controlSockets) s.send(command);
      return new Promise<ControlOutcome>((resolve) => {
        const timer = setTimeout(() => {
          pendingControls.delete(id);
          console.warn(
            `${LOG_PREFIX} Spotify no confirmó "${action}" (¿la extensión instalada es anterior a las respuestas?)`,
          );
          const outcome: ControlOutcome = { ok: true, unconfirmed: true };
          recordControl(action, outcome);
          resolve(outcome);
        }, CONTROL_RESULT_TIMEOUT_MS);
        timer.unref?.();
        pendingControls.set(id, { action, timer, resolve });
      });
    }
    if (!spotify?.connected()) return undefined;
    const viaApi = spotify.control(action, volume, value).then(
      (ok): ControlOutcome => {
        if (ok) {
          console.log(`${LOG_PREFIX} La Web API de Spotify hizo "${action}"`);
        } else {
          console.warn(`${LOG_PREFIX} La Web API de Spotify no pudo "${action}"`);
        }
        const outcome: ControlOutcome = ok
          ? { ok: true }
          : { ok: false, reason: WEB_API_CONTROL_REJECTED };
        recordControl(action, outcome);
        return outcome;
      },
      (): ControlOutcome => {
        const outcome: ControlOutcome = { ok: false, reason: WEB_API_CONTROL_REJECTED };
        recordControl(action, outcome);
        return outcome;
      },
    );
    // The Web API can take longer than a screen should wait: past the deadline the screen hears "unconfirmed",
    // and the real outcome still lands in the log and lastControl when it comes.
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<ControlOutcome>((resolve) => {
      deadline = setTimeout(
        () => resolve({ ok: true, unconfirmed: true }),
        CONTROL_RESULT_TIMEOUT_MS,
      );
      deadline.unref?.();
    });
    return Promise.race([viaApi, late]).finally(() => clearTimeout(deadline));
  }

  /** When to ask the Web API again and whether to ask at all (spotifyRhythm.ts has the rules). */
  function rhythm(): Rhythm {
    const t = now();
    const wheel = rueda.spotifyCount();
    // The same app: a wait Spotify gave the wheel applies to the office too.
    if (spotify && wheel && wheel.blockedUntil > t) spotify.blockUntil(wheel.blockedUntil);
    const stats = spotify?.stats();
    const remainingMs =
      track && !track.isPaused
        ? track.durationMs - (track.positionMs + (t - trackReportedAt))
        : undefined;
    return spotifyRhythm({
      now: t,
      lastExtensionAt,
      playing: remainingMs === undefined ? null : { remainingMs },
      stuck: stuckRepeats,
      failures: failedPolls,
      boostUntil,
      blockedMs: stats?.blockedMs ?? 0,
      idleMs: idlePollMs(config.spotifyIdlePollMs),
      budget: {
        used: stats?.total ?? 0,
        limit: stats?.budget ?? 1,
        hourEndsInMs: stats?.hourEndsInMs ?? 0,
      },
    });
  }

  /**
   * Asks the account what's playing, only when the extension is silent: while it reports (playing or paused),
   * Spotify runs here and already sees the whole account, Connect devices included. Nothing goes out while
   * Spotify asked to wait or once the hour's budget is spent.
   */
  async function pollSpotify(): Promise<void> {
    if (!spotify?.connected() || !isEnabled()) return;
    try {
      await askSpotify(spotify);
    } finally {
      noteRhythm();
    }
  }

  /** What the last line of the log said about the rhythm (a line only when it changes). */
  let loggedRhythm = '';
  function noteRhythm(): void {
    const r = rhythm();
    const stats = spotify?.stats();
    const used = stats?.total ?? 0;
    const limit = stats?.budget ?? 0;
    const state =
      !r.ask && r.reason !== 'extension'
        ? 'full'
        : limit > 0 && used >= limit * SPOTIFY_BUDGET_SLOW_AT
          ? 'slow'
          : 'ok';
    const label = `${r.reason}|${state}`;
    if (label === loggedRhythm) return;
    loggedRhythm = label;
    const budget = `esta hora ${used} de ${limit}`;
    if (state === 'full') {
      log(`tope de la hora alcanzado (${budget}): nada hasta dentro de ${waitText(r.delayMs)}`);
      return;
    }
    const every = r.ask ? `pregunta cada ${waitText(r.delayMs)}` : 'sin preguntar';
    const slow = state === 'slow' ? ', frenada por pasar del 80 %' : '';
    log(`ritmo: ${RHYTHM_WORDS[r.reason]}; ${every}${slow} (${budget})`);
  }

  async function askSpotify(api: SpotifyApi): Promise<void> {
    const r = rhythm();
    if (!r.ask || r.reason === 'blocked') return;
    const playback = await api.playback();
    if (!playback) {
      failedPolls++;
      return;
    }
    failedPolls = 0;
    lastApiOkAt = now();
    noteApiSong(playback.track, lastApiOkAt);
    if (!playback.track) {
      if (track) await report({ track: null }, 'spotify');
    } else {
      await report(playback, 'spotify');
    }
    // Fresh until the next question is due (however far the budget pushed it), plus a margin.
    apiFreshForMs = rhythm().delayMs + SPOTIFY_API_FRESH_MARGIN_MS;
  }

  /**
   * Spotify sometimes keeps answering the same song, "playing", without moving (often stuck at its very end) for
   * minutes. Same song, not paused, and less than half the time that passed went by in it: one more repeat. It
   * moved, changed, paused or stopped: back to the normal rhythm. A jump back (the song restarted) counts as moving.
   */
  function noteApiSong(song: SpotifyPlayback['track'], at: number): void {
    if (!song || song.isPaused) {
      lastApiSong = undefined;
      stuckRepeats = 0;
      return;
    }
    const key = songKey(song.title, song.artist);
    const prev = lastApiSong;
    const moved = song.positionMs - (prev?.positionMs ?? 0);
    const frozen =
      prev !== undefined &&
      prev.key === key &&
      at > prev.at &&
      moved >= 0 &&
      moved < (at - prev.at) / 2;
    stuckRepeats = frozen ? stuckRepeats + 1 : 0;
    lastApiSong = { key, positionMs: song.positionMs, at };
  }

  function spotifyPollDelay(): number {
    return rhythm().delayMs;
  }

  function scheduleSpotify(): void {
    if (opts.pollSpotify === false || !spotify?.connected()) return;
    // Called early by a command (rueda/screen buttons): a stale timer is replaced by the new rhythm.
    if (spotifyTimer) clearTimeout(spotifyTimer);
    spotifyTimer = setTimeout(() => {
      void pollSpotify().finally(scheduleSpotify);
    }, spotifyPollDelay());
    spotifyTimer.unref?.();
  }
  if (spotify?.connected() && opts.pollSpotify !== false) {
    void pollSpotify().finally(scheduleSpotify);
  }

  /**
   * The extension's answer to a command: whether Spotify ran it, or why not. It settles the waiting screen request
   * and goes to the log and lastControl; the action name comes from our own record, never from the answer.
   */
  function controlResult(data: unknown): void {
    let msg: unknown;
    try {
      msg = JSON.parse(String(data));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;
    const { type, id, ok, error } = msg as {
      type?: unknown;
      id?: unknown;
      ok?: unknown;
      error?: unknown;
    };
    if (type !== CONTROL_RESULT_TYPE || typeof id !== 'number') return;
    const pending = pendingControls.get(id);
    if (!pending) return; // already answered (two extensions) or timed out
    clearTimeout(pending.timer);
    pendingControls.delete(id);
    let outcome: ControlOutcome;
    if (ok === true) {
      console.log(`${LOG_PREFIX} Spotify hizo "${pending.action}"`);
      outcome = { ok: true };
    } else {
      const reason = (typeof error === 'string' && error.trim() ? error : 'sin detalle')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, CONTROL_ERROR_MAX_CHARS);
      console.warn(`${LOG_PREFIX} Spotify no pudo "${pending.action}": ${reason}`);
      outcome = { ok: false, reason };
    }
    recordControl(pending.action, outcome);
    pending.resolve(outcome);
  }

  function attachControl(socket: ControlSocket): void {
    controlSockets.add(socket);
    broadcastStatus();
    socket.on('message', controlResult);
    socket.on('close', () => {
      controlSockets.delete(socket);
      broadcastStatus();
    });
  }

  /** The Web API's light: red while Spotify asks to wait, amber near the budget or after a recent 429. */
  function webApiConnection(): ConnectionInfo {
    const base = {
      id: 'spotify-web-api',
      name: 'Spotify Web API',
      feature: 'Música',
      purpose:
        'Lo que suena aunque Spotify esté cerrado aquí, botones, artistas más escuchados y playlist del día',
      auth: `OAuth PKCE, sin secreto. Permisos: ${SPOTIFY_SCOPES}`,
    };
    if (!spotify) return { ...base, state: 'off', detail: 'Falta spotifyClientId en music.json' };
    const t = now();
    const stats = spotify.stats();
    const wheel = rueda.spotifyCount();
    const usage = {
      parts: [
        { label: 'oficina', count: stats.total },
        ...(wheel ? [{ label: 'rueda', count: wheel.total }] : []),
      ],
      limit: stats.budget,
    };
    const used = usage.parts.reduce((sum, p) => sum + p.count, 0);
    const countText = `Esta hora: ${usage.parts.map((p) => `${p.label} ${p.count}`).join(' · ')} de ${usage.limit}`;
    const until = blockedUntil();
    const recent429 =
      (stats.last429At > 0 && t - stats.last429At < SPOTIFY_RECENT_429_MS) ||
      (wheel?.r429 ?? 0) > 0;
    let state: ConnectionState;
    let detail: string;
    if (until > 0) {
      state = 'off';
      detail = `Spotify pidió esperar: falta ${waitText(until - t)}. ${countText}`;
    } else if (!spotifyConnected()) {
      state = 'off';
      detail = 'Sin conectar la cuenta';
    } else if (playlists.needsReconnect()) {
      state = 'warn';
      detail = 'Falta el permiso de playlists: vuelve a conectar Spotify';
    } else if (used > usage.limit * SPOTIFY_BUDGET_WARN_AT) {
      state = 'warn';
      detail = `Cerca del tope de la hora. ${countText}`;
    } else if (recent429) {
      state = 'warn';
      detail = `Spotify pidió esperar hace poco. ${countText}`;
    } else {
      state = 'ok';
      detail = countText;
    }
    return { ...base, state, detail, usage };
  }

  return {
    name: 'musica',
    /** The account's most listened artists (features/conciertos searches their concerts). */
    topArtists: (): Promise<string[]> => spotify?.topArtists() ?? Promise.resolve([]),

    connections: (): ConnectionInfo[] => {
      const at = (ms: number) => (ms ? { lastUsedAt: new Date(ms).toISOString() } : {});
      const extensionFresh = now() - lastExtensionAt < SPOTIFY_EXTENSION_FRESH_MS;
      return [
        {
          id: 'spotify-extension',
          name: 'Spotify de escritorio (Spicetify)',
          feature: 'Música',
          purpose: 'Canción actual, letra de Spotify y botones de reproducción',
          auth: 'Token propio de la oficina (music.json)',
          state: !spicetify.found
            ? 'off'
            : extensionFresh || controlSockets.size > 0
              ? 'ok'
              : 'warn',
          detail: !spicetify.found
            ? 'Spicetify no está instalado'
            : !spicetify.installed
              ? 'Falta instalar la extensión'
              : extensionFresh
                ? 'Spotify abierto y reportando'
                : 'Spotify cerrado o sin reportar',
          ...at(lastExtensionAt),
        },
        webApiConnection(),
        {
          id: 'lrclib',
          name: 'LRCLIB',
          feature: 'Música',
          purpose: 'Letra de respaldo cuando Spotify no la tiene',
          auth: 'Sin llave',
          state: 'ok',
          ...at(lastLrclibAt),
        },
        {
          id: 'spotify-covers',
          name: 'Portadas de Spotify (i.scdn.co)',
          feature: 'Música',
          purpose: 'Carátula del disco que suena',
          auth: 'Sin llave (solo ese servidor)',
          state: 'ok',
          ...at(lastCoverAt),
        },
      ];
    },

    registerRoutes(app: FastifyInstance) {
      // The extension runs inside Spotify (a public https origin) and posts to this local server:
      // Chromium's Private Network Access asks the preflight for explicit permission.
      app.addHook('onSend', async (request, reply) => {
        const route = request.url.split('?')[0];
        if (route === MUSIC_API_PATH || route === MUSIC_LYRICS_API_PATH) {
          reply.header('Access-Control-Allow-Private-Network', 'true');
        }
      });
      app.post(MUSIC_API_PATH, async (request, reply) => {
        const auth = request.headers.authorization ?? '';
        if (!timingSafeEqual(auth, `Bearer ${config.token}`)) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
        const ok = await report(request.body);
        if (!ok) return reply.code(400).send({ error: 'bad report' });
        // No lyrics for this song yet (e.g. the office restarted mid-song): ask the extension to resend them.
        const needLyrics = Boolean(songNow && !lyrics && !pendingLyrics.has(songNow));
        return reply.send({ ok: true, needLyrics });
      });
      // Playback control: the extension keeps this socket open and runs what arrives on it.
      app.get(MUSIC_CONTROL_PATH, { websocket: true }, (socket, request) => {
        const token = new URL(request.url, 'http://localhost').searchParams.get('token') ?? '';
        if (!timingSafeEqual(token, config.token)) {
          socket.close(WS_CLOSE_POLICY, 'unauthorized');
          return;
        }
        attachControl(socket);
      });
      if (spotify) {
        // The owner clicks "Conectar con Spotify" in Settings: a link with the music token that lands here.
        app.get(SPOTIFY_LOGIN_PATH, async (request, reply) => {
          const token = new URL(request.url, 'http://localhost').searchParams.get('token') ?? '';
          if (!timingSafeEqual(token, config.token))
            return reply.code(401).send({ error: 'unauthorized' });
          return reply.redirect(spotify.authorizeUrl());
        });
        app.get(SPOTIFY_CALLBACK_PATH, async (request, reply) => {
          const params = new URL(request.url, 'http://localhost').searchParams;
          const error = params.get('error');
          const code = params.get('code');
          const state = params.get('state');
          const problem = error
            ? `Spotify dijo: ${error}`
            : !code || !state
              ? 'faltan datos en la respuesta de Spotify'
              : await spotify.exchangeCode(code, state);
          if (problem) console.warn(`${LOG_PREFIX} Spotify: no se pudo conectar (${problem})`);
          else {
            console.log(`${LOG_PREFIX} Conectado a la cuenta de Spotify`);
            // A new login: forget a "missing permission" answer and what the old session read.
            playlists.sessionChanged();
            broadcastPlaylists();
            boostUntil = now() + SPOTIFY_BOOST_FOR_MS;
            void pollSpotify().finally(scheduleSpotify);
          }
          const text = problem
            ? `No se pudo conectar con Spotify: ${problem}.`
            : 'Listo: la oficina ya está conectada a Spotify. Puedes cerrar esta pestaña.';
          return reply
            .type('text/html; charset=utf-8')
            .send(
              `<!doctype html><html lang="es"><meta charset="utf-8"><title>Javbots</title><body style="font-family:sans-serif;padding:2em">${text}</body></html>`,
            );
        });
      }
      // What plays, for programs on this computer (the volume wheel): the same body as the screen port's.
      app.get(SCREEN_NOW_PATH, async (request, reply) => {
        const auth = request.headers.authorization ?? '';
        if (!timingSafeEqual(auth, `Bearer ${config.token}`)) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
        return reply.header('Cache-Control', 'no-store').send(screenState());
      });
      app.post(MUSIC_LYRICS_API_PATH, async (request, reply) => {
        const auth = request.headers.authorization ?? '';
        if (!timingSafeEqual(auth, `Bearer ${config.token}`)) {
          return reply.code(401).send({ error: 'unauthorized' });
        }
        return receiveLyrics(request.body)
          ? reply.send({ ok: true })
          : reply.code(400).send({ error: 'bad lyrics' });
      });
    },

    connect(client) {
      clients.add(client);
      const leaveRueda = rueda.connect(client);
      return () => {
        clients.delete(client);
        leaveRueda();
      };
    },

    handleClientMessage(msg, client) {
      switch (msg.type) {
        case 'webviewReady':
          // Initial state for this client; the core handler still runs.
          client.send(status(client) as unknown as Record<string, unknown>);
          client.send(nowPlaying());
          client.send(lyricsMessage());
          if (client.privileged)
            client.send(playlists.status() as unknown as Record<string, unknown>);
          rueda.greet(client);
          return false;
        case 'setMusicEnabled':
          if (typeof msg.enabled !== 'boolean') return true;
          config = { ...config, enabled: msg.enabled };
          writeMusicConfig(config);
          broadcastStatus();
          broadcastNowPlaying();
          broadcastLyrics();
          return true;
        case 'musicControl': {
          // Skipping songs is the owner's call: privileged clients only.
          if (client.privileged) sendControl(String(msg.action), msg.value);
          return true;
        }
        case 'disconnectSpotify': {
          if (!client.privileged || !spotify) return true;
          spotify.disconnect();
          if (source === 'spotify' && track) {
            track = undefined;
            source = undefined;
            songChanged(undefined);
            broadcastNowPlaying();
          }
          broadcastStatus();
          return true;
        }
        case 'playlistCommand':
          return playlists.handle(msg as Record<string, unknown>, client);
        case 'ruedaCommand':
          void rueda.handle(msg, client);
          return true;
        case 'installMusicExtension': {
          if (!client.privileged) return true;
          const serverUrl = opts.serverUrl();
          if (!serverUrl) return true;
          void installExtension({
            run,
            templatePath: opts.templatePath,
            serverUrl,
            token: config.token,
          }).then(async (result) => {
            lastMessage = result.message;
            console.log(`${LOG_PREFIX} ${result.message}`);
            await refreshSpicetify();
            broadcastStatus();
          });
          return true;
        }
        default:
          return false;
      }
    },

    dispose() {
      if (staleTimer) clearTimeout(staleTimer);
      if (lyricsTimer) clearTimeout(lyricsTimer);
      if (spotifyTimer) clearTimeout(spotifyTimer);
      for (const p of pendingControls.values()) {
        clearTimeout(p.timer);
        p.resolve({ ok: true, unconfirmed: true });
      }
      pendingControls.clear();
      screen?.close();
      rueda.dispose();
      clients.clear();
    },

    current: () => track,
    attachControl,
    currentLyrics: () => lyrics,
    screenState,
    sendControl,
    runControl,
    pollSpotify,
    spotifyPollDelay,
    spotifyRhythm: rhythm,
    playlists,
    rueda,
  };
}
