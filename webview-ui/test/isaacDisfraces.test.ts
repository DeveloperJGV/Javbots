import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  ISAAC_AFRO_ROWS,
  ISAAC_AFRO_SIDE,
  ISAAC_CLICKS_TO_DANCE,
  ISAAC_DANCE_STEP_SEC,
} from '../src/constants.js';
import { OfficeState } from '../src/office/engine/officeState.js';
import {
  DISFRACES,
  DISFRACES_DIARIO,
  disfracesDeArchivos,
  disfrazDeFamilia,
  disfrazDelDia,
  type DisfrazIsaac,
  disfrazPuesto,
  esEleccion,
  familiaDeArchivo,
  normalizarFamilia,
} from '../src/office/isaac/isaacDisfraces.js';
import {
  type AlmacenEleccion,
  isaacDisfraces,
  spriteDeDisfraz,
  vestirIsaac,
} from '../src/office/isaac/isaacVestido.js';
import { buildDynamicCatalog } from '../src/office/layout/furnitureCatalog.js';
import {
  ARTE_DISFRACES,
  DISFRAZ_ISAAC_X,
  DISFRAZ_ISAAC_Y,
} from '../src/office/sprites/isaacDisfracesArte.js';
import type { FurnitureInstance, OfficeLayout, SpriteData } from '../src/office/types.js';
import { TileType } from '../src/office/types.js';

// Isaac in costume: the wardrobe picks (daily mode by default, none, or any of the 12); the daily mode rotates the game
// costumes the catalog already has, one per local day. A click is only for the dance.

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
  it('las 12 familias de hoy tienen el suyo', () => {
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
      Arcadia: 'arcadia',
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

/** A fake browser storage. */
function almacen(
  inicial: Record<string, string> = {},
): AlmacenEleccion & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k) => datos[k] ?? null,
    setItem: (k, v) => {
      datos[k] = v;
    },
  };
}

const TODOS_LOS_JUEGOS = disfracesDeArchivos([
  'Mordor - a.mp4',
  'Guerra - a.mp4',
  'Fortnite POV - a.mp4',
  'DBD POV - a.mp4',
  'SNAP - a.mp4',
  'Arcadia - rapida - horizontal.mp4',
]);

describe('el diario', () => {
  it('rota los seis de juegos, uno por día, sin repetir hasta dar la vuelta', () => {
    const vistos = [0, 1, 2, 3, 4, 5].map((i) =>
      disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 17 + i, 12)),
    );
    expect(new Set(vistos).size).toBe(6);
    expect([...vistos].sort()).toEqual([...DISFRACES_DIARIO].sort());
    // …and the seventh day is the first again
    expect(disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 23, 12))).toBe(vistos[0]);
  });

  it('cambia a medianoche hora local y es el mismo todo el día', () => {
    const ultimo = disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 17, 23, 59, 59, 999));
    const primero = disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 18, 0, 0, 0, 0));
    expect(primero).not.toBe(ultimo);
    for (const [h, m] of [
      [0, 0],
      [6, 30],
      [12, 0],
      [18, 0],
      [23, 59],
    ]) {
      expect(disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 18, h, m))).toBe(primero);
    }
  });

  it('sigue rotando entre fin de mes y año nuevo (no repite el 31 y el 1)', () => {
    const d31 = disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2026, 11, 31, 12));
    const d1 = disfrazDelDia(TODOS_LOS_JUEGOS, new Date(2027, 0, 1, 12));
    expect(d1).not.toBe(d31);
    expect(DISFRACES_DIARIO.indexOf(d1 as never)).toBe(
      (DISFRACES_DIARIO.indexOf(d31 as never) + 1) % 6,
    );
  });

  it('solo rota entre los de juegos cuya familia ya está en el catálogo; los demás no entran', () => {
    const disp = disfracesDeArchivos([
      'Fiel - a.mp4',
      'Mordor - a.mp4',
      'Moneda - a.mp4',
      'SNAP - a.mp4',
    ]);
    const vistos = new Set<string | null>();
    for (let i = 0; i < 6; i++) vistos.add(disfrazDelDia(disp, new Date(2026, 11, 17 + i, 12)));
    expect([...vistos].sort()).toEqual(['mordor', 'snap']);
    // one game family: that one every day
    expect(disfrazDelDia(['guerra', 'fiel'], new Date(2026, 11, 20))).toBe('guerra');
  });

  it('sin ninguna familia de juegos en el catálogo (o sin catálogo), sin disfraz', () => {
    expect(disfrazDelDia([], new Date(2026, 11, 17))).toBeNull();
    expect(disfrazDelDia(['fiel', 'isaac', 'sotano'], new Date(2026, 11, 17))).toBeNull();
  });
});

describe('qué se pone según lo elegido', () => {
  const hoy = new Date(2026, 11, 17, 12);

  it('«diario» sigue la fecha; «ninguno» lo deja como está dibujado', () => {
    expect(disfrazPuesto(TODOS_LOS_JUEGOS, 'diario', hoy)).toBe(
      disfrazDelDia(TODOS_LOS_JUEGOS, hoy),
    );
    expect(disfrazPuesto(TODOS_LOS_JUEGOS, 'ninguno', hoy)).toBeNull();
  });

  it('un disfraz elegido a mano manda sobre el diario, y se puede elegir cualquiera de los 12, aun sin cortinilla', () => {
    for (const d of DISFRACES) expect(disfrazPuesto([], d, hoy)).toBe(d);
    expect(disfrazPuesto(TODOS_LOS_JUEGOS, 'fiel', hoy)).toBe('fiel');
  });

  it('solo hay seis de juegos y los 12 se ofrecen', () => {
    expect(DISFRACES).toHaveLength(12);
    expect(DISFRACES_DIARIO).toEqual(['mordor', 'guerra', 'fortnite', 'dbd', 'snap', 'arcadia']);
    for (const d of DISFRACES_DIARIO) expect(DISFRACES).toContain(d);
  });

  it('esEleccion reconoce lo guardado y rechaza lo demás', () => {
    for (const v of ['diario', 'ninguno', ...DISFRACES]) expect(esEleccion(v)).toBe(true);
    for (const v of ['', 'otro', null, undefined, 3]) expect(esEleccion(v)).toBe(false);
  });
});

describe('lo elegido se guarda', () => {
  afterEach(() => isaacDisfraces.reset());

  it('empieza en «diario» y lo elegido sobrevive a recargar (otro arranque con el mismo almacén)', () => {
    const alm = almacen();
    isaacDisfraces.usarAlmacen(alm);
    expect(isaacDisfraces.getEleccion()).toBe('diario');
    isaacDisfraces.elegir('tormenta');
    expect(alm.datos['javbots.isaac.disfraz']).toBe('tormenta');
    isaacDisfraces.reset(); // «reload»: nothing in memory
    isaacDisfraces.usarAlmacen(alm);
    expect(isaacDisfraces.getEleccion()).toBe('tormenta');
    expect(isaacDisfraces.puesto()).toBe('tormenta');
  });

  it('«Diario» regresa al modo diario; «Sin disfraz» también se queda', () => {
    const alm = almacen();
    isaacDisfraces.usarAlmacen(alm);
    isaacDisfraces.setCortinillas(['Mordor - a.mp4']);
    isaacDisfraces.elegir('ninguno');
    expect(isaacDisfraces.puesto()).toBeNull();
    isaacDisfraces.usarAlmacen(alm);
    expect(isaacDisfraces.getEleccion()).toBe('ninguno');
    isaacDisfraces.elegir('diario');
    expect(alm.datos['javbots.isaac.disfraz']).toBe('diario');
    expect(isaacDisfraces.puesto()).toBe('mordor');
  });

  it('un valor guardado raro o un almacén que falla regresa a «diario» sin romper', () => {
    isaacDisfraces.usarAlmacen(almacen({ 'javbots.isaac.disfraz': 'cualquiera' }));
    expect(isaacDisfraces.getEleccion()).toBe('diario');
    const roto: AlmacenEleccion = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    isaacDisfraces.usarAlmacen(roto);
    expect(isaacDisfraces.getEleccion()).toBe('diario');
    expect(() => isaacDisfraces.elegir('fiel')).not.toThrow();
    expect(isaacDisfraces.puesto()).toBe('fiel');
  });

  it('avisa a la interfaz cuando cambia la elección o el catálogo', () => {
    let avisos = 0;
    const baja = isaacDisfraces.subscribe(() => avisos++);
    isaacDisfraces.elegir('fiel');
    isaacDisfraces.setCortinillas(['Mordor - a.mp4']);
    baja();
    isaacDisfraces.elegir('ninguno');
    expect(avisos).toBe(2);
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

  it('sin catálogo, el diario lo deja como siempre; el clic no lo cambia', () => {
    const { os, isaac } = oficina();
    const antes = isaac();
    expect(antes.sprite).toBe(base);
    os.pokeIsaac();
    expect(isaac().sprite).toBe(base);
    expect([isaac().x, isaac().y]).toEqual([antes.x, antes.y]);
  });

  it('con catálogo de juegos se pone el del día sin moverse de su lugar, y un clic no lo cambia', () => {
    const { os, isaac } = oficina();
    const { x, y, zY } = isaac();
    isaacDisfraces.usarReloj(() => new Date(2026, 11, 17, 12));
    isaacDisfraces.setCortinillas(['Mordor - a.mp4', 'Guerra - a.mp4', 'SNAP - a.mp4']);
    const del = isaacDisfraces.puesto() as DisfrazIsaac;
    expect(del).not.toBeNull();
    os.update(0.01);
    expect(isaac().sprite).toBe(spriteDeDisfraz(del));
    expect([isaac().x + DISFRAZ_ISAAC_X, isaac().y + DISFRAZ_ISAAC_Y, isaac().zY]).toEqual([
      x,
      y,
      zY,
    ]);
    os.update(3);
    os.pokeIsaac(); // the first click of a streak no longer changes the costume
    os.update(0.01);
    expect(isaacDisfraces.puesto()).toBe(del);
    expect(isaac().sprite).toBe(spriteDeDisfraz(del));
  });

  it('elegir en el ropero lo viste al siguiente cuadro; «Sin disfraz» lo desviste; «Diario» regresa', () => {
    const { os, isaac } = oficina();
    isaacDisfraces.usarReloj(() => new Date(2026, 11, 17, 12));
    isaacDisfraces.setCortinillas(['Mordor - a.mp4']);
    os.update(0.01);
    expect(isaac().sprite).toBe(spriteDeDisfraz('mordor'));
    isaacDisfraces.elegir('fiel'); // by hand, even if the catalog has no curtain of it
    os.update(0.01);
    expect(isaac().sprite).toBe(spriteDeDisfraz('fiel'));
    isaacDisfraces.elegir('ninguno');
    os.update(0.01);
    expect(isaac().sprite).toBe(base);
    isaacDisfraces.elegir('diario');
    os.update(0.01);
    expect(isaac().sprite).toBe(spriteDeDisfraz('mordor'));
  });

  it('a medianoche, con la oficina abierta, se cambia solo', () => {
    const { os, isaac } = oficina();
    let ahora = new Date(2026, 11, 17, 23, 59, 59);
    isaacDisfraces.usarReloj(() => ahora);
    isaacDisfraces.setCortinillas(['Mordor - a.mp4', 'Guerra - a.mp4', 'SNAP - a.mp4']);
    os.update(0.01);
    const antes = isaac().sprite;
    ahora = new Date(2026, 11, 18, 0, 0, 1);
    os.update(0.01);
    expect(isaac().sprite).not.toBe(antes);
    expect(isaac().sprite).toBe(spriteDeDisfraz(isaacDisfraces.puesto() as DisfrazIsaac));
  });

  it('el clic sobre el gorro también cuenta (el disfraz es parte de Isaac)', () => {
    const { os, isaac } = oficina();
    isaacDisfraces.elegir('fortnite');
    os.update(0.01);
    const f = isaac();
    // The spiky hair, above Isaac's 16x16 box
    const fila = 4;
    const col = f.sprite[fila].findIndex((c) => c !== '');
    expect(col).toBeGreaterThanOrEqual(0);
    expect(fila).toBeLessThan(DISFRAZ_ISAAC_Y);
    expect(os.isIsaacAt(f.x + col + 0.5, f.y + fila + 0.5)).toBe(true);
  });

  it('isaacBox da la caja con el disfraz puesto (el ropero se cuelga de ahí)', () => {
    const { os } = oficina();
    expect(os.isaacBox()).toMatchObject({ w: 16, h: 16 });
    isaacDisfraces.elegir('snap');
    os.update(0.01);
    expect(os.isaacBox()).toMatchObject({ w: 26, h: 26 });
  });

  it('once clics seguidos bailan con lo que trae puesto (brinco y giro, sin afro)', () => {
    const { os, isaac } = oficina();
    const { x, y } = isaac();
    isaacDisfraces.elegir('fiel');
    os.update(0.01);
    let r = '';
    for (let i = 0; i < ISAAC_CLICKS_TO_DANCE; i++) r = os.pokeIsaac();
    expect(r).toBe('dance');
    expect(isaacDisfraces.puesto()).toBe('fiel');
    expect(isaac().sprite).toBe(spriteDeDisfraz('fiel'));
    expect(os.pokeIsaac()).toBe('dancing');
    os.update(ISAAC_DANCE_STEP_SEC * 1.5); // step 1: a hop
    expect(isaac().sprite).toBe(spriteDeDisfraz('fiel'));
    expect([isaac().x, isaac().y]).toEqual([x - DISFRAZ_ISAAC_X, y - DISFRAZ_ISAAC_Y - 1]);
    os.update(ISAAC_DANCE_STEP_SEC); // step 2: a turn
    expect(isaac().mirrored).toBe(true);
  });

  it('los 11 clics siguen bailando también en modo diario con catálogo, y con el afro si no trae disfraz', () => {
    const a = oficina();
    isaacDisfraces.usarReloj(() => new Date(2026, 11, 17, 12));
    isaacDisfraces.setCortinillas(['Mordor - a.mp4']);
    a.os.update(0.01);
    let r = '';
    for (let i = 0; i < ISAAC_CLICKS_TO_DANCE; i++) r = a.os.pokeIsaac();
    expect(r).toBe('dance');
    isaacDisfraces.reset();
    const { os, isaac } = oficina();
    const { x, y } = isaac();
    for (let i = 0; i < ISAAC_CLICKS_TO_DANCE; i++) os.pokeIsaac();
    os.update(0.01); // the dance shows from the next frame
    expect(isaac().sprite[0]).toHaveLength(16 + 2 * ISAAC_AFRO_SIDE);
    expect([isaac().x, isaac().y]).toEqual([x - ISAAC_AFRO_SIDE, y - ISAAC_AFRO_ROWS]);
  });
});
