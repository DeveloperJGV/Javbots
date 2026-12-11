// Muda la Agenda en planos guardados: la saca del piso Personal (layout~agenda.json, 55x21) y la pone en el cuarto de
// abajo del HQ (layout~mando.json, del tamaño de features/mando/planos/piso.json; uno
// de antes del Puente de la maqueta se pasa primero con puente-migrar.cjs). Reconoce cada archivo por su tamaño; uno de otro tamaño no se toca.
// - Personal: copia de features/agenda/planos/piso.json solo lo que era del cuarto de la Agenda (cols 0-17, filas 0-10,
//   la puerta de lado en 18,6-7 y la de abajo en 10,11) y quita los muebles anclados ahí (cols 0-17, filas 0-9). Los
//   cuadros del Directorio cuelgan en la fila 10 y se quedan. Lo demás del piso no cambia.
// - HQ: agrega los muebles de la Agenda de features/mando/planos/piso.json (filas 10 en adelante) que no estén ya (por
//   uid) y el tapete de la consola en las casillas que no tengan tapete. Lo demás no cambia.
// Deja una copia del original junto al archivo (.antes-agenda) la primera vez; correrlo otra vez no cambia nada.
// No se corre solo: lo corre quien decida migrar, con la oficina cerrada.
// Uso: node features/mando/arte/agenda-migrar.cjs <layout~agenda.json> <layout~mando.json> [...]
'use strict';
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..', '..');
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const PERSONAL = leer(path.join(RAIZ, 'features', 'agenda', 'planos', 'piso.json'));
const HQ = leer(path.join(RAIZ, 'features', 'mando', 'planos', 'piso.json'));
const CAPAS = ['tiles', 'tileColors', 'areaTiles', 'carpetTiles'];
const RESPALDO = '.antes-agenda';

/** Casillas que eran del cuarto de la Agenda en el piso Personal. */
const delCuarto = (c, r) =>
  (c <= 17 && r <= 10) || (c === 18 && (r === 6 || r === 7)) || (c === 10 && r === 11);
/** Muebles anclados en el cuarto de la Agenda (los del Directorio cuelgan en la fila 10: no entran). Los de la
 *  farmacia, que ahora ocupa ese rincón (features/farmacia/arte/migrar.cjs), se quedan. */
const muebleDelCuarto = (f) =>
  f.col <= 17 && f.row <= 9 && !String(f.uid ?? '').startsWith('farmacia-');
/** Lo del HQ que es de la Agenda: del cuarto de abajo. */
const deLaAgenda = (f) => f.row >= 10;
const AGENDA_HQ = HQ.furniture.filter(deLaAgenda);

function migrarPersonal(layout) {
  const notas = [];
  for (let r = 0; r < PERSONAL.rows; r++)
    for (let c = 0; c < PERSONAL.cols; c++) {
      if (!delCuarto(c, r)) continue;
      const i = r * PERSONAL.cols + c;
      for (const k of CAPAS)
        if (Array.isArray(PERSONAL[k])) {
          if (!Array.isArray(layout[k]))
            layout[k] = new Array(PERSONAL.cols * PERSONAL.rows).fill(null);
          layout[k][i] = PERSONAL[k][i];
        }
    }
  const salen = (layout.furniture ?? []).filter(muebleDelCuarto);
  layout.furniture = (layout.furniture ?? []).filter((f) => !muebleDelCuarto(f));
  if (salen.length)
    notas.push(`salieron ${salen.length} muebles: ${salen.map((f) => f.uid).join(', ')}`);
  layout.areas = (layout.areas ?? []).filter(
    (a) => a.label !== 'Agenda' || (layout.areaTiles ?? []).includes('Agenda'),
  );
  return notas;
}

function migrarHq(layout) {
  const notas = [];
  layout.furniture = layout.furniture ?? [];
  const hay = new Set(layout.furniture.map((f) => f.uid));
  const nuevos = AGENDA_HQ.filter((f) => !hay.has(f.uid));
  layout.furniture.push(...nuevos.map((f) => ({ ...f })));
  if (nuevos.length)
    notas.push(`llegaron ${nuevos.length} muebles: ${nuevos.map((f) => f.uid).join(', ')}`);
  if (!Array.isArray(layout.carpetTiles))
    layout.carpetTiles = new Array(HQ.cols * HQ.rows).fill(null);
  let tapete = 0;
  HQ.carpetTiles.forEach((t, i) => {
    if (t && Math.floor(i / HQ.cols) >= 12 && !layout.carpetTiles[i]) {
      layout.carpetTiles[i] = t;
      tapete++;
    }
  });
  if (tapete) notas.push(`tapete en ${tapete} casillas`);
  return notas;
}

for (const file of process.argv.slice(2)) {
  if (!fs.existsSync(file)) {
    console.log('no está:', file);
    continue;
  }
  const texto = fs.readFileSync(file, 'utf8');
  const layout = JSON.parse(texto);
  const es = (p) => layout.cols === p.cols && layout.rows === p.rows;
  const notas = es(PERSONAL) ? migrarPersonal(layout) : es(HQ) ? migrarHq(layout) : null;
  if (!notas) {
    console.log(`otro tamaño (${layout.cols}x${layout.rows}), no se toca:`, file);
    continue;
  }
  const nuevo = JSON.stringify(layout, null, 2) + '\n';
  if (nuevo === texto || JSON.stringify(JSON.parse(texto)) === JSON.stringify(layout)) {
    console.log('ya estaba:', file);
    continue;
  }
  if (!fs.existsSync(file + RESPALDO)) fs.copyFileSync(file, file + RESPALDO);
  fs.writeFileSync(file, nuevo);
  console.log(`listo: ${file} (${notas.join('; ') || 'casillas al día'}; copia en ${RESPALDO})`);
}
