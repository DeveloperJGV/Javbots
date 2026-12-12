import { describe, expect, it } from 'vitest';

import { fraseAvisoGoogle } from '../../webview/mandoTexto.js';

describe('lo que dice el guía de Google', () => {
  it('pone la fecha, y el año solo si no es el de hoy', () => {
    const hoy = new Date(2026, 11, 12);
    expect(fraseAvisoGoogle('2026-11-03', hoy)).toBe(
      'Google sigue conectado desde el 3 de noviembre.',
    );
    expect(fraseAvisoGoogle('2025-11-03', hoy)).toContain('2025');
  });
});
