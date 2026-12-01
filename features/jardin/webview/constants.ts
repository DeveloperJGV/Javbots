import type { JardinCareKind, JardinSupplyCategory } from '../../../core/src/messages.js';

/** The roof's furniture that opens the garden panel: the control screen (today) and the shed (the supplies). The
 *  tool rack and the plant plaque are decoration. */
export const JARDIN_CONTROL_TYPE = 'JARDIN_CONTROL';
export const JARDIN_SHED_TYPE = 'JARDIN_SHED';
export const JARDIN_PANEL_TYPES: readonly string[] = [JARDIN_CONTROL_TYPE, JARDIN_SHED_TYPE];
/** Panel section each one opens on. */
export const JARDIN_PANEL_SECTION: Record<string, 'hoy' | 'inventario'> = {
  [JARDIN_CONTROL_TYPE]: 'hoy',
  [JARDIN_SHED_TYPE]: 'inventario',
};

export const CARE_ORDER: readonly JardinCareKind[] = ['regar', 'abonar', 'limpiar', 'podar'];
export const CARE_LABEL: Record<JardinCareKind, string> = {
  regar: 'Regar',
  abonar: 'Abonar',
  limpiar: 'Limpiar',
  podar: 'Podar',
};
/** Days a new care starts with in the form. */
export const CARE_DEFAULT_DAYS: Record<JardinCareKind, number> = {
  regar: 7,
  abonar: 30,
  limpiar: 14,
  podar: 90,
};

export const SUPPLY_ORDER: readonly JardinSupplyCategory[] = [
  'planta',
  'herramienta',
  'tierra',
  'abono',
  'maceta',
  'otro',
];
export const SUPPLY_LABEL: Record<JardinSupplyCategory, string> = {
  planta: 'Planta',
  herramienta: 'Herramienta',
  tierra: 'Tierra',
  abono: 'Abono',
  maceta: 'Maceta',
  otro: 'Otro',
};
/** Longest supply name and unit the server keeps (MAX_TEXT and the unit's cut in server/jardinFeature.ts). */
export const SUPPLY_NAME_MAX = 200;
export const SUPPLY_UNIT_MAX = 20;

/** A thirsty plant's look: this much of its color goes to gray, it gets this much darker, and its top droops. */
export const THIRSTY_GRAY = 0.65;
export const THIRSTY_DARKEN = 0.82;
/** The top part of the sprite (this fraction of its height) slides down this many pixels. */
export const THIRSTY_DROOP_PART = 0.45;
export const THIRSTY_DROOP_PX = 1;

export const PHOTO_PATH = '/api/jardin/fotos/';

/** Longest name, species, place and notes the panel lets you write: the same stops the server keeps (MAX_TEXT). */
export const PLANT_TEXT_MAX = 200;
export const PLANT_NOTES_MAX = 1000;

// ── Cielo de la azotea («Humo y Estrellas», cielo.ts) ──
/** The piece that brings the sky: a floor with the water tank gets the sky above its parapet. */
export const ROOF_SKY_TYPE = 'AZOTEA_TINACO';
export const SKY_DAY_TOP = '#5aa9e6';
export const SKY_DAY_BOTTOM = '#c3e6f4';
export const SKY_NIGHT_TOP = '#060a22';
export const SKY_NIGHT_BOTTOM = '#262c62';
export const SKY_STAR = '#fdf8e6';
export const SKY_MOON = '#f4ecc8';
export const SKY_CLOUD = '#ffffff';
export const SKY_BUILDING_DAY = '#8c9ab0';
export const SKY_BUILDING_NIGHT = '#10153a';
export const SKY_WINDOW_DAY = '#bdd1e3';
export const SKY_WINDOW_NIGHT = '#f6c96a';
export const SKY_ANTENNA_DAY = '#6f7787';
export const SKY_ANTENNA_NIGHT = '#2b3150';
export const SKY_ANTENNA_LIGHT = '#ff4a3d';
/** Stars per 100 px of sky width. */
export const SKY_STARS_PER_100PX = 14;
/** A bright star breathes this slowly (seconds per cycle); nothing blinks fast. */
export const SKY_TWINKLE_MIN_SEC = 4;
export const SKY_TWINKLE_MAX_SEC = 8;
/** A shooting star now and then, only at night: the wait between two (seconds), how long one lasts and its speed. */
export const SHOOTING_STAR_MIN_WAIT_SEC = 45;
export const SHOOTING_STAR_MAX_WAIT_SEC = 120;
export const SHOOTING_STAR_FIRST_MIN_SEC = 6;
export const SHOOTING_STAR_FIRST_MAX_SEC = 25;
export const SHOOTING_STAR_SEC = 0.9;
export const SHOOTING_STAR_SPEED_PX = 120;
export const SHOOTING_STAR_TAIL_PX = 14;
/** How dark it has to be (ambient lights 0–1) for stars to show, and for a shooting star. */
export const SKY_STARS_FROM_NIGHT = 0.3;
export const SHOOTING_STAR_FROM_NIGHT = 0.8;
/** Clouds drift this slowly by day (px per second). */
export const SKY_CLOUD_SPEED_PX = 1.5;
/** An [r, g, b] color with its alpha, as canvas CSS. */
export const skyCss = (c: readonly [number, number, number], a = 1): string =>
  `rgba(${c[0]},${c[1]},${c[2]},${a})`;
