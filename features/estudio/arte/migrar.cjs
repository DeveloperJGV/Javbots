// Pasa el Sótano de la planta baja (cols 37-42, filas 18-28) a estudio de video (features/estudio): quita el muñeco
// (ISAAC), el cuadro del niño llorando de su pared (ZONE_SIGN_ERROR) y la utilería de bodega (ALMACEN_*), pone el rótulo, la pantalla de edición, el aro de luz, la
// cámara y el micrófono donde no estorben, pinta el piso de alfombra oscura y llama «Estudio» a su área (sigue siendo
// la zona de errores). Lo que sirve se queda: la bodega, la puerta y cualquier mueble propio.
// Idempotente: si el plano ya tiene el estudio, no lo toca. Deja copia del original (.antes-estudio, sin pisar una que
// ya exista). No se corre solo: lo corre quien decida migrar.
// Uso: node features/estudio/arte/migrar.cjs <layout.json> [<otro.json> ...]
const fs = require('fs');

const C0 = 37;
const C1 = 42;
const R0 = 18;
const R1 = 28;
const enCuarto = (c, r) => c >= C0 && c <= C1 && r >= R0 && r <= R1;
/** The room plus its back wall (rows 16-17), where the old crying-child picture hangs. */
const enCuartoOPared = (c, r) => c >= C0 && c <= C1 && r >= R0 - 2 && r <= R1;
/** The studio's floor: a dark, slightly blue carpet. */
const PISO = { h: 225, s: 25, b: -45, c: -30 };
const VIEJO = 'Sótano';
const NUEVO = 'Estudio';
// What leaves: the old doll, the crying-child picture on the wall (it was the error zone's sign) and the storage props
const SALE = (f) => f.type === 'ISAAC' || f.type === 'ZONE_SIGN_ERROR' || /^ALMACEN_/.test(f.type);
// The studio, out of the corridor (cols 39-40) and clear of the storage shelf (41-42, 22-23) and of 37, 22-23
const ESTUDIO = [
  { uid: 'estudio-rotulo', type: 'ESTUDIO_ROTULO', col: 37, row: 18, w: 2, h: 2 },
  { uid: 'estudio-edicion', type: 'ESTUDIO_EDICION', col: 41, row: 18, w: 2, h: 2 },
  { uid: 'estudio-luz', type: 'ESTUDIO_LUZ_APAGADA', col: 37, row: 25, w: 1, h: 2 },
  { uid: 'estudio-camara', type: 'ESTUDIO_CAMARA', col: 38, row: 26, w: 1, h: 2 },
  { uid: 'estudio-micro', type: 'ESTUDIO_MICRO', col: 42, row: 26, w: 1, h: 2 },
];
// The footprints of what may stay in the room (to avoid stacking a piece on top of it)
const HUELLAS = { STORAGE_SHELF: [2, 2], CONNECTIONS_RACK: [1, 2], BASEMENT_DOOR: [2, 2] };

function migrar(layout) {
  if (layout.furniture.some((f) => /^ESTUDIO_/.test(String(f.type).split(':')[0])))
    return { cambio: false, motivo: 'ya tiene el estudio' };
  // Only the ground floor that still has the basement (its area or the doll): any other plan is left alone
  const esSotano =
    (layout.areas ?? []).some((a) => a.label === VIEJO) ||
    layout.furniture.some((f) => f.type === 'ISAAC' && enCuarto(f.col, f.row));
  if (!esSotano) return { cambio: false, motivo: 'no tiene el Sótano' };
  const piso = (c, r) => {
    const t = layout.tiles?.[r * layout.cols + c];
    return typeof t === 'number' && t > 0 && t !== 255;
  };
  const sale = layout.furniture.filter((f) => enCuartoOPared(f.col, f.row) && SALE(f));
  layout.furniture = layout.furniture.filter((f) => !(enCuartoOPared(f.col, f.row) && SALE(f)));
  const ocupado = new Set();
  for (const f of layout.furniture) {
    if (!enCuarto(f.col, f.row)) continue;
    const [w, h] = HUELLAS[String(f.type).split(':')[0]] ?? [1, 1];
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) ocupado.add(`${f.col + dx},${f.row + dy}`);
  }
  const puestos = [];
  const fuera = [];
  for (const p of ESTUDIO) {
    const casillas = [];
    for (let dy = 0; dy < p.h; dy++)
      for (let dx = 0; dx < p.w; dx++) casillas.push([p.col + dx, p.row + dy]);
    if (casillas.every(([c, r]) => piso(c, r) && !ocupado.has(`${c},${r}`))) {
      casillas.forEach(([c, r]) => ocupado.add(`${c},${r}`));
      layout.furniture.push({ uid: p.uid, type: p.type, col: p.col, row: p.row });
      puestos.push(p.type);
    } else fuera.push(p.type);
  }
  if (Array.isArray(layout.tileColors))
    for (let r = R0; r <= R1; r++)
      for (let c = C0; c <= C1; c++)
        if (piso(c, r)) layout.tileColors[r * layout.cols + c] = { ...PISO };
  for (const a of layout.areas ?? []) if (a.label === VIEJO) a.label = NUEVO;
  return { cambio: true, sale: sale.map((f) => f.type), puestos, fuera };
}

if (require.main === module) {
  for (const file of process.argv.slice(2)) {
    if (!fs.existsSync(file)) {
      console.log('no está:', file);
      continue;
    }
    const layout = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(layout.furniture) || !layout.cols) {
      console.log('no parece un plano, no se toca:', file);
      continue;
    }
    const r = migrar(layout);
    if (!r.cambio) {
      console.log(`${r.motivo}, no se toca:`, file);
      continue;
    }
    if (!fs.existsSync(file + '.antes-estudio')) fs.copyFileSync(file, file + '.antes-estudio');
    fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
    console.log(
      `listo: ${file} (salieron ${r.sale.length}: ${r.sale.join(', ') || 'nada'}; puse ${r.puestos.length}` +
        (r.fuera.length ? `; no cupieron: ${r.fuera.join(', ')}` : '') +
        '; copia en .antes-estudio)',
    );
  }
}

module.exports = { migrar, ESTUDIO };
