export const LOG_PREFIX = '[Estudio]';

/** ~/.pixel-agents/estudio.json: only `ajustes` (folders and texts); nothing else is kept. */
export const ESTUDIO_DATA_FILE = 'estudio.json';

/** What the neon sign says when estudio.json sets nothing. */
export const ESTUDIO_DEFAULT_SIGN = 'Estudio';
export const ESTUDIO_SIGN_MAX = 24;
export const ESTUDIO_CHANNEL_MAX = 60;

/** Inside the project folder: the work orders and the exported videos (estudio.json may name others). */
export const ESTUDIO_DEFAULT_ORDERS_DIR = 'ia/encargos';
export const ESTUDIO_DEFAULT_OUTPUT_DIR = 'salida';
/** Output subfolders with these names hold discarded cuts: not counted. */
export const ESTUDIO_DISCARDED_RE = /^descartad[oa]s?$/i;

/** Limits, so a huge folder never stalls the office. */
export const ESTUDIO_ORDERS_MAX = 200;
export const ESTUDIO_OUTPUTS_MAX = 200;
export const ESTUDIO_ENTRIES_MAX = 400;
export const ESTUDIO_TEXT_BYTES_MAX = 64 * 1024;
export const ESTUDIO_JSON_BYTES_MAX = 512 * 1024;
export const ESTUDIO_JSON_FILES_MAX = 200;
export const ESTUDIO_RECORDINGS_MAX = 5000;
/** How deep the output and recordings folders are read (1 = only their own files). */
export const ESTUDIO_DEPTH = 2;
/** Open questions sent per work order, and plan items sent (the totals go too). */
export const ESTUDIO_QUESTIONS_SENT = 8;
export const ESTUDIO_PLAN_ITEMS_SENT = 20;

/** The catalog of finished videos: `<terminados>/catalogo.json`, written by another tool; this feature only reads it. */
export const CATALOGO_ARCHIVO = 'catalogo.json';
export const CATALOGO_BYTES_MAX = 4 * 1024 * 1024;
export const CATALOGO_VIDEOS_MAX = 5000;
export const CATALOGO_ID_RE = /^[0-9a-f]{4,64}$/i;
export const CATALOGO_VIDEO_EXT: Readonly<Record<string, string>> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
};
export const CATALOGO_MINIATURA_EXT: Readonly<Record<string, string>> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};
/** A thumbnail bigger than this is not served. */
export const CATALOGO_MINIATURA_BYTES_MAX = 8 * 1024 * 1024;
export const ROUTE_CATALOGO = '/api/estudio/catalogo';
export const ROUTE_MINIATURA = '/api/estudio/miniatura/:id';
export const ROUTE_VIDEO = '/api/estudio/video/:id';
