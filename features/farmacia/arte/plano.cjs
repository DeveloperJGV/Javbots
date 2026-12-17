// Plano del cuarto de la farmacia: la celda de arriba a la izquierda del piso 1 «Personal»
// (features/agenda/arte/piso.cjs), donde antes estaba la agenda. Fila 0 vacía (ahí van las cosas de pared), fila 1
// pared de arriba, filas 2-9 piso, fila 10 vacía, como los demás cuartos del piso. Las posiciones son las de la
// maqueta aprobada (fase 1).
// Uso: node features/farmacia/arte/plano.cjs [salida.json] [columnas]   (por defecto features/farmacia/planos/farmacia.json, 19)
'use strict';
const fs = require('fs');
const path = require('path');

const COLS = Number(process.argv[3] ?? 19); // 19: lo mismo que el Directorio, que está abajo en el piso
const ROWS = 11;
const WALL = 0;
const VOID = 255;
// Farmacia de hospital: piso de loseta azul claro y pared gris azulado.
const FLOOR = { type: 3, color: { h: 210, s: 30, b: 8, c: 0 } };
const WALL_COLOR = { h: 212, s: 22, b: -12, c: -5 };
const AREA = 'Farmacia';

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
set(COLS - 1, COLS - 1, 1, ROWS - 2, WALL, WALL_COLOR); // derecha (la comparte con Freelance; ahí va la puerta)
set(1, COLS - 2, 2, ROWS - 2, FLOOR.type, FLOOR.color, AREA);

const R = COLS - 19; // lo de la derecha se recorre si el cuarto crece
const furniture = [
  // En la pared: la cruz de la entrada, el botiquín, ventanas, el reloj digital, el pastillero de la semana y la
  // tablilla de compras
  // El elevador del edificio (office/elevator) en la esquina; la cruz y el botiquín se recorren a su lado
  ['farmacia-elevador', 'ELEVATOR', 1, -1],
  ['farmacia-cruz', 'FARMACIA_CRUZ_GRANDE_ON', 3, 0],
  ['farmacia-botiquin', 'FARMACIA_BOTIQUIN', 5, 0],
  ['farmacia-ventana-1', 'WINDOW', 7, 0],
  ['farmacia-reloj', 'MANDO_CLOCK', 9, 1],
  ['farmacia-pastillero', 'FARMACIA_PASTILLERO', 12, 1],
  ['farmacia-lista', 'FARMACIA_LISTA', 15 + R, 0],
  ['farmacia-ventana-2', 'WINDOW', 16 + R, 0],
  // Contra la pared: los tres anaqueles (de izquierda a derecha: el dueño, las mascotas, la casa) y la vitrina,
  // que dejó la esquina libre para el elevador
  ['farmacia-vitrina', 'FARMACIA_VITRINA', 14, 2],
  ['farmacia-anaquel-dueno', 'FARMACIA_ANAQUEL_LLENO', 3, 2],
  ['farmacia-anaquel-mascotas', 'FARMACIA_ANAQUEL_LLENO', 5, 2],
  ['farmacia-anaquel-casa', 'FARMACIA_ANAQUEL_LLENO', 7, 2],
  ['farmacia-bascula', 'FARMACIA_BASCULA', 10, 2],
  ['farmacia-refri', 'FARMACIA_REFRI', 12, 2],
  ['farmacia-lavabo', 'FARMACIA_LAVABO', 16 + R, 2],
  // El mostrador con el frasco de caducidades
  ['farmacia-mostrador', 'FARMACIA_MOSTRADOR', 4, 5],
  ['farmacia-frasco', 'FARMACIA_FRASCO', 6, 5],
  // Los dos peluches sobre el mostrador, junto al frasco (arte opcional: sin él no se ven ni estorban)
  ['farmacia-peluche-botarga', 'FARMACIA_PELUCHE_BOTARGA', 4, 4],
  ['farmacia-peluche-dueno', 'FARMACIA_PELUCHE_DUENO', 5, 4],
  // Sala de espera y el rincón de Rocky y Luna
  ['farmacia-planta', 'PLANT', 1, 7],
  ['farmacia-silla-1', 'CUSHIONED_CHAIR_FRONT', 8, 8],
  ['farmacia-silla-2', 'CUSHIONED_CHAIR_FRONT', 9, 8],
  ['farmacia-planta-2', 'PLANT_2', 11, 7],
  ['farmacia-camita', 'DOG_BED', 14 + R, 7],
  ['farmacia-plato', 'FARMACIA_PLATO_MASCOTA', 16 + R, 8],
  // La botarga (arte opcional): se guarda contra el muro izquierdo, junto al mostrador y debajo del elevador; solo
  // pisa la fila 6 (1-3), no tapa otro mueble ni deja losetas encerradas. Con música sale a bailar a lo libre
  ['farmacia-botarga', 'FARMACIA_BOTARGA', 1, 4],
].map(([uid, type, col, row]) => ({ uid, type, col, row }));

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  tiles,
  tileColors,
  furniture,
  areas: [{ label: AREA, color: '#2e6ed6' }],
  areaTiles,
};
const out = process.argv[2] ?? path.join(__dirname, '..', 'planos', 'farmacia.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log('listo:', out, `${COLS}x${ROWS}`, furniture.length, 'muebles');
