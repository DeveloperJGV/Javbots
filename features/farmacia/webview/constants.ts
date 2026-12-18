/** The pharmacy room's page (features/farmacia): its pieces, tabs, colors and the pixels its furniture repaints. */

export type FarmaciaTab = 'botiquin' | 'tomas' | 'compras';

export const FARMACIA_TABS: readonly { id: FarmaciaTab; label: string }[] = [
  { id: 'botiquin', label: 'Botiquín' },
  { id: 'tomas', label: 'Tomas de hoy' },
  { id: 'compras', label: 'Compras' },
];

// The room's pieces (features/farmacia/assets/furniture)
export const FARMACIA_ANAQUEL_LLENO = 'FARMACIA_ANAQUEL_LLENO';
export const FARMACIA_ANAQUEL_MEDIO = 'FARMACIA_ANAQUEL_MEDIO';
export const FARMACIA_ANAQUEL_VACIO = 'FARMACIA_ANAQUEL_VACIO';
export const FARMACIA_ANAQUELES = [
  FARMACIA_ANAQUEL_LLENO,
  FARMACIA_ANAQUEL_MEDIO,
  FARMACIA_ANAQUEL_VACIO,
];
export const FARMACIA_FRASCO = 'FARMACIA_FRASCO';
export const FARMACIA_FRASCO_ALERTA = 'FARMACIA_FRASCO_ALERTA';
export const FARMACIA_CRUZ_GRANDE_ON = 'FARMACIA_CRUZ_GRANDE_ON';
export const FARMACIA_CRUZ_GRANDE_OFF = 'FARMACIA_CRUZ_GRANDE_OFF';
export const FARMACIA_CRUZ_ON = 'FARMACIA_CRUZ_ON';
export const FARMACIA_CRUZ_OFF = 'FARMACIA_CRUZ_OFF';
export const FARMACIA_LISTA = 'FARMACIA_LISTA';
export const FARMACIA_PASTILLERO = 'FARMACIA_PASTILLERO';
export const FARMACIA_PLATO = 'FARMACIA_PLATO_MASCOTA';
export const FARMACIA_VITRINA = 'FARMACIA_VITRINA';
export const FARMACIA_MOSTRADOR = 'FARMACIA_MOSTRADOR';
export const FARMACIA_BOTIQUIN = 'FARMACIA_BOTIQUIN';

/** Which tab a clicked piece opens. */
export const FARMACIA_TAB_OF: Record<string, FarmaciaTab> = {
  [FARMACIA_VITRINA]: 'botiquin',
  [FARMACIA_BOTIQUIN]: 'botiquin',
  [FARMACIA_ANAQUEL_LLENO]: 'botiquin',
  [FARMACIA_ANAQUEL_MEDIO]: 'botiquin',
  [FARMACIA_ANAQUEL_VACIO]: 'botiquin',
  [FARMACIA_FRASCO]: 'botiquin',
  [FARMACIA_FRASCO_ALERTA]: 'botiquin',
  [FARMACIA_PASTILLERO]: 'tomas',
  [FARMACIA_PLATO]: 'tomas',
  [FARMACIA_MOSTRADOR]: 'tomas',
  [FARMACIA_LISTA]: 'compras',
};

/** The shelves from left to right in the room: the owner's, the pets', the house's. */
export const ESTANTES_EN_ORDEN = ['dueno', 'mascotas', 'casa'] as const;

/** The jar blinks red (every this many seconds) while something expired or expires this month. */
export const FRASCO_PARPADEO_SEC = 0.8;
/** Today's box of the pill box blinks while an intake is late. */
export const PASTILLERO_PARPADEO_SEC = 0.6;

// The drawing's colors (features/farmacia/arte/dibujar.py)
export const COLOR_AZUL = '#2E6ED6';
export const COLOR_AMBAR = '#F6BA3E';
export const COLOR_ROJO = '#E2404A';
export const COLOR_BLANCO_SOMBRA = '#CED6E4';
export const COLOR_GRIS = '#A0ACC2';
export const COLOR_BLANCO = '#F0F4FA';
export const COLOR_ROSA = '#F08CBE';

/** The pill box's 7 boxes (inside of each, 32x16 sprite): 6 past days then today. */
export const PASTILLERO_CAJAS = Array.from({ length: 7 }, (_, i) => ({
  x: 3 + i * 4,
  y: 7,
  w: 2,
  h: 4,
}));
/** The shopping list's 5 marks (2x2 each, 16x32 sprite). */
export const LISTA_MARCAS = [12, 15, 18, 21, 24].map((y) => ({ x: 4, y, w: 2, h: 2 }));
/** The pet bowl's two pills (16x16 sprite). */
export const PLATO_PASTILLAS = [
  { x: 5, y: 8, w: 2, h: 1, color: COLOR_BLANCO },
  { x: 9, y: 8, w: 2, h: 1, color: COLOR_ROSA },
];

// The panel (dark like the office, with the pharmacy's blue)
export const PANEL_AZUL = '#4f8dff';
export const PANEL_AZUL_OSCURO = '#2e6ed6';

/** The panel's colors (dark like the office, the pharmacy's blue, the states' green, amber and red). */
export const FARMACIA_PANEL = {
  verde: '#89d185',
  ambar: '#ffb547',
  rojo: '#ff5a64',
  cian: '#3FD8F0',
  titulo: '#9cc0ff',
  pestanaActiva: '#1d2a4a',
  tintaSobreAmbar: '#1a1a1a',
  blanco: '#fff',
  dueno: '#7fb0ff',
  casa: '#c9d3e6',
  rosa: '#ff9ecb',
  mascota: '#ffd27a',
  tintaAvatar: '#1a1a2a',
  frasco1: '#5b8cff',
  frasco4: '#ffd54a',
  palomita: '#4cc38a',
  frasco6: '#b38cff',
  frasco7: '#7fc4ff',
  frasco8: '#e85d6a',
  frascoBlanco: '#e8ecf4',
  horaBorde: '#1f5a62',
  horaFondo: '#0d1f26',
  barraBaja: '#f0525c',
  barra: '#4f8dff',
  vacio: '#2a2f45',
  personal: '#b9a7ff',
  pendiente: '#3a3f58',
  horaHecha: '#6f7fa0',
  apagado: '#8a90a8',
  caducado: '#a0a8c0',
  botonApagado: '#252a3d',
  casilla: '#4a4f6a',
  casillaComprada: '#4c7a55',
  tintaPalomita: '#0f2a1c',
  tintaAviso: '#2a1a00',
  cruzApagada: '#3e5a4c',
  cruzBrillo: '#4d6e5d',
  etiqueta: '#f4f6fb',
} as const;

/** The sign hung across the shelves while the office reads no cabinet. */
export const LETRERO_TIPO = 'FARMACIA_LETRERO_SIN_CONECTAR';
export const LETRERO_TEXTO = 'SIN CONECTAR';
export const LETRERO_FONDO = '#1B2438';
export const LETRERO_BORDE = '#2E6ED6';
export const LETRERO_LETRA = '#F0F4FA';
/** The sign's letters, 3 x 5 pixels each (only the ones it needs). */
export const LETRERO_GLIFOS: Readonly<Record<string, readonly string[]>> = {
  A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
  C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
  E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
  I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
  N: ['XX.', 'X.X', 'X.X', 'X.X', 'X.X'],
  O: ['.X.', 'X.X', 'X.X', 'X.X', '.X.'],
  R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
  S: ['.XX', 'X..', '.X.', '..X', 'XX.'],
  T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
};

// La botarga de la farmacia (botarga.ts): un mueble cuyo arte, si existe, trae sus cuadros como estado «on»
export const FARMACIA_BOTARGA = 'FARMACIA_BOTARGA';
/** Los peluches que van sobre el mostrador (arte opcional, como el de la botarga). */
export const FARMACIA_PELUCHES = ['FARMACIA_PELUCHE_BOTARGA', 'FARMACIA_PELUCHE_DUENO'] as const;
/** Lo que tarda en reaccionar cuando arranca la música, antes de salir de golpe a bailar. */
export const BOTARGA_OYE_SEC = 0.7;
/** Un cuadro del baile. */
export const BOTARGA_PASO_SEC = 0.15;
/** Los cuadros del baile, en orden (los 8 primeros del mueble). */
export const BOTARGA_BAILE_CUADROS = 8;
/** El remate al callarse la música (brazos arriba) antes de irse a guardar. */
export const BOTARGA_REMATE_SEC = 1.2;
/** Un hueco sin música más corto que esto (el cambio de canción) no la interrumpe. */
export const BOTARGA_GRACIA_SEC = 1.5;
/** A qué paso camina (pixeles por segundo) y cada cuánto cambia el pie. */
export const BOTARGA_VELOCIDAD = 28;
export const BOTARGA_PIE_SEC = 0.22;
/** Guardada: parpadea despacio, un rato cada tantos segundos. */
export const BOTARGA_PARPADEO_CADA_SEC = 5;
export const BOTARGA_PARPADEO_SEC = 0.25;
/** Hasta qué tan lejos de su rincón busca dónde bailar (losetas, a pie). */
export const BOTARGA_PISTA_ALCANCE = 10;
/** Índices de sus cuadros (el orden de arte/privado/farmacia/armar.py): parpadeo, dos de caminar, remate. */
export const BOTARGA_CUADRO = { parpadeo: 8, caminaA: 9, caminaB: 10, remate: 11 } as const;
/** Los peluches, con música: un brinquito de un pixel, cada uno a su tiempo. */
export const PELUCHE_BRINCO_SEC = 0.4;
