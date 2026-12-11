import * as fs from 'fs';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_CLOCK,
  MANDO_SPACE_WINDOW,
  MANDO_TAB_OF,
  VENTANA_CIELO,
  VENTANA_ESTRELLA,
  VENTANA_LETRERO,
  VENTANA_PASO_SEC,
  VENTANA_VIDRIO,
} from '../../webview/constants.js';
import { applyMandoFurniture } from '../../webview/mandoFurniture.js';
import { isMandoFurniture, mandoHint } from '../../webview/mandoStore.js';
import { ventanaSprite } from '../../webview/ventanaEspacio.js';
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

/** A blank window as drawn: frame color everywhere, glass black. */
function ventanaBase(): SpriteData {
  return Array.from({ length: 32 }, (_, y) =>
    Array.from({ length: 32 }, (_, x) => {
      const enVidrio =
        x >= VENTANA_VIDRIO.x &&
        x < VENTANA_VIDRIO.x + VENTANA_VIDRIO.w &&
        y >= VENTANA_VIDRIO.y &&
        y < VENTANA_VIDRIO.y + VENTANA_VIDRIO.h;
      return enVidrio ? '#020309' : '#3b4566';
    }),
  );
}
const estrellasDe = (s: SpriteData) =>
  s.flatMap((fila, y) =>
    fila.flatMap((c, x) => ((VENTANA_ESTRELLA as readonly string[]).includes(c) ? [[x, y]] : [])),
  );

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
    const out = applyMandoFurniture([guia, reloj, ventana], undefined, undefined, undefined, {
      t: 3,
      cielo: 'night',
    });
    expect(out.map((f) => f.type)).toEqual([MANDO_CLOCK, MANDO_SPACE_WINDOW]);
    expect(out[0].sprite).not.toBe(reloj.sprite);
    expect(out[1].sprite).toEqual(ventanaSprite(ventana.sprite, 3, 'night', 12));
    // Sin el guía (otro piso con ventanas) la ventana se pinta igual
    expect(applyMandoFurniture([ventana], undefined)[0].sprite).not.toBe(ventana.sprite);
  });
});

describe('ventanas al espacio', () => {
  it('pinta el cielo según el día y la noche, sin tocar el marco', () => {
    const base = ventanaBase();
    for (const cielo of ['day', 'dusk', 'night'] as const) {
      const s = ventanaSprite(base, 0, cielo);
      const { x, y, w, h } = VENTANA_VIDRIO;
      expect(s[y][x + w - 1] === VENTANA_CIELO[cielo].arriba || estrellasDe(s).length > 0).toBe(
        true,
      );
      expect(s[y + h - 1].slice(x, x + w)).toContain(VENTANA_CIELO[cielo].abajo);
      expect(s[0]).toEqual(base[0]);
      expect(s[31]).toEqual(base[31]);
      expect(estrellasDe(s).length).toBeLessThanOrEqual(VENTANA_CIELO[cielo].estrellas);
      expect(estrellasDe(s).length).toBeGreaterThan(0);
    }
    // De noche hay más estrellas que de día
    expect(estrellasDe(ventanaSprite(base, 0, 'night')).length).toBeGreaterThan(
      estrellasDe(ventanaSprite(base, 0, 'day')).length,
    );
  });

  it('las estrellas se corren despacio, y cada ventana tiene las suyas', () => {
    const base = ventanaBase();
    const antes = ventanaSprite(base, 0, 'night', 12);
    expect(ventanaSprite(base, VENTANA_PASO_SEC * 0.5, 'night', 12)).toBe(antes);
    const despues = ventanaSprite(base, VENTANA_PASO_SEC * 4, 'night', 12);
    expect(estrellasDe(despues)).not.toEqual(estrellasDe(antes));
    expect(estrellasDe(ventanaSprite(base, 0, 'night', 23))).not.toEqual(estrellasDe(antes));
    // Nunca se salen del vidrio
    for (let t = 0; t < 60; t += VENTANA_PASO_SEC)
      for (const [x, y] of estrellasDe(ventanaSprite(base, t, 'night', 12))) {
        expect(x).toBeGreaterThanOrEqual(VENTANA_VIDRIO.x);
        expect(x).toBeLessThan(VENTANA_VIDRIO.x + VENTANA_VIDRIO.w);
        expect(y).toBeGreaterThanOrEqual(VENTANA_VIDRIO.y);
        expect(y).toBeLessThan(VENTANA_VIDRIO.y + VENTANA_VIDRIO.h);
      }
  });
});

describe('nada personal en el Puente', () => {
  it('ni nombres propios ni aparatos en el plano, el arte ni las ventanas', () => {
    const archivos = [
      'arte/plano.cjs',
      'arte/armar.py',
      'planos/piso.json',
      'arte/puente-migrar.cjs',
      'webview/ventanaEspacio.ts',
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
