import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  FURNITURE_ANIM_INTERVAL_SEC,
  ISAAC_AFRO_ROWS,
  ISAAC_AFRO_SIDE,
  ISAAC_CLICKS_TO_DANCE,
  ISAAC_DANCE_STEP_SEC,
} from '../src/constants.js';
import { OfficeState } from '../src/office/engine/officeState.js';
import {
  DISFRACES,
  disfracesDeArchivos,
  disfrazDeFamilia,
  disfrazPuesto,
  type EleccionDisfraz,
  familiaDeArchivo,
  normalizarFamilia,
  siguienteDisfraz,
} from '../src/office/isaac/isaacDisfraces.js';
import { isaacDisfraces, spriteDeDisfraz, vestirIsaac } from '../src/office/isaac/isaacVestido.js';
import { buildDynamicCatalog } from '../src/office/layout/furnitureCatalog.js';
import {
  ARTE_DISFRACES,
  DISFRAZ_ISAAC_X,
  DISFRAZ_ISAAC_Y,
} from '../src/office/sprites/isaacDisfracesArte.js';
import type { FurnitureInstance, OfficeLayout, SpriteData } from '../src/office/types.js';
import { TileType } from '../src/office/types.js';

// Isaac in costume: the curtain families of the video catalog give the costumes, newest first; a click moves to the
// next one and past the last takes it off. Without a catalog he looks (and dances) as before.

/** The curtain files of a catalog, newest first, as the studio would hand them. */
const CATALOGO = [
  'SNAP POV - cierre - vertical.mp4',
  'Mordor - cierre - vertical.mp4',
  'Isaac - rapida - horizontal.mp4',
  'Mordor - apertura - horizontal.mp4',
  'Familia Nueva - corte - vertical.mp4',
  'Sótano - lenta - vertical.mp4',
];

describe('familia de cada archivo', () => {
  it('es lo que va antes del primer « - », sin la ruta', () => {
    expect(familiaDeArchivo('Isaac - rapida - horizontal.mp4')).toBe('Isaac');
    expect(familiaDeArchivo('Fortnite POV - cierre - vertical.mp4')).toBe('Fortnite POV');
    expect(familiaDeArchivo('salida/cortinillas/Mordor - cierre - vertical.mp4')).toBe('Mordor');
    expect(familiaDeArchivo('C:\\videos\\Moneda - x.mov')).toBe('Moneda');
  });

  it('sin guion, el nombre sin extensión; vacío, ninguna', () => {
    expect(familiaDeArchivo('Tormenta.mp4')).toBe('Tormenta');
    expect(familiaDeArchivo('')).toBeNull();
    expect(familiaDeArchivo(' - algo.mp4')).toBeNull();
  });
});

describe('disfraz de cada familia', () => {
  it('las 11 familias de hoy tienen el suyo', () => {
    const familias: Record<string, string> = {
      Isaac: 'isaac',
      Sotano: 'sotano',
      Ambiciosa: 'ambiciosa',
      Fiel: 'fiel',
      Moneda: 'moneda',
      Tormenta: 'tormenta',
      Mordor: 'mordor',
      Guerra: 'guerra',
      'Fortnite POV': 'fortnite',
      'DBD POV': 'dbd',
      'SNAP POV': 'snap',
    };
    for (const [familia, clave] of Object.entries(familias))
      expect(disfrazDeFamilia(familia), familia).toBe(clave);
    expect(new Set(Object.values(familias))).toEqual(new Set(DISFRACES));
  });

  it('acentos, mayúsculas, espacios y «POV» no cuentan', () => {
    expect(normalizarFamilia('  Sótano ')).toBe('sotano');
    expect(normalizarFamilia('SNAP   POV')).toBe('snap');
    expect(disfrazDeFamilia('Sótano')).toBe('sotano');
    expect(disfrazDeFamilia('fortnite')).toBe('fortnite');
    expect(disfrazDeFamilia('dbd pov')).toBe('dbd');
  });

  it('una familia desconocida no da disfraz', () => {
    expect(disfrazDeFamilia('Familia Nueva')).toBeNull();
    expect(disfrazDeFamilia('')).toBeNull();
    expect(disfrazDeFamilia('Povo')).toBeNull();
  });
});

describe('disfraces disponibles', () => {
  it('uno por familia conocida, en el orden de su archivo más reciente', () => {
    expect(disfracesDeArchivos(CATALOGO)).toEqual(['snap', 'mordor', 'isaac', 'sotano']);
  });

  it('sin catálogo o sin familias conocidas, ninguno', () => {
    expect(disfracesDeArchivos([])).toEqual([]);
    expect(disfracesDeArchivos(['Familia Nueva - corte.mp4', 'intro.mp4'])).toEqual([]);
  });
});

describe('cuál se pone y el clic', () => {
  const disp = disfracesDeArchivos(CATALOGO);

  it('por defecto, el de la cortinilla más reciente', () => {
    expect(disfrazPuesto(disp, undefined)).toBe('snap');
  });

  it('cada clic pasa al siguiente; más allá del último, sin disfraz; y vuelve a empezar', () => {
    let e: EleccionDisfraz = undefined;
    const vistos: (string | null)[] = [];
    for (let i = 0; i < 6; i++) {
      e = siguienteDisfraz(disp, e);
      vistos.push(disfrazPuesto(disp, e));
    }
    expect(vistos).toEqual(['mordor', 'isaac', 'sotano', null, 'snap', 'mordor']);
  });

  it('si el elegido ya no está en el catálogo, vuelve al de por defecto; quitado, sigue quitado', () => {
    expect(disfrazPuesto(['isaac', 'fiel'], 'mordor')).toBe('isaac');
    expect(disfrazPuesto(['isaac', 'fiel'], null)).toBeNull();
  });

  it('sin disfraces, el clic no cambia nada e Isaac queda como siempre', () => {
    expect(siguienteDisfraz([], undefined)).toBeUndefined();
    expect(disfrazPuesto([], undefined)).toBeNull();
    expect(disfrazPuesto([], 'snap')).toBeNull();
  });
});

describe('el dibujo de cada disfraz', () => {
  it('hay uno por disfraz, de 26x26, con colores válidos', () => {
    for (const clave of DISFRACES) {
      const { paleta, filas } = ARTE_DISFRACES[clave];
      expect(filas, clave).toHaveLength(26);
      for (const f of filas) expect(f, clave).toHaveLength(26);
      for (const c of paleta) expect(c, clave).toMatch(/^#[0-9A-F]{6}$/);
      const s = spriteDeDisfraz(clave);
      expect(s).toHaveLength(26);
      expect(
        s.flat().every((c) => c === '' || paleta.includes(c)),
        clave,
      ).toBe(true);
      expect(s.flat().filter(Boolean).length, clave).toBeGreaterThan(16 * 16 * 0.5);
    }
  });

  it('Isaac queda centrado a lo ancho: el espejo del baile no lo mueve', () => {
    expect(DISFRAZ_ISAAC_X * 2 + 16).toBe(26);
  });

  it('vestido, el cuadro de Isaac cae en los mismos píxeles, quieto, brincando y espejado; su orden de dibujo no cambia', () => {
    const f: FurnitureInstance = { type: 'ISAAC', x: 80, y: 48, zY: 64, sprite: [] };
    for (const pose of [undefined, { dy: 0, mirrored: true }]) {
      const v = vestirIsaac(f, 'fortnite', pose);
      expect([v.x + DISFRAZ_ISAAC_X, v.y + DISFRAZ_ISAAC_Y]).toEqual([f.x, f.y]);
      expect(v.zY).toBe(64);
      expect(v.mirrored ?? false).toBe(pose?.mirrored ?? false);
    }
    expect(vestirIsaac(f, 'snap', { dy: -1, mirrored: false }).y).toBe(f.y - DISFRAZ_ISAAC_Y - 1);
  });
});

describe('en la oficina', () => {
  // A 16x16 Isaac, every pixel painted, in a small office
  const base: SpriteData = Array.from({ length: 16 }, () => new Array<string>(16).fill('p'));

  beforeAll(() => {
    buildDynamicCatalog({
      catalog: [
        {
          id: 'ISAAC',
          name: 'Isaac',
          label: 'Isaac',
          category: 'misc',
          file: 'ISAAC.png',
          furniturePath: 'furniture/ISAAC/ISAAC.png',
          width: 16,
          height: 16,
          footprintW: 1,
          footprintH: 1,
          isDesk: false,
        },
      ],
      sprites: { ISAAC: base },
    } as never);
  });

  afterEach(() => isaacDisfraces.reset());

  function oficina() {
    const layout: OfficeLayout = {
      version: 1,
      cols: 6,
      rows: 6,
      tiles: new Array<TileType>(36).fill(TileType.FLOOR_1),
      furniture: [{ uid: 'isaac', type: 'ISAAC', col: 2, row: 2 }],
    };
    const os = new OfficeState(layout);
    const isaac = () => os.furniture.find((f) => f.type === 'ISAAC') as FurnitureInstance;
    return { os, isaac };
  }

  it('sin catálogo, Isaac es el de siempre y el clic no lo cambia', () => {
    const { os, isaac } = oficina();
    const antes = isaac();
    expect(antes.sprite).toBe(base);
    os.pokeIsaac();
    expect(isaac().sprite).toBe(base);
    expect([isaac().x, isaac().y]).toEqual([antes.x, antes.y]);
  });

  it('con catálogo se pone el más reciente sin moverse de su lugar; el clic lo cambia y al final se lo quita', () => {
    const { os, isaac } = oficina();
    const { x, y, zY } = isaac();
    isaacDisfraces.setCortinillas(CATALOGO);
    os.update(FURNITURE_ANIM_INTERVAL_SEC); // the room is redrawn on the next furniture frame
    expect(isaac().sprite).toBe(spriteDeDisfraz('snap'));
    expect([isaac().x + DISFRAZ_ISAAC_X, isaac().y + DISFRAZ_ISAAC_Y, isaac().zY]).toEqual([
      x,
      y,
      zY,
    ]);
    const vistos: unknown[] = [];
    for (let i = 0; i < 4; i++) {
      os.update(3); // a pause between clicks: none of them counts toward the dance
      os.pokeIsaac();
      vistos.push(
        isaac().sprite === base
          ? null
          : DISFRACES.find((d) => isaac().sprite === spriteDeDisfraz(d)),
      );
    }
    expect(vistos).toEqual(['mordor', 'isaac', 'sotano', null]);
    expect([isaac().x, isaac().y]).toEqual([x, y]);
  });

  it('el clic sobre el gorro también cuenta (el disfraz es parte de Isaac)', () => {
    const { os, isaac } = oficina();
    isaacDisfraces.setCortinillas(['Fortnite POV - x.mp4']);
    os.update(FURNITURE_ANIM_INTERVAL_SEC); // the room is redrawn on the next furniture frame
    const f = isaac();
    // The spiky hair, above Isaac's 16x16 box
    const fila = 4;
    const col = f.sprite[fila].findIndex((c) => c !== '');
    expect(col).toBeGreaterThanOrEqual(0);
    expect(fila).toBeLessThan(DISFRAZ_ISAAC_Y);
    expect(os.isIsaacAt(f.x + col + 0.5, f.y + fila + 0.5)).toBe(true);
  });

  it('once clics seguidos: el primero lo cambia y baila con ese disfraz (brinco y giro, sin afro)', () => {
    const { os, isaac } = oficina();
    const { x, y } = isaac();
    isaacDisfraces.setCortinillas(['Moneda - a.mp4', 'Fiel - b.mp4']);
    os.update(FURNITURE_ANIM_INTERVAL_SEC); // the room is redrawn on the next furniture frame
    expect(isaacDisfraces.puesto()).toBe('moneda');
    let r = '';
    for (let i = 0; i < ISAAC_CLICKS_TO_DANCE; i++) r = os.pokeIsaac();
    expect(r).toBe('dance');
    expect(isaacDisfraces.puesto()).toBe('fiel');
    expect(isaac().sprite).toBe(spriteDeDisfraz('fiel'));
    // While dancing a click doesn't change it
    expect(os.pokeIsaac()).toBe('dancing');
    expect(isaacDisfraces.puesto()).toBe('fiel');
    os.update(ISAAC_DANCE_STEP_SEC * 1.5); // step 1: a hop
    expect(isaac().sprite).toBe(spriteDeDisfraz('fiel'));
    expect([isaac().x, isaac().y]).toEqual([x - DISFRAZ_ISAAC_X, y - DISFRAZ_ISAAC_Y - 1]);
    os.update(ISAAC_DANCE_STEP_SEC); // step 2: a turn
    expect(isaac().mirrored).toBe(true);
    expect([isaac().x, isaac().y]).toEqual([x - DISFRAZ_ISAAC_X, y - DISFRAZ_ISAAC_Y]);
  });

  it('sin disfraz (quitado o sin catálogo), baila como siempre: con afro', () => {
    const { os, isaac } = oficina();
    const { x, y } = isaac();
    for (let i = 0; i < ISAAC_CLICKS_TO_DANCE; i++) os.pokeIsaac();
    os.update(0.01); // the dance shows from the next frame
    expect(isaac().sprite[0]).toHaveLength(16 + 2 * ISAAC_AFRO_SIDE);
    expect([isaac().x, isaac().y]).toEqual([x - ISAAC_AFRO_SIDE, y - ISAAC_AFRO_ROWS]);
  });

  it('clics sueltos (con pausa) pasan uno por uno; rápidos, solo el primero', () => {
    const { os } = oficina();
    isaacDisfraces.setCortinillas(['Moneda - a.mp4', 'Fiel - b.mp4', 'Guerra - c.mp4']);
    os.pokeIsaac();
    os.pokeIsaac();
    os.pokeIsaac();
    expect(isaacDisfraces.puesto()).toBe('fiel');
    os.update(3);
    os.pokeIsaac();
    expect(isaacDisfraces.puesto()).toBe('guerra');
  });
});
