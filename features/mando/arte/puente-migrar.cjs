// Pasa un plano guardado del HQ (layout~mando.json) al Puente nuevo: copia de planos/piso.json solo el cuarto del medio
// (cols 9-27, filas 0-10, y la puerta de abajo en 19,11: piso, muros, colores, áreas, tapetes y muebles). Proyectos, Taller y Agenda quedan como estén.
// Deja una copia del original junto al archivo (.antes-puente). No se corre solo: lo corre quien decida migrar.
// Uso: node features/mando/arte/puente-migrar.cjs <layout~mando.json> [<otro.json> ...]
const fs = require('fs');
const path = require('path');

const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'planos', 'piso.json'), 'utf8'));
const C0 = 9;
const C1 = 27;
const R1 = 10;
const enPuente = (c, r) => c >= C0 && c <= C1 && r <= R1;
const PUERTA = 11 * 37 + 19;

for (const file of process.argv.slice(2)) {
  if (!fs.existsSync(file)) {
    console.log('no está:', file);
    continue;
  }
  const layout = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (layout.cols !== PLAN.cols || layout.rows !== PLAN.rows) {
    console.log(`otro tamaño (${layout.cols}x${layout.rows}), no se toca:`, file);
    continue;
  }
  fs.copyFileSync(file, file + '.antes-puente');
  const casillas = [PUERTA];
  for (let r = 0; r <= R1; r++) for (let c = C0; c <= C1; c++) casillas.push(r * PLAN.cols + c);
  for (const i of casillas) {
    for (const k of ['tiles', 'tileColors', 'areaTiles', 'carpetTiles'])
      if (Array.isArray(PLAN[k])) {
        if (!Array.isArray(layout[k])) layout[k] = new Array(PLAN.cols * PLAN.rows).fill(null);
        layout[k][i] = PLAN[k][i];
      }
  }
  const quitados = layout.furniture.filter((f) => enPuente(f.col, f.row)).map((f) => f.uid);
  layout.furniture = layout.furniture
    .filter((f) => !enPuente(f.col, f.row))
    .concat(PLAN.furniture.filter((f) => enPuente(f.col, f.row)));
  layout.areas = layout.areas ?? [];
  for (const a of PLAN.areas)
    if (!layout.areas.some((b) => b.label === a.label)) layout.areas.push(a);
  fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
  console.log(
    `listo: ${file} (salieron ${quitados.length} muebles del cuarto del medio; copia en .antes-puente)`,
  );
}
