import { describe, expect, it } from 'vitest';

import {
  DISFRACES_DIARIO,
  disfracesDeArchivos,
} from '../../../../webview-ui/src/office/isaac/isaacDisfraces.js';
import type { CatalogoVideo } from '../../core/catalogo.js';
import { leerCortinillas, nombresDeCortinillas } from '../../webview/cortinillasCatalogo.js';

const video = (seccion: string, nombre: string, existe = true): CatalogoVideo => ({
  id: nombre,
  seccion,
  nombre,
  existe,
  miniatura: false,
});

const VIDEOS: CatalogoVideo[] = [
  video('Aprobados', 'Isaac 01 - La run completa'),
  video('Cortinillas', 'Isaac - rapida - horizontal'),
  video('Cortinillas', 'Mordor - rapida - horizontal'),
  video('Cortinillas', 'Guerra - cierre - vertical'),
  video('Cortinillas', 'Fortnite POV - rapida - horizontal'),
  video('Cortinillas', 'DBD POV - cierre - horizontal'),
  video('Cortinillas', 'SNAP - rapida - vertical'),
  video('Cortinillas', 'Arcadia - cierre - horizontal'),
  video('Cortinillas', 'Tormenta - rapida - horizontal', false),
];

const respuesta = (cuerpo: unknown, ok = true): Response =>
  ({ ok, json: async () => cuerpo }) as unknown as Response;

describe('las cortinillas del catálogo, para el ropero de Isaac', () => {
  it('solo cuenta la sección Cortinillas y lo que sigue en la carpeta', () => {
    const nombres = nombresDeCortinillas(VIDEOS);
    expect(nombres).toHaveLength(7);
    expect(nombres).not.toContain('Isaac 01 - La run completa');
    expect(nombres).not.toContain('Tormenta - rapida - horizontal');
  });

  it('con los nombres reales del catálogo, el modo diario tiene los seis juegos', () => {
    const disponibles = disfracesDeArchivos(nombresDeCortinillas(VIDEOS));
    for (const d of DISFRACES_DIARIO) expect(disponibles).toContain(d);
  });

  it('pide el catálogo con la llave y devuelve los nombres', async () => {
    let visto: { url: string; headers: Record<string, string> } | undefined;
    const nombres = await leerCortinillas('abc', async (url, init) => {
      visto = { url, headers: init.headers };
      return respuesta({ estado: 'ok', videos: VIDEOS });
    });
    expect(visto?.headers.Authorization).toBe('Bearer abc');
    expect(visto?.url).not.toContain('abc');
    expect(nombres).toHaveLength(7);
  });

  it('si no se pudo leer devuelve null, para no desvestir a Isaac por una falla', async () => {
    expect(await leerCortinillas(null, async () => respuesta({}, false))).toBeNull();
    expect(await leerCortinillas(null, async () => respuesta({ estado: 'ok' }))).toBeNull();
    expect(
      await leerCortinillas(null, async () => {
        throw new Error('sin red');
      }),
    ).toBeNull();
  });

  it('un catálogo sin cortinillas da lista vacía (no null)', async () => {
    const nombres = await leerCortinillas(null, async () =>
      respuesta({ estado: 'falta', videos: [] }),
    );
    expect(nombres).toEqual([]);
  });
});
