/** Folder under ~/.pixel-agents with the log's backup: bitacora.json and fotos/. The office only reads it. */
export const HUMO_DIR = 'humo';
export const HUMO_FILE = 'bitacora.json';
export const HUMO_PHOTOS_DIR = 'fotos';
export const HUMO_PHOTO_ROUTE = '/api/humo/fotos/:file';
/** The backup format this office understands. */
export const HUMO_FORMAT = 1;
export const HUMO_FILE_MAX_BYTES = 8 * 1024 * 1024;
export const HUMO_PHOTO_MAX_BYTES = 16 * 1024 * 1024;
/** Most records sent to the page: the newest ones. */
export const HUMO_MAX_RECORDS = 1500;
export const HUMO_MAX_CATEGORIES = 60;
export const HUMO_NAME_MAX = 80;
export const HUMO_DETAIL_MAX = 120;
export const HUMO_REVIEW_MAX = 2000;
export const HUMO_MAX_DETAILS = 24;
