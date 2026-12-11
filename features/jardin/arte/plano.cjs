// Plano de la azotea / roof garden (piso de hasta arriba del edificio).
// Uso: node features/jardin/arte/plano.cjs [salida.json]   (por defecto features/jardin/planos/azotea.json)
// 37x19: filas 0-2 de cielo (features/jardin/webview/cielo.ts lo pinta detrás: estrellas, luna, edificios, antena),
// fila 3 vacía (ahí se dibujan las cosas de pared), fila 4 pretil de arriba, filas 5-17 suelo, fila 18 vacía.
// Abajo, M usa las filas de antes (0 = la de las cosas de pared) y SUBE las recorre al escribir.
// Tres zonas de izquierda a derecha, con caminos entre las piezas:
//   - Jardín (cols 1-17): laboratorio en deck (1-8) y huerto en pasto (9-17), en tres hileras.
//   - Plaza del Pomodoro (cols 18-22), la frontera: reloj y letrero en la barda, rincón de descanso arriba,
//     plaza libre en medio y dos plantas grandes abajo.
//   - Lounge «Humo y Estrellas» (cols 23-35, losetas cálidas): pérgola, tinaco y reproductor arriba, camastros al
//     centro, guirnaldas de foquitos y sillas plegables mirando al cielo abajo.
// Hileras: fila 2 libre junto a la barda (ahí sale el elevador), piezas en 3-6, pasillo de losetas en la 7 de lado
// a lado, piezas en 8-10, fila 11 libre, piezas en 12-13 y fila 14 libre. Entre pieza y pieza queda una columna
// libre para caminar. Los muebles salen de arte/pixellab/jardin/armar.py (JARDIN_*).
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = 37;
const SUBE = 3; // filas de cielo arriba
const ROWS = 16 + SUBE; // filas 2-14 de suelo, 15 vacía
const WALL = 0;
const VOID = 255;
const PRETIL = { h: 210, s: 8, b: -10, c: -40 }; // concreto claro del pretil
const DECK = { type: 7, color: { h: 30, s: 40, b: -10, c: -35 } }; // duela (floor_6)
const PASTO = { type: 10, color: { h: 100, s: 38, b: -32, c: -25 } }; // pasto sintético (floor_9)
const CENTRO = { type: 11, color: { h: 35, s: 10, b: 10, c: -30 } }; // losetas claras del Pomodoro (floor_10)
const LOSETA = { type: 11, color: { h: 20, s: 38, b: -22, c: -28 } }; // losetas cálidas (ladrillo) del lounge
const AREA = 'Azotea'; // nombre provisional

const tiles = Array(COLS * ROWS).fill(VOID);
const tileColors = Array(COLS * ROWS).fill(null);
const areaTiles = Array(COLS * ROWS).fill(null);
const set = (c0, c1, r0, r1, type, color, area = null) => {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      tiles[r * COLS + c] = type;
      tileColors[r * COLS + c] = color;
      areaTiles[r * COLS + c] = area;
    }
};
const R = (r) => r + SUBE;
set(0, COLS - 1, R(1), R(1), WALL, PRETIL); // arriba
set(0, 0, R(1), ROWS - 2, WALL, PRETIL); // izquierda
set(COLS - 1, COLS - 1, R(1), ROWS - 2, WALL, PRETIL); // derecha
set(1, 8, R(2), R(14), DECK.type, DECK.color, AREA); // jardín: laboratorio
set(9, 17, R(2), R(14), PASTO.type, PASTO.color, AREA); // jardín: huerto
set(18, 22, R(2), R(14), CENTRO.type, CENTRO.color, AREA); // plaza del Pomodoro
set(23, 35, R(2), R(14), LOSETA.type, LOSETA.color, AREA); // lounge
set(1, 35, R(7), R(7), CENTRO.type, CENTRO.color, AREA); // pasillo de lado a lado

// [uid, tipo, col, fila, ancho, alto]  (ancho/alto en cuadros, solo para revisar que nada se encime)
const M = [
  // ═══ LABORATORIO (deck, cols 1-8) ═══
  // El elevador del edificio (office/elevator), colgado del pretil de arriba; la fila 2 queda libre enfrente
  ['jardin-elevador', 'ELEVATOR', 1, -1, 2, 3],
  ['jardin-muro-verde', 'JARDIN_GREEN_WALL', 5, 0, 2, 2],
  ['jardin-invernadero', 'JARDIN_GREENHOUSE', 1, 3, 4, 4],
  ['jardin-biodomo', 'JARDIN_BIODOME', 6, 3, 3, 3],
  ['jardin-placa', 'JARDIN_PLAQUE', 7, 6, 1, 1],
  ['jardin-arca', 'JARDIN_SEED_VAULT', 1, 8, 2, 3],
  ['jardin-biorreactor', 'JARDIN_BIOREACTOR', 4, 8, 2, 3],
  ['jardin-carnivora', 'JARDIN_CARNIVORE', 7, 8, 2, 3],
  ['jardin-barril', 'JARDIN_RAIN_BARREL', 1, 12, 2, 2],
  ['jardin-control', 'JARDIN_CONTROL', 4, 12, 2, 2],
  ['jardin-monstera', 'JARDIN_MONSTERA', 7, 12, 2, 2],
  // ═══ HUERTO (pasto, cols 9-17) ═══
  ['jardin-colgante-1', 'JARDIN_HANGING_PLANT', 10, 0, 2, 2],
  ['jardin-colgante-2', 'JARDIN_HANGING_PLANT', 14, 0, 2, 2],
  ['jardin-capsula', 'JARDIN_ORBITAL_POD', 9, 3, 2, 3],
  ['jardin-superarbol', 'JARDIN_SOLAR_TREE', 12, 3, 2, 4],
  ['jardin-maizal', 'JARDIN_CORN', 15, 3, 2, 3],
  ['jardin-cobertizo', 'JARDIN_SHED', 9, 8, 3, 3],
  ['jardin-regadera', 'JARDIN_WATERING_CAN', 12, 10, 1, 1],
  ['jardin-hidroponia', 'JARDIN_HYDRO_TOWER', 13, 8, 2, 2],
  ['jardin-tomates', 'JARDIN_TOMATOES', 16, 8, 2, 2],
  ['jardin-lavanda', 'JARDIN_LAVENDER', 9, 12, 2, 2],
  ['jardin-limonero', 'JARDIN_LEMON_TREE', 12, 12, 2, 2],
  ['jardin-bonsai', 'JARDIN_BONSAI', 15, 12, 2, 2],
  // ═══ PLAZA DEL POMODORO (cols 18-22), la frontera ═══
  ['jardin-pomodoro-reloj', 'POMODORO_TIMER_WALL', 18, 0, 2, 2],
  ['jardin-pomodoro-letrero', 'POMODORO_BREAK_SIGN', 20, 1, 3, 1],
  ['jardin-pomodoro-arena', 'POMODORO_HOURGLASS_BIG', 18, 3, 1, 2],
  ['jardin-pomodoro-tapete', 'POMODORO_YOGA_MAT', 20, 3, 1, 2],
  ['jardin-pomodoro-agua', 'POMODORO_WATER_BOTTLE', 21, 4, 1, 1],
  ['jardin-pomodoro-pesas', 'POMODORO_DUMBBELLS', 22, 4, 1, 1],
  ['jardin-palmera', 'JARDIN_PALM', 18, 12, 2, 2],
  ['jardin-helecho', 'JARDIN_FERN', 21, 12, 2, 2],
  // ═══ LOUNGE «HUMO Y ESTRELLAS» (cols 23-35) ═══
  ['jardin-pergola', 'JARDIN_PERGOLA', 24, 3, 4, 3],
  ['jardin-tinaco', 'AZOTEA_TINACO', 29, 3, 2, 2],
  ['jardin-reproductor', 'JUKEBOX_CLASSIC', 33, 3, 2, 2],
  ['jardin-camastro-1', 'JARDIN_LOUNGER', 27, 8, 2, 2],
  ['jardin-camastro-2', 'JARDIN_LOUNGER', 30, 8, 2, 2],
  ['jardin-foquitos-1', 'AZOTEA_GUIRNALDA', 24, 11, 5, 1],
  ['jardin-foquitos-2', 'AZOTEA_GUIRNALDA', 30, 11, 5, 1],
  ['jardin-silla-1', 'AZOTEA_SILLA_SIDE', 25, 13, 1, 1],
  ['jardin-mesita-1', 'AZOTEA_MESITA', 26, 13, 1, 1],
  ['jardin-silla-2', 'AZOTEA_SILLA_SIDE:left', 27, 13, 1, 1],
  ['jardin-silla-3', 'AZOTEA_SILLA_BACK', 30, 13, 1, 1],
  ['jardin-silla-4', 'AZOTEA_SILLA_BACK', 31, 13, 1, 1],
  ['jardin-mesita-2', 'AZOTEA_MESITA', 32, 13, 1, 1],
  ['jardin-silla-5', 'AZOTEA_SILLA_BACK', 33, 13, 1, 1],
  ['jardin-silla-6', 'AZOTEA_SILLA_BACK', 34, 13, 1, 1],
];

// Revisión: nada encimado (salvo los de tamaño 0) y todo dentro del suelo (o de la pared, si es de pared)
const ocupado = new Map();
for (const [uid, , col, row, w, h] of M) {
  for (let r = row; r < row + h; r++)
    for (let c = col; c < col + w; c++) {
      const k = `${c},${r}`;
      if (ocupado.has(k)) throw new Error(`${uid} se encima con ${ocupado.get(k)} en ${k}`);
      ocupado.set(k, uid);
      if (r >= 2 && tiles[R(r) * COLS + c] === VOID)
        throw new Error(`${uid} se sale del suelo en ${k}`);
    }
}
for (let c = 1; c <= COLS - 2; c++)
  if (ocupado.has(`${c},7`)) throw new Error(`el pasillo (fila 7) está tapado en la columna ${c}`);

const furniture = M.map(([uid, type, col, row]) => ({ uid, type, col, row: R(row) }));
const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  tiles,
  tileColors,
  furniture,
  areas: [{ label: AREA, color: '#22c55e' }],
  areaTiles,
};
const out = process.argv[2] ?? path.join(__dirname, '..', 'planos', 'azotea.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log('listo:', out, `${COLS}x${ROWS}`, furniture.length, 'muebles');
