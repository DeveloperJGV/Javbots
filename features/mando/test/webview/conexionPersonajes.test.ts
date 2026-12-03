import { describe, expect, it } from 'vitest';

import type { MandoStatus, OtraOficina } from '../../../../core/src/messages.js';
import { mandoStore } from '../../webview/mandoStore.js';
import { ayudanteDeOtraOficina } from '../../webview/otraOficinaAyudante.js';
import { HELPER_SIN_CONEXION, helperInfo } from '../../webview/personajes/estados.js';

const status = (extra: Partial<MandoStatus>): MandoStatus => ({
  type: 'mandoStatus',
  guia: 'Mando',
  ...extra,
});
const otra = (extra: Partial<OtraOficina>): OtraOficina => ({
  nombre: 'Mac',
  configurada: true,
  estado: 'ok',
  url: 'http://mac:3100/',
  ...extra,
});

describe('el candado prende la cara abierta del guía', () => {
  it('abierto para esta página: guía abierto; cerrado, por tiempo o con «Cerrar ya»: discreto otra vez', () => {
    mandoStore.setStatus(status({ candado: { configurado: true, abierto: false } }));
    expect(mandoStore.get().abierto).toBe(false);
    mandoStore.setStatus(
      status({ candado: { configurado: true, abierto: true, restante: 300 }, revelados: [] }),
    );
    expect(mandoStore.get().abierto).toBe(true);
    // A status without the lock (another part of the HQ changed) doesn't touch it
    mandoStore.setStatus(status({}));
    expect(mandoStore.get().abierto).toBe(true);
    mandoStore.setStatus(status({ candado: { configurado: true, abierto: false } }));
    expect(mandoStore.get().abierto).toBe(false);
  });
});

describe('la otra oficina alimenta a su ayudante', () => {
  const sinAgentes = [] as const;

  it('cómo se ve cada estado del tablero', () => {
    expect(ayudanteDeOtraOficina(otra({}))).toEqual({
      estado: 'trabajando',
      detalle: 'Mac en línea',
    });
    expect(ayudanteDeOtraOficina(otra({ estado: 'off', url: undefined })).estado).toBe('avisando');
    expect(ayudanteDeOtraOficina(otra({ estado: 'warn' })).estado).toBe('avisando');
    expect(ayudanteDeOtraOficina(otra({ configurada: false, estado: 'off' }))).toEqual({
      estado: 'esperando',
      detalle: 'Mac sin configurar',
    });
  });

  it('el ayudante que no es el de esta oficina deja de decir «sin conexión» y sigue al tablero', () => {
    mandoStore.setStatus(status({ ayudantes: { a: 'Ayudante A', b: 'Ayudante B', local: 'b' } }));
    // Before the board arrives: the art's default
    expect(helperInfo('a', 'b', sinAgentes, 0)).toEqual(HELPER_SIN_CONEXION);
    mandoStore.setOtraOficina(otra({}));
    expect(helperInfo('a', 'b', sinAgentes, 0)).toEqual({
      estado: 'trabajando',
      detalle: 'Mac en línea',
    });
    mandoStore.setOtraOficina(otra({ estado: 'off', url: undefined }));
    expect(helperInfo('a', 'b', sinAgentes, 0)).toEqual({
      estado: 'avisando',
      detalle: 'Mac no responde',
    });
    // This office's helper keeps its own rule
    expect(helperInfo('b', 'b', sinAgentes, 0).detalle).toBe('sin agentes activos');
  });

  it('si cambia cuál es el ayudante local, el estado pasa al otro y el viejo vuelve a su regla', () => {
    mandoStore.setStatus(status({ ayudantes: { a: 'Ayudante A', b: 'Ayudante B', local: 'a' } }));
    expect(helperInfo('b', 'a', sinAgentes, 0)).toEqual({
      estado: 'avisando',
      detalle: 'Mac no responde',
    });
    expect(helperInfo('a', 'a', sinAgentes, 0).detalle).toBe('sin agentes activos');
  });
});
