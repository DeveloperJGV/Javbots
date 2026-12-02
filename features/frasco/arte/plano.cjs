// Plano del cuarto del frasco de citas: una sala acogedora para usarla como celda del piso Personal
// (features/agenda/arte/piso.cjs). Fila 0 vacía (ahí se dibujan las cosas de pared), fila 1 pared de arriba,
// filas 2-9 piso, fila 10 vacía, como los demás cuartos del piso.
// Uso: node features/frasco/arte/plano.cjs [salida.json] [columnas]   (por defecto features/frasco/planos/frasco.json, 19)
// El ancho cambia si la celda que le toca tiene que medir lo mismo que otro cuarto de su columna.
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = Number(process.argv[3] ?? 19); // 19: lo mismo que la Sala Xbox, que está arriba en el piso
const MID = Math.floor((COLS - 15) / 2); // corrimiento de lo del centro: el cuarto se pensó con 15 columnas
const ROWS = 11;
const WALL = 0;
const VOID = 255;
// Duela cálida y pared rosa viejo: se distingue del mando de la agenda y de la oficina de Freelance.
const FLOOR = { type: 7, color: { h: 20, s: 40, b: -22, c: -40 } };
const WALL_COLOR = { h: 350, s: 25, b: -12, c: -10 };
// Tapete vino con orilla dorada bajo el sofá y la mesita del frasco
const RUG = { variant: 0, color: { h: 345, s: 55, b: -38, c: 0 }, accentColor: { h: 40, s: 70, b: 5, c: 0 } };
const AREA = 'Frasco';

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
set(0, 0, 1, ROWS - 2, WALL, WALL_COLOR); // izquierda
set(COLS - 1, COLS - 1, 1, ROWS - 2, WALL, WALL_COLOR); // derecha
set(1, COLS - 2, 2, ROWS - 2, FLOOR.type, FLOOR.color, AREA);
const carpetTiles = Array(COLS * ROWS).fill(null);
for (let r = 4; r <= 8; r++) for (let c = 4 + MID; c <= 10 + MID; c++) carpetTiles[r * COLS + c] = RUG;

const furniture = [
  // En la pared: el corcho de recuerdos y el reloj de cuenta atrás
  ['frasco-corcho', 'FRASCO_CORCHO', 3, 0],
  ['frasco-cuenta', 'FRASCO_CUENTA', COLS - 4, 0],
  // Centro: la mesita con el frasco y el sofá para dos mirando hacia él
  ['frasco-mesa', 'FRASCO_MESITA', 7 + MID, 4],
  ['frasco-frasco', 'FRASCO_JAR_LLENO', 7 + MID, 4],
  ['frasco-sofa', 'FRASCO_SOFA', 7 + MID, 7],
  // Lámpara cálida y plantas en las esquinas
  ['frasco-lampara', 'FRASCO_LAMPARA', 10 + MID, 6],
  ['frasco-planta-1', 'LARGE_PLANT', 1, 2],
  ['frasco-planta-2', 'PLANT', COLS - 2, 8],
].map(([uid, type, col, row]) => ({ uid, type, col, row }));

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  tiles,
  tileColors,
  furniture,
  areas: [{ label: AREA, color: '#ff7aa2' }],
  areaTiles,
  carpetTiles,
};
const out = process.argv[2] ?? path.join(__dirname, '..', 'planos', 'frasco.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log('listo:', out, `${COLS}x${ROWS}`, furniture.length, 'muebles');
