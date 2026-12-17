import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { EstudioStatus, EstudioTrabajo } from '../../../../core/src/messages.js';
import { OfficeState } from '../../../../webview-ui/src/office/engine/officeState.js';
import { furnitureTargetAt } from '../../../../webview-ui/src/office/hint/furnitureTargets.js';
import { buildDynamicCatalog } from '../../../../webview-ui/src/office/layout/furnitureCatalog.js';
import type {
  FurnitureInstance,
  OfficeLayout,
  SpriteData,
} from '../../../../webview-ui/src/office/types.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  ARO_PRENDIDO,
  CAMARA_CUENTA,
  CAMARA_REC,
  DIGITO,
  EDICION_PANTALLA,
  ESTUDIO_CAMARA,
  ESTUDIO_EDICION,
  ESTUDIO_LUZ,
  ESTUDIO_LUZ_APAGADA,
  ESTUDIO_MICRO,
  ESTUDIO_ROTULO,
  ESTUDIO_TYPES,
  MICRO_ARO,
  MICRO_CUENTA,
  NEON,
  NEON_TENUE,
  REC,
  REC_APAGADO,
  ROTULO_CUENTA,
  ROTULO_TEXTO,
} from '../../webview/constants.js';
import {
  applyEstudioFurniture,
  camaraSprite,
  edicionSprite,
  microSprite,
  rotuloSprite,
} from '../../webview/estudioFurniture.js';
import { EstudioPanel } from '../../webview/EstudioPanel.js';
import { estudioStore, isEstudioFurniture } from '../../webview/estudioStore.js';
import { cuenta, hintEstudio, horaLeida, resumen, textoRotulo } from '../../webview/estudioText.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..', '..', '..', '..');
const ASSETS = path.join(RAIZ, 'features', 'estudio', 'assets', 'furniture');

const trabajo = (
  carpeta: string,
  etapa: EstudioTrabajo['etapa'],
  extra: Partial<EstudioTrabajo> = {},
): EstudioTrabajo => ({
  clave: `t:${carpeta}`,
  carpeta,
  etapa,
  modificado: '2026-12-01T10:00:00.000Z',
  totalPreguntas: 0,
  preguntas: [],
  ...extra,
});

const MUESTRA: EstudioStatus = {
  type: 'estudioStatus',
  estado: 'ok',
  carpeta: '~/proyectos/videos',
  rotulo: 'Estudio',
  trabajos: [
    trabajo('2026-12-01-trailer', 'pedido'),
    trabajo('2026-11-25-batalla', 'enCurso', {
      totalPreguntas: 2,
      preguntas: [
        { clave: 'q1', texto: '¿Con música?' },
        { clave: 'q2', texto: '¿Subtítulos?', subido: true },
      ],
    }),
    trabajo('2026-11-20-intro', 'listo', { videos: 2 }),
  ],
  salidas: [{ carpeta: '2026-11-20-intro', videos: 2 }],
  videos: 2,
  enCurso: 't:2026-11-25-batalla',
  grabaciones: { estado: 'ok', total: 5, pendientes: 3 },
  plan: { archivo: 'PLAN.md', total: 1, pendientes: [{ clave: 'p1', texto: 'Grabar la intro' }] },
  leida: '2026-12-02T16:05:00.000Z',
};
const SIN_AJUSTES: EstudioStatus = {
  type: 'estudioStatus',
  estado: 'sinAjustes',
  rotulo: 'Estudio',
  trabajos: [],
  salidas: [],
  videos: 0,
};
const QUIETO: EstudioStatus = {
  ...MUESTRA,
  trabajos: [trabajo('2026-11-20-intro', 'listo', { videos: 2 })],
  enCurso: undefined,
  grabaciones: { estado: 'ok', total: 2, pendientes: 0 },
};

const blank = (w: number, h: number): SpriteData =>
  Array.from({ length: h }, () => new Array<string>(w).fill('#111111'));
const zona = (s: SpriteData, z: { x: number; y: number; w: number; h: number }) =>
  s.slice(z.y, z.y + z.h).map((r) => r.slice(z.x, z.x + z.w));
const tiene = (s: SpriteData, z: { x: number; y: number; w: number; h: number }, color: string) =>
  zona(s, z).some((r) => r.includes(color));

/** The studio's real drawings and manifests (made by arte/armar.py). */
const manifiestos = ESTUDIO_TYPES.map(
  (id) =>
    JSON.parse(fs.readFileSync(path.join(ASSETS, id, 'manifest.json'), 'utf8')) as {
      id: string;
      width: number;
      height: number;
      footprintW: number;
      footprintH: number;
      backgroundTiles: number;
      category: string;
    },
);

beforeAll(() => {
  // The light needs the catalog: on and off are different drawings
  buildDynamicCatalog({
    catalog: manifiestos.map((m) => ({ ...m, label: m.id, isDesk: false })),
    sprites: Object.fromEntries(manifiestos.map((m) => [m.id, blank(m.width, m.height)])),
  } as never);
});

afterEach(() => {
  estudioStore.close();
  estudioStore.setSender(undefined);
  estudioStore.setTab('trabajo');
});

describe('textos del estudio', () => {
  it('el rótulo dibuja mayúsculas sin acentos, con Ñ, y descarta lo que la fuente no tiene', () => {
    expect(textoRotulo('Estúdio de la montaña ✨')).toBe('ESTUDIO DE LA MONTAÑA');
    expect(textoRotulo('')).toBe('');
    expect(cuenta(undefined, 2)).toBe('--');
    expect(cuenta(7, 2)).toBe('7');
    expect(cuenta(1234, 3)).toBe('999');
    expect(horaLeida('2026-12-02T16:05:00')).toBe('16:05');
  });

  it('el resumen: etapas, luz, grabaciones y preguntas; sin leer, todo desconocido', () => {
    const r = resumen(MUESTRA);
    expect(r).toMatchObject({
      leido: true,
      enMarcha: true,
      videos: 2,
      grabaciones: 3,
      preguntas: 2,
    });
    expect(r.porEtapa).toEqual({ enCurso: 1, pedido: 1, listo: 1 });
    expect(r.enCurso?.carpeta).toBe('2026-11-25-batalla');
    expect(resumen(QUIETO).enMarcha).toBe(false);
    expect(resumen(SIN_AJUSTES)).toMatchObject({
      configurado: false,
      leido: false,
      enMarcha: false,
    });
    expect(
      resumen({ ...MUESTRA, grabaciones: { estado: 'sinAjustes' } }).grabaciones,
    ).toBeUndefined();
  });

  it('cada pieza dice su dato bajo el ratón, o qué falta', () => {
    expect(hintEstudio(ESTUDIO_ROTULO, MUESTRA)).toBe('Estudio: 2 videos terminados');
    expect(hintEstudio(ESTUDIO_EDICION, MUESTRA)).toBe('Edición: batalla (en curso)');
    expect(hintEstudio(ESTUDIO_CAMARA, MUESTRA)).toBe('Cámara: 3 grabaciones sin usar');
    expect(hintEstudio(ESTUDIO_LUZ, MUESTRA)).toBe('Luz prendida: 2 encargos abiertos');
    expect(hintEstudio(ESTUDIO_LUZ_APAGADA, QUIETO)).toBe('Luz apagada: nada en marcha');
    expect(hintEstudio(ESTUDIO_MICRO, MUESTRA)).toBe('Micrófono: 2 preguntas abiertas');
    expect(hintEstudio(ESTUDIO_CAMARA, SIN_AJUSTES)).toBe(
      'Estudio: falta poner la carpeta del proyecto',
    );
    expect(hintEstudio(ESTUDIO_ROTULO, { ...SIN_AJUSTES, estado: 'falta' })).toBe(
      'Estudio: no encuentro la carpeta',
    );
  });
});

describe('las piezas pintan su dato', () => {
  const r = resumen(MUESTRA);

  it('rótulo: el texto en neón (tenue sin carpeta) y los videos terminados en su contador', () => {
    const s = rotuloSprite(blank(32, 32), 'Estudio', r, 0);
    expect(tiene(s, ROTULO_TEXTO, NEON)).toBe(true);
    expect(tiene(s, ROTULO_CUENTA, DIGITO)).toBe(true);
    const apagado = rotuloSprite(blank(32, 32), 'Estudio', resumen(SIN_AJUSTES), 0);
    expect(tiene(apagado, ROTULO_TEXTO, NEON_TENUE)).toBe(true);
    expect(tiene(apagado, ROTULO_CUENTA, DIGITO)).toBe(false);
  });

  it('un rótulo largo corre como marquesina', () => {
    const a = rotuloSprite(blank(32, 32), 'Un nombre de canal muy largo', r, 0);
    const b = rotuloSprite(blank(32, 32), 'Un nombre de canal muy largo', r, 2);
    expect(zona(a, ROTULO_TEXTO)).not.toEqual(zona(b, ROTULO_TEXTO));
  });

  it('pantalla de edición: una barra por etapa, y nada si no se ha leído', () => {
    const s = edicionSprite(blank(32, 32), r, 0.7);
    const z = EDICION_PANTALLA;
    for (const i of [0, 1, 2])
      expect(s[z.y + 1 + i * 3].slice(z.x + 1, z.x + 4)).not.toContain('#111111');
    const vacia = edicionSprite(blank(32, 32), resumen(SIN_AJUSTES), 0);
    expect(tiene(vacia, z, DIGITO)).toBe(false);
  });

  it('cámara: grabaciones sin usar y la luz de grabar parpadea solo si hay', () => {
    const s = camaraSprite(blank(16, 32), r, 0);
    expect(tiene(s, CAMARA_CUENTA, DIGITO)).toBe(true);
    expect(s[CAMARA_REC.y][CAMARA_REC.x]).toBe(REC);
    expect(camaraSprite(blank(16, 32), r, 0.7)[CAMARA_REC.y][CAMARA_REC.x]).toBe(REC_APAGADO);
    expect(camaraSprite(blank(16, 32), resumen(QUIETO), 0)[CAMARA_REC.y][CAMARA_REC.x]).toBe(
      REC_APAGADO,
    );
  });

  it('micrófono: preguntas abiertas y su anillo prendido mientras haya', () => {
    const s = microSprite(blank(16, 32), r);
    expect(tiene(s, MICRO_CUENTA, DIGITO)).toBe(true);
    expect(tiene(s, MICRO_ARO, ARO_PRENDIDO)).toBe(true);
    expect(
      tiene(
        microSprite(blank(16, 32), resumen({ ...QUIETO, trabajos: [] })),
        MICRO_ARO,
        ARO_PRENDIDO,
      ),
    ).toBe(false);
  });

  it('la luz: prendida con trabajo en marcha (cambia de tipo, para su luz), apagada sin él; sin estado no cambia nada', () => {
    const inst = (type: string): FurnitureInstance => ({
      type,
      sprite: blank(16, 32),
      x: 0,
      y: 0,
      zY: 0,
    });
    const lista = [inst(ESTUDIO_LUZ_APAGADA), inst('PLANT')];
    const prendida = applyEstudioFurniture(lista, MUESTRA, 0);
    expect(prendida[0].type).toBe(ESTUDIO_LUZ);
    expect(prendida[1]).toBe(lista[1]);
    expect(applyEstudioFurniture([inst(ESTUDIO_LUZ)], QUIETO, 0)[0].type).toBe(ESTUDIO_LUZ_APAGADA);
    expect(applyEstudioFurniture(lista, undefined, 0)).toBe(lista);
  });
});

describe('clic en cada pieza', () => {
  function oficina(types: string[]) {
    const layout: OfficeLayout = {
      version: 1,
      cols: 20,
      rows: 4,
      tiles: new Array<TileType>(80).fill(TileType.FLOOR_1),
      furniture: [],
    };
    const os = new OfficeState(layout);
    os.furniture = types.map((type, i): FurnitureInstance => ({
      type,
      x: i * 8,
      y: 0,
      zY: 2,
      sprite: [
        ['p', 'p'],
        ['p', 'p'],
      ],
    }));
    return { os, at: (type: string): [number, number] => [types.indexOf(type) * 8 + 1, 1] };
  }

  it('cada pieza abre el panel y lo lee de nuevo; el micrófono abre los pendientes', () => {
    const enviados: { type: string }[] = [];
    estudioStore.setSender((m) => enviados.push(m));
    estudioStore.setStatus(MUESTRA);
    const tipos = [
      ESTUDIO_ROTULO,
      ESTUDIO_EDICION,
      ESTUDIO_CAMARA,
      ESTUDIO_LUZ_APAGADA,
      ESTUDIO_MICRO,
      'PLANT',
    ];
    const { os, at } = oficina(tipos);
    for (const t of tipos.slice(0, 5)) {
      const target = furnitureTargetAt(os, ...at(t), {
        openBoard: () => {},
        onIsaacDance: () => {},
      });
      expect(target?.hint).toBe(hintEstudio(t, MUESTRA));
      target!.open();
      expect(estudioStore.get()).toMatchObject({
        open: true,
        tab:
          t === ESTUDIO_MICRO
            ? 'pendientes'
            : t === ESTUDIO_ROTULO || t === ESTUDIO_EDICION
              ? 'catalogo'
              : 'trabajo',
      });
      estudioStore.close();
    }
    expect(enviados.filter((m) => m.type === 'refreshEstudio')).toHaveLength(5);
    expect(
      furnitureTargetAt(os, ...at('PLANT'), { openBoard: () => {}, onIsaacDance: () => {} }),
    ).toBeNull();
    expect(isEstudioFurniture(`${ESTUDIO_CAMARA}:2`)).toBe(true);
  });

  it('sin estado (página sin token) no abre nada', () => {
    const s = estudioStore as unknown as { state: { status?: EstudioStatus } };
    const antes = s.state.status;
    s.state.status = undefined;
    estudioStore.open();
    expect(estudioStore.get().open).toBe(false);
    s.state.status = antes;
  });
});

describe('el panel', () => {
  const pintar = (
    status: EstudioStatus,
    tab: 'catalogo' | 'trabajo' | 'pendientes' = 'trabajo',
  ) => {
    estudioStore.setStatus(status);
    estudioStore.open(tab);
    return renderToStaticMarkup(createElement(EstudioPanel));
  };

  it('el catálogo es la primera pestaña y se ve aunque falte la carpeta del proyecto', () => {
    const html = pintar({ ...MUESTRA, estado: 'sinAjustes' }, 'catalogo');
    expect(html.indexOf('Catálogo')).toBeGreaterThan(-1);
    expect(html.indexOf('Catálogo')).toBeLessThan(html.indexOf('>Videos<'));
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Leyendo el catálogo');
    expect(html).not.toContain('todavía no sabe qué proyecto leer');
  });

  it('las etapas con sus encargos, cifras y lo que está en curso', () => {
    const html = pintar(MUESTRA);
    expect(html).toContain('En curso (1)');
    expect(html).toContain('Pedido (1)');
    expect(html).toContain('Listo (1)');
    expect(html).toContain('grabaciones sin usar');
    expect(html).toContain('batalla');
    expect(html).toContain('Actualizar');
  });

  it('los pendientes: «Subir a la Lista» solo en lo que no está arriba', () => {
    const html = pintar(MUESTRA, 'pendientes');
    expect(html).toContain('¿Con música?');
    expect(html).toContain('En la Lista');
    expect(html).toContain('Grabar la intro');
    expect(html.match(/Subir a la Lista/g)).toHaveLength(2);
  });

  it('sin carpeta: explica cómo ponerla', () => {
    const html = pintar(SIN_AJUSTES);
    expect(html).toContain('estudio.json');
    expect(html).toContain('carpeta');
    expect(html).not.toContain('Subir a la Lista');
  });
});

describe('el plano de la planta baja', () => {
  const plano = JSON.parse(
    fs.readFileSync(
      path.join(RAIZ, 'webview-ui', 'public', 'assets', 'default-layout-1.json'),
      'utf8',
    ),
  ) as {
    cols: number;
    rows: number;
    tiles: number[];
    furniture: { uid: string; type: string; col: number; row: number }[];
  };
  const m = new Map(manifiestos.map((x) => [x.id, x]));
  const piezas = plano.furniture.filter((f) => m.has(f.type));
  const huella = (
    f: { type: string; col: number; row: number },
    w: number,
    h: number,
    fondo = 0,
  ) => {
    const out: string[] = [];
    for (let dy = fondo; dy < h; dy++)
      for (let dx = 0; dx < w; dx++) out.push(`${f.col + dx},${f.row + dy}`);
    return out;
  };
  const piso = (c: number, r: number) => {
    const t = plano.tiles[r * plano.cols + c];
    return t !== TileType.WALL && t !== TileType.VOID && t !== undefined;
  };

  it('las cinco piezas están dentro del cuarto, sobre piso y sin encimarse con nada', () => {
    expect(piezas.map((p) => p.type).sort()).toEqual(
      [ESTUDIO_CAMARA, ESTUDIO_EDICION, ESTUDIO_LUZ_APAGADA, ESTUDIO_MICRO, ESTUDIO_ROTULO].sort(),
    );
    // The doll stays in its room; the crying-child picture on the wall does not come back
    expect(plano.furniture.filter((f) => f.type === 'ISAAC')).toMatchObject([{ col: 39, row: 23 }]);
    expect(plano.furniture.some((f) => f.type === 'ZONE_SIGN_ERROR')).toBe(false);
    const pared = plano.furniture.filter(
      (f) => f.col >= 37 && f.col <= 42 && f.row >= 16 && f.row <= 17,
    );
    expect(pared.map((f) => f.type)).toEqual(['BASEMENT_DOOR']);
    // The other pieces in the room: the storage shelf (2x2) and the doll (1x1)
    const otras = plano.furniture.filter(
      (f) => !m.has(f.type) && f.col >= 37 && f.col <= 42 && f.row >= 18 && f.row <= 28,
    );
    expect(otras.map((f) => f.type).sort()).toEqual(['ISAAC', 'STORAGE_SHELF']);
    const usadas = new Set(
      otras.flatMap((f) => (f.type === 'ISAAC' ? huella(f, 1, 1) : huella(f, 2, 2))),
    );
    for (const p of piezas) {
      const x = m.get(p.type)!;
      for (const k of huella(p, x.footprintW, x.footprintH)) {
        const [c, r] = k.split(',').map(Number);
        expect(c >= 37 && c <= 42 && r >= 18 && r <= 28, `${p.type} ${k}`).toBe(true);
        expect(piso(c, r), `${p.type} ${k}`).toBe(true);
        expect(usadas.has(k), `${p.type} ${k}`).toBe(false);
        usadas.add(k);
      }
    }
  });

  it('se llega a pie a cada pieza desde la entrada, y el pasillo del centro queda libre', () => {
    const bloqueadas = new Set<string>();
    for (const f of plano.furniture) {
      const x = m.get(f.type);
      if (x)
        huella(f, x.footprintW, x.footprintH, x.backgroundTiles).forEach((k) => bloqueadas.add(k));
      else if (f.type === 'STORAGE_SHELF') huella(f, 2, 2, 1).forEach((k) => bloqueadas.add(k));
      else if (f.type === 'ISAAC') huella(f, 1, 1).forEach((k) => bloqueadas.add(k));
    }
    for (let r = 18; r <= 28; r++)
      for (const c of [39, 40])
        expect(bloqueadas.has(`${c},${r}`), `${c},${r}`).toBe(c === 39 && r === 23);
    // BFS from the room's entry (39, 17) over floor inside the room
    const vistos = new Set<string>(['39,17']);
    const cola: [number, number][] = [[39, 17]];
    while (cola.length) {
      const [c, r] = cola.shift()!;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n: [number, number] = [c + dc, r + dr];
        const k = `${n[0]},${n[1]}`;
        if (vistos.has(k) || n[0] < 37 || n[0] > 42 || n[1] < 17 || n[1] > 28) continue;
        if (!piso(n[0], n[1]) || bloqueadas.has(k)) continue;
        vistos.add(k);
        cola.push(n);
      }
    }
    for (const p of piezas) {
      const x = m.get(p.type)!;
      const vecinos = huella(p, x.footprintW, x.footprintH).flatMap((k) => {
        const [c, r] = k.split(',').map(Number);
        return [`${c + 1},${r}`, `${c - 1},${r}`, `${c},${r + 1}`, `${c},${r - 1}`];
      });
      expect(
        vecinos.some((k) => vistos.has(k)),
        p.type,
      ).toBe(true);
    }
  });
});
