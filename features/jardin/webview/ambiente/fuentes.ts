import { type Ambient, hexToRgb } from '../../../../webview-ui/src/office/effects/dayNight.js';
import type { FurnitureInstance } from '../../../../webview-ui/src/office/types.js';
import { LUCES, LUCES_MAX } from '../../../mando/webview/constants.js';
import type { Animo } from '../../../mando/webview/luces/animo.js';
import {
  type EscenaLuces,
  type Luz,
  mezcla,
  parpadeo,
  por,
  type Rgb,
  type TiraLuz,
} from '../../../mando/webview/luces/fuentes.js';
import type { LuzPareja } from '../../../mando/webview/luces/shader.js';
import {
  AZ_AMANECER,
  AZ_FOCOS_MINIMO,
  AZ_LUNA,
  AZ_LUNA_DESDE,
  AZ_LUZ,
  AZ_MUSICA,
  AZ_NOCHE,
  AZ_PASEANTE,
  AZ_RESPIRO_SEC,
  AZ_TITILA,
  AZ_TONO,
} from '../constants.js';
import { brilloLetrero } from './letrero.js';

/** Las luces de la azotea en un instante: salen de los muebles que hay en el piso, no de un plano fijo. */

const rgb = (hex: string): Rgb => {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
};
const C = Object.fromEntries(Object.entries(AZ_LUZ).map(([k, v]) => [k, rgb(v)])) as Record<
  keyof typeof AZ_LUZ,
  Rgb
>;
const MORADA = rgb(LUCES.morada);
const BLANCO: Rgb = [1, 1, 1];
const suave = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};

/** Cómo vive una luz: quieta, titila como foco o vela, respira, o sigue la música. */
export type Vida =
  'fija' | 'titila' | 'vela' | 'fuego' | 'respira' | 'datos' | 'musica' | 'letrero';
export interface Fuente {
  color: keyof typeof AZ_LUZ;
  /** Su pie, en pixeles del sprite, y su altura. */
  x: number;
  y: number;
  z?: number;
  radio: number;
  fuerza: number;
  vida: Vida;
  /** Con largo, es una tira de ese ancho centrada en x. */
  largo?: number;
  /** Los pixeles del sprite que brillan solos: desde qué claridad y saturación, y con cuánta fuerza. */
  brilla?: readonly [claro: number, satura: number, fuerza: number];
}

/** Los muebles que alumbran. El letrero del Pomodoro solo lo hace si está prendido (lo dicen sus pixeles). */
export const FUENTES: Readonly<Record<string, Fuente>> = {
  AZOTEA_GUIRNALDA: {
    color: 'foco',
    x: 40,
    y: 38,
    radio: 62,
    fuerza: 0.6,
    vida: 'musica',
    largo: 56,
  },
  AZOTEA_MESITA: {
    color: 'vela',
    x: 8,
    y: 8,
    radio: 42,
    fuerza: 0.42,
    vida: 'vela',
    brilla: [200, 0.05, 0.7],
  },
  AZOTEA_FOGATA: { color: 'fuego', x: 16, y: 20, radio: 118, fuerza: 1.6, vida: 'fuego' },
  // El letrero está en el cielo: su luz baña la barda de abajo
  AZOTEA_LETRERO: {
    color: 'neon',
    x: 72,
    y: 52,
    z: 10,
    radio: 70,
    fuerza: 0.5,
    vida: 'letrero',
    largo: 120,
  },
  AZOTEA_FAROL: {
    color: 'farol',
    x: 8,
    y: 44,
    z: 10,
    radio: 54,
    fuerza: 0.7,
    vida: 'titila',
    brilla: [200, 0.05, 0.85],
  },
  JARDIN_PERGOLA: {
    color: 'foco',
    x: 32,
    y: 34,
    radio: 58,
    fuerza: 0.85,
    vida: 'titila',
    largo: 34,
    brilla: [225, 0.12, 0.9],
  },
  JARDIN_GREENHOUSE: {
    color: 'invernadero',
    x: 32,
    y: 40,
    radio: 64,
    fuerza: 0.8,
    vida: 'fija',
    brilla: [110, 0.3, 0.4],
  },
  JARDIN_BIODOME: {
    color: 'domo',
    x: 24,
    y: 28,
    radio: 54,
    fuerza: 0.75,
    vida: 'fija',
    brilla: [110, 0.3, 0.4],
  },
  JARDIN_BIOREACTOR: {
    color: 'reactor',
    x: 16,
    y: 30,
    radio: 58,
    fuerza: 0.95,
    vida: 'respira',
    brilla: [110, 0.5, 0.65],
  },
  JARDIN_ORBITAL_POD: {
    color: 'cultivo',
    x: 16,
    y: 24,
    radio: 46,
    fuerza: 0.6,
    vida: 'fija',
    brilla: [120, 0.35, 0.45],
  },
  JARDIN_HYDRO_TOWER: {
    color: 'cultivo',
    x: 16,
    y: 18,
    radio: 54,
    fuerza: 0.95,
    vida: 'fija',
    brilla: [120, 0.3, 0.6],
  },
  JARDIN_SEED_VAULT: {
    color: 'boveda',
    x: 16,
    y: 30,
    radio: 42,
    fuerza: 0.6,
    vida: 'fija',
    brilla: [150, 0.25, 0.35],
  },
  JARDIN_SOLAR_TREE: {
    color: 'solar',
    x: 16,
    y: 24,
    radio: 60,
    fuerza: 0.8,
    vida: 'fija',
    brilla: [120, 0.35, 0.8],
  },
  JARDIN_CONTROL: {
    color: 'pantalla',
    x: 16,
    y: 18,
    radio: 36,
    fuerza: 0.6,
    vida: 'datos',
    brilla: [140, 0.35, 0.7],
  },
  JARDIN_CARNIVORE: {
    color: 'carnivora',
    x: 16,
    y: 26,
    radio: 36,
    fuerza: 0.5,
    vida: 'fija',
    brilla: [130, 0.4, 0.35],
  },
  POMODORO_BREAK_SIGN: {
    color: 'neon',
    x: 24,
    y: 30,
    z: 10,
    radio: 58,
    fuerza: 0.95,
    vida: 'fija',
    brilla: [225, 0.3, 0.9],
  },
  POMODORO_TIMER_WALL: {
    color: 'tomate',
    x: 16,
    y: 44,
    z: 10,
    radio: 40,
    fuerza: 0.5,
    vida: 'fija',
    brilla: [170, 0.4, 0.3],
  },
  JUKEBOX_CLASSIC: {
    color: 'rocola',
    x: 16,
    y: 22,
    radio: 52,
    fuerza: 0.75,
    vida: 'musica',
    brilla: [150, 0.35, 0.7],
  },
  LAVA_LAMP: {
    color: 'lava',
    x: 8,
    y: 20,
    radio: 46,
    fuerza: 0.65,
    vida: 'titila',
    brilla: [120, 0.4, 0.7],
  },
  // Los rincones de los robots: la batería de la estación y el aro de la percha
  AZOTEA_ESTACION: {
    color: 'pantalla',
    x: 16,
    y: 20,
    radio: 40,
    fuerza: 0.5,
    vida: 'fija',
    brilla: [150, 0.35, 0.7],
  },
  AZOTEA_PERCHA: {
    color: 'pantalla',
    x: 16,
    y: 22,
    radio: 40,
    fuerza: 0.45,
    vida: 'fija',
    brilla: [150, 0.2, 0.75],
  },
  ELEVATOR: {
    color: 'elevador',
    x: 16,
    y: 58,
    z: 6,
    radio: 52,
    fuerza: 0.7,
    vida: 'fija',
    brilla: [220, 0.5, 0.6],
  },
};

export const tipoBase = (t: string | undefined): string => (t ?? '').split(':')[0];

/** Cuánto brilla algo ahora según cómo vive (1 = lo suyo). `n` es su semilla. */
export function brilloDe(vida: Vida, a: Animo, n: number): number {
  switch (vida) {
    case 'titila':
      return 1 - AZ_TITILA.baja * 0.5 * parpadeo(a.t / AZ_TITILA.sec, n);
    case 'vela':
      return 1 - 0.28 * parpadeo(a.t * 2.2, n);
    case 'fuego':
      return 0.9 + 0.16 * Math.sin(a.t * 3.1 + n) + 0.2 * (0.5 - parpadeo(a.t * 4, n));
    case 'respira':
      return 0.78 + 0.34 * Math.sin((a.t / AZ_RESPIRO_SEC) * Math.PI * 2);
    case 'datos':
      return 0.8 + 0.3 * parpadeo(a.t * 1.5, n);
    case 'letrero':
      return brilloLetrero(a.t);
    case 'musica':
      return 1 + a.musica * AZ_MUSICA.latido * (a.latido - 0.35);
    default:
      return 1;
  }
}

const AMANECER = hexToRgb(AZ_AMANECER);
/** Lo que multiplica a la escena: blanco de día, frío al amanecer, cálido al atardecer y luna de noche. */
export function luzPareja(ambiente: Ambient, musica: number, amanece = false): LuzPareja {
  const luna = suave((ambiente.lights - AZ_LUNA_DESDE) / (1 - AZ_LUNA_DESDE));
  const [r, g, b] = amanece ? AMANECER : ambiente.color;
  const tono = Math.min(AZ_TONO.tope, ambiente.alpha * AZ_TONO.carga);
  const cielo = mezcla(BLANCO, [r / 255, g / 255, b / 255], tono);
  const de = (noche: Rgb): Rgb => {
    const c = mezcla(cielo, noche, luna);
    // El toque morado de la música no oscurece: se lleva a la misma claridad
    return mezcla(c, por(MORADA, Math.max(...c)), AZ_MUSICA.piso * musica * ambiente.lights);
  };
  return {
    piso: de(AZ_NOCHE.piso),
    cara: de(AZ_NOCHE.cara),
    alto: de(AZ_NOCHE.alto),
    fuera: de(AZ_NOCHE.fuera),
    roca: de(AZ_NOCHE.roca),
  };
}

export interface Paseante {
  x: number;
  y: number;
  /** Su rato libre (office/leisure), si es alguien de la oficina. */
  leisure?: {
    activity: string;
    arrived: boolean;
    stops?: readonly { lying?: { x: number; y: number } }[];
  } | null;
}

/**
 * Las luces de este instante. `prendido` dice si un mueble tiene pixeles encendidos y `focosPrendidos`, qué parte de
 * los focos de las guirnaldas va prendida (features/humo).
 */
export function escenaAzotea(
  muebles: readonly FurnitureInstance[],
  a: Animo,
  noche: number,
  ancho: number,
  paseantes: readonly Paseante[] = [],
  prendido: (f: FurnitureInstance) => boolean = () => true,
  focosPrendidos = 1,
): EscenaLuces {
  const luces: Luz[] = [];
  const tiras: TiraLuz[] = [];
  // La luna, desde su esquina del cielo
  luces.push({
    x: ancho - 64,
    y: 60,
    z: 0,
    radio: AZ_LUNA.radio,
    color: por(C.luna, AZ_LUNA.fuerza * noche),
    sombra: false,
  });
  muebles.forEach((f, i) => {
    const q = FUENTES[tipoBase(f.type)];
    if (!q || !prendido(f)) return;
    const x = f.x + (f.mirrored ? (f.sprite[0]?.length ?? 0) - q.x : q.x);
    const y = f.y + q.y;
    const tinte =
      q.vida === 'musica' ? mezcla(C[q.color], MORADA, AZ_MUSICA.focos * a.musica) : C[q.color];
    const menos =
      tipoBase(f.type) === 'AZOTEA_GUIRNALDA' ? Math.max(AZ_FOCOS_MINIMO, focosPrendidos) : 1;
    const color = por(tinte, q.fuerza * noche * menos * brilloDe(q.vida, a, i));
    if (q.largo)
      tiras.push({ x0: x - q.largo / 2, y0: y, x1: x + q.largo / 2, y1: y, radio: q.radio, color });
    else luces.push({ x, y, z: q.z ?? 0, radio: q.radio, color, sombra: false });
  });
  const caben = Math.max(0, Math.min(AZ_PASEANTE.max, LUCES_MAX - luces.length));
  for (const p of paseantes.slice(0, caben))
    luces.push({
      x: p.x,
      y: p.y - 4,
      z: 0,
      radio: AZ_PASEANTE.radio,
      color: por(C.luna, AZ_PASEANTE.fuerza * noche),
      sombra: false,
    });
  const nada: Rgb = [0, 0, 0];
  return {
    luces,
    tiras,
    // La azotea no tiene tubo ni luz de aviso: quedan fuera del piso y apagados
    tubo: { x: -9999, y: -9999, color: nada, onda: 0, ondaColor: nada },
    faro: { angulo: 0, haz: 1, color: nada },
  };
}
