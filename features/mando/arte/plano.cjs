// Plano del piso HQ (features/mando): el Puente de la maqueta, con Proyectos a su izquierda y la Agenda abajo.
//   fila de arriba:  Proyectos (cols 0-9) | Puente (cols 10-21: el octágono y, a su derecha, el taller)
//   abajo:                  Agenda (cols 6-24, desde la fila 10)
// El Puente lo dibuja la oficina como la maqueta, pixel por pixel (webview/puente): una capa de 12 x 9 losetas cuya
// esquina es la pieza MANDO_BRIDGE. Aquí solo va por dónde se camina: las losetas del piso del octágono, del paso al
// taller y del pasillo del taller; lo demás (muros, consolas, el tubo del guía, el estante y el banco) es vacío. Se
// camina por el centro de cada loseta, así que una loseta es piso si su centro cae en piso de la maqueta y ningún
// mueble la ocupa.
// Proyectos: el cuarto de siempre; su puerta da al Puente por donde la maqueta tenía el elevador (fila 4). Agenda: el
// cuarto de siempre (19 x 11, sus muebles a la misma distancia de su puerta); su puerta queda bajo el paso de abajo del
// Puente (columna 16), al lado de la consola grande, que no se mueve.
// El taller ya no es un cuarto aparte: es el de la maqueta, a la derecha del octágono.
// Uso: node features/mando/arte/plano.cjs [salida.json]   (por defecto features/mando/planos/piso.json)
'use strict';
const fs = require('fs');
const path = require('path');

const WALL = 0;
const VOID = 255;
const ROOM_ROWS = 11;
// Paleta del piso (acero azul frío, distinta del Frasco y de la Agenda cálida)
const WALL_COLOR = { h: 212, s: 22, b: -32, c: -5 };
// El piso de debajo del Puente (no se ve: la capa de la maqueta lo tapa) y el del paso a la Agenda, en su azul
const PUENTE_FLOOR = { h: 222, s: 55, b: -84, c: -67 };
const COLS = 25;
const ROWS = 21;
// El Puente: su esquina y lo que mide en losetas
const PUENTE = { c: 10, r: 0, w: 12, h: 9 };
// Las losetas del Puente donde se camina (columna dentro del Puente, por fila). Fila 4: el paso de Proyectos (0), el
// octágono, el paso al taller (9) y el pasillo del taller (10, 11). Fila 8: el paso de abajo, a la Agenda.
const PISO_PUENTE = [
  [],
  [1, 2, 6, 7],
  [1, 2, 6, 7, 8],
  [1, 6, 8],
  [0, 1, 2, 6, 7, 8, 9, 10, 11],
  [2, 3, 4, 5, 6, 8],
  [1, 2, 3, 4, 5, 6, 7, 8],
  [1, 3, 4, 5, 6],
  [6],
];
const ROOMS = {
  proyectos: { c0: 0, c1: 9, r0: 0, floor: { type: 3, color: { h: 222, s: 22, b: -26, c: 0 } } },
  agenda: { c0: 6, c1: 24, r0: 10, floor: { type: 2, color: { h: 196, s: 20, b: -30, c: 0 } } },
};
// Puertas: la de Proyectos al Puente (fila 4) y la de la Agenda (columna 16, bajo el paso de abajo del Puente)
const PROYECTOS_DOOR = { c: 9, r: 4 };
const DOWN_DOOR_COL = PUENTE.c + 6;
const DOORMAT = {
  variant: 0,
  color: { h: 210, s: 20, b: -55, c: 0 },
  accentColor: { h: 190, s: 70, b: 0, c: 0 },
};
// Tapete bajo la consola de la Agenda, en el azul del anillo del Puente (PUENTE.ring)
const RUG = {
  variant: 0,
  color: { h: 216, s: 55, b: -66, c: 0 },
  accentColor: { h: 205, s: 70, b: -30, c: 0 },
};

// Áreas (rótulos y colores): el texto que ve el usuario
const AREAS = {
  mando: { label: 'Mando', color: '#3fd8f0' },
  proyectos: { label: 'Proyectos', color: '#6fa8ff' },
  taller: { label: 'Taller', color: '#ff8a3d' },
  agenda: { label: 'Agenda', color: '#00d2d3' },
};

const tiles = Array(COLS * ROWS).fill(VOID);
const tileColors = Array(COLS * ROWS).fill(null);
const areaTiles = Array(COLS * ROWS).fill(null);
const carpetTiles = Array(COLS * ROWS).fill(null);
const at = (r, c) => r * COLS + c;
const set = (c0, c1, r0, r1, type, color) => {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      tiles[at(r, c)] = type;
      tileColors[at(r, c)] = color;
    }
};
const area = (c0, c1, r0, r1, name) => {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) if (tiles[at(r, c)] !== WALL) areaTiles[at(r, c)] = AREAS[name].label;
};

// Proyectos y Agenda: piso y sus tres paredes (arriba, izquierda, derecha)
for (const room of Object.values(ROOMS)) {
  set(room.c0 + 1, room.c1 - 1, room.r0 + 2, room.r0 + ROOM_ROWS - 2, room.floor.type, room.floor.color);
  set(room.c0, room.c1, room.r0 + 1, room.r0 + 1, WALL, WALL_COLOR);
  set(room.c0, room.c0, room.r0 + 1, room.r0 + ROOM_ROWS - 2, WALL, WALL_COLOR);
  set(room.c1, room.c1, room.r0 + 1, room.r0 + ROOM_ROWS - 2, WALL, WALL_COLOR);
}
area(1, 8, 2, 9, 'proyectos');
area(ROOMS.agenda.c0 + 1, ROOMS.agenda.c1 - 1, ROOMS.agenda.r0 + 2, ROOMS.agenda.r0 + 9, 'agenda');

// El Puente: solo sus losetas de piso (el octágono es «Mando»; el paso y el pasillo del taller, «Taller»)
PISO_PUENTE.forEach((cols, r) => {
  for (const c of cols) {
    set(PUENTE.c + c, PUENTE.c + c, PUENTE.r + r, PUENTE.r + r, 5, PUENTE_FLOOR);
    areaTiles[at(PUENTE.r + r, PUENTE.c + c)] = AREAS[c >= 9 ? 'taller' : 'mando'].label;
  }
});

// Bajo el tubo: la pieza del guía (3 x 4, sus dos filas de abajo la pisan) ocupa ese piso; nadie pasa por ahí
for (let r = 3; r <= 4; r++)
  for (let c = 3; c <= 5; c++) {
    set(PUENTE.c + c, PUENTE.c + c, PUENTE.r + r, PUENTE.r + r, 5, PUENTE_FLOOR);
    areaTiles[at(PUENTE.r + r, PUENTE.c + c)] = AREAS.mando.label;
  }

// Puerta de Proyectos al Puente, con tapete
tiles[at(PROYECTOS_DOOR.r, PROYECTOS_DOOR.c)] = ROOMS.proyectos.floor.type;
tileColors[at(PROYECTOS_DOOR.r, PROYECTOS_DOOR.c)] = ROOMS.proyectos.floor.color;
carpetTiles[at(PROYECTOS_DOOR.r, PROYECTOS_DOOR.c)] = DOORMAT;
// Puerta del Puente a la Agenda: la franja vacía y la pared de la Agenda, en el azul del Puente; tapete en la pared
for (const r of [ROOMS.agenda.r0 - 1, ROOMS.agenda.r0, ROOMS.agenda.r0 + 1]) {
  tiles[at(r, DOWN_DOOR_COL)] = 5;
  tileColors[at(r, DOWN_DOOR_COL)] = PUENTE_FLOOR;
}
carpetTiles[at(ROOMS.agenda.r0 + 1, DOWN_DOOR_COL)] = DOORMAT;

// La Agenda: el puesto de la consola a la izquierda de la puerta, bajo el mapa de la semana; a la derecha, la lista de
// tareas y el reloj, con el reproductor debajo. La columna de la puerta (AG.c + 10) queda libre de arriba abajo.
const AG = { c: ROOMS.agenda.c0, r: ROOMS.agenda.r0 };
const AGENDA_RUG = { c0: AG.c + 4, c1: AG.c + 8, r0: AG.r + 3, r1: AG.r + 6 };
for (let r = AGENDA_RUG.r0; r <= AGENDA_RUG.r1; r++)
  for (let c = AGENDA_RUG.c0; c <= AGENDA_RUG.c1; c++) carpetTiles[at(r, c)] = RUG;

// La marca del Puente (su capa empieza ahí) y el guía: su pieza marca el tubo, en el centro de arriba del octágono
const furniture = [
  ['mando-puente', 'MANDO_BRIDGE', PUENTE.c, PUENTE.r],
  ['mando-guia', 'MANDO_GUIDE', PUENTE.c + 3, PUENTE.r + 1],
  // Proyectos
  ['mando-mesa-planos', 'MANDO_PLAN_TABLE', 4, 5],
  ['mando-kanban', 'PROYECTOS_KANBAN', 3, 0],
  ['mando-archivero', 'PROYECTOS_FILE_CABINET', 1, 2],
  ['mando-archivero-2', 'MANDO_FILE_CABINET', 7, 2],
  ['mando-planta-3', 'PLANT', 1, 8],
  // Agenda (los uid de siempre: un plano guardado los reconoce)
  ['agenda-mapa', 'AGENDA_WEEK_MAP', AG.c + 4, AG.r],
  ['agenda-consola', 'AGENDA_CONSOLE', AG.c + 5, AG.r + 3],
  ['agenda-tareas', 'AGENDA_TASKS', AG.c + 13, AG.r],
  ['agenda-reloj', 'MANDO_CLOCK', AG.c + 15, AG.r + 1],
  ['agenda-reproductor', 'JUKEBOX_CLASSIC', AG.c + 14, AG.r + 3],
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
