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
  for (let p = desde; p < hasta; p += 80)
    if ((guiaCanta(en(p, mas), AHORA)?.boca ?? 'cerrada') !== 'cerrada') n++;
  return n;
};

describe('el guía canta', () => {
  it('la boca cambia de forma con las sílabas y al final sostiene la nota, con su respiro', () => {
    const lines = [
      { timeMs: 10_000, text: 'Here we are, still together' },
      { timeMs: 16_000, text: 'We are one' },
    ];
    const poses = [];
    for (let p = 10_000; p < 15_750; p += 80)
      poses.push(guiaCanta(en(p, { lyrics: { ...letra, lines } }), AHORA)!);
    expect(new Set(poses.map((c) => c.boca)).size).toBeGreaterThanOrEqual(4);
    const cerrada = poses.filter((c) => c.boca === 'cerrada').length;
    expect(cerrada).toBeGreaterThan(0);
    expect(cerrada).toBeLessThan(poses.length * 0.1);
    // Más de un segundo seguido de nota, sin cerrar la boca
    expect(poses.slice(-17).every((c) => c.sostiene && c.boca !== 'cerrada')).toBe(true);
  });

  it('se mece con el ritmo, también callado entre renglones', () => {
    const mece = new Set<number>();
    for (let p = 30_000; p < 36_000; p += 80) mece.add(guiaCanta(en(p), AHORA)!.mece);
    expect([...mece].sort((a, b) => a - b).map((n) => n + 0)).toEqual([-2, -1, 0, 1, 2]);
  });

  it('una nota musical en lugar de letra no se canta, y sin vocales latinas sí', () => {
    const con = (text: string) => ({ ...letra, lines: [{ timeMs: 10_000, text }] });
    expect(abre(10_000, 14_000, { lyrics: con('♪') })).toBe(0);
    expect(abre(10_000, 14_000, { lyrics: con('君の名は') })).toBeGreaterThan(20);
  });

  it('en un renglón largo y lento sigue cantando hasta el que sigue', () => {
    const lines = [
      { timeMs: 10_000, text: 'un renglón largo que se canta muy despacio hasta el final' },
      { timeMs: 20_000, text: 'otra frase' },
    ];
    const lyrics = { ...letra, lines };
    // Segundo a segundo, hasta el cuarto de segundo en que la letra ya se adelanta al renglón que sigue.
    for (let p = 10_000; p < 19_000; p += 1_000)
      expect(abre(p, p + 1_000, { lyrics })).toBeGreaterThan(0);
    expect(abre(19_000, 19_750, { lyrics })).toBeGreaterThan(0);
  });

  it('se calla en la música sin letra, entre renglones y antes del primero', () => {
    expect(abre(17_500, 30_000)).toBe(0);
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
    expect(guiaCanta(en(10_500), AHORA)).toEqual(guiaCanta(en(10_500), AHORA));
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
