import * as path from 'path';

import { AGENDA_DAYS } from '../../agenda/server/constants.js';

/** The HQ floor (features/mando): where it sits in the building and what its files are called. */

/** Its floor: the basement, under the ground floor (PB). Not everyone goes down there. */
export const MANDO_FLOOR_ID = 'mando';
export const MANDO_FLOOR_LEVEL = -1;
export const MANDO_FLOOR_LABEL = 'HQ';
/** Its elevator button says what the floor is, not its level. */
export const MANDO_FLOOR_BUTTON = 'HQ';
/**
 * mando.json `ajustes.botonPiso`: with "S" the button says the level, like any basement ("S"), instead of "HQ".
 * Anything else keeps "HQ".
 */
export const MANDO_FLOOR_BUTTON_LEVEL = 'S';
/** Its starting layout, in features/mando/planos/ (copied to dist/mando/planos/ by esbuild.js). */
export const MANDO_FLOOR_LAYOUT_FILE = 'piso.json';

/** The owner's local cache and preferences, under ~/.pixel-agents/ (never in the repository). */
export const MANDO_DATA_FILE = 'mando.json';
/** The newest mando.json this code understands; a newer one is only read, never written. */
export const MANDO_DATA_VERSION = 1;
/** The guide's name when mando.json doesn't set one (ajustes.guia). */
export const MANDO_DEFAULT_GUIDE_NAME = 'Mando';
/** The helpers' names when mando.json doesn't set them (ajustes.ayudantes.a / .b). */
export const MANDO_DEFAULT_HELPER_A = 'Ayudante A';
export const MANDO_DEFAULT_HELPER_B = 'Ayudante B';
/** Longest guide or helper name shown (a longer one is cut). */
export const MANDO_GUIDE_NAME_MAX = 40;

export const LOG_PREFIX = '[Mando]';

/** The Google Tasks list of the HQ (FORMATO-MANDO v1 §1): exactly this name. */
export const MANDO_LIST_NAME = 'Mando';
export const TASKS_API = 'https://tasks.googleapis.com/tasks/v1';
export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
/** Pages of 250 events read at most from one calendar. */
export const MANDO_MAX_EVENT_PAGES = 5;
/**
 * "What's coming" reads a calendar's events in stretches of these days from today: the first one is the same read the
 * agenda does (features/agenda, AGENDA_DAYS), so both share it (features/google/server/lecturaCompartida.ts).
 */
export const MANDO_EVENT_STRETCH_DAYS = AGENDA_DAYS;

/** "What's coming": days shown (today included) when mando.json doesn't say (ajustes.diasQueViene), and the range. */
export const MANDO_UPCOMING_DAYS = 14;
export const MANDO_UPCOMING_DAYS_MIN = 1;
export const MANDO_UPCOMING_DAYS_MAX = 60;
/** Calendars and lists are read again this often (and when its tab opens). */
export const MANDO_UPCOMING_MS = 10 * 60_000;
/** Most rows sent to the page. */
export const MANDO_UPCOMING_MAX = 200;
/** The date jar's file, next to mando.json (features/frasco); only its notices' times are read. */
export const FRASCO_FILE = 'frasco.json';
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

/** Projects (mando.json → ajustes.proyectos / ajustes.notas): read from disk when its tab opens, never watched. */
/** The plan files looked for in each project folder, in this order. */
export const MANDO_PLAN_FILES = ['PLAN.md', 'docs/PLAN.md', 'ia/PLAN.md'] as const;
/** Root folders read at most, and project folders read at most in each. */
export const MANDO_PROJECT_ROOTS_MAX = 10;
export const MANDO_PROJECT_DIRS_MAX = 300;
/** Only this much of a plan is read (a bigger one is read up to here, and said so). */
export const MANDO_PLAN_BYTES_MAX = 512 * 1024;
/** Items of one project sent to the page (the count is always the real one). */
export const MANDO_PLAN_ITEMS_MAX = 200;
/** Pending notes (pendiente-*.md) listed at most, and how much of each is read (its frontmatter is at the top). */
export const MANDO_NOTES_FILES_MAX = 200;
export const MANDO_NOTE_BYTES_MAX = 64 * 1024;

/** The workshop (taller): the owner's devices, their ideas and photos, under ~/.pixel-agents/ (never in the repo). */
export const TALLER_DATA_FILE = 'taller.json';
/** Its name where taller.json isn't the workshop's (another feature can own that name): see archivoDelTaller. */
export const TALLER_DATA_FILE_HQ = 'taller-hq.json';
/** Its photos: ~/.pixel-agents/taller/fotos/<device id>.<jpg|png|webp>. */
export const TALLER_PHOTOS_DIR = path.join('taller', 'fotos');
/** The newest taller.json this code understands; a newer one is only read, never written. */
export const TALLER_DATA_VERSION = 1;
export const TALLER_DEVICES_MAX = 500;
export const TALLER_IDEAS_MAX = 50;
export const TALLER_NAME_MAX = 120;
export const TALLER_PLACE_MAX = 120;
export const TALLER_NOTES_MAX = 4000;
/** An idea becomes a task's title, so it fits one (MANDO_TITLE_MAX). */
export const TALLER_IDEA_MAX = 200;
/** Biggest photo accepted and served. */
export const TALLER_PHOTO_BYTES_MAX = 5 * 1024 * 1024;
/** Where a device's photo is served (office token required) and uploaded. */
export const TALLER_PHOTO_ROUTE = '/api/mando/taller/foto/:id';
/** A seed file to import when the office starts (same format; devices already there, by id, are skipped). */
export const TALLER_SEED_ENV = 'PIXEL_AGENTS_TALLER_SEMILLA';

/** The reminder that Google is still connected: every how many days, and its own file (only dates). */
export const AVISO_GOOGLE_CADA_DIAS = 30;
export const AVISO_GOOGLE_FILE = 'mando-aviso-google.json';

/** The HQ lock ("sin censura"): its own file under ~/.pixel-agents/, with only a salted hash of the code. */
export const CANDADO_FILE = 'mando-candado.json';
export const CANDADO_VERSION = 1;
/** scrypt's cost (N = 2^15, about 32 MB and a few tens of ms) and the hash's length. */
export const CANDADO_SCRYPT = { N: 2 ** 15, r: 8, p: 1 };
export const CANDADO_KEYLEN = 32;
/** How long the lock stays open for the connection that opened it. */
export const CANDADO_ABIERTO_MS = 5 * 60_000;
/** Wrong codes allowed before waiting; then the wait doubles with each one, up to the most. */
export const CANDADO_INTENTOS_LIBRES = 3;
export const CANDADO_ESPERA_BASE_MS = 30_000;
export const CANDADO_ESPERA_MAX_MS = 15 * 60_000;

/**
 * El canal de los ayudantes (server/canal.ts): su carpeta en la de inicio, por nombre exacto, y dónde van los mensajes.
 * Solo se lee. Otra carpeta que empiece igual no es este canal y no se toca.
 */
export const CANAL_CARPETA = '.canal-pix-pixel';
export const CANAL_MENSAJES = 'mensajes';
/** El interruptor «ocultar textos», en ~/.pixel-agents/ (sin él, prendido). */
export const CANAL_FILE = 'mando-canal.json';
/** Cada cuánto se busca un mensaje nuevo. */
export const CANAL_MS = 3_000;
/** Los mensajes más nuevos que se leen y se mandan, lo más grande que puede ser un archivo y cuánto texto se enseña. */
export const CANAL_MENSAJES_MAX = 100;
export const CANAL_BYTES_MAX = 64 * 1024;
export const CANAL_TEXTO_MAX = 4_000;
