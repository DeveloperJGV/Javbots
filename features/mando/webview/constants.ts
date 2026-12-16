/** The HQ floor (features/mando): the pieces that open the panel and the panel's parts. */

/** The HQ floor's id, as the server declares it (features/mando/server/constants.ts MANDO_FLOOR_ID). */
export const MANDO_PISO_ID = 'mando';

/** The guide in the middle of the floor. */
export const MANDO_GUIDE = 'MANDO_GUIDE';
/** The main piece of each part of the floor. */
export const MANDO_LIST_PODIUM = 'MANDO_LIST_PODIUM';
export const MANDO_UPCOMING_BOARD = 'MANDO_UPCOMING_BOARD';
export const MANDO_PLAN_TABLE = 'MANDO_PLAN_TABLE';
export const MANDO_WORKBENCH = 'MANDO_WORKBENCH';
/** The workshop's shelf: the devices that aren't on the bench (features/mando/arte/armar.py). */
export const MANDO_SHELF = 'MANDO_SHELF';

/** The guide's name until the server says another one (mando.json, ajustes.guia). */
export const MANDO_DEFAULT_GUIDE_NAME = 'Mando';

/** The room's wall clock: on the HQ floor it shows the time as a dot matrix (personajes/reloj.ts). */
export const MANDO_CLOCK = 'MANDO_CLOCK';

/** The bridge's «windows» (features/mando/arte/armar.py): the HQ is a basement, so they are monitors with a live camera
 *  of the roof (monitorAzotea.ts). Hovering one says what time of day it is outside. */
export const MANDO_SPACE_WINDOW = 'MANDO_SPACE_WINDOW';

/** The two helpers by the guide, one per machine (drawn live, not in the plan): the tall floating one and the short one
 *  on wheels. Their names come from mando.json (ajustes.ayudantes); these until the server says. */
export const MANDO_HELPER_A = 'MANDO_HELPER_A';
export const MANDO_HELPER_B = 'MANDO_HELPER_B';
export const MANDO_HELPER_TYPES: Readonly<Record<string, 'a' | 'b'>> = {
  [MANDO_HELPER_A]: 'a',
  [MANDO_HELPER_B]: 'b',
};
export const MANDO_DEFAULT_HELPERS = { a: 'Ayudante A', b: 'Ayudante B', local: 'b' } as const;

export type MandoTab = 'lista' | 'queViene' | 'proyectos' | 'taller' | 'conexiones' | 'canal';

export interface MandoTabInfo {
  id: MandoTab;
  label: string;
  /** What the part will show, said on its empty tab until it does. */
  soon: string;
  /** The hover sign of its main piece. */
  hint: string;
}

export const MANDO_TABS: readonly MandoTabInfo[] = [
  {
    id: 'lista',
    label: 'Lista',
    soon: 'Aquí vivirán los pendientes sueltos: palomearlos, darles fecha y hora, y repetirlos cada tanto.',
    hint: 'Lista de pendientes',
  },
  {
    id: 'queViene',
    label: 'Qué viene',
    soon: 'Aquí se juntará lo que viene en los próximos días, de cada lugar de la oficina, sin repetir sus avisos.',
    hint: 'Qué viene',
  },
  {
    id: 'proyectos',
    label: 'Proyectos',
    soon: 'Aquí se verán los pendientes de cada proyecto, con la opción de subirlos a la lista.',
    hint: 'Proyectos',
  },
  {
    id: 'taller',
    label: 'Taller',
    soon: 'Aquí quedarán los aparatos del taller y lo que le toca a cada uno.',
    hint: 'Taller',
  },
  {
    id: 'conexiones',
    label: 'Conexiones',
    soon: 'Aquí se ve qué está prendido y conectado, y cómo prender lo que falta.',
    hint: 'Conexiones',
  },
  {
    id: 'canal',
    label: 'Canal',
    soon: 'Aquí se ve la plática de los dos ayudantes.',
    hint: 'Canal de los ayudantes',
  },
];

/* ============================ el Puente ============================ */
/**
 * El Puente es un cuarto cuadrado del plano; su piso y sus consolas los dibuja una capa propia (puente/cuadrado.ts,
 * con las funciones de dibujo de puente/dibujo.ts) cuya esquina marca la pieza MANDO_BRIDGE. Caminar y chocar siguen
 * siendo por losetas.
 */
export const MANDO_BRIDGE = 'MANDO_BRIDGE';
/** Las seis consolas alrededor del guía (vivas, no del plano) y la consola grande de abajo. */
export const MANDO_CONSOLE_LISTA = 'MANDO_CONSOLE_LISTA';
export const MANDO_CONSOLE_QUE_VIENE = 'MANDO_CONSOLE_QUE_VIENE';
export const MANDO_CONSOLE_PROYECTOS = 'MANDO_CONSOLE_PROYECTOS';
export const MANDO_CONSOLE_CONEXIONES = 'MANDO_CONSOLE_CONEXIONES';
export const MANDO_CONSOLE_TALLER = 'MANDO_CONSOLE_TALLER';
export const MANDO_CONSOLE_AGENDA = 'MANDO_CONSOLE_AGENDA';
export const MANDO_MAIN_CONSOLE = 'MANDO_MAIN_CONSOLE';
/** El canal de los ayudantes: la mesa del cuarto de abajo (viva, no del plano; puente/canal.ts). */
export const MANDO_CANAL = 'MANDO_CANAL';
/** Cuánto parpadea la mesa del canal al llegar un mensaje (o hasta que se abre). */
export const CANAL_AVISO_MS = 30_000;
/** Los colores de cada ayudante en el canal: el alto en cian; el de ruedas en azul con magenta. */
export const CANAL_COLOR = {
  a: { luz: '#38e1ff', orilla: '#38e1ff', fondo: '#0b2a38', nombre: '#38e1ff' },
  b: { luz: '#5f8cff', orilla: '#4a6fd0', fondo: '#17264f', nombre: '#ff8fe6' },
} as const;
/** Las capas sin clic: el piso, la roca de afuera, el cable del ayudante de ruedas y la puerta del vestíbulo. */
export const MANDO_BRIDGE_FLOOR = 'MANDO_BRIDGE_FLOOR';
export const MANDO_BRIDGE_SPACE = 'MANDO_BRIDGE_SPACE';
export const MANDO_BRIDGE_CABLE = 'MANDO_BRIDGE_CABLE';
export const MANDO_BRIDGE_DOOR = 'MANDO_BRIDGE_DOOR';

/** The tab each piece opens the panel on (the guide opens the first one). */
export const MANDO_TAB_OF: Record<string, MandoTab> = {
  [MANDO_GUIDE]: 'lista',
  [MANDO_LIST_PODIUM]: 'lista',
  [MANDO_UPCOMING_BOARD]: 'queViene',
  [MANDO_PLAN_TABLE]: 'proyectos',
  [MANDO_WORKBENCH]: 'taller',
  [MANDO_SHELF]: 'taller',
  [MANDO_CONSOLE_LISTA]: 'lista',
  [MANDO_CONSOLE_QUE_VIENE]: 'queViene',
  [MANDO_CONSOLE_PROYECTOS]: 'proyectos',
  [MANDO_CONSOLE_CONEXIONES]: 'conexiones',
  [MANDO_CONSOLE_TALLER]: 'taller',
  [MANDO_MAIN_CONSOLE]: 'lista',
  [MANDO_CANAL]: 'canal',
};

/** Text under the tabs while every part is still empty. */
export const MANDO_SOON_TITLE = 'Próximamente';

/** The HQ panel's button into the agenda (its room is the HQ's lower one; the panel is features/agenda's). */
export const MANDO_AGENDA_BUTTON = { label: 'Agenda', aria: 'Abrir la Agenda' } as const;

/** "What's coming": the color of each source (the HQ list, calendars and lists in turn, the date jar in grey). */
export const ORIGEN_MANDO = '#3FD8F0';
export const ORIGEN_FRASCO = '#8A96A8';
/** The pharmacy room's notices (features/farmacia), its blue. */
export const ORIGEN_FARMACIA = '#4f8dff';
export const ORIGEN_COLORES: readonly string[] = [
  '#5CF2B0',
  '#FF8A3D',
  '#A98CFF',
  '#F2D65C',
  '#FF6FAE',
  '#7FB2FF',
];

/** The wall board of "what's coming" (arte/armar.py tablero()): five day columns with a pill per thing. */
export const BOARD_SCREEN = '#081822';
export const BOARD_TODAY_LINE = '#2AA877';
export const BOARD_DAYS = 5;
export const BOARD_COL_X = 4;
export const BOARD_COL_STEP = 8;
export const BOARD_COL_W = 7;
/** The rows of pills: top of the first, the step between them, how many fit, and their height. */
export const BOARD_PILL_Y = 10;
export const BOARD_PILL_STEP = 3;
export const BOARD_PILLS = 5;
export const BOARD_PILL_H = 2;
/** The area wiped before drawing (under the day headers, above the board's foot). */
export const BOARD_AREA_Y = 9;
export const BOARD_AREA_H = 16;

/** Projects: items shown per project before "Ver todos". */
export const PROYECTO_ITEMS_VISIBLES = 3;

/**
 * The plan table (arte/armar.py mesa_planos()): a pin on its blueprint for each project with pending items, in this
 * order, up to as many as there are spots; the drawn sample pin is wiped first. Without projects, a bare blueprint.
 */
/** The blueprint's grid line under the drawn sample pin (what the pin is wiped with). */
export const PLAN_GRID = '#1d4478';
export const PLAN_PIN = '#ff8a3d';
export const PLAN_PIN_HEAD = '#ffd2b0';
export const PLAN_SAMPLE_PIN: readonly [number, number] = [15, 14];
export const PLAN_PIN_SPOTS: readonly (readonly [number, number])[] = [
  [9, 14],
  [16, 16],
  [20, 13],
  [4, 12],
  [20, 18],
  [4, 18],
  [13, 17],
  [15, 13],
];

/* ============================ paleta «Puente» ============================ */
/**
 * Paleta «Puente» del HQ: azul profundo, cian y un toque magenta. Todo el arte de los personajes del piso (el guía,
 * los dos ayudantes, Javbot y Javbit) y el reloj de matriz sale de estas constantes (personajes/): cambiar el look es
 * cambiar estos colores (y volver a correr `node features/mando/arte/personajes.mjs` para el PNG del catálogo).
 */

/** La sala y sus muebles. */
export const PUENTE = {
  bg: '#05070f',
  star: '#53648f',
  floor: '#0f1a33',
  floor2: '#132142',
  floorLine: '#1a2d57',
  ring: '#1f4a80',
  wall: '#22335c',
  wallEdge: '#3d5a9a',
  face: '#16234a',
  face2: '#1b2b58',
  shop: '#111a2e',
  shop2: '#18233d',
  metal: '#7d8bb0',
  metalL: '#b4c2e6',
  metalD: '#3b4566',
  conTop: '#2a3c6b',
  conFront: '#18254a',
  conEdge: '#4a68a8',
  screen: '#06222e',
  on: '#38e1ff',
  on2: '#ff4fd8',
  dim: '#0f4a5c',
  shadow: '#08101f',
  label: '#2d4a85',
} as const;

/** Los tonos de un tubo de luz. */
export interface TonoTubo {
  edge: string;
  light: string;
  glow: string;
  dark: string;
  core: string;
  deep: string;
}

/** El tubo del guía, discreto (cian). */
export const TUBO: TonoTubo = {
  edge: '#9ff4ff',
  light: '#6fe9ff',
  glow: '#1fb6dd',
  dark: '#0b5f7a',
  core: '#e6fdff',
  deep: '#04303f',
};

/** El tubo del guía, abierto (magenta). */
export const TUBO_ABIERTO: TonoTubo = {
  edge: '#ffc2f2',
  light: '#ff8fe6',
  glow: '#c43bb0',
  dark: '#6b1a60',
  core: '#fff0fc',
  deep: '#3a0d36',
};

/** Detalles fijos de la cara del guía: el pelo por dentro, los lentes, su brillo y el blanco de los ojos. */
export const GUIA_PELO = '#04202e';
export const GUIA_LENTES = '#010308';
export const GUIA_BRILLO = '#ffffff';
export const GUIA_OJO = '#ffffff';
/** La franja de luz detrás de la cara suelta (hoja de estados): discreta y abierta, renglón par e impar. */
export const GUIA_FRANJA = {
  discreto: ['#0e3c52', '#0b3346'],
  abierto: ['#4a1446', '#3a0d36'],
} as const;
/** Destello blanco (chispas, avisos, brillo de la lupa). */
export const DESTELLO = '#ffffff';

/** El ayudante alto que flota: su cuerpo y su cabeza (un pixel grande) en calma o cuando algo espera. */
export const FLOTANTE_CUERPO: Record<string, string> = { W: '#eaf4ff', w: '#aebfd8', c: '#38e1ff' };
export const FLOTANTE_CABEZA = {
  calm: ['#38e1ff', '#c9f8ff', '#1592ad'],
  wait: ['#ff4fd8', '#ffc2f2', '#a3268c'],
} as const;
/** Los cuadritos (Javbots) que orbitan al alto, los que descansan en su pecho y el aviso. */
export const FLOTANTE_CUADRO = '#9ff4ff';
export const FLOTANTE_CUADRO_SOMBRA = '#3aa9c4';
export const FLOTANTE_CUADRO_PECHO = '#38c5e6';
export const AVISO_CLARO = '#ffd6f6';
/** Los ayudantes contentos (destellos), dormidos (la luz baja a este tono) y sus «z». */
export const CONTENTO = '#7dffb0';
export const DORMIDO = '#0b1020';
export const ZETA = '#b9c6ff';

/** El ayudante bajito con ruedas: cuerpo, pantalla, antena y lupa. */
export const RODANTE: Record<string, string> = {
  E: '#38e1ff',
  B: '#30509f',
  b: '#20377a',
  K: '#03121a',
  t: '#5a6a99',
  l: '#b4c2e6',
  r: '#7389b6',
  k: '#0a0f22',
  a: '#7d8bb0',
  M: '#ff4fd8',
};
export const RODANTE_RUEDA_GIRA = '#2a3560';
export const RODANTE_PUERTA = '#06111c';
export const RODANTE_ANTENA_APAGADA = '#6b1a60';
export const RODANTE_BLOQUES = ['#1f6f8a', '#1592ad', '#9ff4ff'] as const;
export const RODANTE_BOCA = '#d4ecff';
export const RODANTE_VIDRIO = '#9ff4ff';

/** Javbot (el robotito) y Javbit (la chispa de un pixel que gira a su alrededor). */
export const JAVBOT = {
  antena: '#38e1ff',
  cuerpo: '#2b4290',
  ojo: '#9ff4ff',
  pie: '#152354',
} as const;
export const JAVBIT = ['#ffffff', '#9ff4ff'] as const;

/** El reloj de matriz de puntos: punto prendido, punto apagado, los dos puntos en su medio segundo apagado, marco. */
export const RELOJ = {
  on: '#38e1ff',
  onAbierto: '#ff4fd8',
  off: '#13284a',
  colonOff: '#1d5a7a',
  pantalla: '#05070f',
  marco: '#3b4566',
  marcoLuz: '#7d8bb0',
} as const;

// ── The workshop (taller) ──

/** Where a device's photo is served and uploaded (office token required): + the device's id. */
export const TALLER_PHOTO_PATH = '/api/mando/taller/foto/';
/** Biggest photo the panel sends (the server checks it again). */
export const TALLER_PHOTO_BYTES_MAX = 5 * 1024 * 1024;

export const TALLER_TIPO_LABEL: Readonly<Record<string, string>> = {
  computadora: 'Computadora',
  telefono: 'Teléfono',
  placa: 'Placa',
  audio: 'Audio',
  router: 'Red',
  capturadora: 'Capturadora',
  camara: 'Cámara',
  sensor: 'Sensor',
  otro: 'Otro',
};

export const TALLER_ESTADO_LABEL: Readonly<Record<string, string>> = {
  'por-probar': 'Por probar',
  funciona: 'Funciona',
  'en-uso': 'En uso',
  descompuesto: 'Descompuesto',
  guardado: 'Guardado',
};

/**
 * Where devices stand on the room's furniture: the top-left pixel of each 8x8 icon in the piece's sprite. The bench
 * (MANDO_WORKBENCH, 48x32) holds the ones waiting to be tried on its top; the shelf (MANDO_SHELF, 32x32) the rest,
 * three per board. As many as fit: the panel has them all.
 */
export const TALLER_BENCH_SLOTS: readonly (readonly [number, number])[] = [
  [4, 5],
  [15, 5],
  [26, 5],
  [37, 5],
];
export const TALLER_SHELF_SLOTS: readonly (readonly [number, number])[] = [
  [4, 1],
  [12, 1],
  [20, 1],
  [4, 11],
  [12, 11],
  [20, 11],
  [4, 21],
  [12, 21],
  [20, 21],
];
/** How big a device's drawing shows in the panel when it has no photo (times its 8 pixels). */
export const TALLER_ICON_SCALE = 6;

/** The colors of the devices' drawings (features/mando/arte/iconos.py reads them from here): one letter each. */
export const TALLER_ICON_PALETTE: Readonly<Record<string, string>> = {
  K: '#0B1420', // contorno
  N: '#13202F', // marino
  D: '#33485F', // acero
  S: '#7D9AB5', // acero claro
  C: '#1E93B0', // pantalla
  L: '#B8F6FF', // brillo
  G: '#1F7A4A', // placa
  o: '#D39A52', // cobre
  W: '#E9EEF4', // blanco
  M: '#5CF2B0', // menta
  A: '#FF8A3D', // aviso
  T: '#7A4F2A', // tierra
};

/* ======================= monitores de la azotea (HQ) ======================= */
/** La pantalla del monitor dentro de su PNG (x, y, ancho, alto): ahí la página pinta la cámara de la azotea. */
export const MONITOR_VIDRIO = { x: 2, y: 3, w: 28, h: 20 } as const;
/** El cielo que miran las cámaras, en casillas: el mismo tamaño que el de la azotea (salen los mismos edificios). */
export const MONITOR_CIELO = { cols: 37, rows: 4 } as const;
/** Cuántos pixeles del cielo caben, por lado, en un pixel de la pantalla. */
export const MONITOR_ESCALA = 2;
/** La esquina del tramo de cielo de cada cámara: la de la antena y la de la luna. */
export const MONITOR_CAMARAS = [
  { x: 52, y: 2 },
  { x: 494, y: 2 },
] as const;
/** Cuántas veces por segundo se vuelve a mirar el cielo. */
export const MONITOR_FPS = 5;
/** Barrido: cuánto se oscurece una línea sí y otra no, y la banda que baja despacio. */
export const MONITOR_BARRIDO = { linea: 0.9, banda: 1.12, filasPorSeg: 3, pausaFilas: 14 } as const;
/** El puntito de «en vivo»: encendido, apagado y cada cuánto cambia. */
export const MONITOR_VIVO = { si: '#ff5a5a', no: '#7a2430', seg: 1 } as const;
/** El rótulo dentro de la pantalla («CAM 1»): la letra y la placa oscura que la despega del cielo. */
export const MONITOR_ROTULO = { letra: '#e6f4ff', placa: '#0a1024' } as const;
/** El texto al pasar el mouse por un monitor, según el cielo de afuera. */
export const VENTANA_LETRERO = {
  day: 'Azotea en vivo: de día',
  dusk: 'Azotea en vivo: atardece',
  night: 'Azotea en vivo: de noche',
} as const;
/** La luz que dan los monitores al cuarto (radio y fuerza): más de día que de noche. */
export const MONITOR_LUZ = {
  dia: { radio: 46, fuerza: 0.65 },
  noche: { radio: 34, fuerza: 0.3 },
} as const;

/** Colores sueltos de la maqueta (los demás son PUENTE y TUBO). */
/**
 * El HQ es el sótano, la base secreta: alrededor del Puente hay roca (en capas, con motas, grietas y algún cristal) en
 * vez del espacio, y las dos ventanas del muro dan al túnel, con sus lámparas que se prenden en fila.
 */
export const ROCA = {
  capas: ['#14161b', '#1a1d23', '#101216'],
  mota: '#262a32',
  grieta: '#07080a',
  cristal: '#2c6f8c',
  tuboTunel: '#3b4252',
  lampara: '#ffb84a',
  lamparaApagada: '#4a3112',
} as const;

export const PUENTE_MAQUETA = {
  faceLine: '#1e5a8a',
  glass: '#020309',
  starHi: '#ffffff',
  shimmer: '#c9f8ff',
  lockPink: '#ff8fe6',
  cable: '#1b6a86',
  piBoard: '#1f7a3a',
  piChip: '#c9d1d6',
  nightShade: 'rgba(2,4,14,.58)',
} as const;

/**
 * Cómo se dibuja cada tipo de aparato en el estante del taller (el estilo de la maqueta): medidas, colores genéricos
 * (nunca los de un aparato real), forma y el renglón del estante donde va primero.
 */
export const TALLER_FORMAS: Readonly<
  Record<
    string,
    {
      w: number;
      h: number;
      b: string;
      sc: string;
      row: number;
      forma?: 'pi' | 'cam' | 'round';
    }
  >
> = {
  telefono: { w: 4, h: 7, b: '#2a2d33', sc: '#0b1630', row: 0 },
  computadora: { w: 7, h: 5, b: '#4a4f55', sc: '#0b1630', row: 1 },
  placa: { w: 7, h: 4, b: '#1f7a3a', sc: '#c9d1d6', row: 1, forma: 'pi' },
  capturadora: { w: 6, h: 3, b: '#141414', sc: '#d23b3b', row: 1 },
  camara: { w: 4, h: 5, b: '#1b1b1b', sc: '#e07b2e', row: 1, forma: 'cam' },
  router: { w: 5, h: 6, b: '#f2f2f2', sc: '#bfc5c9', row: 2 },
  sensor: { w: 6, h: 5, b: '#f7f7f7', sc: '#c8ced2', row: 2, forma: 'round' },
  audio: { w: 5, h: 3, b: '#2b4fa8', sc: '#f2c230', row: 2 },
  otro: { w: 5, h: 3, b: '#3a4a5c', sc: '#9aa3aa', row: 2 },
};
/** Detalles de los aparatos: botón del teléfono, lente de la cámara, luz del router, chip y conector. */
export const TALLER_DETALLE = {
  boton: '#888',
  lente: '#6aa0d8',
  cuerpoCam: '#333',
  luzRouter: '#4ad36b',
  luzRedonda: '#4a90e2',
  conector: '#111',
} as const;

/**
 * El ambiente de sótano de los cuartos fuera del Puente: muros de concreto, luz baja y lámparas cálidas. Se pinta
 * encima, sin tocar el plano guardado. `false` los deja claros, como antes.
 */
export const AMBIENTE_BASE: boolean = false;
export const MANDO_BRIDGE_AMBIENTE = 'MANDO_BRIDGE_AMBIENTE';
/** Los colores van con transparencia (#RRGGBBAA): lo de abajo se sigue viendo. */
export const AMBIENTE = {
  /** El suelo según la luz que le llega: junto a la lámpara, a medias y lejos. */
  piso: ['#ffb84a1a', '#14161c48', '#0b0d1260'],
  muro: '#4a4e56bc',
  junta: '#1d1f24b0',
} as const;
/**
 * Cada cuántos pixeles hay una lámpara, hasta dónde llega su luz plena y su penumbra, y cuántos pixeles se
 * entrevera la orilla entre una y otra.
 */
export const AMBIENTE_LAMPARAS = { cada: 80, plena: 9, media: 24, difuso: 14 } as const;

/* ============================ los ayudantes pasean ============================ */

/**
 * Los ayudantes en otro piso que no es el HQ (la azotea): se ven y caminan, pero no abren el panel del HQ (así un
 * clic arriba no se salta el candado del elevador).
 */
export const MANDO_HELPER_VISITA_A = 'MANDO_HELPER_VISITA_A';
export const MANDO_HELPER_VISITA_B = 'MANDO_HELPER_VISITA_B';
export const MANDO_HELPER_VISITA_TYPES: Readonly<Record<string, 'a' | 'b'>> = {
  [MANDO_HELPER_VISITA_A]: 'a',
  [MANDO_HELPER_VISITA_B]: 'b',
};
/**
 * Un clic en un ayudante de visita: un globito corto sobre él con su estado (sin decir qué es), unos segundos. No
 * abre nada.
 */
export const MANDO_GLOBO = 'MANDO_GLOBO';
export const GLOBO_PENDIENTE = 'Tengo algo pendiente';
export const GLOBO_EN_ORDEN = 'Todo en orden';
export const GLOBO_SEG = 4;
/** Pixeles de más alrededor de un ayudante de visita para atinarle con el clic aunque vaya corriendo. */
export const VISITA_MARGEN = 3;
export const GLOBO_COLORES = { fondo: '#f4f7ff', borde: '#1b2440', texto: '#1b2440' } as const;
/** Los pisos donde andan: el HQ (su casa, con su consola) y la azotea. */
export const AYUDANTES_PISO_HQ = 'mando';
export const AYUDANTES_PISO_AZOTEA = 'azotea';
/**
 * Cuándo sube cada ayudante a la azotea: minutos de cada hora del reloj de la computadora, [desde, hasta). Uno a la
 * vez, para que el HQ nunca quede vacío. Si tiene algo que avisar, se queda (o baja) en el HQ. Sin azotea en el
 * edificio, nunca sube.
 */
export const AYUDANTES_TURNO_AZOTEA: Readonly<Record<'a' | 'b', readonly [number, number]>> = {
  a: [15, 30],
  b: [45, 60],
};
/**
 * Su rincón en la azotea: la percha del que flota y la estación de carga del de ruedas, y dónde se para cada uno
 * (sus pies, en pixeles desde la esquina de la pieza). Si falta alguna, arriba solo pasean.
 */
export const AYUDANTES_RINCON: Readonly<
  Record<'a' | 'b', { pieza: string; x: number; y: number }>
> = {
  a: { pieza: 'AZOTEA_PERCHA', x: 16, y: 34 },
  b: { pieza: 'AZOTEA_ESTACION', x: 16, y: 38 },
};
/** Velocidad al pasear (pixeles por segundo): el que flota se desliza despacio, el de ruedas va más aprisa. */
export const PASEO_VELOCIDAD: Readonly<Record<'a' | 'b', number>> = { a: 16, b: 24 };
/** Cuánto más aprisa van cuando corren a su consola a avisar o al elevador. */
export const PASEO_PRISA = 2.4;
/** Cuánto se quedan en su consola antes de salir a pasear (segundos, al azar entre los dos). */
export const PASEO_EN_CASA_SEC: readonly [number, number] = [25, 60];
/** Cuántas paradas hacen en cada paseo antes de volver a su consola. */
export const PASEO_PARADAS: readonly [number, number] = [2, 4];
/** Cuánto se quedan en cada parada (segundos). */
export const PASEO_PAUSA_SEC: readonly [number, number] = [3, 9];
/** Hasta qué tan lejos (losetas) eligen la siguiente parada. */
export const PASEO_ALCANCE = 9;
/** Cuánto tardan en aparecer o desaparecer en la puerta del elevador (segundos). */
export const PASEO_DESVANECER_SEC = 0.7;
/** Si no llegan al elevador en este tiempo, se desvanecen donde estén (segundos). */
export const PASEO_SALIDA_MAX_SEC = 12;

/* ============================ las luces del HQ ============================ */

/** Colores de las luces del HQ: la base es azul; el taller es cálido y la agenda, verde agua. */
export const LUCES = {
  azul: '#2f78ff',
  cian: '#35dcff',
  hielo: '#b8f4ff',
  violeta: '#7a6cff',
  /** El neón del Puente mientras suena música. */
  morada: '#a64dff',
  agua: '#27d8c6',
  calida: '#ffb35c',
  magenta: '#ff4fd8',
  verde: '#4dffa0',
  ambar: '#ffae2b',
  roja: '#ff3a44',
} as const;
/**
 * La luz pareja de cada superficie (multiplica lo dibujado): el piso, la cara y lo alto de los muros, la roca de
 * afuera y el lado de los muros que da a ella. Es la misma a cualquier hora: el HQ es un sótano.
 */
export const LUZ_PAREJA = {
  piso: [0.56, 0.66, 0.92],
  cara: [0.44, 0.54, 0.86],
  alto: [0.42, 0.52, 0.84],
  roca: [0.52, 0.6, 0.82],
  fuera: [0.2, 0.25, 0.46],
} as const;
/** Bandas de luz (con tramado entre una y otra, como el resto de la oficina). */
export const LUCES_BANDAS = 14;
/** Cuántas veces por segundo se recalcula la luz como mucho. */
export const LUCES_FPS = 30;
/** Cuántas luces, tiras y pasos de sombra caben en el shader. */
export const LUCES_MAX = 40;
export const TIRAS_MAX = 64;
export const SOMBRA_PASOS = 20;
/** Segundos de una respiración del cuarto en calma y con todos trabajando. */
export const RESPIRO_SEC = { calma: 6.5, trabajo: 3 } as const;
/** Cuánto tarda en cambiar el ánimo del cuarto (segundos): nada se prende ni se apaga de golpe. */
export const ANIMO_SEC = { trabajo: 1.2, alerta: 0.8, musica: 0.9 } as const;
/** Con cuántos agentes trabajando (los becarios cuentan medio) el cuarto va a todo lo que da. */
export const TRABAJO_LLENO = 4;
/** Cuántos minutos antes de su hora algo de hoy ya es urgente, y cuántos después si no dice a qué hora acaba. */
export const URGENTE_MIN = { antes: 30, despues: 30 } as const;
/** El compás sin dato de la canción, y entre qué golpes por minuto late la luz (fuera de ahí, a la mitad o al doble). */
export const COMPAS_BPM = 96;
export const COMPAS_RANGO = { min: 60, max: 140 } as const;
/** Segundos de una vuelta de la luz de aviso, y lo ancho de su haz (1 = angosto). */
export const FARO = { vueltaSec: 4.5, haz: 10 } as const;
/**
 * Los datos que viajan de las consolas al tubo: pixeles por segundo, pixeles entre uno y otro, cuántos de esos lugares
 * van ocupados en calma y con todos trabajando, y lo largo de su estela.
 */
export const DATOS_VIAJE = { pxSec: 34, separa: 15, calma: 0.08, trabajo: 0.95, largo: 4 } as const;
/** Los cuartos en losetas, desde la esquina del Puente: de qué color es la tira de cada uno. */
export const LUCES_CUARTOS = [
  { c0: -6, r0: 0, c1: -2, r1: 8, tono: 'violeta' },
  { c0: 12, r0: 0, c1: 16, r1: 8, tono: 'calida' },
  { c0: -2, r0: 15, c1: 12, r1: 21, tono: 'agua' },
] as const;

/** El globo del guía que recuerda que Google sigue conectado. */
export const AVISO_GOOGLE_SEPARACION_PX = 6;
export const AVISO_GOOGLE_MARGEN_PX = 8;
export const AVISO_GOOGLE_TEXTOS = {
  confirmar: '¿Desconecto Google de la oficina?',
  sigue: 'Sigue así',
  desconectar: 'Desconectar',
  si: 'Sí, desconectar',
  no: 'No',
};
