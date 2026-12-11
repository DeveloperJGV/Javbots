import * as fs from 'fs';
import { describe, expect, it } from 'vitest';
import * as vm from 'vm';

import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { PUENTE, PUENTE_MAQUETA, ROCA } from '../../webview/constants.js';
import { Lienzo } from '../../webview/personajes/lienzo.js';
import {
  acomodaEstante,
  CONS,
  drawBanco,
  drawConsole,
  drawConsoleScreen,
  drawDevice,
  drawEstante,
  drawEstrellas,
  drawLuzBanco,
  drawMain,
  drawMainScreen,
  drawVentana,
  drawWallScreen,
  drawWallScreenRows,
  fondoPuente,
  HH,
  HW,
  MAIN,
  PASOS_MAQUETA,
  PLACA_MAQUETA,
  renglonesMaqueta,
  VENTANAS,
  WS,
} from '../../webview/puente/dibujo.js';

/**
 * El Puente contra la maqueta, pixel por pixel. La maqueta no vive en el repo: con MAQUETA_PUENTE (la ruta de su HTML)
 * esta prueba corre sus mismas funciones de dibujo en un lienzo de mentira y compara cuadro por cuadro. Sin ella,
 * se compara contra las huellas que dejó esa comparación (HUELLAS, abajo).
 */

function huella(s: SpriteData): string {
  let h = 0x811c9dc5;
  for (const row of s)
    for (const px of row) {
      for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px.charCodeAt(i), 0x01000193);
      h = Math.imul(h ^ 124, 0x01000193);
    }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Lo fijo del Puente con sus muebles en la maqueta (su buildStatic), con los aparatos que se le den. */
function estatico(dev: readonly { tipo: string }[] | null, devMaqueta?: unknown[]): SpriteData {
  const c = fondoPuente(PASOS_MAQUETA, 'espacio');
  for (const wx of VENTANAS) drawVentana(c, wx, 'espacio');
  drawWallScreen(c, WS[0], WS[1], WS[2]);
  for (const k of CONS) drawConsole(c, k.x, k.y);
  drawMain(c, MAIN.x, MAIN.y);
  drawEstante(c);
  if (devMaqueta)
    for (const d of devMaqueta as {
      x: number;
      y: number;
      w: number;
      h: number;
      b: string;
      sc: string;
      pi?: number;
      cam?: number;
      round?: number;
    }[])
      drawDevice(c, {
        ...d,
        ...(d.pi ? { forma: 'pi' } : d.cam ? { forma: 'cam' } : d.round ? { forma: 'round' } : {}),
      });
  else if (dev) for (const d of acomodaEstante(dev)) drawDevice(c, d);
  drawBanco(c, PLACA_MAQUETA);
  return c.sprite();
}

/** Lo que cambia en un cuadro (la maqueta en modo «trabajando», sin robots): encima de lo fijo. */
function cuadro(
  base: SpriteData,
  t: number,
  open: boolean,
  lit: number,
  night: boolean,
): SpriteData {
  const c = new Lienzo(HW, HH);
  base.forEach((row, y) => row.forEach((col, x) => col && c.p(x, y, col)));
  drawEstrellas(c, t, 'espacio');
  drawWallScreenRows(c, WS[0], WS[1], WS[2], t, renglonesMaqueta(open));
  CONS.forEach((k, i) => drawConsoleScreen(c, k.x, k.y, t, i, lit === i, night));
  drawMainScreen(c, MAIN.x, MAIN.y, t, 3, false, open ? '4:59' : null);
  drawLuzBanco(c, t);
  return c.sprite();
}

const CUADROS: readonly [number, boolean, number, boolean][] = [
  [0, false, -1, false],
  [7, false, 2, false],
  [33, true, -1, true],
  [96, false, 4, true],
  [161, true, 0, false],
];

/** Las huellas que dio la comparación con la maqueta (2 de diciembre de 2026). */
const HUELLAS = {
  estatico: '3cc251f1',
  cuadros: ['2c8c9721', 'eaf2dca1', '354d4365', '83788735', 'ba1118d5'],
};

/** Corre las funciones de la maqueta en un lienzo de mentira. */
function maqueta(file: string) {
  const html = fs.readFileSync(file, 'utf8');
  const js = html.slice(html.indexOf('const HW=192'), html.indexOf('/* rutas:'));
  const pide = (w: number, h: number) => {
    const px: string[][] = Array.from({ length: h }, () => new Array<string>(w).fill(''));
    const ctx = {
      fillStyle: '',
      fillRect(x: number, y: number, ww: number, hh: number) {
        for (let yy = y; yy < y + hh; yy++)
          for (let xx = x; xx < x + ww; xx++)
            if (xx >= 0 && yy >= 0 && xx < w && yy < h) px[yy][xx] = this.fillStyle;
      },
      drawImage(src: { px: string[][] }) {
        src.px.forEach((row, y) => row.forEach((col, x) => col && (px[y][x] = col)));
      },
    };
    return { ctx, px };
  };
  const sandbox: Record<string, unknown> = {
    document: {
      createElement: () => {
        const cv = {
          width: 0,
          height: 0,
          px: [] as string[][],
          getContext() {
            const l = pide(cv.width, cv.height);
            cv.px = l.px;
            return l.ctx;
          },
        };
        return cv;
      },
    },
    lockLeft: () => '4:59',
    Lock: { open: false },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    js +
      ';this.buildStatic=buildStatic;this.R=R;this.P=P;this.PAL=PAL;this.CONS=CONS;this.MAIN=MAIN;this.WS=WS;' +
      'this.drawConsoleScreen=drawConsoleScreen;this.drawWallScreenRows=drawWallScreenRows;this.DEV=DEV;' +
      'this.drawMainScreen=drawMainScreen;this.TUBE=TUBE;',
    sandbox,
  );
  const S = sandbox as {
    buildStatic: () => { px: string[][] };
    PAL: unknown;
    TUBE: { light: string };
    CONS: { x: number; y: number }[];
    MAIN: { x: number; y: number };
    WS: number[];
    DEV: unknown[];
    drawConsoleScreen: (...a: unknown[]) => void;
    drawWallScreenRows: (...a: unknown[]) => void;
    drawMainScreen: (...a: unknown[]) => void;
    P: (...a: unknown[]) => void;
  };
  const bg = S.buildStatic().px;
  const frame = (t: number, open: boolean, lit: number, night: boolean): string[][] => {
    const { ctx, px } = pide(HW, HH);
    ctx.drawImage({ px: bg });
    const stars: number[][] = [];
    for (let i = 0; i < 16; i++)
      stars.push([((i * 37) % 17) + 1 + (i % 2 ? 106 : 26), 9 + ((i * 13) % 8), i]);
    for (const s of stars)
      if (((t >> 2) + s[2]) % 5)
        S.P(ctx, s[0], s[1], ((t >> 3) + s[2]) % 3 ? '#53648f' : '#ffffff');
    S.drawWallScreenRows(ctx, S.WS[0], S.WS[1], S.WS[2], S.PAL, t, open);
    S.CONS.forEach((k, i) => S.drawConsoleScreen(ctx, k.x, k.y, S.PAL, t, i, lit === i, night));
    (sandbox.Lock as { open: boolean }).open = open;
    S.drawMainScreen(ctx, S.MAIN.x, S.MAIN.y, S.PAL, t, 3, 'trabajando', open);
    if ((t >> 4) % 6) for (let i = 0; i < 4; i++) S.P(ctx, 172 + i * 2, 81 + (i & 1), S.TUBE.light);
    return px;
  };
  return { bg, frame, dev: S.DEV };
}

const RUTA = process.env.MAQUETA_PUENTE;

describe('el Puente, pixel por pixel', () => {
  it.skipIf(!RUTA || !fs.existsSync(RUTA))('es igual a la maqueta (con MAQUETA_PUENTE)', () => {
    const mq = maqueta(RUTA as string);
    const mio = estatico(null, mq.dev);
    let distintos = 0;
    for (let y = 0; y < HH; y++)
      for (let x = 0; x < HW; x++)
        if (mq.bg[y][x].toLowerCase() !== mio[y][x].toLowerCase()) distintos++;
    expect(distintos).toBe(0);
    for (const [t, open, lit, night] of CUADROS) {
      const a = mq.frame(t, open, lit, night);
      const b = cuadro(mio, t, open, lit, night);
      let d = 0;
      for (let y = 0; y < HH; y++)
        for (let x = 0; x < HW; x++) if (a[y][x].toLowerCase() !== b[y][x].toLowerCase()) d++;
      expect(d, `cuadro ${t}`).toBe(0);
    }
    // Lo que se guarda en el repo para cuando la maqueta no está
    console.log(
      'HUELLAS',
      JSON.stringify({
        estatico: huella(estatico([])),
        cuadros: CUADROS.map(([t, o, l, n]) => huella(cuadro(estatico([]), t, o, l, n))),
      }),
    );
  });

  it('sigue igual a lo que se comparó con la maqueta (huellas)', () => {
    expect(huella(estatico([]))).toBe(HUELLAS.estatico);
    expect(CUADROS.map(([t, o, l, n]) => huella(cuadro(estatico([]), t, o, l, n)))).toEqual(
      HUELLAS.cuadros,
    );
  });

  it('en el sótano, afuera es roca: ni una estrella fuera del octágono ni tras las ventanas', () => {
    const c = fondoPuente(PASOS_MAQUETA);
    for (const wx of VENTANAS) drawVentana(c, wx);
    for (let t = 0; t < 32; t++) drawEstrellas(c, t);
    const s = c.sprite();
    const estrella = new Set([PUENTE.star, PUENTE_MAQUETA.starHi]);
    let vistas = 0;
    for (const row of s) for (const px of row) if (estrella.has(px.toLowerCase())) vistas++;
    expect(vistas).toBe(0);
    expect(s.flat().filter((px) => px.toLowerCase() === ROCA.capas[0]).length).toBeGreaterThan(500);
  });
});
