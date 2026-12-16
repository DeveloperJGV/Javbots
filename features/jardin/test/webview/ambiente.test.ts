import { describe, expect, it } from 'vitest';

import { ambientFor } from '../../../../webview-ui/src/office/effects/dayNight.js';
import { layoutToTileMap } from '../../../../webview-ui/src/office/layout/layoutSerializer.js';
import type {
  FurnitureInstance,
  OfficeLayout,
  SpriteData,
} from '../../../../webview-ui/src/office/types.js';
import { LUCES_MAX } from '../../../mando/webview/constants.js';
import type { Animo } from '../../../mando/webview/luces/animo.js';
import { Superficie } from '../../../mando/webview/luces/plano.js';
import layoutJson from '../../planos/azotea.json';
import { encendidos, focos, titila } from '../../webview/ambiente/brillos.js';
import { capasCielo } from '../../webview/ambiente/cieloNoche.js';
import { escenaAzotea, FUENTES, luzPareja, tipoBase } from '../../webview/ambiente/fuentes.js';
import { bocanadas } from '../../webview/ambiente/pintar.js';
import { pintarAzotea, planoAzotea, plantasDe } from '../../webview/ambiente/pintar.js';
import {
  chispas,
  enNube,
  flama,
  humo,
  luciernagas,
  mariposas,
  polen,
  sombrasNube,
} from '../../webview/ambiente/vida.js';
import { AZ_FLAMA, AZ_HUMO, AZ_MARIPOSA, AZ_SOMBRA_NUBE } from '../../webview/constants.js';

const layout = layoutJson as unknown as OfficeLayout;
const mapa = layoutToTileMap(layout);
const ANCHO = layout.cols * 16;
const sprite: SpriteData = Array.from({ length: 48 }, () => Array<string>(32).fill('#ffcc66'));
const muebles = layout.furniture.map((f): FurnitureInstance => ({
  sprite,
  x: f.col * 16,
  y: f.row * 16,
  zY: 0,
  type: f.type,
}));
const calma = {
  trabajo: 0,
  alerta: 0,
  rojo: 0,
  musica: 0,
  latido: 0.35,
  onda: 0,
  faro: 0,
  t: 3,
  marcha: 3,
} as Animo;
const noche = ambientFor('night', new Date());
const dia = ambientFor('day', new Date());
const suma = (c: readonly number[]) => c[0] + c[1] + c[2];

describe('luces de la azotea', () => {
  it('salen de los muebles del plano, más la luna', () => {
    const e = escenaAzotea(muebles, calma, 1, ANCHO);
    const conLuz = muebles.filter((f) => FUENTES[tipoBase(f.type)]);
    expect(conLuz.length).toBeGreaterThan(12);
    expect(e.luces.length + e.tiras.length).toBe(conLuz.length + 1);
    expect(e.tiras.length).toBe(4); // dos guirnaldas, la pérgola y el letrero
    for (const t of ['AZOTEA_FOGATA', 'AZOTEA_FAROL', 'AZOTEA_GUIRNALDA', 'JUKEBOX_CLASSIC'])
      expect(
        conLuz.some((f) => f.type === t),
        t,
      ).toBe(true);
  });

  it('nunca pasa del tope del motor, por más gente que haya', () => {
    const gente = Array.from({ length: 90 }, (_, i) => ({ x: i * 4, y: 100 }));
    const doble = [...muebles, ...muebles, ...muebles];
    expect(escenaAzotea(muebles, calma, 1, ANCHO, gente).luces.length).toBeLessThanOrEqual(
      LUCES_MAX,
    );
    // Con más lámparas que el tope, la gente ya no suma
    const sin = escenaAzotea(doble, calma, 1, ANCHO).luces.length;
    expect(sin).toBeGreaterThan(LUCES_MAX);
    expect(escenaAzotea(doble, calma, 1, ANCHO, gente).luces.length).toBe(sin);
  });

  it('un mueble apagado no alumbra, y al atardecer todo brilla menos', () => {
    const apagado = (f: FurnitureInstance) => f.type !== 'POMODORO_BREAK_SIGN';
    const todas = escenaAzotea(muebles, calma, 1, ANCHO);
    expect(escenaAzotea(muebles, calma, 1, ANCHO, [], apagado).luces.length).toBe(
      todas.luces.length - 1,
    );
    const tarde = escenaAzotea(muebles, calma, 0.6, ANCHO);
    todas.luces.forEach((l, i) => expect(suma(tarde.luces[i].color)).toBeLessThan(suma(l.color)));
  });

  it('con música las guirnaldas laten y se tiñen; sin música no se mueven con el compás', () => {
    const tira = (a: Partial<Animo>) =>
      escenaAzotea(muebles, { ...calma, ...a }, 1, ANCHO).tiras.at(-1)!.color;
    expect(suma(tira({ musica: 1, latido: 1 }))).toBeGreaterThan(
      suma(tira({ musica: 1, latido: 0 })),
    );
    expect(tira({ latido: 1 })).toEqual(tira({ latido: 0 }));
    const [r, , b] = tira({ musica: 1 });
    const [r0, , b0] = tira({});
    expect(b / r).toBeGreaterThan(b0 / r0);
    expect(r).toBeGreaterThan(b); // sigue siendo cálida
  });

  it('de día la luz pareja es blanca, de noche fría, y la música la lleva al morado sin apagarla', () => {
    expect(luzPareja(dia, 0).piso).toEqual([1, 1, 1]);
    expect(luzPareja(dia, 1).piso).toEqual([1, 1, 1]);
    const n = luzPareja(noche, 0).piso;
    expect(n[2]).toBeGreaterThan(n[0] * 1.5);
    const m = luzPareja(noche, 1).piso;
    expect(m[0] / m[1]).toBeGreaterThan(n[0] / n[1]);
    expect(suma(m)).toBeGreaterThan(suma(n) * 0.9);
  });

  const aLas = (h: number, min: number) =>
    luzPareja(ambientFor('auto', new Date(2026, 11, 12, h, min)), 0, h < 12).piso;

  it('el amanecer es frío y el atardecer cálido', () => {
    const [r, , b] = aLas(6, 30);
    expect(b).toBeGreaterThan(r * 1.1);
    const [r2, , b2] = aLas(18, 45);
    expect(r2).toBeGreaterThan(b2 * 1.1);
  });

  it('la luz pareja no da saltos en todo el día', () => {
    let antes = aLas(0, 0);
    for (let min = 1; min < 24 * 60; min++) {
      const ahora = aLas(Math.floor(min / 60), min % 60);
      ahora.forEach((v, i) => expect(Math.abs(v - antes[i])).toBeLessThan(0.05));
      antes = ahora;
    }
  });
});

describe('plano de luz de la azotea', () => {
  it('la luz no toca el cielo, salvo el elevador que sube hasta él', () => {
    const p = planoAzotea(mapa, muebles);
    const en = (x: number, y: number) => p.datos[((y - p.origenY) * p.ancho + x) * 4];
    expect(p.tiras).toEqual([]);
    expect([...Array(p.datos.length / 4).keys()].some((i) => p.datos[i * 4] === 0)).toBe(false);
    expect(en(300, 10 * 16)).toBe(Superficie.PISO);
    if (p.origenY <= 40) {
      expect(en(300, 40)).toBe(Superficie.CIELO);
      expect(en(20, 40)).toBe(Superficie.ALTO);
    }
  });

  it('solo corre en un piso con tinaco', () => {
    const sin = muebles.filter((f) => f.type !== 'AZOTEA_TINACO');
    expect(pintarAzotea({} as CanvasRenderingContext2D, sin, mapa, [], 0, 0, 2)).toBe(false);
  });
});

describe('lo que brilla solo', () => {
  const tela: SpriteData = [
    ['', '#f7c768', '', '', '#f7c768'],
    ['#f7c768', '#fff1c2', '', '', '#fff1c2'],
    ['', '#1d1a17', '', '', '#808080'],
  ];
  it('encuentra cada foco por separado', () => {
    expect(focos(tela)).toHaveLength(2);
  });
  it('un sprite apagado no tiene nada encendido', () => {
    expect(encendidos(tela, 225, 0.1).hay).toBe(true);
    expect(encendidos([['#1d1a17', '#808080', '']], 225, 0.1).hay).toBe(false);
  });
  it('los focos titilan apenas y cada uno a su paso', () => {
    const v = Array.from({ length: 200 }, (_, i) => titila(i / 10, 3));
    expect(Math.min(...v)).toBeGreaterThan(0.65);
    expect(Math.max(...v)).toBeLessThanOrEqual(1);
    expect(titila(5, 1)).not.toBeCloseTo(titila(5, 2), 5);
  });
});

describe('lo que se mueve en la azotea', () => {
  const plantas = plantasDe(muebles);

  it('el humo sube, engorda y se deshace', () => {
    const b = humo({ x: 100, y: 100 }, AZ_HUMO.fogata, 20, 0).sort((p, q) => p.k - q.k);
    expect(b[0].y).toBeGreaterThan(b.at(-1)!.y);
    expect(b.at(-1)!.w).toBeGreaterThan(b[0].w);
    expect(b.at(-1)!.alfa).toBeLessThan(0.02);
    for (const p of b) expect(p.y).toBeLessThanOrEqual(100);
  });

  it('sale humo del cenicero, y de quien descansa acostado solo mientras está ahí', () => {
    const solos = bocanadas(muebles, [], 20);
    const mesa = muebles.find((f) => f.type === 'AZOTEA_MESA')!;
    const deMesa = solos.filter((h) => h.nube.length === AZ_HUMO.cenicero.n);
    expect(deMesa).toHaveLength(1);
    const abajo = [...deMesa[0].nube].sort((p, q) => p.k - q.k)[0];
    expect(Math.abs(abajo.x - (mesa.x + 24))).toBeLessThan(6);
    const gente = (activity: string, arrived: boolean) => [
      { x: 460, y: 200, leisure: { activity, arrived } },
      { x: 10, y: 10 },
    ];
    expect(bocanadas(muebles, gente('roofRest', true), 20)).toHaveLength(solos.length + 1);
    expect(bocanadas(muebles, gente('roofRest', false), 20)).toHaveLength(solos.length);
    const [p] = gente('roofRest', true);
    const enCamastro = { ...p, leisure: { ...p.leisure, stops: [{ lying: { x: 8, y: -12 } }] } };
    const boca = (g: typeof p) =>
      [...bocanadas(muebles, [g], 20)[solos.length].nube].sort((a, b) => a.k - b.k)[0];
    expect(boca(enCamastro).x).toBeGreaterThan(boca(p).x); // recostado, la cabeza queda a la derecha
    expect(bocanadas(muebles, gente('roofSofa', true), 20)).toHaveLength(solos.length);
  });

  it('el humo es tenue y, con el tiempo detenido (movimiento reducido), se queda quieto', () => {
    const gente = [{ x: 460, y: 200, leisure: { activity: 'roofRest', arrived: true } }];
    expect(bocanadas(muebles, gente, 0)).toEqual(bocanadas(muebles, gente, 0));
    for (const { nube } of bocanadas(muebles, gente, 7))
      for (const b of nube) expect(b.alfa).toBeLessThanOrEqual(0.45);
  });

  it('la flama es más alta en medio y siempre cabe', () => {
    for (let t = 0; t < 20; t += 0.13) {
      const h = flama(t);
      expect(h).toHaveLength(AZ_FLAMA.medio * 2 + 1);
      expect(Math.max(...h)).toBeLessThan(AZ_FLAMA.alto * 1.4);
      expect(Math.max(...h)).toBeGreaterThan(h[0]);
    }
    for (const c of chispas({ x: 0, y: 0 }, 7)) expect(c.y).toBeLessThanOrEqual(0);
  });

  it('luciérnagas, mariposas y polen rondan las plantas; sin plantas no hay', () => {
    expect(plantas.length).toBeGreaterThan(5);
    const cerca = (p: { x: number; y: number }) =>
      Math.min(...plantas.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
    for (let t = 0; t < 60; t += 1.7)
      for (const p of [...luciernagas(plantas, t), ...polen(plantas, t)])
        expect(cerca(p)).toBeLessThan(45);
    for (const f of [luciernagas, mariposas, polen]) expect(f([], 3)).toEqual([]);
  });

  it('las mariposas no dan brincos', () => {
    const dt = 1 / 60;
    let antes = mariposas(plantas, 0);
    expect(antes).toHaveLength(AZ_MARIPOSA.n);
    for (let t = dt; t < 40; t += dt) {
      const ahora = mariposas(plantas, t);
      ahora.forEach((m, i) =>
        expect(Math.hypot(m.x - antes[i].x, m.y - antes[i].y)).toBeLessThan(8),
      );
      antes = ahora;
    }
  });

  it('las sombras de nube cruzan el piso y tienen la orilla suave', () => {
    for (const p of sombrasNube(592, 240, 500)) {
      expect(p.x).toBeGreaterThanOrEqual(-AZ_SOMBRA_NUBE.w);
      expect(p.x).toBeLessThan(592);
    }
    expect(enNube(0.5, 0.45)).toBe(1);
    expect(enNube(0, 0)).toBe(0);
  });
});

describe('cielo de noche', () => {
  it('trae capas fijas y dos constelaciones que caben en el cielo', () => {
    const c = capasCielo(592, 48);
    expect(capasCielo(592, 48)).toEqual(c);
    expect(c.constelaciones).toHaveLength(2);
    for (const q of c.constelaciones)
      for (const [x, y] of [...q.estrellas, ...q.lineas]) {
        expect(x).toBeLessThan(592);
        expect(y).toBeLessThan(48);
      }
  });
});
