// Quita el estante de la Colección (uid 'coleccion-estante') de la Planta baja, ahora que vive en el cuarto de
// videojuegos del piso Personal, y pone en su lugar una planta grande que ya existe en la oficina (LARGE_PLANT, 2x3,
// las dos filas de arriba son fondo), pisando las mismas losetas de suelo. Idempotente.
// Uso:
//   node features/salaxbox/arte/mudar-estante.cjs [plano.json] [--real]
//   Sin plano.json usa <HOME>/.pixel-agents/layout.json (HOME o USERPROFILE del proceso).
//   Se niega a escribir en la carpeta .pixel-agents real del usuario a menos que se pase --real.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { blockedTiles, loadFootprints } = require('../../coleccion/arte/poner.cjs');

const SHELF_UID = 'coleccion-estante';
const SHELF_TYPE = 'COLECCION_SHELF';
const FILL = { uid: 'becarios-planta-grande', type: 'LARGE_PLANT' };
const WALL = 0;
const VOID = 255;

function isInside(file, dir) {
  const rel = path.relative(path.resolve(dir), path.resolve(file));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/** Walkable regions (4-neighbour) with `blocked` taken. */
function regions(layout, blocked) {
  const ok = (c, r) =>
    c >= 0 &&
    r >= 0 &&
    c < layout.cols &&
    r < layout.rows &&
    ![WALL, VOID].includes(layout.tiles[r * layout.cols + c]) &&
    !blocked.has(`${c},${r}`);
  const seen = new Set();
  let n = 0;
  for (let r = 0; r < layout.rows; r++)
    for (let c = 0; c < layout.cols; c++) {
      if (seen.has(`${c},${r}`) || !ok(c, r)) continue;
      n++;
      const q = [[c, r]];
      seen.add(`${c},${r}`);
      while (q.length) {
        const [x, y] = q.pop();
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const k = `${x + dx},${y + dy}`;
          if (!seen.has(k) && ok(x + dx, y + dy)) {
            seen.add(k);
            q.push([x + dx, y + dy]);
          }
        }
      }
    }
  return n;
}

function main() {
  const args = process.argv.slice(2);
  const real = args.includes('--real');
  const fileArg = args.find((a) => !a.startsWith('--'));
  const home = process.env.HOME || process.env.USERPROFILE || os.homedir();
  const file = path.resolve(fileArg || path.join(home, '.pixel-agents', 'layout.json'));
  const realHome = os.userInfo().homedir;
  if (isInside(file, path.join(realHome, '.pixel-agents')) && !real) {
    console.error(`No toco la oficina real (${file}) sin --real.`);
    process.exit(2);
  }
  const layout = JSON.parse(fs.readFileSync(file, 'utf8'));
  const shelf = layout.furniture.find((f) => f.uid === SHELF_UID && f.type === SHELF_TYPE);
  if (!shelf) {
    console.log(`no hay estante que quitar: ${file}`);
    return;
  }
  const footprints = loadFootprints();
  const before = regions(layout, blockedTiles(layout, footprints));
  layout.furniture = layout.furniture.filter((f) => f !== shelf);
  // The plant stands on the shelf's floor row (shelf row + 1), its two background rows above it.
  const plant = { ...FILL, col: shelf.col, row: shelf.row - 1 };
  const fp = footprints.get(FILL.type);
  const overlaps = layout.furniture.find((f) => {
    const o = footprints.get(f.type) || { footprintW: 1, footprintH: 1, wall: false };
    if (o.wall) return false;
    return (
      plant.col < f.col + o.footprintW &&
      plant.col + fp.footprintW > f.col &&
      plant.row < f.row + o.footprintH &&
      plant.row + fp.footprintH > f.row
    );
  });
  const top = [plant.row, plant.row + 1].flatMap((r) =>
    [0, 1].map((dc) => layout.tiles[r * layout.cols + plant.col + dc]),
  );
  let filled = null;
  if (!overlaps && !top.includes(VOID) && !layout.furniture.some((f) => f.uid === FILL.uid)) {
    layout.furniture.push(plant);
    if (regions(layout, blockedTiles(layout, footprints)) === before) filled = plant;
    else layout.furniture.pop();
  }
  fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
  console.log(
    `listo: ${file} — estante quitado de ${shelf.col},${shelf.row}; ` +
      (filled
        ? `planta grande en ${filled.col},${filled.row}`
        : `sin relleno (${overlaps ? `choca con ${overlaps.uid}` : 'no cabe sin cortar el paso'})`),
  );
}

main();
