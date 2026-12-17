// Pone la botarga y los dos peluches (features/farmacia/webview/botargaVivo.ts) en un piso 1 «Personal» ya guardado
// que tiene la farmacia: copia del plano por defecto (features/agenda/planos/piso.json) las tres piezas, en el mismo
// lugar. Solo las pone si el plano ya tiene la farmacia, si no están ya (por uid ni por tipo) y si sus losetas son piso
// y no las ocupa otra pieza de la farmacia en el mismo lugar. No mueve ni quita nada.
// Su arte es opcional: sin él, la oficina no las dibuja ni estorban.
// Idempotente. Deja copia del original (.antes-botarga, sin pisar una que ya exista). No se corre solo.
// Uso: node features/farmacia/arte/botarga-migrar.cjs <layout~agenda.json> [<otro.json> ...]
'use strict';
const fs = require('fs');
const path = require('path');

const DEFECTO = path.join(__dirname, '..', '..', 'agenda', 'planos', 'piso.json');
const UIDS = ['farmacia-botarga', 'farmacia-peluche-botarga', 'farmacia-peluche-dueno'];
const tipo = (f) => String(f.type).split(':')[0];

function migrar(layout, defecto) {
  if (!layout.furniture.some((f) => /^FARMACIA_/.test(tipo(f))))
    return { cambio: false, motivo: 'no tiene la farmacia' };
  if (layout.cols !== defecto.cols || layout.rows !== defecto.rows)
    return {
      cambio: false,
      motivo: `mide ${layout.cols}x${layout.rows}, no ${defecto.cols}x${defecto.rows}`,
    };
  const uids = new Set(layout.furniture.map((f) => f.uid));
  const tipos = new Set(layout.furniture.map(tipo));
  const ocupado = new Set(layout.furniture.map((f) => `${f.col},${f.row}`));
  const piso = (c, r) => {
    const t = layout.tiles[r * layout.cols + c];
    return t !== undefined && t !== 0 && t !== 255; // ni pared ni vacío
  };
  const nuevas = defecto.furniture.filter(
    (f) =>
      UIDS.includes(f.uid) &&
      !uids.has(f.uid) &&
      !tipos.has(tipo(f)) &&
      !ocupado.has(`${f.col},${f.row}`) &&
      // la loseta de abajo de cada pieza (la que pisa) tiene que ser piso o el mostrador
      (piso(f.col, f.row + 1) || piso(f.col, f.row + 2)),
  );
  if (nuevas.length === 0) return { cambio: false, motivo: 'ya las tiene (o no caben)' };
  layout.furniture.push(...nuevas.map((f) => ({ ...f })));
  return { cambio: true, muebles: nuevas.length };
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
    if (!fs.existsSync(file + '.antes-botarga')) fs.copyFileSync(file, file + '.antes-botarga');
    fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
    console.log(`listo: ${file} (${r.muebles} muebles; copia en .antes-botarga)`);
  }
}

module.exports = { migrar };
