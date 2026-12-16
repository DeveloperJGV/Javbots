import { describe, expect, it } from 'vitest';

import layout from '../../planos/azotea.json';
import {
  hasRoofSky,
  seeded,
  ShootingStars,
  skyColors,
  skyRowsOf,
  skyScene,
} from '../../webview/cielo.js';
import { SHOOTING_STAR_MIN_WAIT_SEC, SHOOTING_STAR_SOON_SEC } from '../../webview/constants.js';

const V = 255;
const W = 0;
const F = 7;

describe('cielo de la azotea', () => {
  it('cuenta las filas vacías arriba del pretil', () => {
    expect(
      skyRowsOf([
        [V, V],
        [V, V],
        [W, W],
        [F, F],
      ]),
    ).toBe(2);
    expect(
      skyRowsOf([
        [W, W],
        [F, F],
      ]),
    ).toBe(0);
    // un piso cuyo primer renglón con algo no es pared no tiene cielo
    expect(
      skyRowsOf([
        [V, V],
        [F, F],
        [W, W],
      ]),
    ).toBe(0);
  });

  it('solo sale donde está el tinaco', () => {
    expect(hasRoofSky([{ type: 'JARDIN_SHED' }, { type: 'AZOTEA_TINACO' }])).toBe(true);
    expect(hasRoofSky([{ type: 'DESK' }, {}])).toBe(false);
  });

  it('el plano de la azotea deja tres filas de cielo y trae el tinaco', () => {
    const rows: number[][] = [];
    for (let r = 0; r < layout.rows; r++)
      rows.push(layout.tiles.slice(r * layout.cols, (r + 1) * layout.cols));
    expect(skyRowsOf(rows)).toBe(4);
    expect(hasRoofSky(layout.furniture)).toBe(true);
    // lo que abre algo sigue ahí
    const types = layout.furniture.map((f) => f.type);
    for (const t of [
      'JARDIN_CONTROL',
      'JARDIN_SHED',
      'JUKEBOX_CLASSIC',
      'POMODORO_TIMER_WALL',
      'POMODORO_HOURGLASS_BIG',
      'AZOTEA_TENDEDERO',
      'AZOTEA_FRASQUITOS',
      'SENKU_TELESCOPE',
    ])
      expect(types).toContain(t);
    expect(types.filter((t) => t.startsWith('AZOTEA_SILLA')).length).toBeGreaterThanOrEqual(4);
  });

  it('las estrellas y los edificios no se mueven de un cuadro a otro', () => {
    const a = skyScene(592, 64);
    const b = skyScene(592, 64);
    expect(a).toEqual(b);
    expect(a.stars.length).toBeGreaterThan(50);
    expect(a.buildings.at(-1)!.x).toBeLessThan(592);
    for (const s of a.stars) expect(s.period).toBeGreaterThanOrEqual(4);
  });

  it('de día el cielo es claro y de noche oscuro', () => {
    const day = skyColors({ color: [255, 255, 255], alpha: 0, lights: 0 });
    const night = skyColors({ color: [14, 20, 56], alpha: 0.62, lights: 1 });
    const lum = (c: number[]) => c[0] + c[1] + c[2];
    expect(lum(day.top)).toBeGreaterThan(lum(night.top) * 3);
    expect(lum(day.bottom)).toBeGreaterThan(lum(night.bottom) * 3);
  });

  it('la estrella fugaz cae de vez en cuando y solo de noche', () => {
    const s = new ShootingStars(seeded(7));
    // de día nunca
    for (let t = 0; t < 600_000; t += 1000) expect(s.update(t, 0, 592, 64)).toBeNull();
    // de noche: la primera tarda unos segundos; luego, nada en menos de la espera mínima
    let first = -1;
    let second = -1;
    for (let t = 600_000; t < 1_200_000; t += 100) {
      const cur = s.update(t, 1, 592, 64);
      if (cur && first < 0) first = cur.start;
      else if (cur && first >= 0 && cur.start !== first && second < 0) second = cur.start;
    }
    expect(first).toBeGreaterThan(600_000);
    expect(second - first).toBeGreaterThanOrEqual(SHOOTING_STAR_MIN_WAIT_SEC * 1000);
  });

  it('la que se pide pasa en un momento, con tiempo de voltear', () => {
    const s = new ShootingStars(seeded(7));
    s.update(0, 1, 592, 64);
    s.soon(1000);
    expect(s.update(1500, 1, 592, 64)).toBeNull();
    expect(s.update(1000 + SHOOTING_STAR_SOON_SEC * 1000, 1, 592, 64)).not.toBeNull();
  });
});
