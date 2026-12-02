/** The HQ floor (features/mando): where it sits in the building and what its files are called. */

/** Its floor: above the Personal floor (1) and below the roof, which the registry always keeps on top. */
export const MANDO_FLOOR_ID = 'mando';
export const MANDO_FLOOR_LEVEL = 2;
export const MANDO_FLOOR_LABEL = 'HQ';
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
