import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import { skyRowsOf } from '../../../jardin/webview/cielo.js';
import {
  MANDO_CLOCK,
  MANDO_SPACE_WINDOW,
  MANDO_TAB_OF,
  MONITOR_CIELO,
  MONITOR_VIDRIO,
  VENTANA_LETRERO,
} from '../../webview/constants.js';
import { applyMandoFurniture } from '../../webview/mandoFurniture.js';
import { isMandoFurniture, mandoHint } from '../../webview/mandoStore.js';
import { monitorSprite, type Panorama, tramoCamara } from '../../webview/monitorAzotea.js';
import { PROHIBIDO } from '../nadaPersonal.js';

const RAIZ = path.resolve(__dirname, '..', '..');
const PLAN = JSON.parse(fs.readFileSync(path.join(RAIZ, 'planos', 'piso.json'), 'utf8')) as {
  furniture: Array<{ uid: string; type: string; col: number; row: number }>;
};
/** The square bridge: its room (cols 6-18, rows 0-14; the windows and the board hang on its top wall). */
// The elevator hangs on the lobby's wall (row 14): it belongs to the lobby, not to the Bridge
const PUENTE = PLAN.furniture.filter(
  (f) => f.col >= 6 && f.col <= 18 && f.row <= 14 && f.type !== 'ELEVATOR',
);

/** A blank monitor as drawn: frame color everywhere, screen black. */
function ventanaBase(): SpriteData {
  return Array.from({ length: 32 }, (_, y) =>
    Array.from({ length: 32 }, (_, x) => {
      const enVidrio =
        x >= MONITOR_VIDRIO.x &&
        x < MONITOR_VIDRIO.x + MONITOR_VIDRIO.w &&
        y >= MONITOR_VIDRIO.y &&
        y < MONITOR_VIDRIO.y + MONITOR_VIDRIO.h;
      return enVidrio ? '#020309' : '#3b4566';
    }),
  );
}
/** A sky of a single color, the size of the roof's. */
function cieloParejo(r = 20, g = 40, b = 80): Panorama {
  const datos = new Uint8ClampedArray(592 * 64 * 4);
  for (let i = 0; i < datos.length; i += 4) datos.set([r, g, b, 255], i);
  return { datos, ancho: 592 };
}

describe('el Puente: cada mueble hace o dice algo', () => {
  it('en el Puente del plano van la marca de la capa, el guía, las ventanas y el tablero; lo demás es la capa', () => {
    expect(PUENTE.map((f) => f.type).sort()).toEqual([
      'MANDO_BRIDGE',
      'MANDO_GUIDE',
      'MANDO_SPACE_WINDOW',
      'MANDO_SPACE_WINDOW',
      'MANDO_UPCOMING_BOARD',
    ]);
    expect(MANDO_TAB_OF.MANDO_UPCOMING_BOARD).toBe('queViene');
    // Lo que hacía cada pieza de antes lo hace ahora una consola (abre la misma pestaña)
    expect(MANDO_TAB_OF.MANDO_GUIDE).toBe('lista');
    expect(MANDO_TAB_OF.MANDO_CONSOLE_LISTA).toBe('lista');
    expect(MANDO_TAB_OF.MANDO_CONSOLE_QUE_VIENE).toBe('queViene');
    expect(MANDO_TAB_OF.MANDO_CONSOLE_PROYECTOS).toBe('proyectos');
    expect(MANDO_TAB_OF.MANDO_CONSOLE_CONEXIONES).toBe('conexiones');
    expect(MANDO_TAB_OF.MANDO_CONSOLE_TALLER).toBe('taller');
    for (const t of [
      'MANDO_GUIDE',
      MANDO_SPACE_WINDOW,
      'MANDO_CONSOLE_AGENDA',
      'MANDO_MAIN_CONSOLE',
    ])
      expect(isMandoFurniture(t), t).toBe(true);
    // Las capas sin función no se clican
    for (const t of [
      'MANDO_BRIDGE_FLOOR',
      'MANDO_BRIDGE_SPACE',
      'MANDO_BRIDGE_CABLE',
      'MANDO_BRIDGE_DOOR',
    ])
      expect(isMandoFurniture(t), t).toBe(false);
    expect(PUENTE.some((f) => /PALM|PLANT/.test(f.type))).toBe(false);
  });

  it('la ventana dice cómo está el cielo de afuera', () => {
    expect(mandoHint(MANDO_SPACE_WINDOW, 'Mando', 'night')).toBe(VENTANA_LETRERO.night);
    expect(mandoHint(MANDO_SPACE_WINDOW, 'Mando', 'day')).toBe(VENTANA_LETRERO.day);
    expect(mandoHint(MANDO_SPACE_WINDOW, 'Mando')).toBe(VENTANA_LETRERO.day);
  });

  it('el reloj sigue de puntos y la ventana se pinta en vivo', () => {
    const guia: FurnitureInstance = { type: 'MANDO_GUIDE', sprite: [['']], x: 0, y: 0, zY: 1 };
    const reloj: FurnitureInstance = { type: MANDO_CLOCK, sprite: [['']], x: 0, y: 0, zY: 1 };
    const ventana: FurnitureInstance = {
      type: MANDO_SPACE_WINDOW,
      sprite: ventanaBase(),
      x: 192,
      y: 0,
      zY: 32,
    };
    const out = applyMandoFurniture([guia, reloj, ventana], undefined, undefined, undefined, {});
    expect(out.map((f) => f.type)).toEqual([MANDO_CLOCK, MANDO_SPACE_WINDOW]);
    expect(out[0].sprite).not.toBe(reloj.sprite);
    expect(out[1].sprite).toEqual(monitorSprite(ventana.sprite, null, 0, null));
    // Sin el guía (otro piso con ventanas) la ventana se pinta igual
    expect(applyMandoFurniture([ventana], undefined)[0].sprite).not.toBe(ventana.sprite);
  });
});

describe('los monitores de la azotea', () => {
  it('pinta la cámara dentro de la pantalla, sin tocar el marco', () => {
    const base = ventanaBase();
    const s = monitorSprite(base, cieloParejo(), 0, null);
    const { x, y, w, h } = MONITOR_VIDRIO;
    expect(s[0]).toEqual(base[0]);
    expect(s[31]).toEqual(base[31]);
    expect(s[y + 6].slice(x, x + w)).toEqual(Array(w).fill('#142850'));
    // Barrido: una línea sí y otra no va un poco más oscura
    expect(s[y + 7][x]).toBe('#122448');
  });

  it('cada cámara mira otro tramo y lleva su número', () => {
    const cielo = cieloParejo();
    // Una estrella que solo alcanza a ver la primera cámara
    cielo.datos.set([255, 255, 255, 255], (20 * cielo.ancho + 70) * 4);
    const blancos = (cam: number) =>
      tramoCamara(cielo, cam)
        .flat()
        .filter((px) => px[0] === 255).length;
    expect(blancos(0)).toBe(1);
    expect(blancos(1)).toBe(0);
    const base = ventanaBase();
    expect(monitorSprite(base, null, 0, null)).not.toEqual(monitorSprite(base, null, 1, null));
  });

  it('quieto no cambia; en vivo el puntito parpadea', () => {
    const base = ventanaBase();
    const cielo = cieloParejo();
    expect(monitorSprite(base, cielo, 0, null)).toEqual(monitorSprite(base, cielo, 0, null));
    const punto = (seg: number) =>
      monitorSprite(base, cielo, 0, seg)[MONITOR_VIDRIO.y + 2][
        MONITOR_VIDRIO.x + MONITOR_VIDRIO.w - 4
      ];
    expect(punto(0)).not.toBe(punto(1));
  });
});

describe('el cielo de los monitores', () => {
  it('mide lo mismo que el de la azotea, para que sea la misma vista', () => {
    const azotea = JSON.parse(
      fs.readFileSync(path.join(RAIZ, '..', 'jardin', 'planos', 'azotea.json'), 'utf8'),
    ) as { cols: number; rows: number; tiles: number[] };
    const mapa = Array.from({ length: azotea.rows }, (_, r) =>
      azotea.tiles.slice(r * azotea.cols, (r + 1) * azotea.cols),
    );
    expect(MONITOR_CIELO).toEqual({ cols: azotea.cols, rows: skyRowsOf(mapa) });
  });
});

describe('nada personal en el Puente', () => {
  it('ni nombres propios ni aparatos en el plano, el arte ni las ventanas', () => {
    const archivos = [
      'arte/plano.cjs',
      'arte/armar.py',
      'planos/piso.json',
      'arte/puente-migrar.cjs',
      'webview/monitorAzotea.ts',
      'webview/constants.ts',
      'webview/puente/dibujo.ts',
      'webview/puente/datos.ts',
      'webview/puente/capa.ts',
      'README.md',
    ];
    const nombres = /\bPIXEL\b|\bPIX\b/;
    // La lista compartida de «nada personal» (en base64, en ../nadaPersonal.ts)
    for (const f of archivos) {
      const texto = fs.readFileSync(path.join(RAIZ, f), 'utf8');
      const linea = texto.split('\n').find((l) => nombres.test(l) || PROHIBIDO.test(l));
      expect(linea, f).toBeUndefined();
    }
  });
});
