import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { MandoLista, MandoProyectos } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_PLAN_TABLE,
  PLAN_GRID,
  PLAN_PIN,
  PLAN_PIN_SPOTS,
  PLAN_SAMPLE_PIN,
} from '../../webview/constants.js';
import {
  applyMandoFurniture,
  mesaSprite,
  proyectosConPendientes,
} from '../../webview/mandoFurniture.js';
import { MandoProyectosVista } from '../../webview/MandoProyectosVista.js';
import { etiquetaOrigen } from '../../webview/mandoTexto.js';
import { nombreNota, textoCambio } from '../../webview/proyectosTexto.js';

const HOY = '2026-12-02';

const pr = (extra: Partial<MandoProyectos> = {}): MandoProyectos => ({
  estado: 'ok',
  sinAjustes: false,
  raices: [{ ruta: 'C:/raiz' }],
  notasRuta: 'C:/notas',
  proyectos: [
    {
      clave: '0/uno',
      carpeta: 'uno',
      plan: 'docs/PLAN.md',
      modificado: new Date(2026, 11, 2, 9, 5).toISOString(),
      total: 5,
      pendientes: [
        { clave: 'a', texto: 'Primero', subido: true },
        { clave: 'b', texto: 'Segundo' },
        { clave: 'c', texto: 'Tercero' },
        { clave: 'd', texto: 'Cuarto' },
        { clave: 'e', texto: 'Quinto' },
      ],
    },
    {
      clave: '0/dos',
      carpeta: 'dos',
      plan: 'PLAN.md',
      modificado: new Date(2026, 10, 1).toISOString(),
      total: 0,
      pendientes: [],
    },
  ],
  notas: [
    {
      clave: 'n:pendiente-cosa-nueva',
      nombre: 'pendiente-cosa-nueva',
      descripcion: 'Algo por revisar',
      modificado: new Date(2026, 11, 1).toISOString(),
    },
  ],
  ...extra,
});

const lista = (estado: MandoLista['estado'] = 'ok'): MandoLista => ({
  estado,
  simulado: true,
  hoy: HOY,
  tareas: [],
});

const html = (p: MandoProyectos | undefined, l: MandoLista | undefined = lista()) =>
  renderToStaticMarkup(createElement(MandoProyectosVista, { pr: p, lista: l, send: () => {} }));

describe('pestaña Proyectos', () => {
  it('enseña proyectos con pendientes (los primeros), los que no tienen y las notas', () => {
    const h = html(pr());
    expect(h).toContain('1 con pendientes · 1 nota');
    expect(h).toContain('5 pendientes');
    expect(h).toContain('docs/PLAN.md · hoy 09:05');
    expect(h).toContain('Primero');
    expect(h).toContain('Tercero');
    expect(h).not.toContain('Cuarto');
    expect(h).toContain('Ver los 5');
    expect(h).toContain('En la Lista');
    expect(h).toContain('Sin pendientes: dos.');
    expect(h).toContain('cosa nueva');
    expect(h).toContain('Algo por revisar · ayer');
    expect(h.match(/Subir a la Lista/g)).toHaveLength(3); // Segundo, Tercero y la nota
  });

  it('sin ajustes explica qué poner; mientras lee, «Leyendo…»', () => {
    const h = html(
      pr({ sinAjustes: true, raices: [], proyectos: [], notas: [], notasRuta: undefined }),
    );
    expect(h).toContain('Aún no hay carpetas que leer');
    expect(h).toContain('&quot;proyectos&quot;');
    expect(html(undefined)).toContain('Leyendo…');
    expect(html(pr({ estado: 'cargando' }))).toContain('Leyendo…');
  });

  it('dice qué rutas no encontró, el aviso de la última subida y lo recortado', () => {
    const h = html(
      pr({
        raices: [
          { ruta: 'C:/no-esta', falta: true },
          { ruta: 'C:/raiz', recortada: true },
        ],
        notasFalta: true,
        aviso: 'Subí «Segundo» a la Lista.',
        proyectos: [{ ...pr().proyectos[0], recortado: true }],
      }),
    );
    expect(h).toContain('«C:/no-esta», «C:/notas»');
    expect(h).toContain('Subí «Segundo» a la Lista.');
    expect(h).toContain('demasiadas carpetas');
    expect(h).toContain('solo leí su principio');
  });

  it('sin la Lista disponible, los botones quedan apagados', () => {
    const h = html(pr(), lista('sinSesion'));
    expect(h.match(/disabled=""/g)?.length).toBe(3);
  });

  it('textos chicos', () => {
    expect(nombreNota('pendiente-rueda-en-mac')).toBe('rueda en mac');
    expect(textoCambio(new Date(2026, 11, 1, 23).toISOString(), HOY)).toBe('ayer');
    expect(textoCambio(new Date(2026, 10, 20).toISOString(), HOY)).toBe('vie 20 nov');
    expect(etiquetaOrigen('proyecto:mis%20cosas')).toBe('Proyecto: mis cosas');
    expect(etiquetaOrigen('cerebro:pendiente-x')).toBe('Nota: pendiente-x');
    expect(etiquetaOrigen('proyecto:100%')).toBe('Proyecto: 100%');
  });
});

/** Un valor cualquiera que ningún alfiler pinta. */
const FONDO = 'fondo';

describe('mesa de planos', () => {
  const lienzo = (): SpriteData =>
    Array.from({ length: 32 }, () => Array.from({ length: 32 }, () => FONDO));

  it('un alfiler por proyecto con pendientes, hasta los que caben; sin el de muestra', () => {
    const base = lienzo();
    const dos = mesaSprite(base, 2);
    const [x0, y0] = PLAN_PIN_SPOTS[0];
    const [x2, y2] = PLAN_PIN_SPOTS[2];
    expect(dos[y0][x0]).toBe(PLAN_PIN);
    expect(dos[y2][x2]).toBe(FONDO);
    expect(base[y0][x0]).toBe(FONDO); // the drawn one is never changed
    const cero = mesaSprite(lienzo(), 0);
    expect(cero[PLAN_SAMPLE_PIN[1]][PLAN_SAMPLE_PIN[0]]).toBe(PLAN_GRID);
    const todos = mesaSprite(lienzo(), 99);
    for (const [x, y] of PLAN_PIN_SPOTS) expect(todos[y][x]).toBe(PLAN_PIN);
    expect(mesaSprite(base, 2)).toBe(dos); // same count, same sprite
  });

  it('sigue a los proyectos solo cuando ya se leyeron', () => {
    const piezas = [{ type: MANDO_PLAN_TABLE, sprite: lienzo() } as unknown as FurnitureInstance];
    expect(proyectosConPendientes(pr())).toBe(1);
    expect(applyMandoFurniture(piezas, undefined, pr({ estado: 'cargando' }))[0]).toBe(piezas[0]);
    const vivo = applyMandoFurniture(piezas, undefined, pr());
    const [x, y] = PLAN_PIN_SPOTS[0];
    expect(vivo[0].sprite[y][x]).toBe(PLAN_PIN);
    expect(applyMandoFurniture(piezas, undefined, undefined)).toBe(piezas);
  });
});
