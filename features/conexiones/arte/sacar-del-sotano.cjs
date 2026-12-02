// Saca el tablero de conexiones (CONNECTIONS_RACK, uid sotano-conexiones) del Sótano: ahora vive en el HQ, junto a su
// consola (features/mando/arte/plano.cjs). No toca nada más del plano.
// Uso: node features/conexiones/arte/sacar-del-sotano.cjs <layout.json> [<otro.json> ...]   (si no está, no hace nada)
const fs = require('fs');

for (const file of process.argv.slice(2)) {
  const layout = JSON.parse(fs.readFileSync(file, 'utf8'));
  const antes = layout.furniture.length;
  layout.furniture = layout.furniture.filter((f) => f.uid !== 'sotano-conexiones');
  if (layout.furniture.length === antes) {
    console.log('no estaba:', file);
    continue;
  }
  fs.writeFileSync(file, JSON.stringify(layout, null, 2) + '\n');
  console.log('listo:', file);
}
