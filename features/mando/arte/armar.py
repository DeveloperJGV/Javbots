# Arma los muebles del piso HQ (acero azul, cian holográfico y verde menta), dibujados por código. Arte provisional:
# cambiar el look es cambiar la paleta de abajo o reemplazar los PNG.
# Uso: python features/mando/arte/armar.py [muestra.png]
#   MANDO_GUIDE           el guía: tubo de vidrio 48x64 (3x4, dos filas de fondo) con una cabeza holográfica y bandas
#                         de energía que suben (las 4 GUIA_BANDAS: la página las hace girar, webview-ui/src/constants.ts).
#   MANDO_LIST_PODIUM     atril con pantalla 16x32: renglones con casillas (la lista).
#   MANDO_UPCOMING_BOARD  tablero de pared 48x32: cinco días con sus pendientes en fila (qué viene).
#   MANDO_PLAN_TABLE      mesa de planos 32x32 (2x2): plano azul, regla y rollos (proyectos).
#   MANDO_WORKBENCH       banco de trabajo 48x32 (3x2): tablero de herramientas y la cubierta libre, donde la página
#                         pone los aparatos por probar (taller).
#   MANDO_SHELF           estante 32x32 (2x2): tres repisas vacías; la página pone ahí el resto de los aparatos.
# Escribe features/mando/assets/furniture/<ID>/ (PNG + manifest.json) y, si se pide, una muestra x6 con todo junto.
# Luz desde arriba a la izquierda; contorno oscuro y 2-3 tonos por material. Sin texto, sin manecillas.
import json
import sys
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
MUEBLES = AQUI.parent / 'assets' / 'furniture'


def rgb(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


T = (0, 0, 0, 0)
# Paleta «HQ»: acero azul frío, cian holográfico, menta de señal y un naranja chico de aviso
CONTORNO = rgb('#0b1420')
ACERO_OSC = rgb('#1f2e40')
ACERO = rgb('#33485f')
ACERO_CLARO = rgb('#4f6a86')
ACERO_LUZ = rgb('#7d9ab5')
MARINO = rgb('#13202f')
PANTALLA = rgb('#081822')
PANTALLA_BORDE = rgb('#16303f')
CIAN = rgb('#3fd8f0')
CIAN_OSC = rgb('#1e93b0')
CIAN_LUZ = rgb('#b8f6ff')
MENTA = rgb('#5cf2b0')
MENTA_OSC = rgb('#2aa877')
AVISO = rgb('#ff8a3d')
AVISO_OSC = rgb('#b85520')
LILA = rgb('#a98cff')
SOMBRA = rgb('#000000', 70)
VIDRIO_LINEA = rgb('#5d7d96')
VIDRIO_LUZ = rgb('#a8e8f5')
# Las bandas de energía del tubo, de la más oscura a la más clara: se repiten de abajo arriba y giran (ver arriba)
GUIA_BANDAS = [rgb('#0d3247'), rgb('#124862'), rgb('#185f7e'), rgb('#1f789b')]
# La cabeza holográfica (no comparte color con las bandas, que giran)
HOLO = rgb('#8ff4ff')
HOLO_MEDIO = rgb('#4cc9e2')
HOLO_OSC = rgb('#2a8fae')
HOLO_OJO = rgb('#062030')
HOLO_HALO = rgb('#2b7896')
# Mesa de planos
PLANO = rgb('#2a5d9f')
PLANO_LINEA = rgb('#a9d3ff')
PLANO_OSC = rgb('#1d4478')
PAPEL = rgb('#e9eef4')
PAPEL_SOMBRA = rgb('#b9c6d4')
# Banco de trabajo
PLACA = rgb('#1f7a4a')
PLACA_LUZ = rgb('#3fae6f')
COBRE = rgb('#d39a52')


def rect(px, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            px[x, y] = c


def hline(px, x0, x1, y, c):
    for x in range(x0, x1 + 1):
        px[x, y] = c


def vline(px, x, y0, y1, c):
    for y in range(y0, y1 + 1):
        px[x, y] = c


def caja(px, x0, y0, w, h, relleno, luz=None, sombra=None):
    """Rectángulo con contorno, luz arriba-izquierda y sombra abajo-derecha."""
    rect(px, x0, y0, w, h, CONTORNO)
    rect(px, x0 + 1, y0 + 1, w - 2, h - 2, relleno)
    if luz:
        hline(px, x0 + 1, x0 + w - 2, y0 + 1, luz)
        vline(px, x0 + 1, y0 + 1, y0 + h - 2, luz)
    if sombra:
        hline(px, x0 + 1, x0 + w - 2, y0 + h - 2, sombra)
        vline(px, x0 + w - 2, y0 + 1, y0 + h - 2, sombra)


def sombra_piso(px, cx, y, rx):
    for x in range(cx - rx, cx + rx + 1):
        px[x, y] = SOMBRA
    for x in range(cx - rx + 2, cx + rx - 1):
        px[x, y + 1] = SOMBRA


def guia():
    im = Image.new('RGBA', (48, 64), T)
    px = im.load()
    sombra_piso(px, 24, 61, 20)
    # Base: plataforma de acero con una franja de luz cian y tres focos
    caja(px, 4, 48, 40, 13, ACERO, ACERO_CLARO, ACERO_OSC)
    rect(px, 7, 45, 34, 4, CONTORNO)
    rect(px, 8, 46, 32, 2, ACERO_CLARO)
    hline(px, 8, 39, 46, ACERO_LUZ)
    hline(px, 6, 41, 53, CIAN_OSC)
    hline(px, 8, 39, 53, CIAN)
    for x in (14, 23, 32):
        rect(px, x, 56, 2, 2, MENTA)
    px[41, 56] = AVISO
    # Tubo: contorno, bandas que suben y brillo del vidrio
    for y in range(8, 45):
        for x in range(10, 38):
            px[x, y] = GUIA_BANDAS[(y // 2) % 4]
    vline(px, 9, 8, 44, CONTORNO)
    vline(px, 38, 8, 44, CONTORNO)
    vline(px, 10, 8, 44, VIDRIO_LINEA)
    vline(px, 37, 8, 44, VIDRIO_LINEA)
    vline(px, 13, 10, 42, VIDRIO_LUZ)
    vline(px, 14, 12, 20, VIDRIO_LUZ)
    # Cabeza holográfica: un óvalo de luz con renglones, ojos y boca (genérica, sin parecido con nadie)
    cx, cy, rx, ry = 23.5, 23.5, 8.5, 10.5
    for y in range(12, 36):
        for x in range(14, 34):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1.0:
                c = HOLO
                if x > cx + 3 or y > cy + 6:
                    c = HOLO_MEDIO
                if d > 0.78:
                    c = HOLO_OSC
                if y % 3 == 0:
                    c = HOLO_MEDIO if c == HOLO else HOLO_OSC
                px[x, y] = c
            elif d <= 1.35:
                px[x, y] = HOLO_HALO
    # Frente y ojos
    hline(px, 18, 21, 19, HOLO_OSC)
    hline(px, 26, 29, 19, HOLO_OSC)
    rect(px, 18, 21, 4, 2, HOLO_OJO)
    rect(px, 26, 21, 4, 2, HOLO_OJO)
    px[19, 21] = CIAN_LUZ
    px[27, 21] = CIAN_LUZ
    vline(px, 23, 23, 26, HOLO_OSC)
    hline(px, 21, 26, 29, HOLO_OJO)
    hline(px, 22, 25, 30, HOLO_OSC)
    # Cuello y hombros que se desvanecen hacia la base
    for y in range(35, 42):
        half = 4 + (y - 35) * 2
        for x in range(int(cx - half), int(cx + half) + 1):
            if 11 <= x <= 36:
                px[x, y] = HOLO_HALO if (x + y) % 2 else HOLO_OSC
    # Tapa de arriba: aro de acero y una luz menta
    caja(px, 7, 3, 34, 6, ACERO, ACERO_LUZ, ACERO_OSC)
    hline(px, 10, 37, 5, ACERO_CLARO)
    rect(px, 21, 0, 6, 3, CONTORNO)
    rect(px, 22, 1, 4, 2, MENTA)
    px[22, 1] = CIAN_LUZ
    # Aro de abajo del tubo
    rect(px, 7, 43, 34, 3, CONTORNO)
    hline(px, 8, 39, 44, ACERO_CLARO)
    return im


def atril():
    im = Image.new('RGBA', (16, 32), T)
    px = im.load()
    sombra_piso(px, 8, 29, 6)
    # Pie y poste
    caja(px, 3, 26, 10, 4, ACERO, ACERO_CLARO, ACERO_OSC)
    rect(px, 6, 16, 4, 11, CONTORNO)
    rect(px, 7, 16, 2, 10, ACERO_CLARO)
    # Pantalla con cuatro renglones: casilla y raya
    caja(px, 0, 2, 16, 15, ACERO_OSC, ACERO_CLARO, CONTORNO)
    rect(px, 2, 4, 12, 11, PANTALLA)
    for i, y in enumerate((5, 7, 9, 11, 13)):
        if y > 13:
            break
        hecho = i in (0, 2)
        px[3, y] = MENTA if hecho else CIAN_OSC
        hline(px, 5, 12 - (i % 3) * 2, y, MENTA_OSC if hecho else CIAN)
    px[13, 4] = AVISO
    return im


def tablero():
    im = Image.new('RGBA', (48, 32), T)
    px = im.load()
    caja(px, 0, 1, 48, 28, ACERO, ACERO_LUZ, ACERO_OSC)
    rect(px, 2, 3, 44, 24, PANTALLA)
    rect(px, 2, 3, 44, 1, PANTALLA_BORDE)
    # Cinco días: encabezado y sus pendientes (píldoras de colores)
    pildoras = [
        [(MENTA, 6), (CIAN, 4)],
        [(CIAN, 5)],
        [(AVISO, 6), (LILA, 3), (CIAN, 5)],
        [],
        [(MENTA, 4), (CIAN, 6)],
    ]
    for d in range(5):
        x0 = 4 + d * 8
        rect(px, x0, 5, 7, 3, CIAN_OSC if d else CIAN)
        hline(px, x0 + 1, x0 + 5, 6, CIAN_LUZ if d == 0 else HOLO_MEDIO)
        for i, (c, w) in enumerate(pildoras[d]):
            hline(px, x0, x0 + w - 1, 10 + i * 3, c)
            hline(px, x0, x0 + w - 1, 11 + i * 3, c)
        if d < 4:
            vline(px, x0 + 7, 5, 24, PANTALLA_BORDE)
    # Línea de hoy
    vline(px, 4, 9, 24, MENTA_OSC)
    # Pie del tablero
    hline(px, 3, 44, 26, PANTALLA_BORDE)
    rect(px, 40, 27, 3, 1, MENTA)
    return im


def mesa_planos():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    sombra_piso(px, 16, 29, 14)
    # Patas
    for x in (3, 26):
        rect(px, x, 20, 3, 10, CONTORNO)
        vline(px, x + 1, 20, 28, ACERO_CLARO)
    hline(px, 5, 26, 26, ACERO_OSC)
    # Tablero de la mesa
    caja(px, 0, 8, 32, 14, ACERO, ACERO_LUZ, ACERO_OSC)
    # El plano azul con su retícula y un cuarto dibujado
    rect(px, 3, 10, 20, 10, PLANO)
    for x in range(3, 23, 4):
        vline(px, x, 10, 19, PLANO_OSC)
    for y in range(10, 20, 3):
        hline(px, 3, 22, y, PLANO_OSC)
    hline(px, 6, 18, 12, PLANO_LINEA)
    hline(px, 6, 18, 17, PLANO_LINEA)
    vline(px, 6, 12, 17, PLANO_LINEA)
    vline(px, 18, 12, 17, PLANO_LINEA)
    vline(px, 12, 12, 15, PLANO_LINEA)
    px[15, 14] = AVISO
    # Regla y rollos de planos
    hline(px, 23, 29, 11, PAPEL)
    hline(px, 23, 29, 12, PAPEL_SOMBRA)
    for y in (15, 18):
        caja(px, 24, y, 6, 3, PAPEL, None, PAPEL_SOMBRA)
        px[25, y + 1] = PLANO
    # Lámpara de brazo
    vline(px, 29, 2, 9, CONTORNO)
    hline(px, 24, 29, 2, CONTORNO)
    rect(px, 22, 2, 4, 3, ACERO_CLARO)
    px[23, 4] = MENTA
    return im


def banco():
    im = Image.new('RGBA', (48, 32), T)
    px = im.load()
    sombra_piso(px, 24, 30, 22)
    # Tablero de herramientas con siluetas
    caja(px, 2, 0, 44, 13, ACERO_OSC, ACERO, CONTORNO)
    for y in range(2, 12, 2):
        for x in range(4, 44, 3):
            px[x, y] = MARINO
    # Llave, desarmador, pinzas, martillo
    vline(px, 8, 3, 10, ACERO_LUZ)
    rect(px, 7, 2, 3, 2, ACERO_LUZ)
    vline(px, 14, 5, 10, ACERO_LUZ)
    rect(px, 13, 2, 3, 3, AVISO)
    vline(px, 19, 4, 10, ACERO_LUZ)
    vline(px, 21, 4, 10, ACERO_LUZ)
    hline(px, 19, 21, 4, ACERO_LUZ)
    rect(px, 26, 3, 6, 2, ACERO_LUZ)
    vline(px, 28, 5, 10, AVISO_OSC)
    # Rollo de cable
    for (x, y) in ((37, 4), (38, 3), (39, 3), (40, 4), (40, 5), (39, 6), (38, 6), (37, 5)):
        px[x, y] = COBRE
    # Cubierta del banco: libre, ahí van los aparatos por probar (webview/constants.ts, TALLER_BENCH_SLOTS)
    caja(px, 0, 13, 48, 6, ACERO_CLARO, ACERO_LUZ, ACERO)
    # Frente con cajones
    caja(px, 2, 19, 44, 10, ACERO, ACERO_CLARO, ACERO_OSC)
    for x0 in (4, 18, 32):
        caja(px, x0, 20, 12, 8, ACERO_CLARO, ACERO_LUZ, ACERO)
        hline(px, x0 + 4, x0 + 7, 23, CONTORNO)
    rect(px, 2, 29, 2, 2, CONTORNO)
    rect(px, 44, 29, 2, 2, CONTORNO)
    return im


def estante():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    sombra_piso(px, 16, 30, 15)
    # Fondo y postes
    rect(px, 2, 0, 28, 30, MARINO)
    for y in range(2, 29, 3):
        for x in range(4, 29, 4):
            px[x, y] = ACERO_OSC
    caja(px, 0, 0, 2, 31, ACERO, ACERO_CLARO, CONTORNO)
    caja(px, 30, 0, 2, 31, ACERO, ACERO_CLARO, CONTORNO)
    hline(px, 0, 31, 0, CONTORNO)
    # Tres repisas; los aparatos se paran encima (webview/constants.ts, TALLER_SHELF_SLOTS)
    for y in (9, 19, 29):
        hline(px, 1, 30, y, ACERO_LUZ)
        hline(px, 1, 30, y + 1, ACERO)
    return im


def manifest(id_, nombre, im, fw, fh, bg, categoria, pared=False):
    return {
        'id': id_,
        'name': nombre,
        'category': categoria,
        'canPlaceOnWalls': pared,
        'canPlaceOnSurfaces': False,
        'backgroundTiles': bg,
        'type': 'asset',
        'width': im.width,
        'height': im.height,
        'footprintW': fw,
        'footprintH': fh,
    }


PIEZAS = [
    ('MANDO_GUIDE', 'Guía del mando', guia, 3, 4, 2, 'misc', False),
    ('MANDO_LIST_PODIUM', 'Atril de la lista', atril, 1, 2, 1, 'electronics', False),
    ('MANDO_UPCOMING_BOARD', 'Tablero de qué viene', tablero, 3, 2, 0, 'wall', True),
    ('MANDO_PLAN_TABLE', 'Mesa de planos', mesa_planos, 2, 2, 1, 'desks', False),
    ('MANDO_WORKBENCH', 'Banco de trabajo', banco, 3, 2, 1, 'desks', False),
    ('MANDO_SHELF', 'Estante del taller', estante, 2, 2, 1, 'storage', False),
]


def main():
    hechas = []
    for id_, nombre, dibujo, fw, fh, bg, cat, pared in PIEZAS:
        im = dibujo()
        assert im.width == fw * 16 and im.height == fh * 16, id_
        carpeta = MUEBLES / id_
        carpeta.mkdir(parents=True, exist_ok=True)
        im.save(carpeta / f'{id_}.png')
        datos = manifest(id_, nombre, im, fw, fh, bg, cat, pared)
        (carpeta / 'manifest.json').write_text(json.dumps(datos, indent=2, ensure_ascii=False) + '\n', 'utf-8')
        hechas.append(im)
    if len(sys.argv) > 1:
        ancho = sum(im.width for im in hechas) + 8 * (len(hechas) + 1)
        muestra = Image.new('RGBA', (ancho, 72), rgb('#2b3a4a'))
        x = 8
        for im in hechas:
            muestra.alpha_composite(im, (x, 72 - 4 - im.height))
            x += im.width + 8
        muestra = muestra.resize((muestra.width * 6, muestra.height * 6), Image.NEAREST)
        muestra.save(sys.argv[1])
    print('listo:', len(hechas), 'muebles en', MUEBLES)


if __name__ == '__main__':
    main()
