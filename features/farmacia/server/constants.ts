/** The pharmacy room (features/farmacia): its settings. */

export const LOG_PREFIX = '[farmacia]';

/** The room's own settings, in ~/.pixel-agents/: `{ "datosDeEjemplo": true }` shows the demo that comes with it. */
export const AJUSTES_FILE = 'farmacia.json';
/** A seed file to read the cabinet from (a path), "1" for the demo that comes with the room, or "0" for none. */
export const FARMACIA_DEMO_ENV = 'PIXEL_AGENTS_FARMACIA_DEMO';
/** The Firestore emulator (host:port), as the Firebase tools name it. */
export const FIRESTORE_EMULATOR_ENV = 'FIRESTORE_EMULATOR_HOST';
/** The household and the office owner's uid in PharmaVibe (contrato de datos). */
export const HOUSEHOLD_ENV = 'PHARMAVIBE_HOUSEHOLD_ID';
export const OWNER_ENV = 'PHARMAVIBE_OWNER_UID';
/** The emulator's project (the app's test project). */
export const PROJECT_ENV = 'GCLOUD_PROJECT';
export const DEFAULT_PROJECT = 'demo-pharmavibe';

/** The demo seed, in dist/farmacia/demo/ (copied from features/farmacia/demo/). */
export const DEMO_DIR = 'demo';
export const DEMO_FILE = 'botiquin-demo.json';

/** How often the cabinet is read again while someone is connected (the phones write; nothing tells the office). */
export const FARMACIA_LEER_MS = 60_000;
/** How often what depends on the clock (late intakes, today) is worked out again, without reading. */
export const FARMACIA_RELOJ_MS = 30_000;

/** The HQ list's origin for what the pharmacy uploads (features/mando/core/marca.ts). */
export const ORIGEN_LISTA = 'farmacia:compras';
