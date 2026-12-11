import { describe, expect, it } from 'vitest';

import type { PiezaConexion, TableroConexiones } from '../../../../core/src/messages.js';
import { mandoStore } from '../../../mando/webview/mandoStore.js';
import { guiaDe, GUIAS } from '../../guia/guias.js';
import { SIN_REVISAR } from '../../guia/guias.js';
import { connectionsStore } from '../../webview/connectionsStore.js';
import {
  animosDosMaquinas,
  conteo,
  dosMaquinas,
  enOrdenDeEncendido,
  horaDigital,
  porGrupo,
  porQueNoOtra,
  resumenTablero,
} from '../../webview/connectionsText.js';
import {
  applyConsolaFurniture,
  consolaSprite,
  consolaVista,
  parteDeConsola,
} from '../../webview/consolaFurniture.js';
import {
  CONSOLE_BUTTON_HERE,
  CONSOLE_BUTTON_OTHER,
  CONSOLE_COUNT_RED,
  CONSOLE_COUNT_YELLOW,
  CONSOLE_DIGIT_DIM,
  CONSOLE_HERE,
  CONSOLE_SCREEN,
  CONSOLE_UNSET,
  STATE_COLORS,
} from '../../webview/constants.js';

const p = (
  id: string,
  estado: PiezaConexion['estado'],
  grupo: PiezaConexion['grupo'] = 'oficina',
  extra: Partial<PiezaConexion> = {},
): PiezaConexion => ({
  id,
  grupo,
  nombre: id,
  estado,
  detalle: '',
  revisada: '2026-12-02T16:05:00.000Z',
  orden: 10,
  ...extra,
});

const tablero = (
  piezas: PiezaConexion[],
  otra: Partial<TableroConexiones['otraOficina']> = {},
): TableroConexiones => ({
  piezas,
  estaOficina: { nombre: 'Windows' },
  otraOficina: { nombre: 'Mac', configurada: true, estado: 'ok', url: 'http://mac:3100/', ...otra },
});

describe('el tablero: textos y orden', () => {
  it('cuenta verdes, amarillos y rojos (lo planeado no cuenta) y lo dice en una línea', () => {
    const piezas = [p('a', 'ok'), p('b', 'ok'), p('c', 'warn'), p('d', 'off'), p('e', 'idea')];
    expect(conteo(piezas)).toEqual({ verde: 2, amarillo: 1, rojo: 1, total: 4 });
    expect(resumenTablero(piezas)).toBe('2 de 4 en verde · 1 en amarillo · 1 en rojo');
    expect(resumenTablero([p('a', 'ok')])).toBe('1 de 1 en verde');
  });

  it('hora siempre digital, y vacía si no hay', () => {
    expect(horaDigital(new Date(2026, 11, 2, 9, 5).toISOString())).toBe('09:05');
    expect(horaDigital(undefined)).toBe('');
    expect(horaDigital('no')).toBe('');
  });

  it('por grupo (sin grupos vacíos) y en orden de encendido', () => {
    const piezas = [
      p('cuarto', 'ok', 'cuartos', { orden: 100, cuarto: 'Música' }),
      p('google', 'ok', 'cuentas', { orden: 50 }),
      p('servidor', 'ok', 'oficina', { orden: 10 }),
    ];
    expect(porGrupo(piezas).map((g) => g.id)).toEqual(['oficina', 'cuentas', 'cuartos']);
    expect(enOrdenDeEncendido(piezas).map((x) => x.id)).toEqual(['servidor', 'google', 'cuarto']);
  });
});

describe('la guía', () => {
  const FIJAS = [
    'servidor',
    'hooks',
    'arranque',
    'herdr',
    'google',
    'google-permiso',
    'otra-tailscale',
    'otra-ssh',
    'otra-enlace',
    'otra-teclado',
    'otra-red',
    'otra-oficina',
    'otra-herdr',
    'mando-lista',
  ];

  it('cada pieza fija tiene su guía: qué es, pasos y qué hacer en rojo o amarillo', () => {
    for (const id of FIJAS) {
      const g = GUIAS[id];
      expect(g, id).toBeDefined();
      expect(g.que.length).toBeGreaterThan(10);
      expect(g.pasos.length).toBeGreaterThan(0);
      expect(g.siRojo && g.siAmarillo).toBeTruthy();
    }
  });

  it('el paso que el servidor marca existe en su guía', () => {
    // Los pasos que mandan las comprobaciones (comprobaciones.ts, tablero.ts)
    const marcados: Array<[string, number]> = [
      ['hooks', 0],
      ['hooks', 1],
      ['arranque', 0],
      ['google', 0],
      ['google', 1],
      ['google', 2],
      ['google-permiso', 0],
      ['google-permiso', 1],
      ['otra-red', 0],
      ['otra-red', 1],
      ['otra-oficina', 0],
      ['otra-oficina', 1],
      ['otra-herdr', 0],
      ['otra-herdr', 1],
      ['herdr', 0],
      ['herdr', 1],
      ['mando-lista', 0],
      ['mando-lista', 1],
      // El encendido (encendido.ts)
      ['otra-tailscale', 0],
      ['otra-tailscale', 1],
      ['otra-tailscale', 2],
      ['otra-ssh', 0],
      ['otra-ssh', 1],
      ['otra-ssh', 2],
      ['otra-enlace', 0],
      ['otra-enlace', 1],
      ['otra-enlace', 2],
      ['otra-enlace', 3],
      ['otra-teclado', 0],
      ['otra-teclado', 1],
      ['otra-teclado', 2],
    ];
    for (const [id, paso] of marcados)
      expect(GUIAS[id].pasos[paso], `${id} paso ${paso}`).toBeDefined();
  });

  it('un permiso usa la guía compartida; un cuarto sin guía propia arma la suya con lo que dice su feature', () => {
    expect(guiaDe(p('google-tareas', 'off', 'cuentas', { guia: 'google-permiso' }), [])).toBe(
      GUIAS['google-permiso'],
    );
    const g = guiaDe(p('spotify', 'off', 'cuartos'), [
      {
        id: 'spotify',
        name: 'Spotify',
        feature: 'Música',
        purpose: 'Lo que suena',
        auth: 'OAuth',
        state: 'off',
      },
    ]);
    expect(g.que).toBe('Lo que suena.');
    expect(g.pasos[0].texto).toContain('OAuth');
    expect(g.pasos.length).toBe(2);
  });

  it('el botón de la otra oficina: sin configurar, caída o lista para abrir', () => {
    expect(porQueNoOtra(tablero([]))).toBeNull();
    expect(porQueNoOtra(tablero([], { estado: 'off', url: undefined }))).toContain('No responde');
    expect(porQueNoOtra(tablero([], { url: undefined }))).toContain('no hay camino directo');
    expect(
      porQueNoOtra(tablero([], { configurada: false, estado: 'off', url: undefined })),
    ).toContain('Sin configurar');
  });
});

describe('la consola del piso', () => {
  const W = 32;
  const base = (): string[][] =>
    Array.from({ length: 32 }, () => Array.from({ length: W }, () => ''));

  it('pinta cuántos hay en rojo y en amarillo (apagado en cero) y los dos botones', () => {
    const t = tablero([p('a', 'off'), p('b', 'off'), p('c', 'off'), p('d', 'ok')]);
    const v = consolaVista(t);
    expect(v).toEqual({ rojo: 3, amarillo: 0, otra: STATE_COLORS.ok });
    const s = consolaSprite(base(), v);
    // «03» en rojo: el 3 empieza 4 pixeles después; su esquina de arriba a la izquierda está prendida
    const [rx, ry] = CONSOLE_COUNT_RED;
    expect(s[ry][rx + 4]).toBe(STATE_COLORS.off);
    expect(s[ry][rx]).toBe(STATE_COLORS.off); // el 0 de «03», prendido porque el número no es cero
    expect(s[ry + 1][rx + 1]).toBe(CONSOLE_SCREEN); // el hueco del 0
    // Amarillo en cero: tenue
    const [yx, yy] = CONSOLE_COUNT_YELLOW;
    expect(s[yy][yx]).toBe(CONSOLE_DIGIT_DIM);
    // Botones
    expect(s[CONSOLE_BUTTON_HERE[1] + 1][CONSOLE_BUTTON_HERE[0]]).toBe(CONSOLE_HERE);
    expect(s[CONSOLE_BUTTON_OTHER[1] + 1][CONSOLE_BUTTON_OTHER[0]]).toBe(STATE_COLORS.ok);
    // La misma vista da el mismo sprite (no se rearma en cada cuadro)
    const b = base();
    expect(consolaSprite(b, v)).toBe(consolaSprite(b, v));
  });

  it('la otra oficina sin configurar va en gris; caída, en rojo', () => {
    expect(consolaVista(tablero([], { configurada: false, estado: 'off' })).otra).toBe(
      CONSOLE_UNSET,
    );
    expect(consolaVista(tablero([], { estado: 'off' })).otra).toBe(STATE_COLORS.off);
  });

  it('qué parte se tocó: cada botón o el resto', () => {
    expect(parteDeConsola(CONSOLE_BUTTON_HERE[0], CONSOLE_BUTTON_HERE[1])).toBe('aqui');
    expect(parteDeConsola(CONSOLE_BUTTON_OTHER[2], CONSOLE_BUTTON_OTHER[3])).toBe('otra');
    expect(parteDeConsola(15, 8)).toBe('pantalla');
  });

  it('solo toca la consola, y nada sin tablero', () => {
    const f = [
      { type: 'CONNECTIONS_CONSOLE', sprite: base() },
      { type: 'PLANT', sprite: base() },
    ] as never[];
    expect(applyConsolaFurniture(f, undefined)).toBe(f);
    const out = applyConsolaFurniture(f, tablero([p('a', 'warn')])) as Array<{ sprite: unknown }>;
    expect(out[0].sprite).not.toBe((f[0] as { sprite: unknown }).sprite);
    expect(out[1]).toBe(f[1]);
  });
});

describe('los stores', () => {
  it('«Revisar ahora» espera la respuesta; el tablero nuevo la suelta', () => {
    connectionsStore.revisando('hooks');
    expect(connectionsStore.get().revisando).toEqual(['hooks']);
    connectionsStore.setConnections([], tablero([]));
    expect(connectionsStore.get().revisando).toEqual([]);
    connectionsStore.seleccionar('hooks');
    expect(connectionsStore.get().seleccion).toBe('hooks');
    connectionsStore.seleccionar('hooks');
    expect(connectionsStore.get().seleccion).toBeUndefined();
  });

  it('el HQ guarda la otra oficina y el candado; cerrado, no queda ningún texto revelado', () => {
    mandoStore.setOtraOficina(tablero([]).otraOficina);
    expect(mandoStore.get().otraOficina?.url).toBe('http://mac:3100/');
    mandoStore.setStatus({
      type: 'mandoStatus',
      guia: 'Mando',
      candado: { configurado: true, abierto: true, restante: 300 },
      revelados: [{ clave: 'frasco:0', titulo: 'Cena' }],
    });
    expect(mandoStore.get().candado?.abierto).toBe(true);
    expect(mandoStore.get().revelados).toEqual({ 'frasco:0': 'Cena' });
    expect((mandoStore.get().candadoHasta ?? 0) - Date.now()).toBeGreaterThan(290_000);
    mandoStore.setStatus({
      type: 'mandoStatus',
      guia: 'Mando',
      candado: { configurado: true, abierto: false },
    });
    expect(mandoStore.get().revelados).toEqual({});
    expect(mandoStore.get().candadoHasta).toBeUndefined();
  });
});

describe('las dos máquinas: enlaces y titular', () => {
  const IDS = [
    'otra-tailscale',
    'otra-ssh',
    'otra-enlace',
    'otra-enlace-vuelta',
    'otra-teclado',
    'otra-oficina',
  ];
  const con = (cambios: Record<string, Partial<PiezaConexion>> = {}) =>
    dosMaquinas(
      tablero([
        ...IDS.map((id) => p(id, 'ok', 'otra', cambios[id])),
        p('spotify', 'off', 'cuartos'),
      ]),
    );

  it('todo verde: «Todo conectado», sin contar los cuartos', () => {
    const v = con()!;
    expect(v.titular).toBe('Todo conectado');
    expect(v.estado).toBe('ok');
    expect(v.enlaces.map((e) => e.id)).toEqual(IDS);
    expect(v.enlaces[3]).toMatchObject({
      sentido: 'vuelta',
      titulo: 'Terminales de Windows (herdr)',
    });
  });
  it('una falla dice cuál; varias, cuántas y cuáles, y manda el color peor', () => {
    expect(con({ 'otra-teclado': { estado: 'warn' } })).toMatchObject({
      estado: 'warn',
      titular: 'Falta 1 cosa: Teclado compartido',
    });
    expect(
      con({ 'otra-teclado': { estado: 'warn' }, 'otra-ssh': { estado: 'off' } }),
    ).toMatchObject({
      estado: 'off',
      titular: 'Faltan 2 cosas: Entrar a Mac (SSH) y Teclado compartido',
    });
  });
  it('antes de la primera revisión dice que está revisando', () => {
    const v = con({ 'otra-ssh': { estado: 'warn', detalle: SIN_REVISAR } })!;
    expect(v.titular).toBe('Revisando la conexión…');
    expect(v.estado).toBe('pendiente');
  });
  it('sin la revisión del camino no hay escena', () => {
    expect(dosMaquinas(tablero([p('otra-red', 'ok', 'otra')]))).toBeNull();
  });
  it('los ayudantes: contentos con todo, señala el lado de la falla, dormido si la otra no contesta', () => {
    expect(animosDosMaquinas(con()!, true)).toEqual({
      aqui: { animo: 'contento' },
      otra: { animo: 'contento' },
    });
    // Lo que sale de aquí (o va en los dos sentidos) lo señala esta máquina; la otra mira
    expect(
      animosDosMaquinas(
        con({ 'otra-ssh': { estado: 'off' }, 'otra-teclado': { estado: 'warn' } })!,
        true,
      ),
    ).toEqual({
      aqui: { animo: 'senala', globo: 'Faltan SSH y el teclado' },
      otra: { animo: 'atento' },
    });
    // Lo que regresa es de la otra
    expect(animosDosMaquinas(con({ 'otra-enlace-vuelta': { estado: 'warn' } })!, true)).toEqual({
      aqui: { animo: 'atento' },
      otra: { animo: 'senala', globo: 'Falta herdr' },
    });
    // La revisión sabe cuál máquina falló: la señala su ayudante, vaya la línea para donde vaya
    expect(animosDosMaquinas(con({ 'otra-ssh': { estado: 'off', falla: 'otra' } })!, true)).toEqual(
      {
        aqui: { animo: 'atento' },
        otra: { animo: 'senala', globo: 'Falta SSH' },
      },
    );
    expect(
      animosDosMaquinas(con({ 'otra-enlace-vuelta': { estado: 'warn', falla: 'esta' } })!, true),
    ).toEqual({
      aqui: { animo: 'senala', globo: 'Falta herdr' },
      otra: { animo: 'atento' },
    });
    expect(animosDosMaquinas(con({ 'otra-tailscale': { estado: 'off' } })!, false)).toEqual({
      aqui: { animo: 'senala', globo: 'No contesta' },
      otra: { animo: 'dormido' },
    });
    const revisando = con({ 'otra-ssh': { estado: 'warn', detalle: SIN_REVISAR } })!;
    expect(animosDosMaquinas(revisando, true)).toEqual({
      aqui: { animo: 'atento' },
      otra: { animo: 'atento' },
    });
  });
});
