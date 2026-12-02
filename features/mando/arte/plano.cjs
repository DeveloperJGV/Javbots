// Plano del piso HQ (features/mando): cuatro cuartos en forma de T, como los del piso Personal.
//   fila de arriba:  Proyectos (cols 0-9) | Sala del guía (cols 9-27) | Taller (cols 27-36)
//   fila de abajo:                        | Agenda (cols 9-27)        |
// Cada cuarto: fila 0 vacía (ahí se dibujan las cosas de pared), fila 1 pared de arriba, filas 2-9 piso, fila 10
// vacía (la de abajo no lleva pared). Los cuartos vecinos comparten la pared de lado, con una puerta de dos losetas
// (filas 6-7); la Agenda empieza en la fila 10 de la sala, así que su pared de arriba (fila 11) es la que las separa,
// con una puerta de una loseta.
// La Agenda mide lo mismo que el cuarto de agenda del piso Personal (features/agenda/planos/agenda.json, 19x11) y se
// deja vacía: ahí llegarán su consola y sus muebles corridos (9, 10) sin moverlos entre sí.
// El guía queda en el centro exacto de la sala: 3 columnas sobre las 17 del piso de la sala y 4 filas sobre las 8.
// Uso: node features/mando/arte/plano.cjs [salida.json]   (por defecto features/mando/planos/piso.json)
'use strict';
const fs = require('fs');
const path = require('path');

const WALL = 0;
const VOID = 255;
const ROOM_ROWS = 11;
// Paleta del piso (acero azul frío, distinta del Frasco y de la Agenda cálida)
const WALL_COLOR = { h: 212, s: 22, b: -32, c: -5 };
const ROOMS = {
  sala: { c0: 9, c1: 27, r0: 0, floor: { type: 4, color: { h: 210, s: 25, b: -30, c: 10 } } },
  proyectos: { c0: 0, c1: 9, r0: 0, floor: { type: 3, color: { h: 222, s: 22, b: -26, c: 0 } } },
  taller: { c0: 27, c1: 36, r0: 0, floor: { type: 3, color: { h: 200, s: 10, b: -36, c: 0 } } },
  agenda: { c0: 9, c1: 27, r0: 10, floor: { type: 2, color: { h: 196, s: 20, b: -30, c: 0 } } },
};
const COLS = 37;
const ROWS = 21;
// Puertas: filas de las puertas de lado, y la columna de la puerta de la sala a la Agenda (la 10 del cuarto de agenda,
// la misma que usa el piso Personal: ahí no hay nada colgado en su pared)
const SIDE_DOOR_ROWS = [6, 7];
const DOWN_DOOR_COL = 19;
const DOORMAT = {
  variant: 0,
  color: { h: 210, s: 20, b: -55, c: 0 },
  accentColor: { h: 190, s: 70, b: 0, c: 0 },
};
// Tapete cian bajo el guía
const RUG = {
  variant: 0,
  color: { h: 200, s: 55, b: -48, c: 0 },
  accentColor: { h: 188, s: 85, b: 5, c: 0 },
};

// Áreas (rótulos y colores): el texto que ve el usuario
const AREAS = {
  mando: { label: 'Mando', color: '#3fd8f0' },
  lista: { label: 'Lista', color: '#5cf2b0' },
  queViene: { label: 'Qué viene', color: '#a98cff' },
  proyectos: { label: 'Proyectos', color: '#6fa8ff' },
  taller: { label: 'Taller', color: '#ff8a3d' },
  agenda: { label: 'Agenda', color: '#00d2d3' },
};

const tiles = Array(COLS * ROWS).fill(VOID);
const tileColors = Array(COLS * ROWS).fill(null);
const areaTiles = Array(COLS * ROWS).fill(null);
const carpetTiles = Array(COLS * ROWS).fill(null);
const at = (r, c) => r * COLS + c;
const set = (c0, c1, r0, r1, type, color, area = null) => {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      tiles[at(r, c)] = type;
      tileColors[at(r, c)] = color;
      areaTiles[at(r, c)] = area;
    }
};

// Cada cuarto: piso y sus tres paredes (arriba, izquierda, derecha); las de lado se comparten
for (const room of Object.values(ROOMS)) {
  set(
    room.c0 + 1,
    room.c1 - 1,
    room.r0 + 2,
    room.r0 + ROOM_ROWS - 2,
    room.floor.type,
    room.floor.color,
  );
}
for (const room of Object.values(ROOMS)) {
  set(room.c0, room.c1, room.r0 + 1, room.r0 + 1, WALL, WALL_COLOR);
  set(room.c0, room.c0, room.r0 + 1, room.r0 + ROOM_ROWS - 2, WALL, WALL_COLOR);
  set(room.c1, room.c1, room.r0 + 1, room.r0 + ROOM_ROWS - 2, WALL, WALL_COLOR);
}

// Áreas: la sala en tres franjas (qué viene a la izquierda, el guía al centro, la lista a la derecha) y un cuarto
// por área para lo demás
const area = (c0, c1, r0, r1, name) => {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) areaTiles[at(r, c)] = AREAS[name].label;
};
area(10, 15, 2, 9, 'queViene');
area(16, 20, 2, 9, 'mando');
area(21, 26, 2, 9, 'lista');
area(1, 8, 2, 9, 'proyectos');
area(28, 35, 2, 9, 'taller');
area(10, 26, 12, 19, 'agenda');

// Puertas de lado: piso como el del cuarto de la izquierda, con tapete
for (const wallCol of [ROOMS.sala.c0, ROOMS.sala.c1]) {
  for (const r of SIDE_DOOR_ROWS) {
    tiles[at(r, wallCol)] = tiles[at(r, wallCol - 1)];
    tileColors[at(r, wallCol)] = tileColors[at(r, wallCol - 1)];
    carpetTiles[at(r, wallCol)] = DOORMAT;
  }
}
// Puerta de la sala a la Agenda: la franja vacía y la pared, como el piso de arriba; tapete en la pared
for (const r of [ROOMS.agenda.r0, ROOMS.agenda.r0 + 1]) {
  tiles[at(r, DOWN_DOOR_COL)] = ROOMS.sala.floor.type;
  tileColors[at(r, DOWN_DOOR_COL)] = ROOMS.sala.floor.color;
}
carpetTiles[at(ROOMS.agenda.r0 + 1, DOWN_DOOR_COL)] = DOORMAT;

// El guía: 3x4 en el centro exacto del piso de la sala (cols 10-26, filas 2-9)
const GUIDE = { w: 3, h: 4 };
const guideCol = ROOMS.sala.c0 + 1 + (ROOMS.sala.c1 - ROOMS.sala.c0 - 1 - GUIDE.w) / 2;
const guideRow = 2 + (8 - GUIDE.h) / 2;
for (let r = guideRow + 1; r <= guideRow + GUIDE.h; r++)
  for (let c = guideCol - 1; c <= guideCol + GUIDE.w; c++) carpetTiles[at(r, c)] = RUG;

const furniture = [
  // Sala del guía
  ['mando-guia', 'MANDO_GUIDE', guideCol, guideRow],
  ['mando-lista', 'MANDO_LIST_PODIUM', 21, 5],
  ['mando-que-viene', 'MANDO_UPCOMING_BOARD', 11, 0],
  ['mando-reloj', 'MANDO_CLOCK', 23, 1],
  // El tablero de conexiones (features/conexiones): el rack y la consola con los contadores y las dos oficinas
  ['mando-conexiones', 'CONNECTIONS_RACK', 26, 2],
  ['mando-consola', 'CONNECTIONS_CONSOLE', 23, 2],
  ['mando-planta-1', 'MANDO_PALM', 10, 8],
  ['mando-planta-2', 'MANDO_PALM', 25, 8],
  // Proyectos
  ['mando-mesa-planos', 'MANDO_PLAN_TABLE', 4, 5],
  ['mando-kanban', 'PROYECTOS_KANBAN', 3, 0],
  ['mando-archivero', 'PROYECTOS_FILE_CABINET', 1, 2],
  ['mando-archivero-2', 'MANDO_FILE_CABINET', 7, 2],
  ['mando-planta-3', 'PLANT', 1, 8],
  // Taller
  ['mando-banco', 'MANDO_WORKBENCH', 30, 2],
  ['mando-herramientas', 'TOOL_CHEST', 34, 2],
  ['mando-lampara-taller', 'WORK_LIGHT', 28, 2],
  ['mando-estante', 'MANDO_SHELF', 34, 7],
  // Agenda: vacía a propósito (ver arriba)
].map(([uid, type, col, row]) => ({ uid, type, col, row }));

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  tiles,
  tileColors,
  furniture,
  areas: Object.values(AREAS),
  areaTiles,
  carpetTiles,
};
const out = process.argv[2] ?? path.join(__dirname, '..', 'planos', 'piso.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log('listo:', out, `${COLS}x${ROWS}`, furniture.length, 'muebles');
