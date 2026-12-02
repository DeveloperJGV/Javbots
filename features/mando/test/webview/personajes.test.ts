import * as fs from 'fs';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import type { MandoLista } from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  MANDO_CLOCK,
  MANDO_GUIDE,
  MANDO_HELPER_A,
  MANDO_HELPER_B,
  RELOJ,
  TUBO,
  TUBO_ABIERTO,
} from '../../webview/constants.js';
import { applyMandoFurniture } from '../../webview/mandoFurniture.js';
import { isMandoFurniture, mandoHint, mandoStore } from '../../webview/mandoStore.js';
import {
  agentesOficina,
  olvidarAgentes,
  seguirMensaje,
} from '../../webview/personajes/agentesOficina.js';
import { PIXS, PXL } from '../../webview/personajes/ayudantes.js';
import { escenaMando, javbotsDe, rodanteSprite } from '../../webview/personajes/escena.js';
import {
  type AgenteResumen,
  clearHelperState,
  estadoLocal,
  HELPER_SIN_CONEXION,
  helperInfo,
  setHelperState,
  tareasVencidas,
} from '../../webview/personajes/estados.js';
import {
  caraSprite,
  FACE,
  FACE_OPEN,
  FACE_W,
  GUIA_H,
  GUIA_W,
  guiaSprite,
} from '../../webview/personajes/guia.js';
import { F3 } from '../../webview/personajes/lienzo.js';
import { hhmm, RELOJ_H, RELOJ_W, relojSprite } from '../../webview/personajes/reloj.js';
import { mandoVivos } from '../../webview/personajes/vivo.js';

/** Huella de un sprite (FNV-1a de todos sus pixeles): cambia con un solo pixel distinto. */
function huella(s: SpriteData): string {
  let h = 0x811c9dc5;
  for (const row of s)
    for (const px of row) {
      for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px.charCodeAt(i), 0x01000193);
      h = Math.imul(h ^ 124, 0x01000193);
    }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const colores = (s: SpriteData) => new Set(s.flat().filter(Boolean));
const ag = (activo: boolean, permiso = false, subagentes = 0): AgenteResumen => ({
  activo,
  permiso,
  subagentes,
});
const lista = (tareas: Array<{ due?: string; hecha?: boolean }>): MandoLista =>
  ({
    estado: 'ok',
    simulado: true,
    hoy: '2026-12-02',
    tareas: tareas.map((t, i) => ({
      taskId: `t${i}`,
      titulo: `tarea ${i}`,
      notas: '',
      hecha: false,
      ...t,
    })),
  }) as unknown as MandoLista;
const ANCLA = { x: 272, y: 64, zY: 128 };

afterEach(() => {
  clearHelperState('a');
  clearHelperState('b');
  mandoStore.setAbierto(false);
});

describe('matrices del arte', () => {
  it('cada fila de la cara mide 24 y las del alto 7, las del bajito 13', () => {
    expect(FACE).toHaveLength(24);
    for (const row of FACE) expect(row).toHaveLength(FACE_W);
    for (const row of Object.values(FACE_OPEN)) expect(row).toHaveLength(FACE_W);
    for (const row of PXL) expect(row).toHaveLength(7);
    for (const row of PIXS) expect(row).toHaveLength(13);
  });

  it('cada letra de 3x5 tiene 15 puntos', () => {
    for (const g of Object.values(F3)) expect(g).toMatch(/^[01]{15}$/);
  });
});

describe('huellas por estado (pixel por pixel)', () => {
  it('el guía: discreto, abierto y hablando', () => {
    const discreto = guiaSprite({ t: 0 });
    expect(discreto).toHaveLength(GUIA_H);
    expect(discreto[0]).toHaveLength(GUIA_W);
    const huellas = {
      discreto: huella(discreto),
      abierto: huella(guiaSprite({ t: 0, open: true })),
      hablando: huella(guiaSprite({ t: 2, talk: true })),
      cara: huella(caraSprite({ t: 0 })),
      caraAbierta: huella(caraSprite({ t: 0, open: true })),
    };
    expect(new Set(Object.values(huellas)).size).toBe(5);
    expect(huellas).toMatchInlineSnapshot(`
      {
        "abierto": "24ade197",
        "cara": "7358eb73",
        "caraAbierta": "36467d30",
        "discreto": "227de3c2",
        "hablando": "c876332d",
      }
    `);
  });

  it('los dos ayudantes en sus tres estados, con Javbots y Javbit', () => {
    const t = 10;
    const huellas: Record<string, string> = {};
    for (const estado of ['trabajando', 'esperando', 'avisando'] as const) {
      huellas[`a-${estado}`] = huella(
        escenaMando({
          ancla: ANCLA,
          timeSec: t * 0.08,
          agentes: estado === 'esperando' ? [] : [ag(true, estado === 'avisando', 1)],
          abierto: false,
          hablando: false,
          local: 'a',
        }).instancias[1].sprite,
      );
      huellas[`b-${estado}`] = huella(
        rodanteSprite(estado, t, estado === 'esperando' ? [] : [true, false]),
      );
    }
    expect(new Set(Object.values(huellas)).size).toBe(6);
    expect(huellas).toMatchInlineSnapshot(`
      {
        "a-avisando": "772f71e0",
        "a-esperando": "578f0813",
        "a-trabajando": "567f6016",
        "b-avisando": "f4656964",
        "b-esperando": "074129e3",
        "b-trabajando": "6e05ddc7",
      }
    `);
  });

  it('el reloj de puntos: 32x16, la hora real y magenta al abrir', () => {
    const fecha = new Date(2026, 11, 2, 9, 47, 1);
    const s = relojSprite(fecha);
    expect(s).toHaveLength(RELOJ_H);
    expect(s[0]).toHaveLength(RELOJ_W);
    expect(hhmm(fecha)).toBe('09:47');
    expect(colores(s).has(RELOJ.on)).toBe(true);
    expect(colores(relojSprite(fecha, { abierto: true })).has(RELOJ.onAbierto)).toBe(true);
    expect(huella(relojSprite(new Date(2026, 11, 2, 9, 48, 1)))).not.toBe(huella(s));
    expect(huella(s)).toMatchInlineSnapshot(`"e7b01f6a"`);
  });
});

describe('estado de los ayudantes', () => {
  it('trabajando con agentes activos, esperando sin ellos', () => {
    expect(estadoLocal([ag(true), ag(false)], 0)).toEqual({
      estado: 'trabajando',
      detalle: '1 agente activo',
    });
    expect(estadoLocal([ag(false)], 0)).toEqual({
      estado: 'esperando',
      detalle: 'sin agentes activos',
    });
  });

  it('avisando si alguien espera permiso o la Lista tiene vencidas', () => {
    expect(estadoLocal([ag(true, true), ag(true, true)], 0)).toEqual({
      estado: 'avisando',
      detalle: '2 agentes esperan permiso',
    });
    const vencidas = tareasVencidas(
      lista([{ due: '2026-12-01' }, { due: '2026-12-01', hecha: true }, {}]),
    );
    expect(vencidas).toBe(1);
    expect(estadoLocal([ag(true)], vencidas)).toEqual({
      estado: 'avisando',
      detalle: '1 tarea vencida en la Lista',
    });
  });

  it('el de la otra máquina queda sin conexión hasta que se le pone estado', () => {
    expect(helperInfo('a', 'b', [ag(true)], 0)).toEqual(HELPER_SIN_CONEXION);
    setHelperState('a', 'trabajando', '2 agentes activos');
    expect(helperInfo('a', 'b', [], 0)).toEqual({
      estado: 'trabajando',
      detalle: '2 agentes activos',
    });
    clearHelperState('a');
    expect(helperInfo('a', 'b', [], 0).detalle).toBe('sin conexión con la otra oficina');
  });

  it('un Javbot por agente activo, con tope, y su chispa si tiene sub-agentes', () => {
    const muchos = Array.from({ length: 7 }, (_, i) => ag(true, false, i % 2));
    expect(javbotsDe(muchos)).toEqual([false, true, false, true]);
  });

  it('el HQ sigue a los agentes de la oficina con los mensajes del servidor', () => {
    olvidarAgentes();
    seguirMensaje({ type: 'existingAgents', agents: [1, 2], profiles: {} });
    seguirMensaje({ type: 'agentStatus', id: 1, status: 'active' });
    seguirMensaje({
      type: 'subagentToolStart',
      id: 1,
      parentToolId: 'task1',
      toolId: 'r1',
      status: 'Leyendo',
    });
    seguirMensaje({ type: 'agentToolPermission', id: 2 });
    expect(agentesOficina()).toEqual([ag(true, false, 1), ag(false, true, 0)]);
    seguirMensaje({ type: 'agentToolPermissionClear', id: 2 });
    seguirMensaje({ type: 'subagentClear', id: 1, parentToolId: 'task1' });
    seguirMensaje({ type: 'agentClosed', id: 2 });
    expect(agentesOficina()).toEqual([ag(true, false, 0)]);
    olvidarAgentes();
  });
});

describe('el guía en el piso', () => {
  const guia: FurnitureInstance = {
    type: MANDO_GUIDE,
    sprite: [['']],
    x: ANCLA.x,
    y: ANCLA.y,
    zY: ANCLA.zY,
  };
  const reloj: FurnitureInstance = { type: MANDO_CLOCK, sprite: [['']], x: 0, y: 0, zY: 1 };

  it('la pieza del plano solo marca su lugar y el reloj de ese piso se vuelve de puntos', () => {
    const out = applyMandoFurniture([guia, reloj], undefined, undefined, undefined, {
      ahora: new Date(2026, 11, 2, 9, 47),
    });
    expect(out.map((f) => f.type)).toEqual([MANDO_CLOCK]);
    expect(out[0].sprite).toHaveLength(RELOJ_H);
    // Sin guía (otro piso), el reloj queda como está
    expect(applyMandoFurniture([reloj], undefined, undefined)[0]).toBe(reloj);
  });

  it('se pone abierto con la propiedad del store (siempre falsa por ahora)', () => {
    applyMandoFurniture([guia], undefined, undefined);
    expect(mandoStore.get().abierto).toBe(false);
    const cerrado = mandoVivos(1);
    expect(cerrado.map((f) => f.type)).toEqual([MANDO_GUIDE, MANDO_HELPER_A, MANDO_HELPER_B]);
    expect(colores(cerrado[0].sprite).has(TUBO.glow)).toBe(true);
    mandoStore.setAbierto(true);
    const abierto = mandoVivos(1);
    expect(colores(abierto[0].sprite).has(TUBO_ABIERTO.glow)).toBe(true);
    expect(colores(abierto[0].sprite).has(TUBO.glow)).toBe(false);
    // Su base queda en la misma orilla que la pieza del plano
    expect(abierto[0].y + GUIA_H).toBe(ANCLA.y + 64);
  });

  it('los ayudantes abren el panel y dicen su estado al pasar el cursor', () => {
    applyMandoFurniture([guia], undefined, undefined);
    mandoVivos(1);
    expect(isMandoFurniture(MANDO_HELPER_A)).toBe(true);
    const { a, b, local } = mandoStore.get().ayudantes;
    const otro = local === 'a' ? MANDO_HELPER_B : MANDO_HELPER_A;
    expect(mandoHint(otro, 'Mando')).toBe(
      `${local === 'a' ? b : a} · esperando (sin conexión con la otra oficina)`,
    );
  });
});

describe('nada personal en el código público', () => {
  it('ni nombres propios ni aparatos en el arte, el store ni el servidor', () => {
    const raiz = path.resolve(__dirname, '..', '..');
    const archivos = [
      'webview/constants.ts',
      'webview/mandoStore.ts',
      'webview/mandoFurniture.ts',
      'server/mandoFeature.ts',
      'server/constants.ts',
      ...fs
        .readdirSync(path.join(raiz, 'webview', 'personajes'))
        .map((f) => `webview/personajes/${f}`),
    ];
    const nombres = /\bPIXEL\b|\bPIX\b/;
    // La lista va en base64 para que los nombres que busca no queden escritos en el repo
    const prohibido = new RegExp(
      atob('em9yZG9ufGphdmllcnxlc3Bvc2F8Z2FsYXh5fFxiczI0XGJ8aXBob25lfG1hY2Jvb2s='),
      'i',
    );
    for (const f of archivos) {
      const texto = fs.readFileSync(path.join(raiz, f), 'utf8');
      const linea = texto.split('\n').find((l) => nombres.test(l) || prohibido.test(l));
      expect(linea, f).toBeUndefined();
    }
  });
});
