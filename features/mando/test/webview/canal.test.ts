import * as fs from 'fs';
import * as path from 'path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MandoCanal, MandoStatus } from '../../../../core/src/messages.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import { canalLetrero, diaCdmx, horaCdmx } from '../../webview/canalTexto.js';
import { CANAL_AVISO_MS, MANDO_CANAL } from '../../webview/constants.js';
import { MandoCanalVista } from '../../webview/MandoCanalVista.js';
import { isMandoFurniture, mandoHint, mandoStore } from '../../webview/mandoStore.js';
import { Lienzo } from '../../webview/personajes/lienzo.js';
import {
  CANAL_CAJA,
  type CanalMesa,
  drawCanal,
  hayLugarCanal,
  mesaDelCanal,
} from '../../webview/puente/canal.js';
import { capaPuente } from '../../webview/puente/capa.js';

const SECRETO = 'texto-inventado-secreto';
const AYUDANTES = { a: 'Uno', b: 'Dos' };
// 2026-12-16 03:38 UTC = 15 de diciembre, 21:38, en la Ciudad de México
const TS = Date.UTC(2026, 11, 16, 3, 38);

const canal = (mensajes: MandoCanal['mensajes'], extra: Partial<MandoCanal> = {}): MandoCanal => ({
  hay: true,
  ocultarTextos: false,
  mensajes,
  ...extra,
});
const status = (c: MandoCanal | undefined) => ({ canal: c }) as unknown as MandoStatus;

describe('la hora', () => {
  it('es la de la Ciudad de México, digital y de 24 horas', () => {
    expect(horaCdmx(TS)).toBe('21:38');
    expect(horaCdmx(Date.UTC(2026, 11, 15, 6, 5))).toBe('00:05');
    expect(diaCdmx(TS)).toContain('15');
  });
});

describe('la pieza del piso', () => {
  const dibuja = (m: CanalMesa, t = 0) => {
    const c = new Lienzo(CANAL_CAJA.w, CANAL_CAJA.h);
    drawCanal(c, 0, 0, t, m);
    return JSON.stringify(c.px);
  };

  it('solo recibe quién, cuándo y si avisa: el texto ni le llega', () => {
    const m = mesaDelCanal(canal([{ de: 'b', ts: TS, texto: SECRETO }]), true);
    expect(m).toEqual({ ultimo: 'b', hora: '21:38', avisa: true });
    expect(mesaDelCanal(canal([]), true)).toEqual({ ultimo: null, hora: null, avisa: false });
    expect(mesaDelCanal(undefined, false)).toBeNull();
  });

  it('se ve distinto según quién habló, y parpadea al llegar un mensaje', () => {
    const a = dibuja({ ultimo: 'a', hora: '21:38', avisa: false });
    const b = dibuja({ ultimo: 'b', hora: '21:38', avisa: false });
    expect(a).not.toBe(b);
    expect(dibuja({ ultimo: null, hora: null, avisa: false })).not.toBe(a);
    const orilla = (avisa: boolean, t: number) => {
      const c = new Lienzo(CANAL_CAJA.w, CANAL_CAJA.h);
      drawCanal(c, 0, 0, t, { ultimo: 'a', hora: '21:38', avisa });
      return c.px[3][10];
    };
    expect(orilla(true, 0)).not.toBe(orilla(true, 4));
    expect(orilla(false, 0)).toBe(orilla(false, 4));
  });

  it('no se sale de su caja en ningún cuadro', () => {
    for (const ultimo of ['a', 'b', null] as const)
      for (let t = 0; t < 80; t++) {
        const c = new Lienzo(CANAL_CAJA.w + 20, CANAL_CAJA.h + 20);
        drawCanal(c, 10, 10, t, { ultimo, hora: '21:38', avisa: !!ultimo });
        c.px.forEach((fila, y) =>
          fila.forEach((col, x) => {
            const dentro = x >= 10 && x < 10 + CANAL_CAJA.w && y >= 10 && y < 10 + CANAL_CAJA.h;
            if (col && !dentro) throw new Error(`fuera de la caja: ${x - 10},${y - 10} t=${t}`);
          }),
        );
      }
  });

  it('cabe en el plano de fábrica, sobre piso y sin encimarse con ningún mueble', () => {
    const plano = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', '..', 'planos', 'piso.json'), 'utf8'),
    ) as {
      cols: number;
      rows: number;
      tiles: TileType[];
      furniture: { type: string; col: number; row: number }[];
    };
    const mapa = Array.from({ length: plano.rows }, (_, r) =>
      plano.tiles.slice(r * plano.cols, (r + 1) * plano.cols),
    );
    expect(hayLugarCanal(mapa, { x: 112, y: 32 })).toBe(true);
    // En sus filas, cada mueble empieza después de ella o queda del otro lado de la puerta (columna 11)
    const x0 = 112 + CANAL_CAJA.x;
    const y0 = 32 + CANAL_CAJA.y;
    const vecinos = plano.furniture.filter(
      (f) => f.row * 16 >= y0 && f.row * 16 < y0 + CANAL_CAJA.h,
    );
    expect(vecinos.map((f) => f.type).sort()).toEqual(['AGENDA_CONSOLE', 'JUKEBOX_CLASSIC']);
    for (const f of vecinos)
      expect(f.col * 16 >= x0 + CANAL_CAJA.w || f.col < 11, f.type).toBe(true);
    // Un plano guardado sin ese cuarto: no se dibuja flotando en la nada
    const sinCuarto = mapa.map((f, r) => (r >= 16 ? f.map(() => TileType.VOID) : f));
    expect(hayLugarCanal(sinCuarto, { x: 112, y: 32 })).toBe(false);
    expect(hayLugarCanal(mapa.slice(0, 10), { x: 112, y: 32 })).toBe(false);
  });

  it('sale en la capa del Puente solo si hay canal, y se puede tocar', () => {
    const entrada = {
      o: { x: 0, y: 0 },
      t: 0,
      fuentes: { hoy: '2026-12-15' },
      hora: '21:40',
      avisando: false,
      candado: null,
      cable: null,
    };
    const tipos = (c?: CanalMesa | null) => capaPuente({ ...entrada, canal: c }).map((f) => f.type);
    expect(tipos({ ultimo: 'a', hora: '21:38', avisa: false })).toContain(MANDO_CANAL);
    expect(tipos(null)).not.toContain(MANDO_CANAL);
    expect(tipos()).not.toContain(MANDO_CANAL);
    expect(isMandoFurniture(MANDO_CANAL)).toBe(true);
  });
});

describe('el letrero', () => {
  it('dice quién y a qué hora, nunca el texto', () => {
    const c = canal([{ de: 'a', ts: TS, texto: SECRETO }]);
    expect(canalLetrero(c, AYUDANTES)).toBe('Canal · Uno, 21:38');
    expect(canalLetrero(canal([]), AYUDANTES)).toBe('Canal · sin mensajes');
    mandoStore.setStatus(status(c));
    expect(mandoHint(MANDO_CANAL)).toContain('21:38');
    expect(mandoHint(MANDO_CANAL)).not.toContain(SECRETO);
  });
});

describe('el aviso de mensaje nuevo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(TS + 60_000);
    mandoStore.close();
    mandoStore.setStatus(status(undefined));
    mandoStore.openFor(MANDO_CANAL); // apaga el de la prueba anterior
    mandoStore.close();
  });
  afterEach(() => {
    mandoStore.close();
    vi.useRealTimers();
  });
  const hasta = () => mandoStore.get().canalAvisaHasta;

  it('no avisa por lo que ya estaba al abrir la página; sí por el siguiente', () => {
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS }])));
    expect(hasta()).toBeUndefined();
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS }])));
    expect(hasta()).toBeUndefined();
    mandoStore.setStatus(
      status(
        canal([
          { de: 'a', ts: TS },
          { de: 'b', ts: TS + 1000 },
        ]),
      ),
    );
    expect(hasta()).toBe(Date.now() + CANAL_AVISO_MS);
  });

  it('avisa del primero de todos y se calla al tocar la pieza, que abre su pestaña', () => {
    mandoStore.setStatus(status(canal([])));
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS }])));
    expect(hasta()).toBeDefined();
    mandoStore.openFor(MANDO_CANAL);
    expect(mandoStore.get()).toMatchObject({ open: true, tab: 'canal' });
    expect(hasta()).toBeUndefined();
  });

  it('con la plática a la vista no avisa', () => {
    mandoStore.setStatus(status(canal([])));
    mandoStore.openFor(MANDO_CANAL);
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS }])));
    expect(hasta()).toBeUndefined();
  });

  it('al llegar un estado sin textos, la página suelta los que tenía', () => {
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS, texto: SECRETO }])));
    expect(JSON.stringify(mandoStore.get())).toContain(SECRETO);
    mandoStore.setStatus(status(canal([{ de: 'a', ts: TS }])));
    expect(JSON.stringify(mandoStore.get())).not.toContain(SECRETO);
  });
});

describe('el panel', () => {
  const pinta = (c: MandoCanal | undefined, abierto = true, conClave = true) =>
    renderToStaticMarkup(
      createElement(MandoCanalVista, {
        canal: c,
        ayudantes: AYUDANTES,
        conClave,
        abierto,
        hasta: undefined,
        send: () => {},
      }),
    );

  it('pinta el texto como texto, nunca como HTML', () => {
    const html = pinta(
      canal([{ de: 'a', ts: TS, texto: '<img src=x onerror=alert(1)><b>hola</b>' }]),
    );
    expect(html).not.toMatch(/<img|<b>/);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('la más nueva va abajo, con su nombre y su hora', () => {
    const html = pinta(
      canal([
        { de: 'a', ts: TS - 60_000, texto: 'primero' },
        { de: 'b', ts: TS, texto: 'segundo', cortado: true },
      ]),
    );
    expect(html.indexOf('primero')).toBeLessThan(html.indexOf('segundo'));
    for (const s of ['Uno', 'Dos', '21:37', '21:38', 'recortado']) expect(html).toContain(s);
  });

  it('con el candado cerrado no pinta un texto aunque lo tuviera, y el interruptor no se puede apagar', () => {
    const c = canal([{ de: 'a', ts: TS, texto: SECRETO }], { ocultarTextos: true });
    const html = pinta(c, false);
    expect(html).not.toContain(SECRETO);
    expect(html).toContain('Texto oculto');
    expect(html).toMatch(/<button[^>]*disabled=""/);
    expect(pinta({ ...c, ocultarTextos: false }, false)).not.toMatch(/<button[^>]*disabled=""/);
  });

  it('sin clave: interruptor bloqueado y prendido, dice dónde ponerla, y se ven quién y la hora', () => {
    const c = canal([{ de: 'a', ts: TS, texto: SECRETO }], { ocultarTextos: false });
    for (const abierto of [false, true]) {
      const html = pinta(c, abierto, false);
      expect(html).toMatch(/<button[^>]*disabled=""/);
      expect(html).toContain('Ocultar textos: sí');
      expect(html).toContain('Primero ponle una clave al candado, aquí arriba');
      for (const s of ['Uno', '21:38', 'Texto oculto']) expect(html).toContain(s);
      expect(html).not.toContain(SECRETO);
    }
  });

  it('solo lectura: ni dónde escribir ni cómo marcar leído', () => {
    const html = pinta(canal([{ de: 'a', ts: TS, texto: 'hola' }]));
    expect(html).not.toMatch(/<input|<textarea|<form/);
    expect(html.match(/<button/g)).toHaveLength(1);
  });

  it('sin mensajes, sin carpeta y sin canal lo dice', () => {
    expect(pinta(canal([]))).toContain('Todavía no hay mensajes');
    expect(pinta(canal([], { hay: false }))).toContain('todavía no hay canal');
    expect(pinta(undefined)).toContain('no lee el canal');
  });
});
