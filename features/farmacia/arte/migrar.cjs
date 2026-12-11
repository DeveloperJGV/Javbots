// Pone la farmacia (features/farmacia) en un piso 1 «Personal» ya guardado: la celda de arriba a la izquierda, que
// quedó vacía cuando la agenda se fue al HQ (o con el piso de la farmacia y sin muebles, si después de esta rama se
// corrió features/mando/arte/agenda-migrar.cjs, que copia las casillas del rincón del plano por defecto). Copia del plano por defecto (features/agenda/planos/piso.json) el piso, las
// paredes, el área, las puertas (a Freelance y al Directorio, con su tapete) y los muebles «farmacia-*». Solo pinta
// casillas vacías y las de las dos puertas; no mueve ni quita nada que ya esté.
// Idempotente: si el plano ya tiene la farmacia, no lo toca. Si la celda no está vacía (alguien ya puso algo ahí), no
// lo toca. Deja copia del original (.antes-farmacia, sin pisar una que ya exista). No se corre solo.
// Uso: node features/farmacia/arte/migrar.cjs <layout~agenda.json> [<otro.json> ...]
'use strict';
const fs = require('fs');
const path = require('path');

const VOID = 255;
const DEFECTO = path.join(__dirname, '..', '..', 'agenda', 'planos', 'piso.json');
// The cell: cols 0-18 (18 is the wall shared with Freelance), rows 0-11 (11 is the wall shared with the Directorio)
const C1 = 18;
const R1 = 11;
/** The doors the pharmacy opens: to Freelance (right wall) and down to the Directorio. */
const PUERTAS = [
  [18, 6],
  [18, 7],
  [10, 11],
];
const esFarmacia = (f) => /^FARMACIA_/.test(String(f.type).split(':')[0]);

function migrar(layout, defecto) {
  if (layout.furniture.some(esFarmacia)) return { cambio: false, motivo: 'ya tiene la farmacia' };
  if (layout.cols !== defecto.cols || layout.rows !== defecto.rows)
    return {
      cambio: false,
      motivo: `mide ${layout.cols}x${layout.rows}, no ${defecto.cols}x${defecto.rows}`,
    };
  // Only the Personal floor: it has Freelance and the Directorio
  const areas = new Set((layout.areas ?? []).map((a) => a.label));
  if (
    !areas.has('Directorio') &&
    !layout.furniture.some((f) => /^DIRECTORIO_/.test(String(f.type)))
  )
    return { cambio: false, motivo: 'no es el piso Personal' };
  const i = (c, r) => r * layout.cols + c;
  // The room's inside must be empty, or already the pharmacy's floor (agenda-migrar.cjs copies the corner's tiles
  // from the default plan): never paint over something the owner built
  for (let r = 2; r <= 9; r++)
    for (let c = 1; c <= 17; c++) {
      const t = layout.tiles[i(c, r)];
      if (t !== VOID && t !== defecto.tiles[i(c, r)])
        return { cambio: false, motivo: 'la celda de arriba a la izquierda no está vacía' };
    }
  if (layout.furniture.some((f) => f.col <= 17 && f.row <= 9))
    return { cambio: false, motivo: 'ya hay muebles en la celda de arriba a la izquierda' };

  let casillas = 0;
  const copiar = (c, r) => {
    const k = i(c, r);
    layout.tiles[k] = defecto.tiles[k];
    if (Array.isArray(layout.tileColors)) layout.tileColors[k] = defecto.tileColors?.[k] ?? null;
    if (Array.isArray(layout.areaTiles)) layout.areaTiles[k] = defecto.areaTiles?.[k] ?? null;
    if (defecto.carpetTiles?.[k]) {
      if (!Array.isArray(layout.carpetTiles))
        layout.carpetTiles = Array(layout.tiles.length).fill(null);
      layout.carpetTiles[k] = defecto.carpetTiles[k];
    }
    casillas++;
  };
  for (let r = 0; r <= R1; r++)
    for (let c = 0; c <= C1; c++)
      if (
        defecto.tiles[i(c, r)] !== VOID &&
        (layout.tiles[i(c, r)] === VOID || (c <= 17 && r <= 10))
      )
        copiar(c, r);
  for (const [c, r] of PUERTAS) if (defecto.tiles[i(c, r)] !== layout.tiles[i(c, r)]) copiar(c, r);
  if (!Array.isArray(layout.areaTiles)) {
    layout.areaTiles = Array(layout.tiles.length).fill(null);
    for (let r = 0; r <= R1; r++)
      for (let c = 0; c <= C1; c++)
        layout.areaTiles[i(c, r)] = defecto.areaTiles?.[i(c, r)] ?? null;
  }
  const area = (defecto.areas ?? []).find((a) => a.label === 'Farmacia');
  if (area && !areas.has('Farmacia')) layout.areas = [...(layout.areas ?? []), { ...area }];
  const uids = new Set(layout.furniture.map((f) => f.uid));
  const muebles = defecto.furniture.filter(
    (f) => String(f.uid).startsWith('farmacia-') && !uids.has(f.uid),
  );
  layout.furniture.push(...muebles.map((f) => ({ ...f })));
  return { cambio: true, casillas, muebles: muebles.length };
}

if (require.main === module) {
  const defecto = JSON.parse(fs.readFileSync(DEFECTO, 'utf8'));
  for (const file of process.argv.slice(2)) {
    if (!fs.existsSync(file)) {
      console.log('no está:', file);
      continue;
    }
    const layout = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(layout.furniture) || !Array.isArray(layout.tiles) || !layout.cols) {
      console.log('no parece un plano, no se toca:', file);
      continue;
    }
    const r = migrar(layout, defecto);
    if (!r.cambio) {
      console.log(`${r.motivo}, no se toca:`, file);
      continue;
    }
    if (!fs.existsSync(file + '.antes-farmacia')) fs.copyFileSync(file, file + '.antes-farmacia');
    fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
    console.log(
      `listo: ${file} (${r.casillas} casillas, ${r.muebles} muebles; copia en .antes-farmacia)`,
    );
  }
}

module.exports = { migrar };
