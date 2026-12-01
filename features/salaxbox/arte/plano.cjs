// Plano del cuarto de videojuegos (look «Medianoche 360»). features/agenda/arte/piso.cjs lo pone a la derecha del
// cuarto de Freelance, en el piso Personal.
// Uso: node features/salaxbox/arte/plano.cjs [salida.json]   (por defecto features/salaxbox/planos/salaxbox.json)
// Mismo formato que los otros cuartos del piso: fila 0 vacía (ahí se dibujan las cosas de pared), fila 1 pared de
// arriba, filas 2-9 suelo, fila 10 vacía. La puerta a Freelance (filas 6 y 7 de la pared izquierda) la abre piso.cjs.
// La oscuridad y el charco de luz de la pantalla van horneados en el color de cada loseta: nada de código nuevo en
// el render. El neón es solo de este cuarto.
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = 19;
const ROWS = 11;
const WALL = 0;
const VOID = 255;
const FLOOR = 1; // floor_0: liso, para que el charco de luz se lea
// Noche verde (#06100A / #151d18 de la maqueta) y, cerca de la pantalla, el suelo que recibe la luz lima.
const NIGHT = { h: 140, s: 25, b: -91, c: 0 };
const GLOW_1 = { h: 100, s: 38, b: -87, c: 0 };
const GLOW_2 = { h: 95, s: 55, b: -79, c: 0 };
const WALL_COLOR = { h: 135, s: 30, b: -90, c: -60 };
const AREA = 'Sala Xbox'; // nombre provisional, como en la maqueta de PIXEL
const AREA_COLOR = '#8BE53A';

// The wall screen: its columns (the light pool centers under it).
const SCREEN = { col: 7, width: 6 };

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
set(0, COLS - 1, 1, 1, WALL, WALL_COLOR); // arriba
set(0, 0, 1, ROWS - 2, WALL, null); // izquierda: sin color propio, se queda el de la pared de Freelance (piso.cjs)
set(COLS - 1, COLS - 1, 1, ROWS - 2, WALL, WALL_COLOR); // derecha
set(1, COLS - 2, 2, ROWS - 2, FLOOR, NIGHT, AREA);

// Light pool: distance (in tiles, stretched sideways) from the middle of the screen's bottom edge. Inner ring full,
// outer ring checkered (the dithered halo of the mockup, one tile per pixel of it).
const cx = SCREEN.col + SCREEN.width / 2 - 0.5;
for (let r = 2; r <= ROWS - 2; r++)
  for (let c = 1; c <= COLS - 2; c++) {
    const d = Math.hypot((c - cx) / 1.8, r - 1.5);
    let color = NIGHT;
    if (d <= 1.6) color = GLOW_2;
    else if (d <= 2.5) color = GLOW_1;
    else if (d <= 3.1 && (r + c) % 2 === 0) color = GLOW_1;
    tileColors[r * COLS + c] = color;
  }

// Wall pieces at (col, row) = top-left; the light strip runs along the base of the top wall wherever nothing hangs.
const furniture = [
  ['salaxbox-pantalla', 'XBOX_WALL_SCREEN', SCREEN.col, 0],
  // La Colección: dos repisas de plástico blanco contra la pared (las dos abren el panel)
  ['coleccion-estante', 'COLECCION_SHELF_360', 1, 1],
  ['coleccion-estante-2', 'COLECCION_SHELF_360', 3, 1],
  // El cuadro de las medallas, a la derecha de la pantalla: abre «Tus juegos más valiosos» de la Colección
  ['coleccion-medallas', 'COLECCION_MEDALS_FRAME', 14, 0],
  // Rincón de la tele: mesa de centro, sillón y puffs viendo a la pantalla
  ['salaxbox-mesa', 'COFFEE_TABLE', 9, 4],
  ['salaxbox-sillon', 'DIRECTORIO_SOFA', 8, 7],
  ['salaxbox-puff-1', 'BEANBAG', 6, 6],
  ['salaxbox-puff-2', 'BEANBAG', 12, 6],
  // Planta en la esquina y el stand de prueba de consola (en lugar de la máquina de sodas)
  ['salaxbox-planta', 'LARGE_PLANT', 16, 1],
  ['salaxbox-stand', 'XBOX_DEMO_STAND', 15, 6],
];
const covered = new Set();
for (let c = SCREEN.col; c < SCREEN.col + SCREEN.width; c++) covered.add(c);
for (const c of [1, 2, 3, 4, 14, 15, 16, 17]) covered.add(c); // behind the shelves, the picture and the plant
for (let c = 1; c <= COLS - 2; c++)
  if (!covered.has(c)) furniture.push([`salaxbox-tira-${c}`, 'XBOX_LIGHT_STRIP', c, 1]);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  tiles,
  tileColors,
  furniture: furniture.map(([uid, type, col, row]) => ({ uid, type, col, row })),
  areas: [{ label: AREA, color: AREA_COLOR }],
  areaTiles,
  carpetTiles: Array(COLS * ROWS).fill(null),
};
const out = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(__dirname, '..', 'planos', 'salaxbox.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log(`listo: ${out} (${layout.furniture.length} muebles)`);
