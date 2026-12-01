/** Version written in the collection file. */
export const COLLECTION_FILE_VERSION = 1;

/** A game id: lowercase letters and digits. */
export const GAME_ID_PATTERN = /^[a-z0-9]{4,32}$/;
/** Length of a generated game id. */
export const GAME_ID_LENGTH = 8;

/** Longest texts kept (characters). */
export const TITLE_MAX = 120;
export const SERIES_MAX = 80;
export const OWNER_MAX = 60;
export const NOTES_MAX = 2000;
export const PRICE_MAX = 60;
export const SEEN_AT_MAX = 120;
/** Stage 2 fields (IGDB id, barcode, cover): kept, not used yet. */
export const EXTERNAL_ID_MAX = 64;
export const BARCODE_MAX = 32;
export const COVER_MAX = 400;
/** Longest cover key kept (a libretro file name or an IGDB image id). */
export const COVER_KEY_MAX = 300;
/**
 * Largest cover image accepted, read from its header before anything decodes it: a side and a total of pixels.
 * Box scans are 500 to 1000 px and phone photos about 4000×3000; a 16000×16000 image would take a browser tab down.
 */
export const COVER_MAX_SIDE = 8192;
export const COVER_MAX_PIXELS = 24_000_000;

/** Most games kept in the file (a real collection of a few hundred is far below). */
export const GAMES_MAX = 5000;
/** Deleted games kept inside the file (newest first), so a mistake can be undone by hand. */
export const TRASH_MAX = 100;
/** Most players a game can say it has. */
export const PLAYERS_MAX = 8;

/** A console or accessory: most equal ones in one item, and the longest model kept. */
export const COUNT_MAX = 99;
export const MODEL_MAX = 60;
/** The phone app's `edition` (read for showing only). */
export const EDITION_MAX = 80;
/** Largest amount read from the phone app's money fields (it allows up to a thousand million). */
export const MONEY_MAX = 1_000_000_000;

/** Name of a game with none. */
export const DEFAULT_TITLE = 'Juego sin nombre';

/**
 * Value medals, the same factory cuts as the phone app (`MedalCuts`): from how many US dollars of market value each
 * tier starts. The app lets each person change them on the phone (kept there, not in the file); the office uses these.
 */
export const MEDAL_CUTS_USD = { bronce: 50, plata: 100, oro: 250, diamante: 1000 } as const;
/** The phone app's `rarity`: longest reason, signal and source read, and most signals kept for showing. */
export const RARITY_REASON_MAX = 200;
export const RARITY_SIGNAL_MAX = 160;
export const RARITY_SOURCE_MAX = 120;
export const RARITY_SIGNALS_MAX = 6;
/** Longest link read from the phone app (value, rarity and release sources). */
export const SOURCE_URL_MAX = 500;
/** The phone app's `contents.extras` and `purchase.place`, read for showing. */
export const EXTRAS_MAX = 120;
/** Release years the phone app accepts. */
export const RELEASE_YEAR_MIN = 1950;
export const RELEASE_YEAR_MAX = 2100;
