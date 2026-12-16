// Plano de la azotea / roof garden (piso de hasta arriba del edificio).
// Uso: node features/jardin/arte/plano.cjs [salida.json]   (por defecto features/jardin/planos/azotea.json)
// 37x22: filas 0-2 de cielo (features/jardin/webview/cielo.ts lo pinta detrás: estrellas, luna, edificios, antena),
// fila 3 vacía (ahí se dibujan las cosas de pared), fila 4 pretil de arriba, filas 5-20 suelo, fila 21 vacía.
// Abajo, M usa las filas de antes (0 = la de las cosas de pared) y SUBE las recorre al escribir.
// Un solo suelo, todo en pasto, en dos mitades con la columna 18 casi libre entre ellas:
//   - Jardín (cols 1-17): invernadero, biodomo, árbol solar y maizal arriba; aparatos y cobertizo en medio; consola,
//     lavanda y limonero abajo; y la pérgola hasta abajo.
//   - Para estar (cols 19-35, «Humo y Estrellas»): reloj y letrero del Pomodoro, postales y frasquitos en la barda; la
//     sala, el tinaco y el reproductor arriba; hamaca, camastro y telescopio en medio; la fogata entre dos guirnaldas,
//     con sillas; y hasta abajo los rincones de los robots y de los perritos.
// Hileras: fila 2 libre junto a la barda (ahí sale el elevador), piezas en 3-6, fila 7 libre de lado a lado, piezas en
// 8-10, fila 11 libre, piezas en 12-13, fila 14 libre (salvo los faroles) y piezas en 15-17. Pocas y con aire.
// Los muebles salen de arte/pixellab/jardin/armar.py (JARDIN_*), azotea.py y azotea_noche.py (AZOTEA_*).
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = 37;
const SUBE = 3; // filas de cielo arriba
const ROWS = 19 + SUBE; // filas 2-17 de suelo, 18 vacía
const WALL = 0;
const VOID = 255;
const PRETIL = { h: 210, s: 8, b: -10, c: -40 }; // concreto claro del pretil
const PASTO = { type: 10, color: { h: 96, s: 30, b: -30, c: -25 } }; // pasto sintético (floor_9)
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
set(1, COLS - 2, R(2), R(17), PASTO.type, PASTO.color, AREA);

// [uid, tipo, col, fila, ancho, alto]  (ancho/alto en cuadros, solo para revisar que nada se encime)
const M = [
  // ═══ JARDÍN (cols 1-17) ═══
  // El elevador del edificio (office/elevator), colgado del pretil de arriba; la fila 2 queda libre enfrente
  ['jardin-elevador', 'ELEVATOR', 1, -1, 2, 3],
  ['jardin-muro-verde', 'JARDIN_GREEN_WALL', 5, 0, 2, 2],
  ['jardin-colgante-1', 'JARDIN_HANGING_PLANT', 10, 0, 2, 2],
  ['jardin-invernadero', 'JARDIN_GREENHOUSE', 1, 3, 4, 4],
  ['jardin-biodomo', 'JARDIN_BIODOME', 7, 3, 3, 3],
  ['jardin-superarbol', 'JARDIN_SOLAR_TREE', 12, 3, 2, 4],
  ['jardin-maizal', 'JARDIN_CORN', 16, 3, 2, 3],
  ['jardin-biorreactor', 'JARDIN_BIOREACTOR', 2, 8, 2, 3],
  ['jardin-hidroponia', 'JARDIN_HYDRO_TOWER', 6, 8, 2, 2],
  ['jardin-cobertizo', 'JARDIN_SHED', 10, 8, 3, 3],
  ['jardin-tomates', 'JARDIN_TOMATOES', 15, 8, 2, 2],
  ['jardin-control', 'JARDIN_CONTROL', 3, 12, 2, 2],
  ['jardin-lavanda', 'JARDIN_LAVENDER', 8, 12, 2, 2],
  ['jardin-limonero', 'JARDIN_LEMON_TREE', 14, 12, 2, 2],
  ['jardin-pergola', 'JARDIN_PERGOLA', 6, 15, 4, 3],
  // ═══ PARA ESTAR, «HUMO Y ESTRELLAS» (cols 19-35) ═══
  ['jardin-pomodoro-reloj', 'POMODORO_TIMER_WALL', 18, 0, 2, 2],
  ['jardin-pomodoro-letrero', 'POMODORO_BREAK_SIGN', 20, 1, 3, 1],
  ['jardin-pomodoro-arena', 'POMODORO_HOURGLASS_BIG', 19, 3, 1, 2],
  // El letrero de neón va en el cielo, parado sobre el pretil
  ['jardin-letrero', 'AZOTEA_LETRERO', 22, -2, 9, 2],
  // La bitácora, en la barda: postales y frasquitos
  ['jardin-tendedero', 'AZOTEA_TENDEDERO', 25, 0, 5, 2],
  ['jardin-frasquitos', 'AZOTEA_FRASQUITOS', 33, 0, 3, 2],
  // La sala: lámpara de lava, sofá, mesa de centro y pufs
  ['jardin-lampara-lava', 'LAVA_LAMP', 22, 3, 1, 2],
  ['jardin-sofa', 'AZOTEA_SOFA', 23, 3, 3, 2],
  ['jardin-mesa', 'AZOTEA_MESA', 23, 5, 3, 2],
  ['jardin-puf-1', 'AZOTEA_PUF', 22, 6, 1, 1],
  ['jardin-puf-2', 'AZOTEA_PUF', 26, 6, 1, 1],
  ['jardin-tinaco', 'AZOTEA_TINACO', 30, 3, 2, 2],
  ['jardin-reproductor', 'JUKEBOX_CLASSIC', 33, 3, 2, 2],
  ['jardin-hamaca', 'AZOTEA_HAMACA', 21, 8, 4, 3],
  ['jardin-camastro-1', 'JARDIN_LOUNGER', 28, 8, 2, 2],
  ['jardin-telescopio', 'SENKU_TELESCOPE', 33, 8, 2, 2],
  // La fogata, entre las dos guirnaldas, con sus sillas alrededor
  ['jardin-foquitos-1', 'AZOTEA_GUIRNALDA', 22, 11, 5, 1],
  ['jardin-foquitos-2', 'AZOTEA_GUIRNALDA', 31, 11, 5, 1],
  ['jardin-fogata', 'AZOTEA_FOGATA', 28, 12, 2, 2],
  ['jardin-silla-1', 'AZOTEA_SILLA_FRONT', 28, 11, 1, 1],
  ['jardin-silla-2', 'AZOTEA_SILLA_FRONT', 29, 11, 1, 1],
  ['jardin-silla-3', 'AZOTEA_SILLA_SIDE', 26, 13, 1, 1],
  ['jardin-silla-4', 'AZOTEA_SILLA_SIDE:left', 31, 13, 1, 1],
  ['jardin-mesita-1', 'AZOTEA_MESITA', 25, 13, 1, 1],
  ['jardin-mesita-2', 'AZOTEA_MESITA', 32, 13, 1, 1],
  ['jardin-palmera', 'JARDIN_PALM', 20, 12, 2, 2],
  // ═══ RINCONES: la estación de PIX, la percha de PIXEL, y las camas y la casita de los perritos ═══
  ['jardin-estacion', 'AZOTEA_ESTACION', 20, 15, 2, 2],
  ['jardin-percha', 'AZOTEA_PERCHA', 23, 15, 2, 2],
  ['jardin-cama-1', 'DOG_BED', 27, 16, 2, 2],
  ['jardin-casita', 'AZOTEA_CASITA', 30, 15, 3, 3],
  ['jardin-cama-2', 'DOG_BED_2', 34, 16, 2, 2],
  // ═══ FAROLES, donde no llega otra luz ═══
  ['jardin-farol-1', 'AZOTEA_FAROL', 18, 4, 1, 3],
  ['jardin-farol-2', 'AZOTEA_FAROL', 18, 12, 1, 3],
  ['jardin-farol-3', 'AZOTEA_FAROL', 11, 12, 1, 3],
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
