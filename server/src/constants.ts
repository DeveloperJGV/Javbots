// ── JSONL File Watching ─────────────────────────────────────
export const JSONL_POLL_INTERVAL_MS = 1000;
export const FILE_WATCHER_POLL_INTERVAL_MS = 500;
export const PROJECT_SCAN_INTERVAL_MS = 1000;

// ── Heuristic Agent Status Detection ────────────────────────
// These timers are the fallback when CLI hooks are not active
// (hookDelivered = false). When hooks are working, these are
// suppressed and the server receives instant events instead.
/** Delay before sending agentToolDone (prevents UI flicker on rapid tool transitions) */
export const TOOL_DONE_DELAY_MS = 300;
/** Heuristic: time after a non-exempt tool starts before showing permission bubble.
 *  Not used for teammates -- false positives on slow tools (WebFetch/WebSearch).
 *  Teammates rely on the lead's routed Notification(permission_prompt) hook. */
export const PERMISSION_TIMER_DELAY_MS = 7000;
/** Heuristic: silence duration before marking a text-only turn as complete */
export const TEXT_IDLE_DELAY_MS = 5000;
/** Heuristic: idle threshold for per-agent /clear detection (content check prevents stealing) */
export const CLEAR_IDLE_THRESHOLD_MS = 2000;

// ── External Session Detection ──────────────────────────────
export const EXTERNAL_SCAN_INTERVAL_MS = 3000;
/** Only adopt JSONL files modified within this window */
export const EXTERNAL_ACTIVE_THRESHOLD_MS = 120_000; // 2 minutes
/** Remove external agents after this much inactivity */
// export const EXTERNAL_STALE_TIMEOUT_MS = 300_000; // 5 minutes - deprecated
export const EXTERNAL_STALE_CHECK_INTERVAL_MS = 30_000;
/** An external agent whose transcript hasn't changed in this long is a ghost (a session
 *  closed while nothing was listening): dropped by the stale check and not restored at
 *  startup. It comes back on its own if the session writes again (fork, Fase 5). */
export const EXTERNAL_IDLE_REMOVE_MS = 12 * 60 * 60 * 1000;
/** An external agent whose transcript still doesn't exist after this long is dropped even
 *  with hooks on (a session that changed folder left a copy pointing at a file that never
 *  appears). Long enough for a freshly opened session that hasn't been typed in yet. */
export const EXTERNAL_MISSING_FILE_GRACE_MS = 10 * 60 * 1000;
/** Cooldown after user closes an agent via X. Must be > EXTERNAL_ACTIVE_THRESHOLD_MS
 *  so the file's mtime becomes stale before the dismissal expires. */
export const DISMISSED_COOLDOWN_MS = 180_000; // 3 minutes

// ── Context Window Usage ────────────────────────────────────
/** Window size assumed until a transcript proves otherwise. Transcripts never
 *  state the model's context limit, so this is the floor, not the truth. */
export const DEFAULT_MAX_CONTEXT_TOKENS = 200_000;
/** Known window sizes, ascending. The smallest tier that fits the largest
 *  context observed so far wins; beyond the last tier we round up to a whole
 *  multiple of it, so an unknown future window still reads under 100%. */
export const CONTEXT_WINDOW_TIERS = [200_000, 1_000_000] as const;
/** How much of a transcript's tail to read when seeding an agent's context on
 *  adoption or restore. Comfortably more than one turn's worth of records. */
export const CONTEXT_SEED_TAIL_BYTES = 256 * 1024;

// ── Global Session Scanning ─────────────────────────────────
/** Only adopt global JSONL files larger than this (filters out empty/init-only sessions) */
export const GLOBAL_SCAN_ACTIVE_MIN_SIZE = 3_072; // 3KB
/** Only adopt global JSONL files modified within this window */
export const GLOBAL_SCAN_ACTIVE_MAX_AGE_MS = 600_000; // 10 minutes

// ── Display Truncation + Pixel Agents Server paths ──────────
// Centralized in core/src/constants.ts; re-exported here for back-compat.
export {
  BASH_COMMAND_DISPLAY_MAX_LENGTH,
  HOOK_API_PREFIX,
  HOOK_SCRIPTS_DIR,
  SERVER_JSON_DIR,
  SERVER_JSON_NAME,
  TASK_DESCRIPTION_DISPLAY_MAX_LENGTH,
} from '../../core/src/constants.js';

// ── Multi-Server Discovery ──────────────────────────────────
/** Subdirectory (under SERVER_JSON_DIR) holding one registry entry per live
 *  server, so a hook event can fan out to every running instance instead of
 *  only the single legacy server.json pointer. See server/src/server.ts. */
export const SERVERS_DIR = 'servers';
/** Valid explicit TCP port range. Port 0 remains an internal-only signal for
 *  OS-assigned ephemeral binding and is never accepted from persisted records
 *  or the CLI's --port option. */
export const MIN_PORT = 1;
export const MAX_PORT = 65_535;
/** Format version stamped on every registry entry (both the per-server records
 *  and the legacy server.json). Bump on breaking field changes; additive
 *  fields (servesSpa, protocol itself) don't require a bump -- readers already
 *  tolerate unknown/missing fields (see ServerConfig.debugLog precedent). */
export const SERVER_REGISTRY_PROTOCOL_VERSION = 1;
/** How long a starting server waits for a registered one to answer /api/health before treating it as stale. */
export const SERVER_REUSE_PROBE_MS = 1500;

// ── WebSocket close codes (application range 4000-4999) ────
/** Embedded mode: Bearer token missing or wrong. */
export const WS_CLOSE_UNAUTHORIZED = 4001;
/** Standalone mode: the handshake's Origin is not this server's own origin.
 *  WebSocket connects bypass CORS, so this is the only thing standing between
 *  a drive-by web page and the privileged client-message channel. */
export const WS_CLOSE_FORBIDDEN_ORIGIN = 4003;

export const HOOK_EVENT_BUFFER_MS = 5_000;
/** Grace period after SessionEnd(reason=clear/resume) before triggering onSessionEnd.
 *  /clear and /resume fire SessionEnd then SessionStart within ms. This timeout is a
 *  safety net: if SessionStart never arrives (e.g. the CLI crashes mid-transition),
 *  the agent is cleaned up instead of staying as a zombie with pendingClear forever. */
export const SESSION_END_GRACE_MS = 2000;
/** The record Claude Code appends to a transcript when its process exits (the session's cost totals). Nothing comes
 *  after it unless the session is resumed, so it is the end of a session that sent no SessionEnd hook (a `claude -p`
 *  whose hooks could not run, a session closed while the office was off). */
export const TRANSCRIPT_END_RECORD_TYPE = 'cost-state';
/** Wait after that record before the character leaves: a /resume or /clear may follow it. */
export const TRANSCRIPT_END_GRACE_MS = 5000;
/** Bytes read from a transcript's end to see whether its session ended (the cost row can be long). */
export const TRANSCRIPT_END_PROBE_BYTES = 64 * 1024;
/**
 * A hook event carries the whole tool input and output (a screenshot, a long command): 64 KB lost those events and the
 * agent kept looking busy. Only this computer can post here, with the server's token.
 */
export const MAX_HOOK_BODY_SIZE = 16 * 1024 * 1024; // 16MB

// ── Layout/Config Persistence ──────────────────────────────
export const LAYOUT_FILE_DIR = '.pixel-agents';
export const LAYOUT_FILE_NAME = 'layout.json';
export const LAYOUT_FILE_POLL_INTERVAL_MS = 2000;
export const LAYOUT_REVISION_KEY = 'layoutRevision';
export const CONFIG_FILE_NAME = 'config.json';

// ── Avatar Customization ────────────────────────────────────
/** Number of pre-colored bundled character palettes (char_0.png–char_5.png).
 *  Mirrors `PALETTE_COUNT` in webview-ui/src/constants.ts; kept separate
 *  because the server has no DOM/sprite access and cannot import the webview
 *  constant. The two values must stay in sync. */
export const PALETTE_COUNT = 6;
/** Inclusive upper bound for a valid agent hue shift, in degrees. Used by
 *  clientMessageHandler to guard saveAgentSeats payloads from a remote or
 *  hand-edited source corrupting the stored values with out-of-range values. */
export const HUE_SHIFT_MAX_DEG = 360;

/** Claude's note on a background agent's task-notification when the agent stopped
 *  with its own background work still running: it resumes later, so the spawn is
 *  not finished (its final notification follows). */
export const BACKGROUND_AGENT_PAUSED_PATTERN = /background work of its own still running/i;

// ── Office token (standalone) ───────────────────────────────
/** File (under SERVER_JSON_DIR) keeping the standalone office token across restarts, so a tab opened before a
 *  restart keeps its owner access. `pixel-agents --nueva-llave` (or deleting the file) mints a new one. */
export const OFFICE_TOKEN_FILE = 'office-token.json';

// ── Agent attention (docs/atencion-agentes.md) ──────────────
/** Minutes without any event before a working agent counts as `atorado`, unless config.json says otherwise. */
export const ATTENTION_DEFAULT_STUCK_MINUTES = 15;
/** Accepted range for agentAttention.stuckMinutes in config.json (one day at most). */
export const ATTENTION_MIN_STUCK_MINUTES = 1;
export const ATTENTION_MAX_STUCK_MINUTES = 1440;
/** How often the tracker looks for stuck agents (and re-reads config.json). */
export const ATTENTION_CHECK_MS = 30_000;
/** herdr's idle/done ends a `trabajando` only after this long without events (Esc while thinking sends none). */
export const ATTENTION_HERDR_IDLE_GRACE_MS = 60_000;
/** An `esperandote` notification waits this long: answering right away at the terminal never rings. */
export const ATTENTION_WAITING_NOTIFY_DELAY_MS = 30_000;
/** Title of the desktop notification. */
export const ATTENTION_NOTIFY_TITLE = 'Javbots';

// ── Office owner (docs/agregar-pixeles.md) ──────────────────
/** Folder under `<assets dir>/assets/` holding the optional office owner sheet + manifest.json. */
export const AVATAR_DIR = 'avatar';
/** Sheet file used when the owner manifest does not name one. */
export const AVATAR_DEFAULT_SHEET = 'avatar.png';
/** Longest owner name kept from the manifest (longer names are cut). */
export const AVATAR_NAME_MAX_LENGTH = 40;
/** Size cap for the owner sheet PNG (and for its emotes sheet). */
export const MAX_AVATAR_PNG_SIZE = 512 * 1024;
/** Owner emotes (manifest `emotes`): sheet used when none is named, and the cell size by default (the 24×44
 *  frame with a margin: 4 px each side and 4 on top). */
export const AVATAR_EMOTE_DEFAULT_SHEET = 'emotes.png';
export const AVATAR_EMOTE_CELL_W = 32;
export const AVATAR_EMOTE_CELL_H = 48;
/** Accepted cell sizes (px). */
export const AVATAR_EMOTE_CELL_MIN = 8;
export const AVATAR_EMOTE_CELL_MAX_W = 64;
export const AVATAR_EMOTE_CELL_MAX_H = 96;
/** At most this many emotes (rows) and frames per emote. */
export const AVATAR_EMOTE_MAX_COUNT = 16;
export const AVATAR_EMOTE_MAX_FRAMES = 16;
/** Frames per second: default and accepted range. */
export const AVATAR_EMOTE_FPS_DEFAULT = 8;
export const AVATAR_EMOTE_FPS_MIN = 1;
export const AVATAR_EMOTE_FPS_MAX = 30;
/** Times an emote plays through, at most. */
export const AVATAR_EMOTE_LOOPS_MAX = 10;
/** Emote ids: short, plain. */
export const AVATAR_EMOTE_ID = /^[a-z0-9_-]{1,24}$/i;
