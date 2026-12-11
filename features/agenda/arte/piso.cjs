// Builds the layout of the Personal floor: its rooms in a grid (a cell may be empty: null). In each grid row the rooms sit side by side, each
// sharing its left wall with the right wall of the one before, with a door (and a doormat) in every shared wall. The
// bottom row starts on the top row's last line (both are the empty band under/over a room), so the bottom rooms' top
// wall is the wall between the two rows; each pair one above the other gets a one-tile door through it.
//   farmacia (features/farmacia/planos/farmacia.json)          | freelance (arte/pixellab/freelance/plano/freelance.json)
//   directorio (features/directorio/planos/directorio.json)   | cerebro (features/cerebro/planos/cerebro.json)
//   and, on the right of freelance, the video game room (features/salaxbox/planos/salaxbox.json), with the date jar
//   room under it (features/frasco/planos/frasco.json, from features/frasco/arte/plano.cjs).
// Doors only join two rooms that exist; an empty cell stays void. The pharmacy took the cell the agenda left (it moved
// to the HQ floor, features/mando): the other rooms keep their place, and saved layouts their coordinates.
// Writes features/agenda/planos/piso.json, the floor's default layout (server/constants.ts AGENDA_FLOOR_LAYOUT_FILE).
//   node features/agenda/arte/piso.cjs
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..', '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const GRID = [
  [
    read('features/farmacia/planos/farmacia.json'), // the pharmacy (features/farmacia/arte/plano.cjs)
    read('arte/pixellab/freelance/plano/freelance.json'),
    read('features/salaxbox/planos/salaxbox.json'),
  ],
  [
    read('features/directorio/planos/directorio.json'),
    read('features/cerebro/planos/cerebro.json'),
    read('features/frasco/planos/frasco.json'),
  ],
];
const OUT = path.join(root, 'features/agenda/planos/piso.json');

const FLOOR = 4; // walkable floor tile, as in the rooms
const DOOR_ROWS = [6, 7]; // rows (in a room) of the door in each shared side wall
// Column (in a room) of the door between the room above and the room below, per grid column: a spot with no wall
// piece in the lower room's wall and nothing in the way on either side.
const DOWN_DOOR_COLS = [10, 8, 8];
const DOORMAT = {
  variant: 0,
  color: { h: 20, s: 25, b: -55, c: 0 },
  accentColor: { h: 35, s: 70, b: 0, c: 0 },
};

const rooms = GRID.flat().filter(Boolean);
if (rooms.some((r) => r.rows !== rooms[0].rows)) throw new Error('Todos los cuartos deben tener las mismas filas');
if (GRID.some((row) => row.length !== GRID[0].length)) throw new Error('Todas las filas deben tener las mismas celdas');
// Width of each grid column: the same for every room in it.
const colWidths = GRID[0].map((_, i) => {
  const widths = new Set(GRID.map((row) => row[i]?.cols).filter((w) => w !== undefined));
  if (widths.size !== 1) throw new Error('Los cuartos de una misma columna deben tener el mismo ancho');
  return [...widths][0];
});

// Column shifts: each room starts on the previous room's last column (their side walls become one wall).
const colShifts = [];
let cols = 0;
for (const width of colWidths) {
  const shift = colShifts.length ? cols - 1 : 0;
  colShifts.push(shift);
  cols = shift + width;
}
// Row shifts: the bottom rooms start on the top rooms' last row (the empty band below them).
const roomRows = rooms[0].rows;
const rowShifts = GRID.map((_, i) => i * (roomRows - 1));
const rows = rowShifts[rowShifts.length - 1] + roomRows;

const tiles = new Array(cols * rows).fill(255);
const tileColors = new Array(cols * rows).fill(null);
const areaTiles = new Array(cols * rows).fill(null);
// Carpets (layoutSerializer: Array<CarpetTile | null>, parallel to tiles); a room without them leaves null.
const carpetTiles = new Array(cols * rows).fill(null);
GRID.forEach((gridRow, gr) =>
  gridRow.forEach((src, gc) => {
    if (!src) return;
    const dx = colShifts[gc];
    const dy = rowShifts[gr];
    for (let r = 0; r < src.rows; r++) {
      for (let c = 0; c < src.cols; c++) {
        const from = r * src.cols + c;
        const to = (r + dy) * cols + c + dx;
        tiles[to] = src.tiles[from]; // a shared wall or band is the same tile in both rooms
        // A tile with no color of its own keeps the one already there (a shared wall the room leaves to its
        // neighbour, like the video game room's left wall, which stays Freelance's)
        tileColors[to] = src.tileColors?.[from] ?? tileColors[to] ?? null;
        areaTiles[to] = src.areaTiles ? (src.areaTiles[from] ?? null) : null;
        carpetTiles[to] = src.carpetTiles ? (src.carpetTiles[from] ?? null) : null;
      }
    }
  }),
);

const at = (r, c) => r * cols + c;
// Side doors: floor tiles in each shared side wall, like the floor of the room on its left, with a doormat.
rowShifts.forEach((dy, gr) => {
  colShifts.forEach((wallCol, gc) => {
    if (gc === 0 || !GRID[gr][gc - 1] || !GRID[gr][gc]) return;
    for (const r of DOOR_ROWS) {
      const i = at(r + dy, wallCol);
      tiles[i] = tiles[i - 1] ?? FLOOR;
      tileColors[i] = tileColors[i - 1];
      carpetTiles[i] = DOORMAT;
    }
  });
});
// Doors down: the band and the wall between a room and the one below it, like the floor above, doormat in the wall.
for (let gr = 1; gr < GRID.length; gr++) {
  const band = rowShifts[gr]; // the empty band (the lower room's row 0)
  const wall = band + 1; // the lower room's top wall
  colShifts.forEach((dx, gc) => {
    if (!GRID[gr - 1][gc] || !GRID[gr][gc]) return;
    const c = dx + DOWN_DOOR_COLS[gc];
    const above = at(band - 1, c);
    for (const r of [band, wall]) {
      tiles[at(r, c)] = tiles[above] ?? FLOOR;
      tileColors[at(r, c)] = tileColors[above];
    }
    carpetTiles[at(wall, c)] = DOORMAT;
  });
}

const furniture = GRID.flatMap((gridRow, gr) =>
  gridRow.flatMap((room, gc) =>
    (room?.furniture ?? []).map((f) => ({ ...f, col: f.col + colShifts[gc], row: f.row + rowShifts[gr] })),
  ),
);
const uids = new Set();
for (const f of furniture) {
  if (uids.has(f.uid)) throw new Error(`uid repetido: ${f.uid}`);
  uids.add(f.uid);
}

const layout = {
  version: rooms[0].version,
  cols,
  rows,
  tiles,
  tileColors,
  furniture,
  areas: rooms.flatMap((room) => room.areas ?? []),
  areaTiles,
  carpetTiles,
};
fs.writeFileSync(OUT, JSON.stringify(layout, null, 2) + '\n');
console.log(`piso.json: ${cols}×${rows}, ${furniture.length} muebles`);
