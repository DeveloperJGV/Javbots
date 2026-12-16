import { describe, expect, it } from 'vitest';

import { officesStore } from '../../../../webview-ui/src/offices.js';
import { TUBO } from '../../webview/constants.js';
import { escenaMando } from '../../webview/personajes/escena.js';
import { GUIA_BOCA, guiaSprite } from '../../webview/personajes/guia.js';
import { guiaCantante } from '../../webview/personajes/vivo.js';

const escena = (puente: { x: number; y: number } | null) =>
  escenaMando({
    ancla: { x: 160, y: 96, zY: 200 },
    timeSec: 1,
    agentes: [],
    abierto: false,
    hablando: false,
    local: 'a',
    puente,
  }).instancias;

const enPiso = (floor: string) => officesStore.set({ ...officesStore.get(), floor });

describe('de dónde sale la letra en el HQ', () => {
  it('el punto de la boca cae en la boca que se dibuja', () => {
    const sprite = guiaSprite({ t: 0 });
    for (const dx of [-1, 0])
      expect(sprite[GUIA_BOCA.y][GUIA_BOCA.x + dx].toLowerCase()).toBe(TUBO.dark.toLowerCase());
  });

  it('cada boca del canto se dibuja distinta, y hablar le gana a cantar', () => {
    const canto = { sostiene: false, mece: 0, golpe: false };
    const bocas = [
      'cerrada',
      'chica',
      'media',
      'abierta',
      'abiertaVibra',
      'redonda',
      'redondaGrande',
      'redondaVibra',
    ] as const;
    const dibujos = bocas.map((boca) =>
      JSON.stringify(guiaSprite({ t: 0, sing: { ...canto, boca } })),
    );
    expect(new Set(dibujos).size).toBe(bocas.length);
    expect(guiaSprite({ t: 2, talk: true, sing: { ...canto, boca: 'abierta' } })).toEqual(
      guiaSprite({ t: 2, talk: true }),
    );
  });

  it('sigue al guía, con y sin el Puente', () => {
    enPiso('mando');
    for (const puente of [null, { x: 32, y: 48 }]) {
      const instancias = escena(puente);
      const guia = instancias[0];
      expect(guiaCantante(instancias)?.boca).toEqual({
        x: guia.x + GUIA_BOCA.x,
        y: guia.y + GUIA_BOCA.y,
      });
    }
    expect(escena(null)[0].x).not.toBe(escena({ x: 32, y: 48 })[0].x);
  });

  it('sin guía a la vista no hay boca, y fuera del HQ no canta él', () => {
    enPiso('mando');
    expect(guiaCantante([])?.boca).toBeNull();
    enPiso('pb');
    expect(guiaCantante(escena(null))).toBeNull();
  });
});
