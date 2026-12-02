# Dibuja un ícono de 8x8 por tipo de aparato del taller (los tipos de features/mando/core/taller.ts) y escribe
# features/mando/webview/tallerIconos.ts (solo las letras; los colores están en webview/constants.ts,
# TALLER_ICON_PALETTE), que la página usa en el panel (cuando un aparato no tiene foto) y en los
# muebles del cuarto (banco y estante). Misma paleta que armar.py. Sin texto.
# Uso: python features/mando/arte/iconos.py [muestra.png]
import re
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SALIDA = AQUI.parent / 'webview' / 'tallerIconos.ts'

CONSTANTES = AQUI.parent / 'webview' / 'constants.ts'


def leer_paleta():
    # La paleta vive en webview/constants.ts (TALLER_ICON_PALETTE): una sola fuente para el script y la página
    texto = CONSTANTES.read_text('utf-8')
    bloque = re.search(r'TALLER_ICON_PALETTE[^{]*\{(.*?)\};', texto, re.S).group(1)
    return dict(re.findall(r"(\w): '(#[0-9A-Fa-f]{6})'", bloque))


PALETA = leer_paleta()

ICONOS = {
    'computadora': [
        '........',
        '.KKKKKK.',
        '.KCCCCK.',
        '.KCLCCK.',
        '.KCCCCK.',
        '.KKKKKK.',
        'KSSSSSSK',
        '.KKKKKK.',
    ],
    'telefono': [
        '..KKKK..',
        '..KDDK..',
        '..KCCK..',
        '..KCLK..',
        '..KCCK..',
        '..KCCK..',
        '..KDSK..',
        '..KKKK..',
    ],
    'placa': [
        '........',
        'KKKKKKKK',
        'KGGGGGGK',
        'KGNNGoGK',
        'KGNNGGGK',
        'KGGGoGGK',
        'KKKKKKKK',
        '.o.o.o..',
    ],
    'audio': [
        '........',
        '..KKKK..',
        '.KWWWWK.',
        '.KWMWMK.',
        'KSSSSSSK',
        'KSSSSSSK',
        '.KSSSSK.',
        '..KKKK..',
    ],
    'router': [
        '.K....K.',
        '.K....K.',
        '.K....K.',
        'KKKKKKKK',
        'KWWWWWWK',
        'KWMWMWWK',
        'KKKKKKKK',
        '........',
    ],
    'capturadora': [
        '........',
        '........',
        'KKKKKKKK',
        'KNNNNNNK',
        'KNoNNANK',
        'KNNNNNNK',
        'KKKKKKKK',
        '.K....K.',
    ],
    'camara': [
        '..KKKK..',
        '.KNNNNK.',
        '.KNCCNK.',
        '.KNCLNK.',
        '.KNNNNK.',
        '..KKKK..',
        '...KK...',
        '.KKKKKK.',
    ],
    'sensor': [
        '...KK...',
        '..KMMK..',
        '..KMMK..',
        '..KWWK..',
        '...KK...',
        '...KK...',
        '.TTTTTT.',
        'TTTTTTTT',
    ],
    'otro': [
        '........',
        '.KKKKKK.',
        '.KAAAAK.',
        'KKKKKKKK',
        'KSSSSSSK',
        'KSSDSSSK',
        'KSSSSSSK',
        'KKKKKKKK',
    ],
}


def revisar():
    for tipo, filas in ICONOS.items():
        assert len(filas) == 8, tipo
        for f in filas:
            assert len(f) == 8, (tipo, f)
            for c in f:
                assert c == '.' or c in PALETA, (tipo, c)


def escribir_ts():
    lineas = [
        '// Hecho por features/mando/arte/iconos.py: no se edita a mano (cambia el script y vuelve a correrlo).',
        "import type { TallerTipo } from '../core/taller.js';",
        "import { TALLER_ICON_PALETTE } from './constants.js';",
        '',
        '/** Side of every device icon, in pixels. */',
        'export const ICONO_LADO = 8;',
        '',
        '/** The icons\' colors (webview/constants.ts): one letter each; "." is transparent. */',
        'export const ICONO_PALETA = TALLER_ICON_PALETTE;',
    ]
    lineas += ['', '/** One drawing per kind of device, as rows of palette letters. */',
               'export const ICONOS: Readonly<Record<TallerTipo, readonly string[]>> = {']
    for tipo, filas in ICONOS.items():
        lineas.append(f'  {tipo}: [')
        for f in filas:
            lineas.append(f"    '{f}',")
        lineas.append('  ],')
    lineas += ['};', '']
    SALIDA.write_text('\n'.join(lineas), 'utf-8')


def muestra(ruta):
    from PIL import Image
    escala = 8
    im = Image.new('RGBA', ((len(ICONOS) * 10 + 2) * escala, 12 * escala), (43, 58, 74, 255))
    for n, filas in enumerate(ICONOS.values()):
        for y, f in enumerate(filas):
            for x, c in enumerate(f):
                if c == '.':
                    continue
                h = PALETA[c].lstrip('#')
                color = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
                x0 = (2 + n * 10 + x) * escala
                y0 = (2 + y) * escala
                for dy in range(escala):
                    for dx in range(escala):
                        im.putpixel((x0 + dx, y0 + dy), color)
    im.save(ruta)


def main():
    revisar()
    escribir_ts()
    if len(sys.argv) > 1:
        muestra(sys.argv[1])
    print('listo:', len(ICONOS), 'iconos en', SALIDA)


if __name__ == '__main__':
    main()
