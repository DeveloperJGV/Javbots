// Plano de la azotea / roof garden (piso de hasta arriba del edificio).
// Uso: node features/jardin/arte/plano.cjs [salida.json]   (por defecto features/jardin/planos/azotea.json)
// 37x17: filas 0-2 de cielo (features/jardin/webview/cielo.ts lo pinta detrás: estrellas, luna, edificios, antena),
// fila 3 vacía (ahí se dibujan las cosas de pared), fila 4 pretil de arriba, filas 5-15 suelo, fila 16 vacía.
// Abajo, M usa las filas de antes (0 = la de las cosas de pared) y SUBE las recorre al escribir.
// Dos lados que no se mezclan, de izquierda a derecha (1-dic-2026, encargo «dos lados»):
//   - Lado del jardín (cols 1-17): laboratorio en deck (1-8) y huerto en pasto (9-17), con cobertizo y control.
//   - Centro (cols 18-22): rincón del Pomodoro, la frontera.
//   - Lado de «Humo y Estrellas» (cols 23-35, losetas cálidas): pérgola, tinaco, reproductor, camastros,
//     guirnaldas de foquitos y sillas plegables mirando al cielo.
// El 1-dic-2026 se aligeró (dirección A de «Humo y Estrellas»): sin barandal y con menos muebles, para caminar y
// sentarse. La fila 6 queda libre de lado a lado (pasillo). Los muebles salen de arte/pixellab/jardin/armar.py (JARDIN_*).
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = 37;
const SUBE = 3; // filas de cielo arriba
const ROWS = 14 + SUBE;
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
set(1, 8, R(2), R(12), DECK.type, DECK.color, AREA); // jardín: laboratorio
set(9, 17, R(2), R(12), PASTO.type, PASTO.color, AREA); // jardín: huerto
set(18, 22, R(2), R(12), CENTRO.type, CENTRO.color, AREA); // frontera: Pomodoro
set(23, 35, R(2), R(12), LOSETA.type, LOSETA.color, AREA); // lounge

// [uid, tipo, col, fila, ancho, alto]  (ancho/alto en cuadros, solo para revisar que nada se encime)
const M = [
  // ═══ LADO DEL JARDÍN (cols 1-17: laboratorio en deck y huerto en pasto) ═══
  ['jardin-muro-verde', 'JARDIN_GREEN_WALL', 5, 0, 2, 2],
  ['jardin-colgante-1', 'JARDIN_HANGING_PLANT', 9, 0, 2, 2],
  ['jardin-colgante-2', 'JARDIN_HANGING_PLANT', 14, 0, 2, 2],
  // El elevador del edificio (office/elevator), colgado del pretil de arriba; el invernadero baja una fila para
  // dejar libre la loseta de enfrente
  ['jardin-elevador', 'ELEVATOR', 1, -1, 2, 3],
  ['jardin-invernadero', 'JARDIN_GREENHOUSE', 1, 3, 4, 4],
  ['jardin-biodomo', 'JARDIN_BIODOME', 6, 2, 3, 3],
  ['jardin-capsula', 'JARDIN_ORBITAL_POD', 9, 2, 2, 3],
  ['jardin-superarbol', 'JARDIN_SOLAR_TREE', 11, 2, 2, 4],
  ['jardin-hidroponia', 'JARDIN_HYDRO_TOWER', 13, 2, 2, 2],
  ['jardin-maizal', 'JARDIN_CORN', 15, 2, 2, 3],
  ['jardin-arca', 'JARDIN_SEED_VAULT', 1, 8, 2, 3],
  ['jardin-biorreactor', 'JARDIN_BIOREACTOR', 3, 8, 2, 3],
  ['jardin-control', 'JARDIN_CONTROL', 5, 8, 2, 2],
  ['jardin-carnivora', 'JARDIN_CARNIVORE', 7, 8, 2, 3],
  ['jardin-cobertizo', 'JARDIN_SHED', 9, 8, 3, 3],
  ['jardin-tomates', 'JARDIN_TOMATOES', 12, 8, 2, 2],
  ['jardin-lavanda', 'JARDIN_LAVENDER', 14, 8, 2, 2],
  ['jardin-limonero', 'JARDIN_LEMON_TREE', 16, 8, 2, 2],
  ['jardin-monstera', 'JARDIN_MONSTERA', 1, 11, 2, 2],
  ['jardin-helecho', 'JARDIN_FERN', 3, 11, 2, 2],
  ['jardin-barril', 'JARDIN_RAIN_BARREL', 5, 11, 2, 2],
  ['jardin-placa', 'JARDIN_PLAQUE', 7, 11, 1, 1],
  ['jardin-regadera', 'JARDIN_WATERING_CAN', 9, 11, 1, 1],
  ['jardin-bonsai', 'JARDIN_BONSAI', 11, 11, 2, 2],
  ['jardin-palmera', 'JARDIN_PALM', 14, 11, 2, 2],
  // ═══ CENTRO: rincón del Pomodoro (cols 18-22), la frontera entre los dos lados ═══
  ['jardin-pomodoro-reloj', 'POMODORO_TIMER_WALL', 18, 0, 2, 2],
  ['jardin-pomodoro-letrero', 'POMODORO_BREAK_SIGN', 20, 1, 3, 1],
  ['jardin-pomodoro-arena', 'POMODORO_HOURGLASS_BIG', 18, 4, 1, 2],
  ['jardin-pomodoro-tapete', 'POMODORO_YOGA_MAT', 19, 4, 1, 2],
  ['jardin-pomodoro-agua', 'POMODORO_WATER_BOTTLE', 20, 5, 1, 1],
  ['jardin-pomodoro-pesas', 'POMODORO_DUMBBELLS', 21, 5, 1, 1],
  // ═══ LADO DE «HUMO Y ESTRELLAS» (cols 23-35, losetas cálidas) ═══
  ['jardin-pergola', 'JARDIN_PERGOLA', 24, 2, 4, 3],
  ['jardin-tinaco', 'AZOTEA_TINACO', 29, 2, 2, 2],
  // El reproductor de música (features/musica): la misma pieza que en la sala de música. Va en el lounge.
  ['jardin-reproductor', 'JUKEBOX_CLASSIC', 33, 2, 2, 2],
  ['jardin-camastro-1', 'JARDIN_LOUNGER', 26, 7, 2, 2],
  ['jardin-camastro-2', 'JARDIN_LOUNGER', 28, 7, 2, 2],
  ['jardin-foquitos-1', 'AZOTEA_GUIRNALDA', 25, 9, 5, 1],
  ['jardin-foquitos-2', 'AZOTEA_GUIRNALDA', 30, 9, 5, 1],
  ['jardin-silla-1', 'AZOTEA_SILLA_SIDE', 25, 11, 1, 1],
  ['jardin-mesita-1', 'AZOTEA_MESITA', 26, 11, 1, 1],
  ['jardin-silla-2', 'AZOTEA_SILLA_SIDE:left', 27, 11, 1, 1],
  ['jardin-silla-3', 'AZOTEA_SILLA_BACK', 29, 11, 1, 1],
  ['jardin-silla-4', 'AZOTEA_SILLA_BACK', 30, 11, 1, 1],
  ['jardin-mesita-2', 'AZOTEA_MESITA', 31, 11, 1, 1],
  ['jardin-silla-5', 'AZOTEA_SILLA_BACK', 32, 11, 1, 1],
  ['jardin-silla-6', 'AZOTEA_SILLA_BACK', 33, 11, 1, 1],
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
// El pasillo va por la fila 6; bajo el invernadero (que bajó para dejar sitio al elevador), por la 7
for (let c = 1; c <= COLS - 2; c++) {
  const fila = ocupado.get(`${c},6`) === 'jardin-invernadero' ? 7 : 6;
  if (ocupado.has(`${c},${fila}`))
    throw new Error(`el pasillo (fila ${fila}) está tapado en la columna ${c}`);
}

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
