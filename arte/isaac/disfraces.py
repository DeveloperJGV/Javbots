# Dibuja los disfraces de Isaac (el muñeco del estudio) por código y los escribe como datos para la página.
# Uso: python3 arte/isaac/disfraces.py [muestra.png]
#   Escribe webview-ui/src/office/sprites/isaacDisfracesArte.ts (generado: no se edita a mano) y le pasa prettier.
#   Con un nombre de archivo, guarda además una muestra con los 12 disfraces a 8x.
# Cada disfraz es un dibujo completo de 26x26 con Isaac (assets/furniture/ISAAC/ISAAC.png, 16x16) pegado en (5, 8):
# el disfraz se sale del cuadro de Isaac (gorro, pico, espada) sin moverlo de su lugar. Hay dos que no son una capa
# encima (moneda y carta): dibujan su fondo y la cara sale por encima o por un hueco.
# Una clave por familia de cortinillas; la tabla familia -> clave está en webview-ui/src/office/isaac/isaacDisfraces.ts.
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[1]
ISAAC_PNG = RAIZ / 'webview-ui' / 'public' / 'assets' / 'furniture' / 'ISAAC' / 'ISAAC.png'
SALIDA = RAIZ / 'webview-ui' / 'src' / 'office' / 'sprites' / 'isaacDisfracesArte.ts'

LIENZO = 26
ISAAC_X, ISAAC_Y = 5, 8


def h(s):
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


W = h('ffffff'); BK = h('1c1a26'); BR = h('4a2a20')
NA = h('ff8a1e'); NAd = h('d9660a'); RO = h('e8232e'); AM = h('ffd23a'); AMd = h('d9a81a'); AZ = h('5fc8ff')
GR = h('6a6f7c'); GRl = h('a4aab8')
HA = h('2a2019'); HAl = h('4a382a'); CL = h('2f3a46'); CLl = h('566575'); FU = h('8a7a66'); GH = h('7fe0ff')
GHl = h('d8f6ff')
CONTORNO = h('1d1420')


def outline(im, c):
    s = im.load(); o = im.copy(); p = o.load()
    for y in range(im.height):
        for x in range(im.width):
            if s[x, y][3] == 0 and any(
                0 <= x + a < im.width and 0 <= y + b < im.height and s[x + a, y + b][3]
                for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))
            ):
                p[x, y] = c
    return o


def base():
    b = Image.open(ISAAC_PNG).convert('RGBA'); c = Image.new('RGBA', (LIENZO, LIENZO)); c.paste(b, (ISAAC_X, ISAAC_Y))
    return c


def rayo(d, x, y, c=RO):
    d.line((x + 1, y, x, y + 2), fill=c); d.line((x, y + 2, x + 2, y + 2), fill=c); d.line((x + 2, y + 2, x + 1, y + 4), fill=c)


def cortinilla(v):
    c = base(); d = ImageDraw.Draw(c)
    if v == 'fiel':  # gorra naranja con un rayo rojo y bufanda
        d.pieslice((5, 5, 20, 19), 180, 360, fill=NA); d.rectangle((5, 11, 20, 12), fill=NA)
        d.rectangle((16, 12, 23, 13), fill=NAd); d.ellipse((10, 6, 15, 11), fill=W); rayo(d, 11, 6)
        d.rectangle((8, 20, 17, 21), fill=NA)
    if v == 'ambiciosa':  # lentes oscuros, diadema de puntos naranjas y destellos
        d.rectangle((6, 14, 11, 16), fill=BK); d.rectangle((14, 14, 19, 16), fill=BK); d.line((11, 14, 14, 14), fill=BK)
        d.point((7, 14), fill=W); d.point((15, 14), fill=W)
        for x in (6, 10, 14, 18):
            d.rectangle((x, 5, x + 1, 6), fill=NA)
        for a, b_ in ((1, 9), (2, 4), (23, 4), (24, 9)):
            d.point((a, b_), fill=AM)
        d.line((0, 12, 2, 12), fill=AM); d.line((23, 12, 25, 12), fill=AM); d.rectangle((8, 20, 17, 21), fill=BK)
        d.point((12, 20), fill=NA)
    if v == 'isaac':  # lagrimones y una gota grande arriba
        for x in (7, 17):
            d.rectangle((x, 16, x + 1, 22), fill=AZ); d.point((x, 23), fill=AZ); d.point((x + 1, 15), fill=W)
        d.polygon([(12, 1), (10, 5), (12, 7), (14, 5)], fill=AZ); d.point((12, 3), fill=W)
    if v == 'tormenta':  # impermeable amarillo con capucha y rayos rojos
        d.pieslice((4, 5, 21, 21), 180, 360, fill=AM); d.rectangle((4, 12, 6, 21), fill=AM)
        d.rectangle((19, 12, 21, 21), fill=AM); d.arc((4, 5, 21, 21), 180, 270, fill=W)
        d.rectangle((7, 20, 18, 23), fill=AM); d.line((12, 20, 12, 23), fill=AMd); rayo(d, 22, 2); rayo(d, 1, 3)
        for x, y in ((2, 12), (24, 10), (23, 17)):
            d.line((x, y, x, y + 1), fill=AZ)
    if v == 'moneda':  # disfraz de moneda naranja: la cara sale por el hueco
        m = Image.new('RGBA', (LIENZO, LIENZO)); e = ImageDraw.Draw(m)
        e.ellipse((1, 2, 24, 25), fill=NA); e.ellipse((1, 2, 24, 25), outline=NAd); e.arc((3, 4, 22, 23), 200, 300, fill=AM)
        k = base(); f = Image.new('L', (LIENZO, LIENZO), 0); ImageDraw.Draw(f).ellipse((6, 8, 19, 20), fill=255)
        m.paste(k, (0, 0), Image.composite(k.split()[3], Image.new('L', (LIENZO, LIENZO), 0), f)); c = m
        d = ImageDraw.Draw(c); d.point((4, 8), fill=W); d.point((5, 7), fill=W)
    if v == 'sotano':  # antorcha en la mano, cadena al cuello y casco
        d.rectangle((22, 13, 23, 21), fill=BR); d.polygon([(21, 12), (24, 12), (23, 8), (22, 10)], fill=NA)
        d.point((22, 11), fill=AM); d.point((23, 9), fill=RO)
        for x in range(8, 18, 2):
            d.point((x, 20), fill=GRl); d.point((x + 1, 21), fill=GR)
        d.rectangle((6, 6, 19, 7), fill=GR); d.point((8, 6), fill=GRl); d.point((16, 6), fill=GRl)
    return outline(c, CONTORNO)


def juego(v):
    c = base(); d = ImageDraw.Draw(c)
    if v in ('mordor', 'guerra'):  # melena oscura a los hombros y barba
        d.pieslice((5, 6, 20, 18), 180, 360, fill=HA); d.rectangle((5, 11, 6, 20), fill=HA)
        d.rectangle((19, 11, 20, 20), fill=HA); d.rectangle((7, 11, 18, 11), fill=HA)
        d.point((9, 8), fill=HAl); d.point((12, 7), fill=HAl)
        d.rectangle((8, 19, 17, 20), fill=HA); d.point((7, 18), fill=HA); d.point((18, 18), fill=HA)
    if v == 'mordor':
        d.rectangle((6, 21, 19, 23), fill=CL); d.rectangle((6, 21, 19, 21), fill=FU); d.line((12, 22, 12, 23), fill=CLl)  # capa
        # mitad espectro: el lado derecho de la cara con brillo azul
        p = c.load()
        for y in range(11, 20):
            for x in range(13, 19):
                r, g, b, a = p[x, y]
                if a and (r, g, b) != (HA[0], HA[1], HA[2]):
                    p[x, y] = (int(r * .45 + GH[0] * .55), int(g * .45 + GH[1] * .55), int(b * .45 + GH[2] * .55), 255)
        d.line((23, 8, 23, 20), fill=GRl); d.line((22, 18, 24, 18), fill=FU); d.point((23, 7), fill=W)  # espada
        d.rectangle((23, 19, 23, 21), fill=BR)
    if v == 'guerra':
        d.rectangle((6, 21, 19, 23), fill=GR); d.rectangle((6, 21, 8, 22), fill=GRl); d.rectangle((17, 21, 19, 22), fill=GRl)
        d.point((12, 22), fill=GRl)  # armadura con hombreras
        d.ellipse((21, 14, 25, 18), outline=GH); d.point((23, 13), fill=GHl); d.point((22, 15), fill=GHl)  # anillo que brilla
        for x, y in ((1, 6), (2, 10), (1, 15), (3, 19)):
            d.point((x, y), fill=GH)  # un espectro detrás
        d.line((2, 7, 2, 9), fill=GHl); d.line((3, 12, 3, 17), fill=GH)
    if v == 'fortnite':
        Y = h('f2d04a'); Yd = h('c9a52a'); OL = h('66733a'); OLl = h('8a9a52'); LL = h('9a5fd6'); LLd = h('6e3fa8')
        d.pieslice((5, 5, 20, 17), 180, 360, fill=Y); d.rectangle((5, 11, 20, 11), fill=Y)  # pelo rubio en picos
        for x in (7, 10, 13, 16):
            d.polygon([(x, 6), (x + 1, 3), (x + 2, 6)], fill=Y)
        d.point((8, 8), fill=W); d.line((5, 11, 20, 11), fill=Yd)
        d.rectangle((7, 21, 18, 23), fill=OL); d.line((7, 21, 18, 21), fill=OLl); d.point((12, 22), fill=GRl)
        d.point((13, 23), fill=GRl)  # camiseta verde y placas
        d.line((23, 9, 23, 21), fill=BR); d.line((20, 9, 25, 9), fill=GRl); d.point((20, 10), fill=GRl)
        d.point((25, 10), fill=GRl)  # pico
        d.rectangle((0, 17, 3, 20), fill=LL); d.rectangle((0, 14, 1, 17), fill=LL); d.point((0, 13), fill=LLd)
        d.point((1, 15), fill=BK); d.line((0, 21, 0, 22), fill=LLd); d.line((3, 21, 3, 22), fill=LLd)
        d.point((2, 18), fill=h('4ad0e8'))  # llama de piñata
    if v == 'dbd':
        d.pieslice((5, 6, 20, 16), 180, 360, fill=BK); d.rectangle((5, 10, 20, 11), fill=BK)
        d.rectangle((5, 11, 6, 13), fill=BK); d.rectangle((19, 11, 20, 13), fill=BK)  # pelo negro corto
        d.rectangle((6, 14, 11, 16), outline=BK); d.rectangle((14, 14, 19, 16), outline=BK)
        d.line((11, 15, 14, 15), fill=BK)  # lentes
        d.rectangle((7, 21, 18, 23), fill=W); d.line((12, 21, 12, 23), fill=BK); d.point((13, 21), fill=BK)
        d.point((9, 22), fill=RO); d.point((16, 23), fill=RO)  # camisa, corbata y manchas
        d.rectangle((22, 17, 24, 21), fill=AM); d.rectangle((22, 15, 24, 16), fill=GRl)
        d.polygon([(22, 14), (24, 14), (25, 10), (21, 10)], fill=h('fff3a8'))  # linterna con su luz
        d.line((1, 6, 2, 11), fill=RO); d.line((3, 5, 4, 10), fill=RO)  # zarpazo rojo
    if v == 'snap':  # Isaac hecho carta, con dos hexágonos y un cubo dorado
        PU = h('6a3fd0'); PUl = h('a98cff'); CB = h('3aa0ff'); CO = h('ff8a2a')
        m = Image.new('RGBA', (LIENZO, LIENZO)); e = ImageDraw.Draw(m)
        e.rectangle((3, 2, 22, 25), fill=h('241a4a')); e.rectangle((3, 2, 22, 25), outline=AM)
        e.rectangle((4, 3, 21, 24), outline=PU)
        for x, y in ((6, 5), (18, 7), (8, 22), (19, 21), (5, 15)):
            e.point((x, y), fill=PUl)
        k = base(); m.alpha_composite(k); c = m; d = ImageDraw.Draw(c)
        d.polygon([(2, 0), (5, 0), (7, 3), (5, 6), (2, 6), (0, 3)], fill=CB); d.point((3, 3), fill=W); d.point((4, 3), fill=W)
        d.polygon([(20, 0), (23, 0), (25, 3), (23, 6), (20, 6), (18, 3)], fill=CO); d.point((21, 3), fill=W)
        d.point((22, 3), fill=W)
        d.rectangle((10, 20, 15, 25), fill=AM); d.line((10, 20, 15, 20), fill=W); d.line((15, 21, 15, 25), fill=h('c9962a'))
        d.point((12, 22), fill=W)
    if v == 'arcadia':  # pirata del aire: pelo parado, visor, pañuelo rojo, bandera y sable
        H = h('a8482a'); Hl = h('d06a3a'); BL = h('2a4ac0'); BLl = h('4a70e8'); BE = h('8a5a2a'); GD = h('e8c04a')
        d.pieslice((5, 5, 20, 17), 180, 360, fill=H); d.rectangle((5, 10, 20, 11), fill=H)
        for x in (6, 9, 13, 16):
            d.polygon([(x, 7), (x + 2, 3), (x + 3, 7)], fill=H)
        d.point((10, 6), fill=Hl); d.point((14, 5), fill=Hl)
        d.rectangle((5, 11, 5, 14), fill=H); d.rectangle((20, 11, 20, 14), fill=H)
        d.rectangle((14, 14, 18, 16), outline=BE); d.point((16, 15), fill=GH); d.line((18, 13, 20, 12), fill=BE)
        d.rectangle((7, 20, 18, 20), fill=RO); d.polygon([(17, 20), (20, 21), (19, 23)], fill=RO)
        d.rectangle((7, 21, 18, 23), fill=BL); d.line((12, 21, 12, 23), fill=W); d.line((7, 23, 18, 23), fill=BE)
        d.point((12, 23), fill=GD); d.point((8, 21), fill=BLl)
        d.line((2, 6, 2, 23), fill=BE); d.rectangle((0, 6, 2, 6), fill=BE); d.rectangle((3, 7, 3, 7), fill=BL)
        d.rectangle((0, 1, 1, 1), fill=BE); d.polygon([(3, 2), (9, 1), (9, 6), (3, 7)], fill=BL)
        d.point((6, 4), fill=W); d.point((5, 3), fill=W); d.point((7, 3), fill=W); d.line((2, 1, 2, 23), fill=BE)
        d.arc((21, 15, 27, 25), 100, 260, fill=GRl); d.line((23, 22, 24, 24), fill=GD)
    return outline(c, CONTORNO)


CORTINILLAS = ('fiel', 'ambiciosa', 'isaac', 'tormenta', 'moneda', 'sotano')
JUEGOS = ('mordor', 'guerra', 'fortnite', 'dbd', 'snap', 'arcadia')


def dibujo(clave):
    return cortinilla(clave) if clave in CORTINILLAS else juego(clave)


SIMBOLOS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'


def codificar(im):
    """Paleta (#RRGGBB) y filas de un carácter por píxel; '.' es transparente. Solo alfa 0 o 255."""
    px = im.load(); paleta = []; filas = []
    for y in range(im.height):
        fila = ''
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                fila += '.'
                continue
            if a != 255:
                raise SystemExit(f'alfa a medias en ({x},{y}): {a}')
            color = f'#{r:02X}{g:02X}{b:02X}'
            if color not in paleta:
                paleta.append(color)
            fila += SIMBOLOS[paleta.index(color)]
        filas.append(fila)
    if len(paleta) > len(SIMBOLOS):
        raise SystemExit('demasiados colores')
    return paleta, filas


def main():
    claves = CORTINILLAS + JUEGOS
    lineas = [
        '// Generado por arte/isaac/disfraces.py: no se edita a mano.',
        '// Cada disfraz es un dibujo completo de Isaac disfrazado; `filas` lleva un carácter por píxel',
        "// (índice en `paleta`, '.' transparente).",
        '',
        "import type { DisfrazIsaac } from '../isaac/isaacDisfraces.js';",
        '',
        f'/** Isaac (16x16) va en ({ISAAC_X}, {ISAAC_Y}) dentro de cada dibujo de {LIENZO}x{LIENZO}. */',
        f'export const DISFRAZ_ISAAC_X = {ISAAC_X};',
        f'export const DISFRAZ_ISAAC_Y = {ISAAC_Y};',
        '',
        'export const ARTE_DISFRACES: Readonly<',
        '  Record<DisfrazIsaac, { readonly paleta: readonly string[]; readonly filas: readonly string[] }>',
        '> = {',
    ]
    for k in claves:
        paleta, filas = codificar(dibujo(k))
        lineas.append(f'  {k}: {{')
        lineas.append('    paleta: [' + ', '.join(f"'{c}'" for c in paleta) + '],')
        lineas.append('    filas: [')
        lineas.extend(f"      '{f}'," for f in filas)
        lineas.append('    ],')
        lineas.append('  },')
    lineas.append('};')
    SALIDA.write_text('\n'.join(lineas) + '\n')
    # Con el formato del repo (prettier), para que regenerar sin cambios no deje diferencias
    subprocess.run(['npx', 'prettier', '--write', str(SALIDA)], cwd=RAIZ, check=True, capture_output=True)
    print(f'{SALIDA.relative_to(RAIZ)}: {len(claves)} disfraces')
    if len(sys.argv) > 1:
        e = 8; m = Image.new('RGBA', (len(claves) * (LIENZO + 2) * e, (LIENZO + 2) * e), (38, 40, 54, 255))
        for i, k in enumerate(claves):
            im = dibujo(k).resize((LIENZO * e, LIENZO * e), Image.NEAREST)
            m.alpha_composite(im, (i * (LIENZO + 2) * e + e, e))
        m.save(sys.argv[1])
        print(sys.argv[1])


if __name__ == '__main__':
    main()
