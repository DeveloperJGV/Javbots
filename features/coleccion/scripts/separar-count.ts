// Uso: npx tsx features/coleccion/scripts/separar-count.ts [--probar] [--carpeta <ruta de .pixel-agents>]
// Separa cada `count` de coleccion.json en una entrada por pieza y copia la portada a cada copia.
// Con --probar solo comprueba y cuenta, sin escribir nada. Cierra la oficina antes de correrlo sin --probar.
import * as os from 'os';
import * as path from 'path';

import { separateCounts } from '../server/separarCount.js';

const args = process.argv.slice(2);
const at = args.indexOf('--carpeta');
const pixelDir = at >= 0 ? args[at + 1] : path.join(os.homedir(), '.pixel-agents');
const dryRun = args.includes('--probar');
const date = new Date().toISOString().slice(0, 10);

const r = separateCounts({ pixelDir, date, dryRun });
console.log(dryRun ? '[solo probar: no se escribió nada]' : '[hecho]');
console.log(
  `entradas con count: ${r.split} · entradas nuevas: ${r.added} · portadas copiadas: ${r.copied} · sin portada: ${r.missing}`,
);
if (!dryRun && r.split > 0) console.log(`respaldo: ${r.backup}`);
for (const v of r.verified) console.log(`ok: ${v}`);
