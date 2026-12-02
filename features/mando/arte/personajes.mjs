// Personajes del piso HQ: escribe el PNG del guía para el catálogo y el editor (un cuadro quieto del mismo dibujo que la
// oficina anima en vivo) y, si se pide, una hoja con todos los estados ampliada para revisarlos.
// El dibujo vive en features/mando/webview/personajes/ y su paleta en features/mando/webview/constants.ts.
// Uso: node features/mando/arte/personajes.mjs [hoja.png]
import { build } from 'esbuild';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import * as zlib from 'zlib';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PERSONAJES = path.join(AQUI, '..', 'webview', 'personajes');
const GUIA_PNG = path.join(AQUI, '..', 'assets', 'furniture', 'MANDO_GUIDE', 'MANDO_GUIDE.png');
const FONDO = '#05070f';
const ESCALA = 6;

/* ---------- PNG mínimo (RGBA, sin filtros) ---------- */
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function bloque(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const td = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([largo, td, crc]);
}
function png(px, escala = 1, fondo = '') {
  const h = px.length * escala;
  const w = px[0].length * escala;
  const crudo = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    const fila = px[(y / escala) | 0];
    for (let x = 0; x < w; x++) {
      const col = fila[(x / escala) | 0] || fondo;
      const o = y * (w * 4 + 1) + 1 + x * 4;
      if (!col) continue;
      const n = parseInt(col.slice(1, 7), 16);
      crudo[o] = n >> 16;
      crudo[o + 1] = (n >> 8) & 255;
      crudo[o + 2] = n & 255;
      crudo[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    bloque('IHDR', ihdr),
    bloque('IDAT', zlib.deflateSync(crudo)),
    bloque('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- el dibujo, empaquetado desde el TypeScript de la página ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-personajes-'));
const salida = path.join(tmp, 'personajes.mjs');
await build({
  stdin: {
    contents: ['guia', 'ayudantes', 'lienzo', 'reloj', 'estados']
      .map(
        (m) =>
          `export * from ${JSON.stringify(path.join(PERSONAJES, `${m}.ts`).replace(/\\/g, '/'))};`,
      )
      .join('\n'),
    resolveDir: PERSONAJES,
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: salida,
  logLevel: 'error',
});
const P = await import(pathToFileURL(salida).href);
fs.rmSync(tmp, { recursive: true, force: true });

/** El guía quieto en su pieza de 48 x 64: tubo un poco más bajo que el vivo para que quepa la tapa. */
function guiaQuieto() {
  const c = new P.Lienzo(48, 64);
  P.drawPlatform(c, 24, 58, 0, false);
  P.drawTube(c, 24, 0, 50, { t: 0 });
  return c.sprite();
}

fs.writeFileSync(GUIA_PNG, png(guiaQuieto()));
console.log('listo:', path.relative(process.cwd(), GUIA_PNG));

/* ---------- la hoja de estados ---------- */
if (process.argv[2]) {
  const t = 10;
  const celdas = [];
  const cel = (titulo, w, h, dibuja) => {
    const c = new P.Lienzo(w, h);
    dibuja(c);
    celdas.push({ titulo, px: c.sprite() });
  };
  const guia = (st) => (c) => {
    P.drawPlatform(c, 24, 64, st.t, !!st.open);
    P.drawTube(c, 24, 0, 56, st);
  };
  cel('discreto', 48, 72, guia({ t }));
  cel('abierto', 48, 72, guia({ t, open: true }));
  cel('hablando', 48, 72, guia({ t: 2, talk: true }));
  for (const estado of ['trabajando', 'esperando', 'avisando'])
    cel(`a ${estado}`, 26, 36, (c) => {
      const n = estado === 'esperando' ? 0 : 2;
      P.drawFlotante(c, 13, 33, P.flotantePose(estado, t, n, [true, false]));
    });
  for (const estado of ['trabajando', 'esperando', 'avisando'])
    cel(`b ${estado}`, 44, 24, (c) => {
      P.drawRodante(c, 8, 21, P.rodantePose(estado, t, estado === 'esperando' ? 0 : 2));
      if (estado !== 'esperando') {
        P.drawJavbot(c, 26, 21, t, false, true);
        P.drawJavbot(c, 31, 21, t + 3, false, false);
      }
    });
  cel('javbot', 12, 12, (c) => P.drawJavbot(c, 6, 10, t, false, false));
  cel('javbit', 12, 12, (c) => P.drawJavbot(c, 6, 10, t, false, true));
  celdas.push({ titulo: 'reloj', px: P.relojSprite(new Date()) });

  const M = 6;
  const alto = Math.max(...celdas.map((c) => c.px.length)) + 10;
  const ancho = celdas.reduce((s, c) => s + c.px[0].length + M, M);
  const hoja = Array.from({ length: alto }, () => new Array(ancho).fill(FONDO));
  let x = M;
  for (const { titulo, px } of celdas) {
    const y0 = alto - 8 - px.length;
    px.forEach((fila, y) => fila.forEach((col, i) => col && (hoja[y0 + y][x + i] = col)));
    const rot = new P.Lienzo(px[0].length + M, 6);
    rot.txt(titulo.split(' ')[0].slice(0, 6), 0, 0, '#53648f');
    rot
      .sprite()
      .forEach((fila, y) => fila.forEach((col, i) => col && (hoja[alto - 6 + y][x + i] = col)));
    x += px[0].length + M;
  }
  fs.writeFileSync(process.argv[2], png(hoja, ESCALA));
  console.log('hoja:', process.argv[2]);
}
