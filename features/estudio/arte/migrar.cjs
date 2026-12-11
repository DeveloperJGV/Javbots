// Pasa el Sótano de la planta baja (cols 37-42, filas 18-28) a estudio de video (features/estudio): quita el cuadro
// del niño llorando de su pared (ZONE_SIGN_ERROR) y la utilería de bodega (ALMACEN_*), pone el rótulo, la pantalla de
// edición, el aro de luz, la cámara y el micrófono donde no estorben, pinta el piso de alfombra oscura y llama
// «Estudio» a su área (sigue siendo la zona de errores). Lo que sirve se queda: el muñeco (ISAAC), la bodega, la
// puerta y cualquier mueble propio. Si al plano le falta el muñeco, lo pone en su casilla cuando está libre.
// Idempotente: en un plano que ya tiene el estudio solo puede regresar el muñeco. Antes de escribir deja copia
// (.antes-estudio al migrar, .antes-muneco si solo regresa el muñeco; nunca pisa una que ya exista). No se corre solo:
// lo corre quien decida migrar.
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
// What leaves: the crying-child picture on the wall (it was the error zone's sign) and the storage props
const SALE = (f) => f.type === 'ZONE_SIGN_ERROR' || /^ALMACEN_/.test(f.type);
// The doll and its place in the room
const MUNECO = { uid: 'sotano-muneco', type: 'ISAAC', col: 39, row: 23 };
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

const tipo = (f) => String(f.type).split(':')[0];

const esPiso = (layout, c, r) => {
  const t = layout.tiles?.[r * layout.cols + c];
  return typeof t === 'number' && t > 0 && t !== 255;
};

/** The tiles of the room covered by what is in it. */
function ocupadas(layout) {
  const ocupado = new Set();
  for (const f of layout.furniture) {
    if (!enCuarto(f.col, f.row)) continue;
    const pieza = ESTUDIO.find((p) => p.type === tipo(f));
    const [w, h] = pieza ? [pieza.w, pieza.h] : (HUELLAS[tipo(f)] ?? [1, 1]);
    for (let dy = 0; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) ocupado.add(`${f.col + dx},${f.row + dy}`);
  }
  return ocupado;
}

/** Puts the doll back in its place, unless the plan already has one (anywhere) or the tile is taken. */
function regresarMuneco(layout) {
  const { col, row } = MUNECO;
  if (layout.furniture.some((f) => tipo(f) === MUNECO.type)) return false;
  if (!esPiso(layout, col, row) || ocupadas(layout).has(`${col},${row}`)) return false;
  layout.furniture.push({ ...MUNECO });
  return true;
}

function migrar(layout) {
  if (layout.furniture.some((f) => /^ESTUDIO_/.test(tipo(f)))) {
    if (regresarMuneco(layout)) return { cambio: true, soloMuneco: true };
    return { cambio: false, motivo: 'ya tiene el estudio' };
  }
  // Only the ground floor that still has the basement (its area or the doll): any other plan is left alone
  const esSotano =
    (layout.areas ?? []).some((a) => a.label === VIEJO) ||
    layout.furniture.some((f) => f.type === 'ISAAC' && enCuarto(f.col, f.row));
  if (!esSotano) return { cambio: false, motivo: 'no tiene el Sótano' };
  const piso = (c, r) => esPiso(layout, c, r);
  const sale = layout.furniture.filter((f) => enCuartoOPared(f.col, f.row) && SALE(f));
  layout.furniture = layout.furniture.filter((f) => !(enCuartoOPared(f.col, f.row) && SALE(f)));
  const muneco = regresarMuneco(layout);
  const ocupado = ocupadas(layout);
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
  return { cambio: true, sale: sale.map((f) => f.type), puestos, fuera, muneco };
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
    const copia = r.soloMuneco ? '.antes-muneco' : '.antes-estudio';
    if (!fs.existsSync(file + copia)) fs.copyFileSync(file, file + copia);
    fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
    console.log(
      r.soloMuneco
        ? `listo: ${file} (regresó el muñeco; copia en ${copia})`
        : `listo: ${file} (salieron ${r.sale.length}: ${r.sale.join(', ') || 'nada'}; puse ${r.puestos.length}` +
            (r.muneco ? '; regresó el muñeco' : '') +
            (r.fuera.length ? `; no cupieron: ${r.fuera.join(', ')}` : '') +
            `; copia en ${copia})`,
    );
  }
}

module.exports = { migrar, ESTUDIO };
