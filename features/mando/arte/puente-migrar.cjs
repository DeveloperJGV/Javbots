// Pasa un plano guardado del HQ (layout~mando.json) al Puente de la maqueta (features/mando/planos/piso.json, 25x21).
// Reconoce el plano de antes por su tamaño (37x21: Proyectos | Puente | Taller arriba, Agenda abajo):
// - Proyectos (cols 0-8, filas 0-10) se queda como esté: piso, colores, áreas, tapetes y muebles. Su pared derecha y su
//   puerta son las del plano nuevo (la puerta da al Puente en la fila 4).
// - La Agenda (cols 9-27, desde la fila 10) se recorre 3 columnas a la izquierda, con sus muebles; su puerta queda bajo
//   el paso de abajo del Puente. Si no tenía la Agenda, llegan sus muebles del plano.
// - El Puente y el Taller de antes salen con sus muebles (el taller es ahora el de la maqueta, a la derecha del
//   Puente): se dice cuáles. El Puente nuevo es el del plano.
// Un plano que ya es del Puente de la maqueta no se toca. Deja una copia del original junto al archivo
// (.antes-maqueta) la primera vez. No se corre solo: lo corre quien decida migrar, con la oficina cerrada.
// Uso: node features/mando/arte/puente-migrar.cjs <layout~mando.json> [<otro.json> ...]
'use strict';
const fs = require('fs');
const path = require('path');

const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, 'antes', 'piso-octagono-25x21.json'), 'utf8'));
const CAPAS = ['tiles', 'tileColors', 'areaTiles', 'carpetTiles'];
const RESPALDO = '.antes-maqueta';
const ANTES = { cols: 37, rows: 21 };
/** Proyectos de antes: sin su pared derecha (col 9), que es la del Puente. */
const deProyectos = (c, r) => c <= 8 && r <= 10;
/** La Agenda de antes: el cuarto de abajo del Puente; en el plano nuevo, 3 columnas a la izquierda. */
const deLaAgenda = (c, r) => c >= 9 && c <= 27 && r >= 10;
const CORRE = -3;
const AGENDA_PLAN = PLAN.furniture.filter((f) => f.row >= 10);

function migrar(viejo) {
  const nuevo = JSON.parse(JSON.stringify(PLAN));
  const de = (c, r) => r * ANTES.cols + c;
  const a = (c, r) => r * PLAN.cols + c;
  for (const k of CAPAS) {
    if (!Array.isArray(viejo[k])) continue;
    for (let r = 0; r < ANTES.rows; r++)
      for (let c = 0; c < ANTES.cols; c++) {
        if (deProyectos(c, r)) nuevo[k][a(c, r)] = viejo[k][de(c, r)];
        else if (deLaAgenda(c, r) && r >= 11) nuevo[k][a(c + CORRE, r)] = viejo[k][de(c, r)];
      }
  }
  const muebles = viejo.furniture ?? [];
  const quedan = [];
  const salen = [];
  for (const f of muebles) {
    if (deProyectos(f.col, f.row)) quedan.push(f);
    else if (deLaAgenda(f.col, f.row)) quedan.push({ ...f, col: f.col + CORRE });
    else salen.push(f.uid);
  }
  const hay = new Set(quedan.map((f) => f.uid));
  const llegan = PLAN.furniture.filter(
    (f) => !hay.has(f.uid) && (f.row < 10 ? f.col >= 10 : !quedan.some((q) => q.row >= 10)),
  );
  nuevo.furniture = [...llegan.filter((f) => f.row < 10), ...quedan, ...llegan.filter((f) => f.row >= 10)];
  // Las áreas del plano, y las propias que sigan teniendo piso
  const propias = (viejo.areas ?? []).filter(
    (x) => !nuevo.areas.some((y) => y.label === x.label) && nuevo.areaTiles.includes(x.label),
  );
  nuevo.areas = [...nuevo.areas, ...propias];
  for (const k of Object.keys(viejo)) if (!(k in nuevo)) nuevo[k] = viejo[k];
  return {
    layout: nuevo,
    notas: [
      `salieron ${salen.length} muebles${salen.length ? `: ${salen.join(', ')}` : ''}`,
      `llegaron ${llegan.length}: ${llegan.map((f) => f.uid).join(', ')}`,
    ],
  };
}

for (const file of process.argv.slice(2)) {
  if (!fs.existsSync(file)) {
    console.log('no está:', file);
    continue;
  }
  const viejo = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (
    viejo.cols === PLAN.cols &&
    viejo.rows === PLAN.rows &&
    (viejo.furniture ?? []).some((f) => f.type === 'MANDO_BRIDGE')
  ) {
    console.log('ya estaba:', file);
    continue;
  }
  if (viejo.cols !== ANTES.cols || viejo.rows !== ANTES.rows) {
    console.log(`otro tamaño (${viejo.cols}x${viejo.rows}), no se toca:`, file);
    continue;
  }
  const { layout, notas } = migrar(viejo);
  if (!fs.existsSync(file + RESPALDO)) fs.copyFileSync(file, file + RESPALDO);
  fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
  console.log(`listo: ${file} (${notas.join('; ')}; copia en ${RESPALDO})`);
}
