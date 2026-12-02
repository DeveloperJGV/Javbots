// Hecho por features/mando/arte/iconos.py: no se edita a mano (cambia el script y vuelve a correrlo).
import type { TallerTipo } from '../core/taller.js';
import { TALLER_ICON_PALETTE } from './constants.js';

/** Side of every device icon, in pixels. */
export const ICONO_LADO = 8;

/** The icons' colors (webview/constants.ts): one letter each; "." is transparent. */
export const ICONO_PALETA = TALLER_ICON_PALETTE;

/** One drawing per kind of device, as rows of palette letters. */
export const ICONOS: Readonly<Record<TallerTipo, readonly string[]>> = {
  computadora: [
    '........',
    '.KKKKKK.',
    '.KCCCCK.',
    '.KCLCCK.',
    '.KCCCCK.',
    '.KKKKKK.',
    'KSSSSSSK',
    '.KKKKKK.',
  ],
  telefono: [
    '..KKKK..',
    '..KDDK..',
    '..KCCK..',
    '..KCLK..',
    '..KCCK..',
    '..KCCK..',
    '..KDSK..',
    '..KKKK..',
  ],
  placa: [
    '........',
    'KKKKKKKK',
    'KGGGGGGK',
    'KGNNGoGK',
    'KGNNGGGK',
    'KGGGoGGK',
    'KKKKKKKK',
    '.o.o.o..',
  ],
  audio: [
    '........',
    '..KKKK..',
    '.KWWWWK.',
    '.KWMWMK.',
    'KSSSSSSK',
    'KSSSSSSK',
    '.KSSSSK.',
    '..KKKK..',
  ],
  router: [
    '.K....K.',
    '.K....K.',
    '.K....K.',
    'KKKKKKKK',
    'KWWWWWWK',
    'KWMWMWWK',
    'KKKKKKKK',
    '........',
  ],
  capturadora: [
    '........',
    '........',
    'KKKKKKKK',
    'KNNNNNNK',
    'KNoNNANK',
    'KNNNNNNK',
    'KKKKKKKK',
    '.K....K.',
  ],
  camara: [
    '..KKKK..',
    '.KNNNNK.',
    '.KNCCNK.',
    '.KNCLNK.',
    '.KNNNNK.',
    '..KKKK..',
    '...KK...',
    '.KKKKKK.',
  ],
  sensor: [
    '...KK...',
    '..KMMK..',
    '..KMMK..',
    '..KWWK..',
    '...KK...',
    '...KK...',
    '.TTTTTT.',
    'TTTTTTTT',
  ],
  otro: [
    '........',
    '.KKKKKK.',
    '.KAAAAK.',
    'KKKKKKKK',
    'KSSSSSSK',
    'KSSDSSSK',
    'KSSSSSSK',
    'KKKKKKKK',
  ],
};
