import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { findPath, isWalkable } from '../../../../webview-ui/src/office/layout/tileMap.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_HELPER_A,
  MANDO_HELPER_B,
  MANDO_HELPER_VISITA_A,
  MANDO_HELPER_VISITA_B,
} from '../../webview/constants.js';
import {
  desvanecer,
  escenaMando,
  flotanteSprite,
  rodanteSprite,
} from '../../webview/personajes/escena.js';
import type { HelperEstado, HelperId } from '../../webview/personajes/estados.js';
import {
  libreCerca,
  type MundoPaseo,
  PaseoAyudantes,
  pisoDe,
  type PoseAyudante,
} from '../../webview/personajes/paseo.js';
import { rinconesAzotea } from '../../webview/personajes/vivo.js';
import { PARK } from '../../webview/puente/dibujo.js';

/** Un cuarto vacío de 12 x 9 con muro alrededor. */
function cuarto(cols = 12, rows = 9): TileType[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? TileType.WALL : TileType.FLOOR_1,
    ),
  );
}

/** Un generador fijo, para que el paseo se repita igual. */
function semilla(n = 7): () => number {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const CASA = { a: { x: 40, y: 61 }, b: { x: 120, y: 61 } };
const QUIETOS: Record<HelperId, HelperEstado> = { a: 'esperando', b: 'trabajando' };
/** Minuto 5: los dos en el HQ. */
const FUERA_DE_TURNO = new Date(2026, 11, 11, 22, 5, 0);
/** Minuto 20: el que flota está en la azotea. */
const TURNO_A = new Date(2026, 11, 11, 22, 20, 0);
/** Minuto 50: el de ruedas está en la azotea. */
const TURNO_B = new Date(2026, 11, 11, 22, 50, 0);

function hq(extra: Partial<MundoPaseo> = {}): MundoPaseo {
  return {
    piso: 'mando',
    mapa: cuarto(),
    bloqueadas: new Set(),
    puerta: { col: 1, row: 1 },
    casa: CASA,
    hayAzotea: true,
    ahora: FUERA_DE_TURNO,
    ...extra,
  };
}

/** Corre `seg` segundos en pasos de 1/20 y devuelve cada pose. */
function correr(
  p: PaseoAyudantes,
  m: MundoPaseo,
  seg: number,
  estados: Record<HelperId, HelperEstado> = QUIETOS,
): Array<Record<HelperId, PoseAyudante | null>> {
  const out = [];
  for (let i = 0; i < seg * 20; i++) out.push(p.update(0.05, m, estados));
  return out;
}

describe('en qué piso anda cada ayudante', () => {
  it('cada uno sube a la azotea en su turno, nunca los dos a la vez', () => {
    expect(pisoDe('a', 'esperando', FUERA_DE_TURNO, true)).toBe('mando');
    expect(pisoDe('b', 'esperando', FUERA_DE_TURNO, true)).toBe('mando');
    expect(pisoDe('a', 'trabajando', TURNO_A, true)).toBe('azotea');
    expect(pisoDe('b', 'trabajando', TURNO_A, true)).toBe('mando');
    expect(pisoDe('a', 'esperando', TURNO_B, true)).toBe('mando');
    expect(pisoDe('b', 'esperando', TURNO_B, true)).toBe('azotea');
    for (let m = 0; m < 60; m++) {
      const d = new Date(2026, 11, 11, 3, m, 0);
      const arriba = (['a', 'b'] as const).filter(
        (id) => pisoDe(id, 'esperando', d, true) === 'azotea',
      );
      expect(arriba.length).toBeLessThanOrEqual(1);
    }
  });

  it('con algo que avisar se queda en el HQ, y sin azotea nunca sube', () => {
    expect(pisoDe('a', 'avisando', TURNO_A, true)).toBe('mando');
    expect(pisoDe('a', 'esperando', TURNO_A, false)).toBe('mando');
  });
});

describe('el paseo en el HQ', () => {
  it('al abrir el piso cada uno está en su consola, y al rato sale a pasear y regresa', () => {
    const p = new PaseoAyudantes(semilla());
    const m = hq();
    const [primero] = correr(p, m, 0.05);
    expect(primero.a).toMatchObject({ x: 40, y: 61, enCasa: true, visible: 1 });
    expect(primero.b).toMatchObject({ x: 120, y: 61, enCasa: true });
    const poses = correr(p, m, 240);
    // Salieron de su consola y anduvieron
    expect(poses.some((q) => q.a?.moviendo)).toBe(true);
    expect(poses.some((q) => q.b?.moviendo)).toBe(true);
    expect(poses.some((q) => q.a && Math.hypot(q.a.x - 40, q.a.y - 61) > 20)).toBe(true);
    // Y volvieron justo a su lugar
    const enCasa = poses.filter((q) => q.a?.enCasa);
    expect(enCasa.length).toBeGreaterThan(0);
    for (const q of enCasa) expect(q.a).toMatchObject({ x: 40, y: 61 });
  });

  it('sale a pasear aunque cerca de su consola casi todo el piso sea de otro cuarto', () => {
    // Un pasillo angosto (columnas 1-2) junto a un cuarto grande sin puerta hacia él
    const mapa = cuarto(20, 12);
    for (let r = 0; r < 12; r++) mapa[r][3] = TileType.WALL;
    for (let n = 1; n <= 5; n++) {
      const p = new PaseoAyudantes(semilla(n));
      const m = hq({ mapa, casa: { a: { x: 24, y: 45 }, b: { x: 40, y: 157 } } });
      const poses = correr(p, m, 120);
      expect(poses.some((q) => q.a && !q.a.enCasa && q.a.moviendo)).toBe(true);
      for (const q of poses) if (q.a) expect(Math.floor(q.a.x / 16)).toBeLessThan(3);
    }
  });

  it('nunca pisa un muro ni una loseta ocupada', () => {
    const p = new PaseoAyudantes(semilla(3));
    const bloqueadas = new Set(['5,4', '6,4', '5,5', '6,5']);
    const m = hq({ bloqueadas });
    for (const q of correr(p, m, 300))
      for (const id of ['a', 'b'] as const) {
        const pose = q[id];
        if (!pose || pose.enCasa) continue;
        const col = Math.floor(pose.x / 16);
        const row = Math.floor(pose.y / 16);
        expect(m.mapa[row][col]).not.toBe(TileType.WALL);
        // Puede pasar rozando la orilla de una ocupada (el tramo final a su consola), nunca por en medio
        if (pose.moviendo) expect(bloqueadas.has(`${col},${row}`) && pose.x % 16 === 8).toBe(false);
      }
  });

  it('con algo que avisar vuelve de inmediato a su consola, corriendo, y se queda ahí', () => {
    const p = new PaseoAyudantes(semilla());
    const m = hq();
    // Que salga a pasear
    let poses = correr(p, m, 120);
    let i = 0;
    while (!poses[poses.length - 1].a || poses[poses.length - 1].a!.enCasa) {
      poses = correr(p, m, 1);
      if (++i > 300) throw new Error('no salió a pasear');
    }
    const avisa = { ...QUIETOS, a: 'avisando' as const };
    const siguiente = p.update(0.05, m, avisa);
    expect(siguiente.a?.moviendo).toBe(true);
    expect(siguiente.a?.prisa).toBe(true);
    const despues = correr(p, m, 20, avisa);
    const llego = despues.findIndex((q) => q.a?.enCasa);
    expect(llego).toBeGreaterThan(-1);
    // Y mientras avisa ya no sale
    for (const q of despues.slice(llego)) expect(q.a).toMatchObject({ x: 40, y: 61, enCasa: true });
  });
});

describe('entre el HQ y la azotea', () => {
  it('en el HQ, al empezar su turno camina al elevador y desaparece; el otro sigue', () => {
    const p = new PaseoAyudantes(semilla());
    const m = hq();
    correr(p, m, 1);
    const poses = correr(p, { ...m, ahora: TURNO_A }, 30);
    const fin = poses[poses.length - 1];
    expect(fin.a).toBeNull();
    expect(fin.b).not.toBeNull();
    // Se fue desvaneciendo
    expect(poses.some((q) => q.a && q.a.visible > 0 && q.a.visible < 1)).toBe(true);
  });

  it('en la azotea solo está el de turno, caminando libre; al acabar su turno se va', () => {
    const p = new PaseoAyudantes(semilla());
    const azotea: MundoPaseo = {
      ...hq({ ahora: TURNO_A }),
      piso: 'azotea',
      casa: null,
      mapa: cuarto(20, 12),
    };
    const poses = correr(p, azotea, 60);
    expect(poses[0].a).not.toBeNull();
    expect(poses[0].b).toBeNull();
    expect(poses.every((q) => q.b === null)).toBe(true);
    expect(poses.some((q) => q.a?.moviendo)).toBe(true);
    const fin = correr(p, { ...azotea, ahora: FUERA_DE_TURNO }, 30);
    expect(fin[fin.length - 1].a).toBeNull();
  });

  it('en la azotea su rincón es la percha o la estación; si falta alguna, solo pasean', () => {
    const percha = { uid: 'p', type: 'AZOTEA_PERCHA', col: 10, row: 4 };
    const estacion = { uid: 'e', type: 'AZOTEA_ESTACION', col: 4, row: 4 };
    expect(rinconesAzotea([percha])).toBeNull();
    const casa = rinconesAzotea([percha, estacion])!;
    expect(casa).toEqual({ a: { x: 176, y: 98 }, b: { x: 80, y: 102 } });
    const p = new PaseoAyudantes(semilla());
    const azotea: MundoPaseo = {
      ...hq({ ahora: TURNO_A }),
      piso: 'azotea',
      casa,
      mapa: cuarto(20, 12),
    };
    const poses = correr(p, azotea, 240);
    expect(poses.some((q) => q.a?.enCasa && q.a.x === 176 && q.a.y === 98)).toBe(true);
    expect(poses.some((q) => q.a?.moviendo)).toBe(true);
    expect(poses.every((q) => q.b === null)).toBe(true);
  });

  it('si estando en la azotea le toca avisar, se va; en el HQ aparece en el elevador y corre a su consola', () => {
    const p = new PaseoAyudantes(semilla());
    const azotea: MundoPaseo = { ...hq({ ahora: TURNO_A }), piso: 'azotea', casa: null };
    correr(p, azotea, 5);
    const avisa = { ...QUIETOS, a: 'avisando' as const };
    const arriba = correr(p, azotea, 30, avisa);
    expect(arriba[arriba.length - 1].a).toBeNull();

    const abajo = new PaseoAyudantes(semilla());
    const m = hq({ ahora: TURNO_A });
    correr(abajo, m, 1);
    const poses = correr(abajo, m, 20, avisa);
    const aparece = poses.find((q) => q.a);
    // Aparece junto al elevador (1,1)
    expect(aparece?.a && Math.floor(aparece.a.x / 16)).toBe(1);
    expect(poses.some((q) => q.a?.prisa)).toBe(true);
    expect(poses[poses.length - 1].a).toMatchObject({ x: 40, y: 61, enCasa: true });
  });
});

describe('cómo se ven andando', () => {
  it('sin paseo se dibujan parados donde siempre; con paseo, donde andan', () => {
    const base = {
      ancla: { x: 100, y: 100, zY: 164 },
      timeSec: 1,
      agentes: [],
      abierto: false,
      hablando: false,
      local: 'b' as const,
    };
    const quietos = escenaMando(base).instancias;
    const a0 = quietos.find((f) => f.type === MANDO_HELPER_A)!;
    const andando = escenaMando({
      ...base,
      timeSec: 1.5,
      poses: {
        a: { x: 300, y: 200, moviendo: true, dir: -1, prisa: false, visible: 1, enCasa: false },
        b: null,
      },
    }).instancias;
    const a1 = andando.find((f) => f.type === MANDO_HELPER_A)!;
    expect(a1.zY).toBe(200);
    expect(a1.x).not.toBe(a0.x);
    expect(andando.some((f) => f.type === MANDO_HELPER_B)).toBe(false);
  });

  it('en la azotea son de visita: otro tipo, que no abre el panel del HQ', () => {
    const e = escenaMando({
      ancla: null,
      timeSec: 2,
      agentes: [],
      abierto: false,
      hablando: false,
      local: 'b',
      visita: true,
      poses: {
        a: null,
        b: { x: 50, y: 50, moviendo: false, dir: 1, prisa: false, visible: 1, enCasa: false },
      },
    });
    expect(e.instancias.map((f) => f.type)).toEqual([MANDO_HELPER_VISITA_B]);
    expect(e.instancias.some((f) => f.type === MANDO_HELPER_VISITA_A)).toBe(false);
  });

  it('el que flota sube y baja más al andar; el de ruedas gira las ruedas', () => {
    const alturas = new Set<number>();
    for (let t = 0; t < 30; t++) {
      const s = flotanteSprite('esperando', t, [], { dir: 1, prisa: false });
      alturas.add(s.findIndex((fila) => fila.some((c) => c !== '')));
    }
    expect(alturas.size).toBeGreaterThan(2);
    const r0 = JSON.stringify(rodanteSprite('esperando', 0, [], { dir: 1, prisa: false }));
    const r1 = JSON.stringify(rodanteSprite('esperando', 2, [], { dir: 1, prisa: false }));
    expect(r0).not.toBe(r1);
  });

  it('al aparecer se materializa por partes', () => {
    const s = flotanteSprite('esperando', 0, []);
    const cuenta = (x: typeof s) => x.flat().filter((c) => c !== '').length;
    expect(cuenta(desvanecer(s, 1))).toBe(cuenta(s));
    expect(cuenta(desvanecer(s, 0))).toBe(0);
    const medio = cuenta(desvanecer(s, 0.5));
    expect(medio).toBeGreaterThan(0);
    expect(medio).toBeLessThan(cuenta(s));
  });
});

describe('el Puente de la maqueta', () => {
  it('desde su consola, cada uno llega caminando al resto del HQ', () => {
    const plano = JSON.parse(
      readFileSync(new URL('../../planos/piso.json', import.meta.url), 'utf8'),
    ) as {
      cols: number;
      rows: number;
      tiles: TileType[];
      furniture: Array<{ type: string; col: number; row: number }>;
    };
    const mapa = Array.from({ length: plano.rows }, (_, r) =>
      plano.tiles.slice(r * plano.cols, (r + 1) * plano.cols),
    );
    const puente = plano.furniture.find((f) => f.type === 'MANDO_BRIDGE')!;
    const guia = plano.furniture.find((f) => f.type === 'MANDO_GUIDE')!;
    const bloqueadas = new Set<string>();
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++) bloqueadas.add(`${guia.col + c},${guia.row + r}`);
    // El cuarto de abajo
    const destino = { col: 16, row: 15 };
    expect(isWalkable(destino.col, destino.row, mapa, bloqueadas)).toBe(true);
    for (const id of ['a', 'b'] as const) {
      const casa = { x: puente.col * 16 + PARK[id].x, y: puente.row * 16 + PARK[id].y };
      const t = libreCerca(
        { col: Math.floor(casa.x / 16), row: Math.floor(casa.y / 16) },
        mapa,
        bloqueadas,
      );
      expect(t).not.toBeNull();
      expect(
        findPath(t!.col, t!.row, destino.col, destino.row, mapa, bloqueadas).length,
      ).toBeGreaterThan(0);
    }
  });
});

/** Un elevador de mentira: abre medio segundo después de que alguien lo pide y cierra medio segundo después de soltarlo. */
function elevadorFalso() {
  const pide = new Set<string>();
  let abre = 0; // 0 cerrado … 1 abierto
  const log: string[] = [];
  const el = {
    log,
    pedir: (q: string) => {
      if (!pide.has(q)) log.push(`pedir ${q}`);
      pide.add(q);
    },
    soltar: (q: string) => {
      log.push(`soltar ${q}`);
      pide.delete(q);
    },
    abierto: () => abre >= 1,
    cerrado: () => abre <= 0,
    cabina: (lugar: number) => ({ x: 24 + lugar, y: 27 }),
    zCabina: 35,
    traer: (de: string) => log.push(`traer ${de}`),
    enviar: (a: string) => log.push(`enviar ${a}`),
    paso: (dt: number) => {
      abre = Math.max(0, Math.min(1, abre + (pide.size ? dt : -dt) * 2));
    },
  };
  return el;
}

/** Como `correr`, pero el elevador de mentira también avanza. */
function correrCon(
  p: PaseoAyudantes,
  m: MundoPaseo,
  el: ReturnType<typeof elevadorFalso>,
  seg: number,
  estados: Record<HelperId, HelperEstado> = QUIETOS,
): Array<Record<HelperId, PoseAyudante | null>> {
  const out = [];
  for (let i = 0; i < seg * 20; i++) {
    el.paso(0.05);
    out.push(p.update(0.05, m, estados));
  }
  return out;
}

describe('con la pieza del elevador', () => {
  it('se va: camina a la puerta, lo llama, entra a la cabina, lo suelta y se va cuando cierra; nunca se desvanece', () => {
    const el = elevadorFalso();
    const p = new PaseoAyudantes(semilla());
    const m = hq({ puerta: { col: 1, row: 2 }, elevador: el });
    correrCon(p, m, el, 1);
    const poses = correrCon(p, { ...m, ahora: TURNO_A }, el, 40);
    expect(poses[poses.length - 1].a).toBeNull();
    expect(poses.every((q) => !q.a || q.a.visible === 1)).toBe(true);
    // Estuvo en la cabina, detrás de las puertas
    expect(poses.some((q) => q.a?.z === 35 && q.a.x === 25)).toBe(true);
    expect(el.log).toEqual(['pedir ayudante:a', 'soltar ayudante:a', 'enviar azotea']);
    // Se fue con las puertas ya cerradas
    const ultimo = poses.findLastIndex((q) => q.a);
    expect(ultimo).toBeGreaterThan(0);
  });

  it('llega: aparece en la cabina, trae el elevador desde el otro piso y sale caminando cuando abre', () => {
    const el = elevadorFalso();
    const p = new PaseoAyudantes(semilla());
    const azotea: MundoPaseo = {
      ...hq({ ahora: FUERA_DE_TURNO, puerta: { col: 1, row: 2 }, elevador: el }),
      piso: 'azotea',
      casa: null,
      mapa: cuarto(20, 12),
    };
    // Al abrir la página no hay nadie; empieza su turno con la página abierta
    expect(correrCon(p, azotea, el, 1).every((q) => q.a === null)).toBe(true);
    const poses = correrCon(p, { ...azotea, ahora: TURNO_A }, el, 10);
    expect(poses.find((q) => q.a)?.a).toMatchObject({ x: 25, z: 35, visible: 1 });
    expect(el.log.slice(0, 2)).toEqual(['traer mando', 'pedir ayudante:a']);
    expect(el.log).toContain('soltar ayudante:a');
    const fuera = poses.findIndex((q) => q.a && q.a.z === undefined);
    expect(fuera).toBeGreaterThan(0);
    // No salió con las puertas cerradas: medio segundo para abrir
    expect(fuera).toBeGreaterThanOrEqual(10);
  });
});
