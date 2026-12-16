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
/** Lo que espera la que se pide (llegó algo de 5 estrellas), para dar tiempo de voltear al cielo. */
export const SHOOTING_STAR_SOON_SEC = 1.2;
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

// ── El ambiente de la azotea (ambiente/): luces de noche, humo, luciérnagas y la vida de día ──

/** Colores de las luces de la azotea. Lo cálido es la zona de estar; lo frío, la luna y los aparatos del jardín. */
export const AZ_LUZ = {
  foco: '#ff8f45',
  vela: '#ff8038',
  luna: '#7fa8ff',
  invernadero: '#6dffa8',
  domo: '#54f5c0',
  reactor: '#3dff7a',
  cultivo: '#c832ff',
  boveda: '#8a6cff',
  solar: '#ffa95c',
  pantalla: '#58e6ff',
  neon: '#ff8c34',
  tomate: '#ff6248',
  rocola: '#ff3fae',
  elevador: '#ffa45e',
  carnivora: '#39d8c8',
  fuego: '#ff5f22',
  farol: '#ff9d55',
  lava: '#ff4f9a',
} as const;

/** La luz pareja de noche: luna fría y suave, para que lo cálido resalte. De día es blanca (no cambia nada). */
export const AZ_NOCHE = {
  piso: [0.36, 0.43, 0.78],
  cara: [0.28, 0.33, 0.56],
  alto: [0.31, 0.37, 0.62],
  fuera: [0.28, 0.33, 0.56],
  roca: [0.34, 0.42, 0.74],
} as const;
/** Desde qué tan oscuro (`lights`, 0 a 1) la luna le gana al tono del atardecer o del amanecer. */
export const AZ_LUNA_DESDE = 0.5;
/** Cuánto se carga el tono del atardecer y del amanecer, y su tope. */
export const AZ_TONO = { carga: 1.7, tope: 0.45 } as const;
/** El amanecer al aire libre es frío; el de la oficina, bajo techo, es rosado. */
export const AZ_AMANECER = '#86acf0';
/** El resplandor ancho de la luna sobre el piso. */
export const AZ_LUNA = { radio: 420, fuerza: 0.2 } as const;
/** Cuánto morado toman con música la luz pareja y los focos, y cuánto suben los focos con cada golpe. */
export const AZ_MUSICA = { piso: 0.16, focos: 0.22, latido: 0.45 } as const;
/** Cuántas bandas de noche y día guarda el respaldo sin tarjeta de video: cada una se calcula una sola vez. */
export const AZ_ESCALONES = 6;
/** Segundos por cambio del titileo de un foco, y qué tanto baja. */
export const AZ_TITILA = { sec: 1.6, baja: 0.3 } as const;
/** Lo que queda del brillo de un foco que no le toca prender (features/humo: uno por registro del mes). */
export const AZ_FOCO_APAGADO = 0.12;
/** Lo menos que alumbran las guirnaldas del lounge, aunque el mes lleve pocos registros. */
export const AZ_FOCOS_MINIMO = 0.35;
/** Segundos de una respiración del biorreactor. */
export const AZ_RESPIRO_SEC = 5;
/** El brillo chiquito que llevan las mascotas y las personas, para verlas caminar de noche. */
export const AZ_PASEANTE = { radio: 26, fuerza: 0.26, max: 12 } as const;

/**
 * El letrero de neón: los colores de sus tubos apagados en el sprite (los pone arte/azotea_humo.py), los del tubo
 * encendido, hasta dónde llega el halo (pixeles) y su fuerza; segundos de una respiración y cuánto baja; y el titubeo.
 */
export const AZ_LETRERO = {
  tubos: ['#c9955c', '#e8c08a'] as readonly string[],
  tubo: '#ffa63d',
  nucleo: '#ffe7a6',
  halo: '#ff8a2a',
  alcance: 5,
  alfa: 0.5,
  respiro: 7,
  baja: 0.1,
  titubeo: { cada: 23, dura: 0.9, baja: 0.35 },
} as const;

/**
 * El humo del tinaco, del cenicero, de quien descansa acostado y de los farolitos: bocanadas, segundos que tardan en
 * deshacerse, lo que suben y su grosor.
 */
export const AZ_HUMO = {
  fogata: { n: 34, sec: 9, sube: 96, viento: 26, desde: 3, hasta: 13, alfa: 0.26 },
  tinaco: { n: 16, sec: 9, sube: 40, viento: 18, desde: 2, hasta: 8, alfa: 0.22 },
  cenicero: { n: 40, sec: 11, sube: 78, viento: 20, desde: 2, hasta: 8, alfa: 0.42 },
  fumador: { n: 30, sec: 9, sube: 64, viento: 18, desde: 2, hasta: 8, alfa: 0.45 },
  farolito: { n: 4, sec: 5, sube: 20, viento: 5, desde: 1, hasta: 2, alfa: 0.4 },
} as const;
export const AZ_HUMO_COLOR = { dia: '#ffffff', noche: '#a9b6e8', brasa: '#ffb27a' } as const;
/** La flama de la fogata: de afuera hacia el centro, color y qué parte del alto y del ancho ocupa. `paso`: cambios por
 *  segundo, para que se mueva como dibujo y no como líquido. */
export const AZ_FLAMA = {
  alto: 17,
  medio: 7,
  paso: 11,
  capas: [
    { color: '#e2401f', alto: 1, ancho: 1 },
    { color: '#ff8a2b', alto: 0.76, ancho: 0.78 },
    { color: '#ffd04a', alto: 0.5, ancho: 0.52 },
    { color: '#fff4c4', alto: 0.26, ancho: 0.3 },
  ],
} as const;
export const AZ_CHISPA = { n: 8, color: '#ffb054', sec: 2.6, sube: 40 } as const;

export const AZ_LUCIERNAGA = {
  n: 11,
  color: '#e6ff7a',
  halo: '#9fd83a',
  /** Desde qué tan oscuro salen. */
  desde: 0.55,
  /** Segundos entre un brillo y otro. */
  minSec: 3.5,
  maxSec: 6.5,
} as const;
export const AZ_MARIPOSA = {
  n: 3,
  colores: ['#ffd24a', '#ff9a5c', '#f4f0ff'],
  cuerpo: '#3a2f3f',
  /** Hasta qué tan oscuro vuelan. */
  hasta: 0.3,
  /** Segundos entre una planta y la siguiente, y aleteos por segundo. */
  vueloSec: 9,
  aleteo: 5,
} as const;
export const AZ_POLEN = { n: 9, color: '#fff0b0', sec: 11, alfa: 0.7 } as const;
/** La sombra de las nubes sobre el piso, de día: cuántas, qué tan aprisa cruzan (px por segundo) y qué tan oscuras. */
export const AZ_SOMBRA_NUBE = {
  n: 2,
  pxSec: 5,
  color: '#1c2c52',
  alfa: 0.12,
  w: 190,
  h: 110,
} as const;

/** El cielo de noche, capa por capa: polvo de estrellas en una franja, y estrellas chicas que titilan despacio. */
export const AZ_CIELO = {
  polvo: 130,
  chicas: 46,
  tonos: ['#fdf8e6', '#c9d8ff', '#ffdcb8'],
  polvoAlfa: 0.3,
  linea: '#8fa6e8',
  lineaAlfa: 0.4,
  haloLuna: '#b9c8ff',
  nube: '#8794c8',
  nubeAlfa: 0.2,
  nubePxSec: 1.1,
  haloAntena: '#ff4a3d',
} as const;
/** Las constelaciones: dónde van (parte del ancho del cielo, y pixeles desde arriba), sus estrellas y sus líneas. */
export const AZ_CONSTELACIONES = [
  {
    // La Osa Mayor
    x: 0.36,
    y: 5,
    estrellas: [
      [0, 4],
      [9, 2],
      [17, 5],
      [25, 9],
      [27, 18],
      [42, 20],
      [44, 10],
    ],
    lineas: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 3],
    ],
  },
  {
    // Casiopea, a la izquierda del letrero
    x: 0.5,
    y: 6,
    estrellas: [
      [0, 0],
      [7, 10],
      [15, 4],
      [23, 13],
      [31, 5],
    ],
    lineas: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
] as const;
