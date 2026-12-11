// Plano del piso HQ (features/mando): el Puente cuadrado.
//   arriba:   Proyectos (cols 0-6) | Puente (cols 6-18, filas 1-14) | Taller (cols 18-24)
//   en medio: el vestíbulo (cols 7-17, filas 14-17), por donde se entra; entre el Puente y la sala de abajo
//   abajo:    la Agenda (cols 4-20, filas 17-23), con su consola y el reproductor
// El Puente es un cuarto con muros de la oficina en azul. Su piso lo dibuja la oficina en vivo (webview/puente): la
// cuadrícula, el anillo y el octágono dibujados en el piso, las seis consolas alrededor del guía y la consola grande
// con la hora. Esa capa empieza en la pieza MANDO_BRIDGE (la esquina de adentro del Puente). Aquí solo va por dónde se
// camina: bajo cada consola la loseta queda vacía (se camina por el centro de cada loseta; una consola ocupa la loseta
// cuyo centro cae en ella). Las medidas de las consolas son las de webview/puente/dibujo.ts (una prueba lo revisa).
// El Taller es un cuarto con puerta al Puente; su banco y su estante enseñan los aparatos.
// En el vestíbulo, las columnas 10-11 de las filas 15-16 (y el muro de arriba de ellas) quedan libres: es el lugar del
// elevador.
// Uso: node features/mando/arte/plano.cjs [salida.json]   (por defecto features/mando/planos/piso.json)
'use strict';
const fs = require('fs');
const path = require('path');

const WALL = 0;
const VOID = 255;
const COLS = 25;
const ROWS = 24;
const MURO = { h: 222, s: 45, b: -96, c: -35 };
const PISO = {
  puente: { type: 5, color: { h: 222, s: 55, b: -84, c: -67 } },
  proyectos: { type: 3, color: { h: 222, s: 22, b: -26, c: 0 } },
  taller: { type: 6, color: { h: 28, s: 38, b: -30, c: -60 } },
  vestibulo: { type: 4, color: { h: 215, s: 25, b: -66, c: -30 } },
  agenda: { type: 5, color: { h: 196, s: 20, b: -30, c: 0 } },
};
// Los cuartos: sus muros (c0..c1, r0..r1); adentro, su piso
const CUARTOS = {
  puente: { c0: 6, r0: 1, c1: 18, r1: 14 },
  proyectos: { c0: 0, r0: 1, c1: 6, r1: 11 },
  taller: { c0: 18, r0: 1, c1: 24, r1: 11 },
  vestibulo: { c0: 7, r0: 14, c1: 17, r1: 17 },
  agenda: { c0: 4, r0: 17, c1: 20, r1: 23 },
};
// Puertas: Proyectos y Taller al Puente (fila 6), el vestíbulo al Puente y a la Agenda (columna 12)
const PUERTAS = [
  { c: 6, r: 6, piso: PISO.puente },
  { c: 18, r: 6, piso: PISO.puente },
  { c: 12, r: 14, piso: PISO.puente },
  { c: 12, r: 17, piso: PISO.agenda },
];
// La capa del Puente: su esquina (adentro del muro) y las cajas de las consolas en pixeles de la capa
// (x, y, ancho, alto de lo que ocupa en el piso), como las dibuja webview/puente/dibujo.ts
const PUENTE_CAPA = { c: 7, r: 2 };
const CONSOLAS = [
  [22, 40],
  [12, 72],
  [22, 104],
  [136, 40],
  [146, 72],
  [136, 104],
].map(([x, y]) => ({ x, y: y - 4, w: 18, h: 17 }));
const CONSOLA_GRANDE = { x: 74, y: 138 - 4, w: 29, h: 16 };
// Frente al elevador: libre y caminable. La pieza (2x3) cuelga del muro de la fila de arriba (MURO_ELEVADOR)
const ELEVADOR = { c: 10, r: 15, w: 2, h: 2 };
const MURO_ELEVADOR = ELEVADOR.r - 1;

const AREAS = {
  mando: { label: 'Mando', color: '#3fd8f0' },
  proyectos: { label: 'Proyectos', color: '#6fa8ff' },
  taller: { label: 'Taller', color: '#ff8a3d' },
  agenda: { label: 'Agenda', color: '#00d2d3' },
};
const AREA_DE = {
  puente: 'mando',
  vestibulo: 'mando',
  proyectos: 'proyectos',
  taller: 'taller',
  agenda: 'agenda',
};

const tiles = Array(COLS * ROWS).fill(VOID);
const tileColors = Array(COLS * ROWS).fill(null);
const areaTiles = Array(COLS * ROWS).fill(null);
const at = (c, r) => r * COLS + c;

for (const [nombre, k] of Object.entries(CUARTOS)) {
  const piso = PISO[nombre];
  for (let r = k.r0; r <= k.r1; r++)
    for (let c = k.c0; c <= k.c1; c++) {
      const i = at(c, r);
      if (r === k.r0 || r === k.r1 || c === k.c0 || c === k.c1) {
        if (tiles[i] === VOID || tiles[i] === WALL) {
          tiles[i] = WALL;
          tileColors[i] = MURO;
        }
      } else {
        tiles[i] = piso.type;
        tileColors[i] = piso.color;
        areaTiles[i] = AREAS[AREA_DE[nombre]].label;
      }
    }
}
for (const p of PUERTAS) {
  tiles[at(p.c, p.r)] = p.piso.type;
  tileColors[at(p.c, p.r)] = p.piso.color;
  areaTiles[at(p.c, p.r)] = AREAS.mando.label;
}

// Bajo las consolas del Puente: vacío (la capa las dibuja; nadie camina por encima)
for (const k of [...CONSOLAS, CONSOLA_GRANDE])
  for (let r = CUARTOS.puente.r0 + 1; r < CUARTOS.puente.r1; r++)
    for (let c = CUARTOS.puente.c0 + 1; c < CUARTOS.puente.c1; c++) {
      const x = (c - PUENTE_CAPA.c) * 16 + 8;
      const y = (r - PUENTE_CAPA.r) * 16 + 8;
      if (x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h) {
        tiles[at(c, r)] = VOID;
        tileColors[at(c, r)] = null;
        areaTiles[at(c, r)] = null;
      }
    }

for (let r = ELEVADOR.r; r < ELEVADOR.r + ELEVADOR.h; r++)
  for (let c = ELEVADOR.c; c < ELEVADOR.c + ELEVADOR.w; c++)
    if (tiles[at(c, r)] === VOID || tiles[at(c, r)] === WALL)
      throw new Error(`el lugar del elevador no es piso: ${c},${r}`);
for (let c = ELEVADOR.c; c < ELEVADOR.c + ELEVADOR.w; c++)
  if (tiles[at(c, MURO_ELEVADOR)] !== WALL)
    throw new Error(`el elevador no cuelga de un muro: ${c},${MURO_ELEVADOR}`);

const furniture = [
  // La marca del Puente (su capa empieza ahí) y el guía, al centro
  ['mando-puente', 'MANDO_BRIDGE', PUENTE_CAPA.c, PUENTE_CAPA.r],
  ['mando-guia', 'MANDO_GUIDE', 11, 4],
  ['mando-ventana-1', 'MANDO_SPACE_WINDOW', 8, 0],
  ['mando-tablero', 'MANDO_UPCOMING_BOARD', 11, 0],
  ['mando-ventana-2', 'MANDO_SPACE_WINDOW', 15, 0],
  // Proyectos
  ['mando-kanban', 'PROYECTOS_KANBAN', 1, 0],
  ['mando-archivero', 'PROYECTOS_FILE_CABINET', 1, 2],
  ['mando-archivero-2', 'MANDO_FILE_CABINET', 4, 2],
  ['mando-mesa-planos', 'MANDO_PLAN_TABLE', 2, 5],
  ['mando-planta-3', 'PLANT', 1, 9],
  // Taller
  ['mando-banco', 'MANDO_WORKBENCH', 19, 1],
  ['mando-estante', 'MANDO_SHELF', 22, 1],
  ['mando-taller-banco', 'LAB_STOOL', 20, 4],
  ['mando-taller-gato', 'FLOOR_JACK', 21, 4],
  ['mando-taller-impresora', 'CEREBRO_PRINTER', 19, 6],
  ['mando-taller-rack', 'FREELANCE_RACK', 22, 7],
  // Agenda (los uid de siempre: un plano guardado los reconoce)
  ['agenda-mapa', 'AGENDA_WEEK_MAP', 6, 16],
  ['agenda-reloj', 'MANDO_CLOCK', 10, 17],
  ['agenda-tareas', 'AGENDA_TASKS', 16, 16],
  ['agenda-consola', 'AGENDA_CONSOLE', 7, 19],
  ['agenda-reproductor', 'JUKEBOX_CLASSIC', 17, 19],
  // El elevador del edificio, en el vestíbulo (office/elevator)
  ['mando-elevador', 'ELEVATOR', ELEVADOR.c, MURO_ELEVADOR - 2],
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
};
const out = process.argv[2] ?? path.join(__dirname, '..', 'planos', 'piso.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(layout, null, 2) + '\n');
console.log('listo:', out, `${COLS}x${ROWS}`, furniture.length, 'muebles');
