/** Route the Spicetify extension POSTs the current track to. */
export const MUSIC_API_PATH = '/api/music';

/** Settings file of the feature, beside the core config (never mixed into config.json). */
export const MUSIC_CONFIG_FILE = 'music.json';

/** The extension reports every ~15 s; with no report for this long Spotify is assumed closed. */
export const MUSIC_STALE_MS = 90_000;

/** Only covers from Spotify's image CDN are downloaded (the server must not fetch arbitrary URLs). */
export const COVER_HOST = 'i.scdn.co';
export const COVER_URL_PREFIX = `https://${COVER_HOST}/image/`;
/** Spotify's other image hosts (same ids); normalized to COVER_URL_PREFIX before downloading. */
export const SPOTIFY_IMAGE_URL =
  /^https:\/\/(?:i\.scdn\.co|image-cdn-[a-z]+\.spotifycdn\.com)\/image\/([^/?#]+)$/;
export const COVER_ID_PATTERN = /^[0-9a-f]{20,64}$/;
export const COVER_MAX_BYTES = 512 * 1024;
export const COVER_FETCH_TIMEOUT_MS = 8_000;
/** Covers kept in memory (a song change back and forth doesn't download twice). */
export const COVER_CACHE_SIZE = 8;

/** Plausible song tempos (BPM); anything else in a report is dropped. */
export const MIN_TEMPO = 30;
export const MAX_TEMPO = 300;

/** Text fields are clipped: they only feed a label. */
export const MAX_TEXT_LENGTH = 200;

/** Spicetify extension file name, inside Spicetify's userdata `Extensions` folder. */
export const EXTENSION_FILE = 'javbots-musica.js';
export const EXTENSION_URL_PLACEHOLDER = '__JAVBOTS_URL__';
export const EXTENSION_TOKEN_PLACEHOLDER = '__JAVBOTS_TOKEN__';
export const SPICETIFY_BIN = 'spicetify';
export const SPICETIFY_TIMEOUT_MS = 120_000;

export const LOG_PREFIX = '[Musica]';

/** Route the extension POSTs Spotify's lyrics of the current track to. */
export const MUSIC_LYRICS_API_PATH = '/api/music/lyrics';
/** WebSocket the extension keeps open to receive playback commands (previous / play-pause / next). */
export const MUSIC_CONTROL_PATH = '/api/music/control';
/** The extension answers each command on the same socket with `{ type, id, ok, error? }`. */
export const CONTROL_RESULT_TYPE = 'controlResult';
/**
 * No answer this long after a command: it settles as unconfirmed (an extension older than the answers, or hung).
 * The screen port's POST waits at most this long, so it must stay well under the screens' own HTTP timeout.
 */
export const CONTROL_RESULT_TIMEOUT_MS = 2_500;
/** Reason given when Spotify's Web API (no extension connected) refused a command; it reports no detail. */
export const WEB_API_CONTROL_REJECTED = 'La Web API de Spotify no lo aceptó';
/** Spotify's error text is clipped before it reaches the log. */
export const CONTROL_ERROR_MAX_CHARS = 300;
/** Closing code when the control channel's token is wrong (policy violation). */
export const WS_CLOSE_POLICY = 1008;
/** If the extension hasn't sent lyrics this long after a song starts, ask LRCLIB. */
export const LYRICS_FALLBACK_MS = 4_000;
export const LRCLIB_URL = 'https://lrclib.net/api/get';
export const LRCLIB_SEARCH_URL = 'https://lrclib.net/api/search';
/** A search result whose duration differs more than this from the song is another version (or another song). */
export const LRCLIB_MAX_DURATION_GAP_SEC = 15;
export const LRCLIB_USER_AGENT = 'Javbots (https://github.com/DeveloperJGV/Javbots)';
export const LYRICS_FETCH_TIMEOUT_MS = 8_000;
export const LYRICS_MAX_LINES = 400;
export const LYRICS_MAX_LINE_LENGTH = 300;
/** Less text than this (without spaces or ♪) is a placeholder, not lyrics. */
export const LYRICS_MIN_TEXT_LENGTH = 30;
/** Lyrics that arrived before their track report, kept by song. */
export const LYRICS_PENDING_SIZE = 4;

/** Read-only routes of the screen port (`screenPort` in music.json): current song + lyrics, and its cover. */
export const SCREEN_NOW_PATH = '/api/music/now';
export const SCREEN_COVER_PATH = '/api/music/cover';
/** Playback buttons of the screens (POST, music token): the same commands the office sends. */
export const SCREEN_CONTROL_PATH = '/api/music/control';
export const SCREEN_MAX_BODY_BYTES = 1024;

/** Spotify's Web API as a second source (works with Spotify closed here). Login with PKCE: no client secret. */
export const SPOTIFY_ACCOUNTS_URL = 'https://accounts.spotify.com';
export const SPOTIFY_API_URL = 'https://api.spotify.com/v1';
/** Permissions the "Playlist del día" needs (a session without them has to connect again). */
export const SPOTIFY_PLAYLIST_SCOPES = [
  'playlist-read-private',
  'playlist-modify-private',
  'playlist-modify-public',
  'user-library-read',
  'user-library-modify',
];
export const SPOTIFY_SCOPES = [
  'user-read-currently-playing',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-top-read',
  ...SPOTIFY_PLAYLIST_SCOPES,
].join(' ');
/**
 * Spotify's base URLs can point at a local double (isolated test office) through these variables. Only
 * http://127.0.0.1:<port> or http://localhost:<port> are accepted: a token never travels anywhere else.
 */
export const SPOTIFY_API_URL_ENV = 'JAVBOTS_SPOTIFY_API_URL';
export const SPOTIFY_ACCOUNTS_URL_ENV = 'JAVBOTS_SPOTIFY_ACCOUNTS_URL';
const LOCAL_OVERRIDE = /^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}(?:\/[\w./-]*)?$/;
/** The override in `env[name]` when it is a local URL (without trailing slash), else `fallback`. */
export function spotifyBaseUrl(
  name: string,
  fallback: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const value = env[name]?.trim();
  return value && LOCAL_OVERRIDE.test(value) ? value.replace(/\/+$/, '') : fallback;
}
/** A 429 asking to wait longer than this fails at once (the album routes ask for hours). */
export const SPOTIFY_RETRY_MAX_WAIT_SEC = 5;
/** Retries after a short 429 or a 5xx. */
export const SPOTIFY_MAX_RETRIES = 2;

/** "Playlist del día": state file beside music.json. */
export const PLAYLIST_FILE = 'playlists.json';
/** The total lands within this much of the chosen length when there is enough music. */
export const PLAYLIST_DURATION_SLACK_MS = 3 * 60_000;
/** Share of the time for songs to discover when the recipe asks for them. */
export const PLAYLIST_DISCOVER_SHARE = 0.3;
/** Lengths offered by the panel, in minutes. */
export const PLAYLIST_MINUTES = [30, 60, 120];
export const PLAYLIST_RECIPE_NAME_MAX = 40;
export const PLAYLIST_RECIPE_MAX_LISTS = 20;
export const PLAYLIST_RECIPE_MAX_ARTISTS = 5;
export const PLAYLIST_RECIPES_MAX = 30;
/** Oldest decade offered; it also takes everything before it ("70s y antes"). */
export const PLAYLIST_OLDEST_DECADE = 1970;
export const PLAYLIST_NEWEST_DECADE = 2020;
/** Songs in the "don't play again" bin. */
export const PLAYLIST_REJECTED_MAX = 500;
/** Lists of the last days count as "recent" (and removed ones are kept this long only for that). */
export const PLAYLIST_RECENT_DAYS = 7;
/** Owner's lists and top artists are re-read after this. */
export const PLAYLIST_SOURCES_TTL_MS = 10 * 60_000;
/** Songs gathered per source (top, liked, a list…) are reused this long (rerolls don't call Spotify). */
export const PLAYLIST_POOL_TTL_MS = 15 * 60_000;
/** An artist's albums are reused this long (those routes run out of quota fast). */
export const PLAYLIST_ALBUMS_TTL_MS = 24 * 60 * 60_000;
/** Pages (of 100 / 50) read from one list, or from "Me gusta". */
export const PLAYLIST_SOURCE_MAX_PAGES = 5;
export const PLAYLIST_LIKED_MAX_PAGES = 10;
export const PLAYLIST_MY_LISTS_MAX_PAGES = 10;
/** "Sorpréndeme" takes this many of the owner's lists at random. */
export const PLAYLIST_SURPRISE_LISTS = 3;
/** Artists looked into for songs to discover, and albums per artist. */
export const PLAYLIST_DISCOVER_ARTISTS = 3;
export const PLAYLIST_DISCOVER_ALBUMS = 2;
/** Per chosen artist: the newest albums plus one at random. */
export const PLAYLIST_ARTIST_NEWEST_ALBUMS = 2;
export const PLAYLIST_ARTIST_RANDOM_ALBUMS = 1;
/** Spotify's page sizes and batch limit (playlist items: 50 at most since the 2026 API changes). */
export const SPOTIFY_PAGE_ITEMS = 50;
export const SPOTIFY_PAGE_SMALL = 50;
export const SPOTIFY_ARTIST_ALBUMS_LIMIT = 10;
export const SPOTIFY_ADD_BATCH = 100;
export const PLAYLIST_DESCRIPTION = 'Hecha por la oficina';

// ── "Dime qué quieres": a playlist from a typed description (rules, no AI) ──
/** Longest description kept (characters): what the rules read when Claude is not there. */
export const PLAYLIST_REQUEST_MAX = 500;
/** Spotify's limit for a playlist description. */
export const SPOTIFY_DESCRIPTION_MAX = 300;
/** Words of the description that go into the playlist's name, and its longest length. */
export const PLAYLIST_REQUEST_NAME_WORDS = 7;
export const PLAYLIST_REQUEST_NAME_MAX = 30;
/** /search answers at most this many per page (2026), and this many pages per track query. */
export const SPOTIFY_SEARCH_LIMIT = 10;
export const PLAYLIST_SEARCH_TRACK_PAGES = 3;
/** Public playlists found by name whose songs it tries to read (Spotify lets read only one's own). */
export const PLAYLIST_SEARCH_PUBLIC_LISTS = 4;
/** The owner's own lists whose name matches the description, read at most. */
export const PLAYLIST_SEARCH_OWN_LISTS = 3;
/** Artists named in the description whose albums are read. */
export const PLAYLIST_SEARCH_ARTISTS = 2;
/** Spotify calls one description may spend (cached reads don't count). */
export const PLAYLIST_SEARCH_MAX_CALLS = 18;
/** Points a song earns per place it was found; the owner's own songs climb. */
export const PLAYLIST_SCORE = {
  publicList: 1.25,
  ownList: 1.5,
  trackSearch: 1.5,
  namedArtist: 2,
  mine: 1,
} as const;
/** Random spread added to the score each roll (rerolls change, the best still lead). */
export const PLAYLIST_SCORE_JITTER = 2.5;
/** "Más canciones" adds this much. */
export const PLAYLIST_IMPROVE_MORE_MS = 30 * 60_000;
/** "Más para descubrir" swaps this share of the songs. */
export const PLAYLIST_IMPROVE_DISCOVER_SHARE = 0.3;
/** /me/library/contains takes this many uris per call; lists are checked at most this often. */
export const SPOTIFY_CONTAINS_MAX = 40;
export const PLAYLIST_CHECK_TTL_MS = 10 * 60_000;
/** Song search while modifying a list: results shown. */
export const PLAYLIST_FOUND_MAX = 10;
/** Longest name for a list (renaming). */
export const PLAYLIST_LIST_NAME_MAX = 100;
/** GET with the music token: sends the browser to Spotify's login. */
export const SPOTIFY_LOGIN_PATH = '/api/music/spotify/login';
/** Where Spotify sends the browser back (register `http://127.0.0.1:<port>` + this in the app's dashboard). */
export const SPOTIFY_CALLBACK_PATH = '/api/music/spotify/callback';
/**
 * How often the account is asked what's playing (spotifyRhythm.ts). Only while the extension is silent: a fresh
 * report, in any state, means Spotify runs here and already sees the whole account (Connect included).
 */
/** Paused or nothing playing (music.json `spotifyIdlePollMs` changes it, within the bounds below). */
export const SPOTIFY_IDLE_POLL_MS = 15_000;
export const SPOTIFY_IDLE_POLL_MIN_MS = 5_000;
export const SPOTIFY_IDLE_POLL_MAX_MS = 60_000;
/** Playing: right when the song ends, but never longer than this (a change made from a phone shows up soon). */
export const SPOTIFY_PLAYING_POLL_MAX_MS = 10_000;
/** Margin after the song's end, so the answer is already the next song. */
export const SPOTIFY_SONG_END_MARGIN_MS = 500;
/** Never faster than this. */
export const SPOTIFY_POLL_MIN_MS = 1_000;
/**
 * Spotify keeps answering the same song without moving (stuck, often at its very end, while it says "playing"):
 * the 1st and 2nd repeats wait these, later ones the paused rhythm (spotifyIdlePollMs, 15 s by default). A frozen
 * player behaves like a paused one; the short first steps still catch a song end Spotify takes a moment to turn.
 */
export const SPOTIFY_STUCK_STEPS_MS: readonly number[] = [2_000, 5_000];
/** After a command (a button, a screen, the login): this fast for a moment, so it feels immediate. */
export const SPOTIFY_BOOST_POLL_MS = 1_000;
export const SPOTIFY_BOOST_FOR_MS = 5_000;
/** The office's own calls per hour; from 80 % on it slows down, at 100 % it waits for the next hour. */
export const SPOTIFY_HOUR_BUDGET = 600;
export const SPOTIFY_BUDGET_SLOW_AT = 0.8;
export const SPOTIFY_BUDGET_SLOW_MS = 20_000;
export const SPOTIFY_BUDGET_FULL_MS = 60_000;
/** Connections board: amber above this share of the budget (the office and the volume wheel together). */
export const SPOTIFY_BUDGET_WARN_AT = 0.7;
/** A 429 this recent turns the light amber. */
export const SPOTIFY_RECENT_429_MS = 60 * 60_000;
/**
 * GET /api/music/now: the Web API's answer stays fresh until the next scheduled question plus this margin (the
 * budget can stretch the rhythm: a reader must not take a slow but on-time answer for a stale one).
 */
export const SPOTIFY_API_FRESH_MARGIN_MS = 15_000;
/** A Retry-After is respected whole, up to this (a broken header must not silence the office for good). */
export const SPOTIFY_BLOCK_MAX_SEC = 24 * 60 * 60;
/** How often the count of Web API calls goes to the log. */
export const SPOTIFY_COUNT_PERIOD_MS = 60 * 60_000;
/** A report from the extension newer than this means Spotify runs on this computer: it stays the source. */
export const SPOTIFY_EXTENSION_FRESH_MS = 20_000;
export const SPOTIFY_FETCH_TIMEOUT_MS = 8_000;
/** The music log (~/.pixel-agents): song changes, rhythm and why, 429s, budget. Rotated to `.1` past this size. */
export const MUSIC_LOG_FILE = 'musica-bitacora.log';
export const MUSIC_LOG_MAX_BYTES = 256 * 1024;
/**
 * GET /api/music/now: Spotify repeating the same song without moving for this long (since its first repeated answer)
 * stops counting as alive (`fresh: false`, reason "frozen"). A normal song end, where Spotify takes 1-3 s to turn,
 * stays under it.
 */
export const SPOTIFY_FROZEN_AFTER_MS = 6_000;
/** This many questions in a row without a good answer: "Spotify no contesta". */
export const SPOTIFY_NO_ANSWER_AFTER = 2;

// ── Optional second account (read-only, asked only while the main one is quiet or stuck) ──
/** What it may do: read what plays. Nothing else (no commands, no lists). */
export const SPOTIFY_GUEST_SCOPES = 'user-read-playback-state user-read-currently-playing';
/** Default labels of the two accounts (music.json `spotifyMainLabel` / `spotifyGuestLabel` change them). */
export const MUSIC_MAIN_LABEL = 'principal';
export const MUSIC_GUEST_LABEL = 'invitada';
export const MUSIC_ACCOUNT_LABEL_MAX = 24;
/** The login link's `account` value for the second account. */
export const SPOTIFY_GUEST_ACCOUNT = 'guest';
/** Both accounts quiet: the second one is asked at most this often (the main one keeps its own rhythm). */
export const SPOTIFY_GUEST_IDLE_CHECK_MS = 30_000;
/** The second account plays: the main one is still asked this often, to take over as soon as it plays. */
export const SPOTIFY_MAIN_CHECK_WHILE_GUEST_MS = 60_000;
/** Reason of a refused command while the second account plays (the buttons only drive the main account). */
export const GUEST_CONTROL_REFUSED = 'Suena la otra cuenta: los botones solo mandan a la principal';

// ── Lyrics translated to Spanish (Google's free endpoint, no key, unofficial) ──
export const TRANSLATE_URL = 'https://translate.googleapis.com/translate_a/single';
/**
 * `off` turns translation off (the tests set it: they never reach Google); a local URL (http://127.0.0.1:<port>)
 * points it at a double (the isolated test office).
 */
export const TRANSLATE_URL_ENV = 'JAVBOTS_TRANSLATE_URL';
export const TRANSLATE_TARGET = 'es';
export const TRANSLATE_TIMEOUT_MS = 8_000;
/** Cached translations, one file per song, in ~/.pixel-agents/<this>; the oldest go past the max. */
export const TRANSLATE_CACHE_DIR = 'musica-traducciones';
export const TRANSLATE_CACHE_MAX_FILES = 500;
/** The request's longest text (characters): a whole song fits; past it, no translation. */
export const TRANSLATE_MAX_CHARS = 12_000;

/** Volume buttons without the extension: percent per press. */
export const SPOTIFY_VOLUME_STEP = 10;

// ── Talking with the playlist (Claude when the CLI is there, the rules otherwise) ──
/** Longest chat message (characters) when Claude answers; the rules read PLAYLIST_REQUEST_MAX. */
export const PLAYLIST_CHAT_MAX = 2000;
/** Turns kept in one conversation, and the newest ones sent to Claude each time. */
export const PLAYLIST_CHAT_TURNS_MAX = 60;
export const PLAYLIST_CHAT_PROMPT_TURNS = 24;
/** Longest answer from Claude shown in the chat (characters). */
export const PLAYLIST_CHAT_ANSWER_MAX = 600;
/** Models the panel offers (the first is the default). */
export const PLAYLIST_CLAUDE_MODELS = ['sonnet', 'haiku'] as const;
export const PLAYLIST_CLAUDE_COMMAND = 'claude';
/** Another path to the CLI (the isolated test office points it at a fake one). */
export const PLAYLIST_CLAUDE_COMMAND_ENV = 'JAVBOTS_CLAUDE_COMMAND';
export const PLAYLIST_CLAUDE_TIMEOUT_MS = 3 * 60_000;
/** No tools at all: Claude only answers with the structured list. Turns: the answer itself plus slack. */
export const PLAYLIST_CLAUDE_LIMITS = { tools: [] as string[], maxTurns: 4, maxBudgetUsd: 0.5 };
export const PLAYLIST_CLAUDE_TMP_PREFIX = 'musica-playlist-';
/** How long "the CLI is missing / has no subscription" is believed before trying again. */
export const PLAYLIST_CLAUDE_DOWN_MS = 10 * 60_000;
/** How long the "is the CLI there" answer is reused. */
export const PLAYLIST_CLAUDE_PROBE_MS = 30_000;
/** Songs Claude may propose per answer, and Spotify searches spent resolving one answer. */
export const PLAYLIST_CLAUDE_SONGS_MAX = 60;
export const PLAYLIST_CLAUDE_SEARCH_MAX = 70;
export const PLAYLIST_CLAUDE_SEARCH_CONCURRENCY = 4;
/** An average song, to tell Claude how many songs fill the length. */
export const PLAYLIST_AVG_SONG_MS = 3.8 * 60_000;
/** Songs asked beyond the length (some won't be in Spotify). */
export const PLAYLIST_CLAUDE_EXTRA = 1.25;
/** Songs of the bin named in the prompt (newest first). */
export const PLAYLIST_CLAUDE_BIN_IN_PROMPT = 40;
/** Shortest and longest length Claude may set (minutes). */
export const PLAYLIST_CLAUDE_MINUTES_MIN = 10;
export const PLAYLIST_CLAUDE_MINUTES_MAX = 240;
/** "Más como esta": songs added after it. */
export const PLAYLIST_MORE_LIKE = 3;

// ── The owner's music in the conversation prompt (his Spotify, summarized) ──
/** How long the summary is kept before reading Spotify again. */
export const PLAYLIST_PROFILE_TTL_MS = 30 * 60_000;
/** Longest a conversation turn waits for it (the rest of the read goes on in the background). */
export const PLAYLIST_PROFILE_WAIT_MS = 12_000;
/** After a failed read, how long the conversation goes on without it before trying again. */
export const PLAYLIST_PROFILE_RETRY_MS = 2 * 60_000;
/** His own lists read for the summary (in the order /me/playlists gives them). */
export const PLAYLIST_PROFILE_LISTS_MAX = 30;
/** Most-played artists named per time range. */
export const PLAYLIST_PROFILE_TOP_ARTISTS = 15;
/** Most-played songs named. */
export const PLAYLIST_PROFILE_TOP_SONGS = 20;
/** Artists of his own songs (liked + his lists), with how many each. */
export const PLAYLIST_PROFILE_OWN_ARTISTS = 40;
/** His own songs listed for Claude to pick from (the ones about the request first, then a spread). */
export const PLAYLIST_PROFILE_SAMPLE = 80;
/** His messages whose words filter that sample (the last ones). */
export const PLAYLIST_PROFILE_KEYWORD_TURNS = 3;
/** His most-played artists named in the refill round. */
export const PLAYLIST_PROFILE_REFILL_ARTISTS = 15;

// ── Remembered tastes (~/.pixel-agents/gustos-musica.json) ──
export const PLAYLIST_TASTES_FILE = 'gustos-musica.json';
export const PLAYLIST_TASTES_MAX = 120;
export const PLAYLIST_TASTE_TEXT_MAX = 80;
/** Score added (rules) to songs of an artist the owner asked more of. */
export const PLAYLIST_TASTE_BOOST = 2;
