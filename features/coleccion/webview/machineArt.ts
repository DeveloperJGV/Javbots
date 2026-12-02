import { familyOfTitle, pieceWords } from '../core/pieceGroups.js';
import { fold } from '../core/shelves.js';
import type { Game } from '../core/types.js';
import { MACHINE_SCALE } from './constants.js';

/**
 * Consoles and accessories drawn by code, in art pixels: generic shapes that read as the thing (a grey 8-bit box, a
 * light gun, a plastic guitar…), never a maker's logo. No DOM here: a sprite is a grid of color keys (MACHINE_COLORS
 * in constants.ts), outlined on its own, so tests and the art check can render it anywhere.
 */

export const MACHINE_ARTS = [
  'consola-8bits',
  'consola-16bits',
  'consola',
  'xbox-one',
  'control',
  'control-arctic',
  'kinect-one',
  'kinect-360',
  'pistola',
  'tapete',
  'bazuca',
  'guitarra',
  'bateria',
  'teclado',
  'microfono',
  'otro',
] as const;
export type MachineArt = (typeof MACHINE_ARTS)[number];

/** Color keys of a sprite; '' = transparent. */
export type ColorKey =
  | ''
  | 'k' // outline
  | 'x' // black plastic
  | 'd' // dark grey
  | 'g' // grey
  | 'G' // light grey
  | 'L' // very light grey
  | 'w' // white
  | 'r' // red
  | 'R' // dark red
  | 'o' // orange
  | 'O' // dark orange
  | 'y' // yellow
  | 'e' // green
  | 'E' // dark green
  | 'b' // blue
  | 'B' // dark blue
  | 'n' // wood
  | 'N' // dark wood
  | 'c' // chrome
  | 'a' // arctic light blue
  | 'A' // arctic blue
  | 'f'; // flash (bright yellow-white)

export interface Sprite {
  w: number;
  h: number;
  /** Row by row, w × h keys. */
  cells: ColorKey[];
}

/** Consoles of these platforms are drawn as a grey 8-bit box; of the next set, as a 16-bit one. */
const EIGHT_BIT = new Set(['nes', 'sms', 'a2600', 'a7800', 'a8bit', 'intv', 'coleco']);
const SIXTEEN_BIT = new Set(['snes', 'genesis', 'tg16', 'neogeo', 'segacd', '32x']);

/** Words in an accessory's name that say what it is (accents and case ignored), first match wins. */
const WORDS: readonly [RegExp, MachineArt][] = [
  [/\b(bazuca|bazooka|scope)\b/, 'bazuca'],
  [/\b(pistola|zapper|light gun|pistola de luz)\b/, 'pistola'],
  [/\b(tapete|power pad|mat|alfombra)\b/, 'tapete'],
  [/\b(guitarra|guitar|bajo)\b/, 'guitarra'],
  [/\b(bateria|drums?|tambor)\b/, 'bateria'],
  [/\b(teclado|keyboard|keytar|piano)\b/, 'teclado'],
  [/\b(microfono|microfonos|mic|microphone)\b/, 'microfono'],
  [/\b(control|controles|mando|gamepad|controller|joystick)\b/, 'control'],
];

/** Platforms whose Kinect is the wide bar without a motor (Xbox One, and the Series that takes it). */
const KINECT_ONE_PLATFORMS = new Set(['xone', 'xsx']);

/**
 * How a console or accessory is drawn: consoles by their era (the first Xbox One its own), accessories by what their
 * name says. A Kinect wins over a «control» in the same name (the grouping order, core/pieceGroups.ts); its drawing
 * goes by platform. A control called «Arctic Camo» gets its camouflage.
 */
export function machineArtOf(g: Pick<Game, 'kind' | 'title' | 'platform'>): MachineArt {
  if (g.kind === 'consola' && g.platform === 'xone') return 'xbox-one';
  if (g.kind === 'accesorio' && familyOfTitle(g.title)?.id === 'kinect')
    return KINECT_ONE_PLATFORMS.has(g.platform) ? 'kinect-one' : 'kinect-360';
  if (g.kind === 'consola') {
    if (EIGHT_BIT.has(g.platform)) return 'consola-8bits';
    if (SIXTEEN_BIT.has(g.platform)) return 'consola-16bits';
    return 'consola';
  }
  const name = fold(g.title);
  for (const [re, art] of WORDS) {
    if (!re.test(name)) continue;
    if (art !== 'control') return art;
    const words = pieceWords(g.title);
    return words.includes('arctic') && words.includes('camo') ? 'control-arctic' : 'control';
  }
  return 'otro';
}

/** The body color of a guitar or controller from its name ("blanca", "negra", "roja"…); undefined = its own. */
export function bodyColorOf(title: string): ColorKey | undefined {
  const t = fold(title);
  if (/\b(blanca|blanco|white)\b/.test(t)) return 'w';
  if (/\b(negra|negro|black)\b/.test(t)) return 'x';
  if (/\b(roja|rojo|red)\b/.test(t)) return 'r';
  if (/\b(azul|blue)\b/.test(t)) return 'b';
  if (/\b(verde|green)\b/.test(t)) return 'e';
  return undefined;
}

class Grid {
  readonly cells: ColorKey[];
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.cells = new Array<ColorKey>(w * h).fill('');
  }
  rect(x: number, y: number, w: number, h: number, c: ColorKey): this {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.cells[j * this.w + i] = c;
    return this;
  }
  px(x: number, y: number, c: ColorKey): this {
    return this.rect(x, y, 1, 1, c);
  }
  /** Every empty cell touching a filled one (not diagonally) becomes outline. */
  outline(): this {
    const filled = this.cells.map((c) => c !== '' && c !== 'f');
    for (let j = 0; j < this.h; j++)
      for (let i = 0; i < this.w; i++) {
        if (this.cells[j * this.w + i] !== '') continue;
        const at = (a: number, b: number) =>
          a >= 0 && b >= 0 && a < this.w && b < this.h && filled[b * this.w + a];
        if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))
          this.cells[j * this.w + i] = 'k';
      }
    return this;
  }
  sprite(): Sprite {
    return { w: this.w, h: this.h, cells: this.cells };
  }
}

/** A frame number while hovered (0 = still). Each drawing animates its own way. */
function draw(art: MachineArt, frame: number, body?: ColorKey): Grid {
  const on = frame > 0;
  switch (art) {
    case 'consola-8bits': {
      const g = new Grid(34, 17);
      g.rect(1, 2, 32, 14, 'g'); // the box
      g.rect(1, 2, 32, 5, 'G'); // top lid
      for (let i = 0; i < 10; i++) g.rect(3 + i * 3, 3, 2, 1, 'g'); // ridges on the lid
      g.rect(6, 7, 22, 3, 'L'); // the cartridge door
      g.rect(6, 9, 22, 1, 'G');
      g.rect(1, 11, 32, 5, 'x'); // the dark band at the front
      g.rect(3, 13, 4, 1, 'G'); // controller ports
      g.rect(9, 13, 4, 1, 'G');
      g.px(16, 13, on ? 'r' : 'R'); // power light
      g.rect(19, 13, 4, 2, 'G'); // power and reset
      g.rect(25, 13, 4, 2, 'G');
      g.rect(1, 15, 32, 1, 'd');
      return g.outline();
    }
    case 'consola-16bits': {
      const g = new Grid(34, 17);
      g.rect(2, 3, 30, 12, 'L');
      g.rect(1, 4, 32, 10, 'L');
      g.rect(2, 3, 30, 4, 'w'); // light top
      g.rect(11, 3, 12, 2, 'x'); // cartridge slot
      g.rect(12, 3, 10, 1, 'd');
      g.rect(4, 7, 5, 2, 'G'); // power and reset sliders
      g.rect(on ? 7 : 5, 7, 2, 2, 'd');
      g.rect(25, 7, 5, 2, 'G');
      g.rect(26, 7, 2, 2, 'd');
      g.rect(13, 8, 8, 1, 'G'); // eject
      g.rect(4, 11, 3, 2, 'x'); // controller ports
      g.rect(9, 11, 3, 2, 'x');
      g.px(28, 11, on ? 'r' : 'R');
      g.rect(1, 13, 32, 1, 'G');
      return g.outline();
    }
    case 'consola': {
      const g = new Grid(30, 14);
      g.rect(1, 2, 28, 10, 'x');
      g.rect(1, 2, 28, 2, 'd');
      g.rect(4, 6, 15, 1, 'k'); // disc slot
      g.rect(22, 5, 4, 4, 'd'); // power ring
      g.rect(23, 6, 2, 2, on ? 'e' : 'E');
      g.rect(1, 11, 28, 1, 'd');
      return g.outline();
    }
    case 'xbox-one': {
      // The first Xbox One seen from the front and a little above: a long black box, glossy on the left with its
      // shine, matte with vent slats on the right; on the front, the disc slot and the white power light
      const g = new Grid(34, 14);
      g.rect(1, 2, 32, 10, 'x');
      g.rect(1, 2, 19, 1, 'd');
      for (let i = 0; i < 4; i++) g.rect(4 + i * 3, 6 - i, 2, 1, 'd');
      for (let x = 21; x < 33; x += 2) g.rect(x, 2, 1, 6, 'k');
      g.rect(1, 8, 32, 1, 'k'); // the seam between the top and the front
      g.rect(4, 10, 16, 1, 'k'); // disc slot
      g.rect(28, 10, 2, 1, on ? 'f' : 'w'); // power light (no logo)
      g.rect(1, 11, 32, 1, 'd');
      return g.outline();
    }
    case 'kinect-one': {
      // The Xbox One Kinect: a wide flat bar, all dark glass in front, on a short foot
      const g = new Grid(28, 12);
      g.rect(2, 1, 24, 1, 'd');
      g.rect(1, 2, 26, 6, 'x');
      g.rect(2, 3, 24, 4, 'k'); // the glass
      g.rect(6, 4, 2, 2, 'R'); // IR emitter
      g.rect(12, 4, 3, 2, 'B'); // camera, with its shine
      g.px(12, 4, 'b');
      g.rect(19, 4, 2, 2, 'B'); // depth sensor
      g.px(19, 4, 'b');
      g.px(24, 4, on ? 'f' : 'w');
      g.rect(12, 8, 4, 1, 'd'); // the foot
      g.rect(10, 9, 8, 1, 'd');
      return g.outline();
    }
    case 'kinect-360': {
      // The Xbox 360 Kinect: a thinner rounded bar with three lenses, on its neck and the round motorized base
      // (hovered, the motor tilts it up a pixel)
      const g = new Grid(26, 15);
      const t = on && frame % 2 ? 1 : 2; // the bar's top row
      g.rect(2, t, 22, 4, 'x');
      g.rect(1, t + 1, 24, 2, 'x');
      g.rect(3, t, 20, 1, 'd');
      g.rect(6, t + 1, 2, 2, 'R'); // IR projector, camera, depth camera
      g.rect(12, t + 1, 2, 2, 'B');
      g.px(12, t + 1, 'b');
      g.rect(18, t + 1, 2, 2, 'B');
      g.px(18, t + 1, 'b');
      g.px(15, t + 1, on ? 'e' : 'E');
      g.rect(12, t + 4, 2, 9 - t - 4, 'd'); // neck
      g.rect(8, 9, 10, 4, 'x'); // base
      g.rect(7, 10, 12, 2, 'x');
      g.rect(8, 9, 10, 1, 'd');
      return g.outline();
    }
    case 'control-arctic': {
      // The same control in Arctic Camo: light blue, white and blue patches of camouflage
      const g = draw('control', frame, 'a');
      g.cells.forEach((c, i) => {
        if (c !== 'a') return;
        const x = i % g.w;
        const y = Math.floor(i / g.w);
        const bx = Math.floor((x + (Math.floor(y / 2) % 2)) / 3);
        const by = Math.floor(y / 2);
        const h = (Math.imul((bx * 73856093) ^ (by * 19349663), 2654435761) >>> 0) % 7;
        g.cells[i] = h < 3 ? 'a' : h < 5 ? 'w' : 'A';
      });
      return g;
    }
    case 'control': {
      const g = new Grid(26, 15);
      const c = body ?? 'd';
      g.rect(3, 3, 20, 6, c);
      g.rect(2, 7, 8, 5, c); // grips
      g.rect(16, 7, 8, 5, c);
      g.rect(3, 12, 6, 1, c);
      g.rect(17, 12, 6, 1, c);
      g.rect(2, 2, 6, 1, 'g'); // shoulders
      g.rect(18, 2, 6, 1, 'g');
      g.rect(6, 4, 1, 3, 'G'); // the cross
      g.rect(5, 5, 3, 1, 'G');
      g.rect(9, 8, 3, 3, 'x'); // sticks
      g.rect(14, 8, 3, 3, 'x');
      const blink = on ? frame % 4 : -1;
      g.px(19, 4, blink === 0 ? 'f' : 'y');
      g.px(21, 5, blink === 1 ? 'f' : 'r');
      g.px(17, 5, blink === 2 ? 'f' : 'b');
      g.px(19, 6, blink === 3 ? 'f' : 'e');
      g.px(12, 5, 'c'); // the middle button
      g.px(13, 5, 'c');
      return g.outline();
    }
    case 'pistola': {
      const g = new Grid(30, 18);
      g.rect(5, 3, 10, 6, 'o'); // body
      g.rect(13, 4, 14, 4, 'o'); // barrel
      g.rect(13, 4, 14, 1, 'y');
      g.rect(25, 3, 2, 6, 'O'); // muzzle
      g.rect(5, 3, 10, 1, 'y');
      g.rect(5, 9, 5, 4, 'O'); // grip, leaning back
      g.rect(4, 12, 5, 4, 'O');
      g.rect(11, 9, 4, 1, 'O'); // trigger guard
      g.rect(14, 9, 1, 3, 'O');
      g.rect(10, 12, 5, 1, 'O');
      g.rect(12, 10, 1, 2, 'x'); // trigger
      g.rect(6, 5, 6, 1, 'O');
      g.outline();
      if (on) {
        g.rect(28, 3, 2, 6, 'f'); // the shot
        g.px(28, 2, 'f');
        g.px(28, 9, 'f');
      }
      return g;
    }
    case 'tapete': {
      const g = new Grid(34, 20);
      g.rect(1, 1, 32, 18, 'L');
      g.rect(1, 1, 32, 1, 'w');
      const lit = on ? (frame - 1) % 12 : -1;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
          const n = j * 4 + i;
          const x = 3 + i * 8;
          const y = 3 + j * 5;
          const c: ColorKey = n === lit ? 'f' : (i + j) % 2 ? 'r' : 'b';
          g.rect(x + 1, y, 3, 4, c);
          g.rect(x, y + 1, 5, 2, c);
          g.px(x + 1, y + 1, n === lit ? 'f' : 'w');
        }
      return g.outline();
    }
    case 'bazuca': {
      const g = new Grid(40, 17);
      g.rect(3, 5, 32, 5, 'L'); // the tube
      g.rect(3, 5, 32, 1, 'w');
      g.rect(3, 9, 32, 1, 'G');
      g.rect(34, 4, 4, 7, 'd'); // front ring
      g.rect(1, 4, 3, 7, 'd'); // back
      g.rect(18, 1, 9, 4, 'x'); // the sight
      g.px(26, 2, on ? 'f' : 'b');
      g.rect(14, 10, 4, 6, 'd'); // grip
      g.rect(5, 10, 7, 3, 'g'); // shoulder rest
      g.px(20, 7, 'r'); // fire buttons
      g.px(22, 7, 'y');
      g.outline();
      if (on) g.rect(38, 5, 2, 5, 'f');
      return g;
    }
    case 'guitarra': {
      const g = new Grid(44, 18);
      const c = body ?? 'r';
      const dark: ColorKey = c === 'w' ? 'G' : c === 'x' ? 'd' : c === 'r' ? 'R' : 'k';
      g.rect(3, 4, 12, 10, c); // body, two horns
      g.rect(2, 6, 14, 7, c);
      g.rect(4, 2, 4, 3, c);
      g.rect(10, 3, 5, 2, c);
      g.rect(3, 13, 10, 2, c);
      g.rect(2, 12, 2, 1, dark);
      g.rect(5, 14, 7, 1, dark);
      g.rect(7, 7, 4, 3, 'x'); // pickguard
      g.rect(8, 8, 3, 1, 'G'); // strum bar
      g.rect(12, 11, 4, 1, 'c'); // whammy
      g.rect(15, 8, 21, 2, 'n'); // neck
      for (let i = 0; i < 6; i++) g.px(17 + i * 3, 8, 'N');
      const keys: ColorKey[] = ['e', 'r', 'y', 'b', 'o'];
      keys.forEach((k, i) => g.px(29 + i, on && (frame - 1) % 5 === i ? 9 : 8, k)); // five colored keys
      g.rect(36, 6, 6, 5, 'x'); // headstock
      g.rect(37, 7, 4, 1, 'd');
      g.outline();
      if (on) {
        // The strings shake
        const y = frame % 2 ? 7 : 10;
        g.rect(16, y, 13, 1, 'c');
      }
      return g;
    }
    case 'bateria': {
      const g = new Grid(36, 26);
      g.rect(3, 15, 30, 1, 'c'); // frame
      g.rect(5, 16, 1, 9, 'c'); // legs
      g.rect(30, 16, 1, 9, 'c');
      g.rect(17, 13, 2, 12, 'c');
      g.rect(14, 23, 8, 2, 'x'); // pedal
      const hit = on ? frame % 4 : -1;
      const pad = (x: number, y: number, c: ColorKey, n: number) => {
        const dy = hit === n ? 1 : 0;
        g.rect(x + 1, y + dy, 7, 4, c);
        g.rect(x, y + 1 + dy, 9, 2, c);
        g.rect(x + 1, y + dy, 7, 1, 'x');
        g.rect(x + 2, y + 1 + dy, 5, 1, 'G');
      };
      pad(2, 10, 'r', 0);
      pad(10, 7, 'y', 1);
      pad(18, 7, 'b', 2);
      pad(26, 10, 'e', 3);
      g.rect(26, 3, 9, 1, 'y'); // a cymbal
      g.rect(28, 2, 5, 1, 'y');
      g.rect(30, 4, 1, 6, 'c');
      g.outline();
      if (on) {
        // The sticks: one comes down on the pad that sounds
        const xs = [6, 14, 22, 30];
        const ys = [10, 7, 7, 10];
        const x = xs[hit];
        const y = ys[hit];
        for (let i = 0; i < 5; i++) g.px(x - 4 + i, y - 5 + i, i === 4 ? 'w' : 'n');
        g.px(x + 2, y - 2, 'f');
        g.px(x + 3, y - 1, 'f');
        g.px(x + 2, y, 'f');
      }
      return g;
    }
    case 'teclado': {
      const g = new Grid(44, 15);
      const c = body ?? 'x';
      g.rect(2, 3, 30, 9, c);
      g.rect(32, 5, 10, 4, 'd'); // the handle
      g.rect(40, 4, 2, 6, 'd');
      g.rect(4, 6, 26, 5, 'w'); // keys
      const down = on ? (frame - 1) % 13 : -1;
      for (let i = 0; i < 13; i++) {
        g.px(5 + i * 2, 10, 'G');
        if (i === down) g.rect(4 + i * 2, 6, 2, 5, 'G');
      }
      for (const i of [0, 1, 3, 4, 5, 7, 8, 10, 11]) g.rect(5 + i * 2, 6, 1, 3, 'x');
      g.rect(4, 4, 4, 1, 'g'); // buttons on top
      g.px(10, 4, 'r');
      g.px(12, 4, 'e');
      return g.outline();
    }
    case 'microfono': {
      const g = new Grid(18, 28);
      g.rect(6, 1, 6, 7, 'c'); // the head
      g.rect(5, 2, 8, 5, 'c');
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) g.px(6 + i * 2, 2 + j * 2, 'g');
      g.rect(5, 8, 8, 1, 'd');
      g.rect(6, 9, 6, 9, 'x'); // handle, thinner at the end
      g.rect(7, 18, 4, 3, 'x');
      g.rect(8, 21, 2, 1, 'x');
      g.px(8, 12, 'd');
      g.rect(8, 22, 1, 2, 'k'); // cable
      g.rect(8, 24, 6, 1, 'k');
      g.rect(14, 25, 3, 1, 'k');
      g.outline();
      if (on) {
        // Sound waves
        const r = 1 + (frame % 3);
        g.rect(4 - r, 3, 1, 3, 'f');
        g.rect(13 + r, 3, 1, 3, 'f');
      }
      return g;
    }
    case 'otro': {
      const g = new Grid(22, 16);
      g.rect(1, 3, 20, 12, 'n');
      g.rect(1, 3, 20, 3, 'N');
      g.rect(9, 3, 4, 12, 'y'); // tape
      g.rect(1, 2, 20, 1, on ? 'y' : 'n');
      return g.outline();
    }
  }
}

/** The drawing of a machine in one frame (0 = still), with the body color its name asks for. */
export function machineSprite(art: MachineArt, frame = 0, body?: ColorKey): Sprite {
  return draw(art, frame, body).sprite();
}

/** How many frames a hover animation loops through (and how long each is shown). */
export const MACHINE_FRAMES: Record<MachineArt, number> = {
  'consola-8bits': 2,
  'consola-16bits': 2,
  consola: 2,
  'xbox-one': 2,
  control: 4,
  'control-arctic': 4,
  'kinect-one': 2,
  'kinect-360': 2,
  pistola: 1,
  tapete: 12,
  bazuca: 1,
  guitarra: 10,
  bateria: 8,
  teclado: 13,
  microfono: 6,
  otro: 2,
};

/** A generic duck for the light gun's little scene: wings up (0) or down (1). */
export function duckSprite(frame: number): Sprite {
  const g = new Grid(14, 12);
  g.rect(3, 5, 8, 4, 'n'); // body
  g.rect(9, 3, 3, 3, 'E'); // head
  g.rect(9, 6, 2, 1, 'w'); // collar
  g.px(12, 4, 'y'); // beak
  g.px(13, 4, 'y');
  g.px(10, 4, 'x'); // eye
  g.rect(1, 6, 2, 2, 'N'); // tail
  if (frame % 2) g.rect(4, 8, 5, 2, 'N');
  else g.rect(4, 2, 5, 3, 'N');
  g.rect(6, 9, 1, 1, 'o'); // feet
  return g.outline().sprite();
}

/** Size in screen pixels of a machine on its shelf. */
export function machineSize(g: Pick<Game, 'kind' | 'title' | 'platform'>): {
  w: number;
  h: number;
} {
  const s = machineSprite(machineArtOf(g));
  return { w: s.w * MACHINE_SCALE, h: s.h * MACHINE_SCALE };
}
