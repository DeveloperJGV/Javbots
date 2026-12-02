/** The HQ floor (features/mando): where it sits in the building and what its files are called. */

/** Its floor: above the Personal floor (1) and below the roof, which the registry always keeps on top. */
export const MANDO_FLOOR_ID = 'mando';
export const MANDO_FLOOR_LEVEL = 2;
export const MANDO_FLOOR_LABEL = 'HQ';
/** Its elevator button says what the floor is, not its level. */
export const MANDO_FLOOR_BUTTON = 'HQ';
/** Its starting layout, in features/mando/planos/ (copied to dist/mando/planos/ by esbuild.js). */
export const MANDO_FLOOR_LAYOUT_FILE = 'piso.json';

/** The owner's local cache and preferences, under ~/.pixel-agents/ (never in the repository). */
export const MANDO_DATA_FILE = 'mando.json';
/** The newest mando.json this code understands; a newer one is only read, never written. */
export const MANDO_DATA_VERSION = 1;
/** The guide's name when mando.json doesn't set one (ajustes.guia). */
export const MANDO_DEFAULT_GUIDE_NAME = 'Mando';
/** Longest guide name shown (a longer one is cut). */
export const MANDO_GUIDE_NAME_MAX = 40;

export const LOG_PREFIX = '[Mando]';

/** The Google Tasks list of the HQ (FORMATO-MANDO v1 §1): exactly this name. */
export const MANDO_LIST_NAME = 'Mando';
export const TASKS_API = 'https://tasks.googleapis.com/tasks/v1';
/** Pages of 100 read at most from one listing. */
export const MANDO_MAX_PAGES = 20;

/** The list is read again this often while the office runs (and when the panel opens, and after each change). */
export const MANDO_SYNC_MS = 3 * 60_000;
/** First read after the office starts (the Google session loads first). */
export const MANDO_FIRST_SYNC_MS = 5_000;
/** Done tasks the panel still shows (folded): checked within these days, at most this many. */
export const MANDO_DONE_DAYS = 7;
export const MANDO_DONE_MAX = 30;
/** A repeating task checked elsewhere gets its next round when the office reads it, if checked within these days. */
export const MANDO_NEXT_ROUND_DAYS = 30;
/** Longest title and notes accepted from the panel. */
export const MANDO_TITLE_MAX = 200;
export const MANDO_NOTES_MAX = 4000;

/**
 * Runs the list against a simulated Google Tasks (never a real account): the path of a JSON file that holds it, or
 * "1" for one in memory. Unset (the default): the office's real Google session.
 */
export const MANDO_SIMULATED_ENV = 'PIXEL_AGENTS_MANDO_SIMULADO';
