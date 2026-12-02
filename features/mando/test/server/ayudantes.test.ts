import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it } from 'vitest';

import { MANDO_DEFAULT_HELPER_A, MANDO_DEFAULT_HELPER_B } from '../../server/constants.js';
import { readHelpers } from '../../server/mandoFeature.js';

function archivo(datos: unknown): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-ayudantes-'));
  const f = path.join(dir, 'mando.json');
  fs.writeFileSync(f, JSON.stringify(datos));
  return f;
}

describe('los ayudantes del guía (ajustes.ayudantes)', () => {
  it('sin archivo: nombres genéricos y el local según la máquina', () => {
    const sin = path.join(os.tmpdir(), 'no-existe-mando.json');
    expect(readHelpers(sin, 'darwin')).toEqual({
      a: MANDO_DEFAULT_HELPER_A,
      b: MANDO_DEFAULT_HELPER_B,
      local: 'a',
    });
    expect(readHelpers(sin, 'win32').local).toBe('b');
  });

  it('lee los nombres y cuál es el de esta oficina, recortados', () => {
    const f = archivo({ ajustes: { ayudantes: { a: '  Alto  ', b: 'x'.repeat(80), local: 'a' } } });
    const h = readHelpers(f, 'win32');
    expect(h.a).toBe('Alto');
    expect(h.b).toHaveLength(40);
    expect(h.local).toBe('a');
  });

  it('ignora valores raros', () => {
    const f = archivo({ ajustes: { ayudantes: { a: 3, b: '', local: 'c' } } });
    expect(readHelpers(f, 'linux')).toEqual({
      a: MANDO_DEFAULT_HELPER_A,
      b: MANDO_DEFAULT_HELPER_B,
      local: 'b',
    });
  });
});
