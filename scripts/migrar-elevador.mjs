#!/usr/bin/env node
// Pone el elevador (office/elevator) en los planos guardados de la oficina: recorre los muebles que le estorban
// (la opción A de la propuesta) y agrega la pieza. Antes de escribir guarda una copia `<plano>.antes-elevador`.
//
// Uso:
//   node scripts/migrar-elevador.mjs --ver [carpeta]     solo dice qué haría (no escribe nada)
//   node scripts/migrar-elevador.mjs [carpeta]           lo hace
// La carpeta es la de los planos guardados (por defecto ~/.pixel-agents). Se puede correr las veces que sea: un
// plano que ya tiene elevador no se toca. Si un mueble no está donde se espera, si su lugar nuevo está ocupado o si
// no se llega caminando a la casilla de enfrente del elevador, ese plano no se cambia y el script termina con error.
// Cierra la oficina antes de correrlo: si está abierta, puede volver a guardar el plano de antes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ELEVATOR_PLANS,
  footprintLookup,
  footprintsFromManifests,
  migratePlan,
} from '../webview-ui/src/office/elevator/elevatorPlan.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const soloVer = args.includes('--ver');
const carpeta = args.find((a) => !a.startsWith('--')) ?? path.join(os.homedir(), '.pixel-agents');

/** Todos los manifest.json de muebles del repo (los de la oficina y los de cada feature). */
function manifiestos() {
  const dirs = [path.join(root, 'webview-ui/public/assets/furniture')];
  for (const f of fs.readdirSync(path.join(root, 'features')))
    dirs.push(path.join(root, 'features', f, 'assets/furniture'));
  const out = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    for (const pieza of fs.readdirSync(d)) {
      const m = path.join(d, pieza, 'manifest.json');
      if (fs.existsSync(m)) out.push(JSON.parse(fs.readFileSync(m, 'utf8')));
    }
  }
  return out;
}

const tamano = footprintLookup(footprintsFromManifests(manifiestos()));
let fallas = 0;
console.log(`${soloVer ? 'Solo ver' : 'Migrar'}: ${carpeta}`);
for (const [archivo, plan] of Object.entries(ELEVATOR_PLANS)) {
  const ruta = path.join(carpeta, archivo);
  if (!fs.existsSync(ruta)) {
    console.log(
      `- ${plan.label} (${archivo}): no hay plano guardado, usa el de fábrica (ya trae el elevador)`,
    );
    continue;
  }
  const texto = fs.readFileSync(ruta, 'utf8');
  const r = migratePlan(JSON.parse(texto), plan, tamano);
  console.log(
    `- ${plan.label} (${archivo}): ${r.ok ? (r.layout ? 'listo' : 'sin cambios') : 'NO SE CAMBIA'}`,
  );
  for (const n of r.notes) console.log(`    ${n}`);
  if (!r.ok) {
    fallas++;
    continue;
  }
  if (!r.layout || soloVer) continue;
  let copia = `${ruta}.antes-elevador`;
  if (fs.existsSync(copia)) copia = `${copia}-${Date.now()}`;
  fs.writeFileSync(copia, texto);
  fs.writeFileSync(ruta, JSON.stringify(r.layout, null, 2) + '\n');
  console.log(`    copia de antes: ${copia}`);
}
if (fallas) {
  console.log(`${fallas} plano(s) sin cambiar: revisa los mensajes de arriba.`);
  process.exit(1);
}
