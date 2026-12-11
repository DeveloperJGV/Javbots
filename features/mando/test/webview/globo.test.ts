import { afterEach, describe, expect, it } from 'vitest';

import { OfficeState } from '../../../../webview-ui/src/office/engine/officeState.js';
import { furnitureTargetAt } from '../../../../webview-ui/src/office/hint/furnitureTargets.js';
import { TileType } from '../../../../webview-ui/src/office/types.js';
import {
  GLOBO_EN_ORDEN,
  GLOBO_PENDIENTE,
  GLOBO_SEG,
  MANDO_GLOBO,
  MANDO_HELPER_A,
  MANDO_HELPER_VISITA_A,
  MANDO_HELPER_VISITA_B,
} from '../../webview/constants.js';
import { isMandoFurniture, mandoHint, mandoStore, tocaVisita } from '../../webview/mandoStore.js';
import { escenaMando } from '../../webview/personajes/escena.js';
import {
  clearHelperState,
  type HelperEstado,
  type HelperId,
  setHelperState,
} from '../../webview/personajes/estados.js';
import { globosEn, globoSprite, olvidarGlobos } from '../../webview/personajes/globo.js';
import {
  type MundoPaseo,
  PaseoAyudantes,
  type PoseAyudante,
} from '../../webview/personajes/paseo.js';

function cuarto(cols = 12, rows = 9): TileType[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      r === 0 || c === 0 || r === rows - 1 || c === cols - 1 ? TileType.WALL : TileType.FLOOR_1,
    ),
  );
}

function semilla(n = 7): () => number {
  let s = n;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Minuto 20: el que flota está en la azotea. */
const TURNO_A = new Date(2026, 11, 11, 22, 20, 0);
const QUIETOS: Record<HelperId, HelperEstado> = { a: 'esperando', b: 'trabajando' };
const AZOTEA: MundoPaseo = {
  piso: 'azotea',
  mapa: cuarto(),
  bloqueadas: new Set(),
  puerta: { col: 1, row: 1 },
  casa: null,
  hayAzotea: true,
  ahora: TURNO_A,
};

const escenaVisita = (a: PoseAyudante | null, globos: Record<HelperId, boolean>, visita = true) =>
  escenaMando({
    ancla: null,
    timeSec: 3,
    agentes: [],
    abierto: false,
    hablando: false,
    local: 'b',
    visita,
    poses: { a, b: null },
    globos,
  });

describe('el globito de los ayudantes en la azotea', () => {
  afterEach(() => {
    olvidarGlobos();
    clearHelperState('a');
    mandoStore.close();
  });

  it('un clic no abre el panel del HQ: pide el globito, que dura unos segundos', () => {
    expect(isMandoFurniture(MANDO_HELPER_VISITA_A)).toBe(true);
    expect(globosEn(10, GLOBO_SEG)).toEqual({ a: false, b: false });
    mandoStore.openFor(MANDO_HELPER_VISITA_B);
    expect(mandoStore.get().open).toBe(false);
    expect(globosEn(10, GLOBO_SEG)).toEqual({ a: false, b: true });
    expect(globosEn(10 + GLOBO_SEG - 0.1, GLOBO_SEG).b).toBe(true);
    expect(globosEn(10 + GLOBO_SEG, GLOBO_SEG).b).toBe(false);
  });

  it('se le atina aunque vaya corriendo: su caja y un poco alrededor; el HQ sigue con sus pixeles', () => {
    const f = {
      type: MANDO_HELPER_VISITA_A,
      x: 100,
      y: 50,
      sprite: [
        ['', ''],
        ['', ''],
      ],
    };
    expect(tocaVisita(f, 101, 51)).toBe(true);
    expect(tocaVisita(f, 98, 49)).toBe(true);
    expect(tocaVisita(f, 110, 51)).toBe(false);
    expect(tocaVisita({ ...f, type: MANDO_HELPER_A }, 101, 51)).toBe(false);
  });

  it('delante de una pieza de la azotea, el clic en él es suyo; junto a él, sigue siendo de la pieza', () => {
    const os = new OfficeState({
      version: 1,
      cols: 4,
      rows: 4,
      tiles: new Array<TileType>(16).fill(TileType.FLOOR_1),
      furniture: [],
    });
    const p = 'p';
    os.furniture = [
      {
        type: 'POMODORO_TIMER',
        x: 0,
        y: 0,
        zY: 10,
        sprite: Array.from({ length: 12 }, () => new Array(12).fill(p)),
      },
      {
        type: MANDO_HELPER_VISITA_A,
        x: 4,
        y: 2,
        zY: 20,
        sprite: [
          ['', p, ''],
          ['', p, ''],
        ],
      },
    ];
    const acciones = { openBoard: () => {}, onIsaacDance: () => {} };
    // Sobre su pixel pintado: el globito, no el pomodoro
    furnitureTargetAt(os, 5.5, 2.5, acciones)?.open();
    expect(globosEn(1, GLOBO_SEG).a).toBe(true);
    olvidarGlobos();
    // En su margen pero sobre el pomodoro: el pomodoro sigue mandando
    expect(furnitureTargetAt(os, 3.5, 2.5, acciones)?.hint).toBe('Pomodoro');
  });

  it('al pasar el cursor solo dice su nombre, no lo que tiene pendiente', () => {
    setHelperState('a', 'avisando', '2 tareas vencidas');
    const letrero = mandoHint(MANDO_HELPER_VISITA_A, 'Guía');
    expect(letrero).toBe(mandoStore.get().ayudantes.a);
    expect(letrero).not.toContain('vencidas');
  });

  it('con algo pendiente lo dice sin decir qué es; si no, que todo está en orden', () => {
    const pose: PoseAyudante = {
      x: 80,
      y: 80,
      moviendo: false,
      dir: 1,
      prisa: false,
      visible: 1,
      enCasa: false,
    };
    setHelperState('a', 'avisando', '2 tareas vencidas');
    const pendiente = escenaVisita(pose, { a: true, b: false });
    const globo = pendiente.instancias.find((f) => f.type === MANDO_GLOBO)!;
    const cuerpo = pendiente.instancias.find((f) => f.type === MANDO_HELPER_VISITA_A)!;
    expect(globo.sprite).toEqual(globoSprite(GLOBO_PENDIENTE));
    // Arriba de él, centrado
    expect(globo.y + globo.sprite.length).toBeLessThanOrEqual(
      cuerpo.y + cuerpo.sprite.findIndex((fila) => fila.some((c) => c !== '')),
    );
    expect(Math.abs(globo.x + globo.sprite[0].length / 2 - pose.x)).toBeLessThanOrEqual(1);

    clearHelperState('a');
    const enOrden = escenaVisita(pose, { a: true, b: false });
    expect(enOrden.instancias.find((f) => f.type === MANDO_GLOBO)!.sprite).toEqual(
      globoSprite(GLOBO_EN_ORDEN),
    );
    // Sin clic no hay globo; en el HQ un clic abre el panel, no el globo
    expect(escenaVisita(pose, { a: false, b: false }).instancias.map((f) => f.type)).toEqual([
      MANDO_HELPER_VISITA_A,
    ]);
    expect(escenaVisita(pose, { a: true, b: false }, false).instancias.map((f) => f.type)).toEqual([
      MANDO_HELPER_A,
    ]);
  });

  it('también mientras va de salida a su consola con su aviso', () => {
    const p = new PaseoAyudantes(semilla());
    for (let i = 0; i < 100; i++) p.update(0.05, AZOTEA, QUIETOS);
    const avisa = { ...QUIETOS, a: 'avisando' as const };
    setHelperState('a', 'avisando', 'una máquina falla');
    // Camina al elevador y se desvanece: en cada paso de salida, un clic le saca el globito
    let pasos = 0;
    for (let i = 0; i < 600; i++) {
      const pose = p.update(0.05, AZOTEA, avisa).a;
      if (!pose) break;
      const globo = escenaVisita(pose, { a: true, b: false }).instancias.find(
        (f) => f.type === MANDO_GLOBO,
      );
      expect(globo?.sprite).toEqual(globoSprite(GLOBO_PENDIENTE));
      pasos++;
    }
    expect(pasos).toBeGreaterThan(0);
    expect(p.update(0.05, AZOTEA, avisa).a).toBeNull();
  });
});
