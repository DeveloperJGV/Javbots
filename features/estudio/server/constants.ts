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
