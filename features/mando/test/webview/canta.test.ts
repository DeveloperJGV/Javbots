import { describe, expect, it } from 'vitest';

import type { MusicState } from '../../../musica/webview/musicStore.js';
import { guiaCanta, guiaDeSilbido, guiaSilba } from '../../webview/personajes/canta.js';

const AHORA = 1_000_000;
const pista = {
  title: 'Canción',
  artist: 'Alguien',
  positionMs: 0,
  durationMs: 200_000,
  isPaused: false,
};
const letra = {
  title: 'Canción',
  artist: 'Alguien',
  synced: true,
  lines: [
    { timeMs: 10_000, text: 'una frase de cinco palabras' },
    { timeMs: 30_000, text: '' },
    { timeMs: 40_000, text: 'otra frase' },
  ],
};
const en = (positionMs: number, mas: Partial<MusicState> = {}): MusicState =>
  ({ track: { ...pista, positionMs }, receivedAt: AHORA, lyrics: letra, ...mas }) as MusicState;
/** Cuántas veces abre la boca en un tramo, mirando cada 80 ms. */
const abre = (desde: number, hasta: number, mas?: Partial<MusicState>): number => {
  let n = 0;
  for (let p = desde; p < hasta; p += 80) if (guiaCanta(en(p, mas), AHORA)) n++;
  return n;
};

describe('el guía canta', () => {
  it('abre la boca a ratos mientras suena un renglón, no todo el tiempo', () => {
    const total = Math.ceil(2800 / 80);
    const n = abre(10_000, 12_800);
    expect(n).toBeGreaterThan(total * 0.4);
    expect(n).toBeLessThan(total);
  });

  it('se calla al acabar la frase, entre renglones y antes del primero', () => {
    expect(abre(13_000, 30_000)).toBe(0);
    expect(abre(30_000, 39_500)).toBe(0);
    expect(abre(0, 9_000)).toBe(0);
  });

  it('callado en pausa, con letra sin tiempos, de otra canción o sin letra', () => {
    expect(
      abre(10_000, 12_800, { track: { ...pista, positionMs: 11_000, isPaused: true } } as never),
    ).toBe(0);
    expect(abre(10_000, 12_800, { lyrics: { ...letra, synced: false } } as never)).toBe(0);
    expect(abre(10_000, 12_800, { lyrics: { ...letra, title: 'Otra' } } as never)).toBe(0);
    expect(abre(10_000, 12_800, { lyrics: undefined })).toBe(0);
  });

  it('la misma canción se canta igual cada vez', () => {
    expect(guiaCanta(en(10_500), AHORA)).toBe(guiaCanta(en(10_500), AHORA));
  });
});

describe('el guía silba', () => {
  const instrumental = { title: 'Canción', artist: 'Alguien', instrumental: true };

  it('silba por frases en una instrumental y toma aire entre una y otra', () => {
    expect(guiaSilba(en(1_000, { lyrics: instrumental } as never), AHORA)).toBe(true);
    expect(guiaSilba(en(4_800, { lyrics: instrumental } as never), AHORA)).toBe(false);
    expect(guiaSilba(en(6_000, { lyrics: instrumental } as never), AHORA)).toBe(true);
  });

  it('la canción sigue siendo de silbido mientras toma aire', () => {
    expect(guiaDeSilbido(en(4_800, { lyrics: instrumental } as never))).toBe(true);
    expect(guiaDeSilbido(en(4_800))).toBe(false);
  });

  it('también silba si no hay letra o viene sin tiempos', () => {
    const sinLetra = { title: 'Canción', artist: 'Alguien' };
    expect(guiaSilba(en(1_000, { lyrics: sinLetra } as never), AHORA)).toBe(true);
    expect(guiaSilba(en(1_000, { lyrics: { ...letra, synced: false } } as never), AHORA)).toBe(
      true,
    );
  });

  it('no silba con letra, en pausa ni mientras la letra viene en camino', () => {
    expect(guiaSilba(en(1_000), AHORA)).toBe(false);
    expect(
      guiaSilba(
        en(1_000, {
          lyrics: instrumental,
          track: { ...pista, positionMs: 1_000, isPaused: true },
        } as never),
        AHORA,
      ),
    ).toBe(false);
    expect(guiaSilba(en(1_000, { lyrics: undefined }), AHORA)).toBe(false);
  });
});
