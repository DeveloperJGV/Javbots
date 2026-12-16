import { describe, expect, it } from 'vitest';

import type { SpriteData } from '../../../../webview-ui/src/office/types.js';
import { brilloLetrero, letreroPrendido } from '../../webview/ambiente/letrero.js';
import { AZ_LETRERO } from '../../webview/constants.js';

describe('el letrero de neón', () => {
  it('parpadea suave: nunca se apaga ni brinca de un cuadro a otro', () => {
    let antes = brilloLetrero(0);
    for (let t = 0; t < 120; t += 1 / 30) {
      const b = brilloLetrero(t);
      expect(b).toBeGreaterThan(0.5);
      expect(b).toBeLessThanOrEqual(1);
      expect(Math.abs(b - antes)).toBeLessThan(0.2);
      antes = b;
    }
  });

  it('prende solo los tubos y su halo, sin tocar la estructura de lejos', () => {
    const apagado: SpriteData = Array.from({ length: 24 }, () => Array<string>(24).fill(''));
    for (let y = 2; y < 8; y++) apagado[y][4] = AZ_LETRERO.tubos[0].toUpperCase();
    apagado[22][20] = '#3a3d49';
    const p = letreroPrendido(apagado);
    expect(p[4][4]).toBe(AZ_LETRERO.tubo);
    expect(p[4][5]).toMatch(/^rgba/);
    expect(p[22][20]).toBe('');
    expect(letreroPrendido(apagado)).toBe(p);
  });
});
