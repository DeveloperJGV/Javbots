// Pasa un plano guardado del HQ (layout~mando.json) al Puente cuadrado (features/mando/planos/piso.json, 25x24).
// Reconoce el plano de antes por su tamaño:
// - 25x21 (el Puente octágono): el plano nuevo entra completo (cuartos, colores, áreas y los muebles de fábrica en su
//   lugar nuevo). Los muebles que no son de fábrica (sin uid de fábrica) no tienen dónde caer: no se pasan y se dicen,
//   con su casilla de antes, para ponerlos a mano con el editor.
// - 37x21 (el plano de antes del octágono): primero se pasa con puente-migrar.cjs (que deja su copia .antes-maqueta) y
//   luego como el de arriba.
// - 25x24: ya es el Puente cuadrado; no se toca. Otro tamaño tampoco se toca.
// Deja una copia del original junto al archivo (.antes-hq-a) la primera vez. Con --ver solo dice qué haría.
// No se corre solo: lo corre quien decida migrar, con la oficina cerrada. Va antes de cualquier migración del elevador.
// Uso: node features/mando/arte/hq-a-migrar.cjs [--ver] <layout~mando.json> [<otro.json> ...]
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const PLAN = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'planos', 'piso.json'), 'utf8'));
const OCTAGONO = { cols: 25, rows: 21 };
const ANTES = { cols: 37, rows: 21 };
const RESPALDO = '.antes-hq-a';
const DE_FABRICA = new Set(PLAN.furniture.map((f) => f.uid));
const OCT_FABRICA = new Set(
  JSON.parse(
    fs.readFileSync(path.join(__dirname, 'antes', 'piso-octagono-25x21.json'), 'utf8'),
  ).furniture.map((f) => f.uid),
);

const es = (l, t) => l.cols === t.cols && l.rows === t.rows;

/** El plano nuevo a partir de uno del octágono: el de fábrica, y la lista de lo que no se pasa. */
function migrar(layout) {
  const fuera = (layout.furniture ?? []).filter(
    (f) => !DE_FABRICA.has(f.uid) && !OCT_FABRICA.has(f.uid),
  );
  const nuevo = JSON.parse(JSON.stringify(PLAN));
  return { nuevo, fuera };
}

function una(file, soloVer) {
  let layout = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (es(layout, PLAN)) {
    console.log('ya es el Puente cuadrado, no se toca:', file);
    return;
  }
  if (!es(layout, OCTAGONO) && !es(layout, ANTES)) {
    console.log(`otro tamaño (${layout.cols}x${layout.rows}), no se toca:`, file);
    return;
  }
  const respaldo = file + RESPALDO;
  if (soloVer) {
    const { fuera } = migrar(layout);
    console.log(`haría: ${layout.cols}x${layout.rows} -> ${PLAN.cols}x${PLAN.rows}:`, file);
    if (es(layout, ANTES)) console.log('  (primero lo pasaría por puente-migrar.cjs)');
    for (const f of fuera) console.log(`  no se pasa: ${f.type} (${f.uid ?? 'sin uid'}) en ${f.col},${f.row}`);
    return;
  }
  if (!fs.existsSync(respaldo)) fs.copyFileSync(file, respaldo);
  if (es(layout, ANTES)) {
    execFileSync(process.execPath, [path.join(__dirname, 'puente-migrar.cjs'), file], {
      stdio: 'inherit',
    });
    layout = JSON.parse(fs.readFileSync(file, 'utf8'));
  }
  const { nuevo, fuera } = migrar(layout);
  fs.writeFileSync(file, JSON.stringify(nuevo, null, 2) + '\n');
  console.log(`listo: ${PLAN.cols}x${PLAN.rows}, copia en ${path.basename(respaldo)}:`, file);
  for (const f of fuera)
    console.log(`  no se pasó: ${f.type} (${f.uid ?? 'sin uid'}) en ${f.col},${f.row}; ponlo a mano`);
}

const args = process.argv.slice(2);
const soloVer = args.includes('--ver');
const files = args.filter((a) => a !== '--ver');
if (!files.length) {
  console.log('uso: node features/mando/arte/hq-a-migrar.cjs [--ver] <layout~mando.json> [...]');
  process.exit(1);
}
for (const f of files) una(f, soloVer);
