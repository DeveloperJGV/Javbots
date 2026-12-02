# Arma los muebles de la sala del frasco de citas (tonos vino, rosa viejo, madera cálida y dorado), dibujados por código.
# Uso: python features/frasco/arte/armar.py [muestra.png]
#   FRASCO_JAR_LLENO / MEDIO / VACIO / BRILLA  frasco de vidrio 16x32, tapa de corcho, moño y papelitos doblados.
#   FRASCO_CORCHO   corcho de pared 32x32 con marco de madera y 4 polaroids (huecos en LEEME-arte.md).
#   FRASCO_CUENTA   calendario digital de pared 32x32: pantalla con dos renglones de dígitos y un corazón.
#   FRASCO_SOFA     sofá para dos 32x32 (2x2, fila de arriba de fondo), dos cojines y una cobija.
#   FRASCO_LAMPARA  lámpara de pie 16x32 con pantalla de tela cálida.
#   FRASCO_MESITA   mesita de centro 32x32 (2x2) de madera con una vela.
# Escribe features/frasco/assets/furniture/<ID>/ (PNG + manifest.json) y muestra_x6.png con todo junto.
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
# Paleta «sala acogedora»
CONTORNO = rgb('#2a1018')
VINO_OSC = rgb('#4a1626')
VINO = rgb('#6e2236')
VINO_CLARO = rgb('#8f3349')
ROSA_OSC = rgb('#a85868')
ROSA = rgb('#c97b8b')
ROSA_CLARO = rgb('#e8aab5')
CREMA = rgb('#f6e6c8')
CREMA_SOMBRA = rgb('#d9c29c')
MADERA_OSC = rgb('#5e3720')
MADERA = rgb('#8f5a32')
MADERA_CLARO = rgb('#b9814a')
MADERA_LUZ = rgb('#d3a066')
CORCHO = rgb('#c99a5b')
CORCHO_OSC = rgb('#a47a43')
CORCHO_PUNTO = rgb('#8a6535')
DORADO = rgb('#e8b64a')
DORADO_OSC = rgb('#b88426')
DORADO_LUZ = rgb('#fff0b0')
SOMBRA = rgb('#000000', 70)
VIDRIO = rgb('#cfe6ee', 60)
VIDRIO_LUZ = rgb('#ffffff', 120)
VIDRIO_LINEA = rgb('#5a4150')
PANTALLA = rgb('#1a0a12')
PANTALLA_BORDE = rgb('#341724')
DIGITO = rgb('#ffcf6b')
DIGITO2 = rgb('#f4a6b8')
CORAZON = rgb('#ff6f8e')
PAPELES = [rgb('#f4a6b8'), rgb('#f6e6c8'), rgb('#e8b64a'), rgb('#c97b8b'), rgb('#f2c9a0'), rgb('#b9739a')]
PAPELES_OSC = [rgb('#c97b8b'), rgb('#d9c29c'), rgb('#b88426'), rgb('#a85868'), rgb('#c9996a'), rgb('#8a527a')]


def rect(px, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            px[x, y] = c


def contorno(px, x0, y0, w, h, c):
    for x in range(x0, x0 + w):
        px[x, y0] = c
        px[x, y0 + h - 1] = c
    for y in range(y0, y0 + h):
        px[x0, y] = c
        px[x0 + w - 1, y] = c


def esquinas(px, x0, y0, w, h):
    """Quita las cuatro esquinas de un rectángulo (borde redondeado de 1 px)."""
    for x, y in ((x0, y0), (x0 + w - 1, y0), (x0, y0 + h - 1), (x0 + w - 1, y0 + h - 1)):
        px[x, y] = T


def pts(px, lista, c):
    for x, y in lista:
        px[x, y] = c


def corazon(px, x, y, c):
    """Corazón de 5x5."""
    pts(px, [(x, y), (x + 1, y), (x + 3, y), (x + 4, y)], c)
    rect(px, x, y + 1, 5, 2, c)
    rect(px, x + 1, y + 3, 3, 1, c)
    px[x + 2, y + 4] = c


# ---------- frasco ----------
def frasco(nivel, brilla=False):
    """nivel: fila donde empieza la pila de papelitos (None = casi vacío, solo dos hiladas)."""
    im = Image.new('RGBA', (16, 32), T)
    px = im.load()
    if brilla:  # halo dorado tramado: más tupido cerca del vidrio
        for y in range(0, 32):
            for x in range(0, 16):
                dx = (x - 7.5) / 7.5
                dy = (y - 18) / 15
                d = dx * dx + dy * dy
                if 0.55 < d < 1.0 and (x + y) % 2 == 0:
                    px[x, y] = rgb('#ffd96b', 55)
                elif 0.3 < d <= 0.55 and (x + y) % 2 == 0:
                    px[x, y] = rgb('#ffd96b', 95)
    rect(px, 3, 30, 10, 1, SOMBRA)
    # cuerpo de vidrio (x 2..13, y 9..29) y cuello (x 3..12, y 8)
    rect(px, 2, 9, 12, 21, VIDRIO)
    rect(px, 3, 8, 10, 1, VIDRIO)
    # papelitos: hiladas de 2 px, papeles de 3 px con un desfase por hilada
    top = nivel if nivel is not None else 26
    y = 28
    fila = 0
    while y >= top:
        off = (fila % 2) * 2
        for x in range(3 - off, 13, 3):
            i = (x * 5 + fila * 3) % len(PAPELES)
            for xx in range(max(3, x), min(13, x + 3)):
                px[xx, y - 1] = PAPELES[i]
                px[xx, y] = PAPELES_OSC[i]  # la línea de abajo da el doblez
        y -= 2
        fila += 1
    # papelitos parados que sobresalen en el lleno (le dan vida)
    if nivel is not None and nivel <= 13:
        rect(px, 9, top - 2, 2, 3, PAPELES[3])
        px[9, top - 2] = PAPELES[0]
        rect(px, 5, top - 1, 2, 2, PAPELES[2])
    # contorno del vidrio
    for yy in range(10, 29):
        px[2, yy] = VIDRIO_LINEA
        px[13, yy] = VIDRIO_LINEA
    for xx in range(3, 13):
        px[xx, 29] = VIDRIO_LINEA
    pts(px, [(3, 9), (12, 9)], VIDRIO_LINEA)
    pts(px, [(2, 9), (13, 9)], T)
    pts(px, [(3, 8), (12, 8)], VIDRIO_LINEA)
    # brillo del vidrio (luz arriba-izquierda)
    rect(px, 4, 11, 1, 10, VIDRIO_LUZ)
    px[4, 23] = VIDRIO_LUZ
    px[11, 12] = rgb('#ffffff', 70)
    # tapa de corcho (y 2..5) con puntos
    rect(px, 3, 2, 10, 4, CORCHO)
    rect(px, 3, 2, 10, 1, MADERA_LUZ)
    rect(px, 3, 5, 10, 1, CORCHO_OSC)
    pts(px, [(5, 3), (8, 4), (10, 3), (11, 4)], CORCHO_PUNTO)
    contorno(px, 3, 2, 10, 4, CONTORNO)
    esquinas(px, 3, 2, 10, 4)
    # cinta rosa en el cuello y moño al frente
    rect(px, 3, 6, 10, 2, ROSA)
    rect(px, 3, 6, 10, 1, ROSA_CLARO)
    rect(px, 4, 6, 3, 3, ROSA_CLARO)
    rect(px, 9, 6, 3, 3, ROSA_CLARO)
    contorno(px, 4, 6, 3, 3, ROSA_OSC)
    contorno(px, 9, 6, 3, 3, ROSA_OSC)
    rect(px, 7, 6, 2, 3, DORADO)
    pts(px, [(7, 8), (8, 8)], DORADO_OSC)
    rect(px, 5, 9, 1, 2, ROSA)
    rect(px, 10, 9, 1, 2, ROSA)
    if brilla:
        pts(px, [(1, 12), (0, 13), (2, 13), (1, 14)], DORADO_LUZ)
        pts(px, [(14, 19), (13, 20), (15, 20), (14, 21)], DORADO_LUZ)
        px[14, 6] = DORADO_LUZ
    return im


# ---------- corcho ----------
# Huecos de polaroid: (x, y, w, h) del cuadro blanco; la chincheta va dos píxeles arriba (y-2..y-1).
POLAROIDS = [(4, 5, 10, 11), (18, 5, 10, 11), (4, 18, 10, 11), (18, 18, 10, 11)]
POLAROID_FOTO = (1, 1, 8, 7)  # foto dentro del polaroid (x, y, w, h relativos a su esquina)


def polaroid(px, x0, y0, w, h, foto, chincheta):
    rect(px, x0 + 1, y0 + 1, w, h, rgb('#000000', 55))  # sombra sobre el corcho
    rect(px, x0, y0, w, h, rgb('#fffaf0'))
    rect(px, x0, y0 + h - 1, w, 1, rgb('#e6dcc8'))
    fx, fy, fw, fh = POLAROID_FOTO
    rect(px, x0 + fx, y0 + fy, fw, fh, foto)
    rect(px, x0 + fx, y0 + fy + fh - 2, fw, 2, rgb('#000000', 40))
    px[x0 + fx, y0 + fy] = rgb('#ffffff', 140)
    corazon(px, x0 + 3, y0 + 2, rgb('#fff4f4', 200))  # «sin foto»
    contorno(px, x0, y0, w, h, rgb('#d8cbb0'))
    rect(px, x0 + w // 2 - 1, y0 - 2, 2, 2, chincheta)


def corcho():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    rect(px, 0, 31, 32, 1, SOMBRA)
    rect(px, 0, 0, 32, 31, MADERA)
    rect(px, 0, 0, 32, 1, MADERA_LUZ)
    rect(px, 0, 1, 1, 30, MADERA_CLARO)
    rect(px, 31, 1, 1, 30, MADERA_OSC)
    rect(px, 1, 30, 31, 1, MADERA_OSC)
    contorno(px, 0, 0, 32, 31, CONTORNO)
    rect(px, 2, 2, 28, 27, CORCHO)
    rect(px, 2, 2, 28, 1, CORCHO_OSC)
    rect(px, 2, 2, 1, 27, CORCHO_OSC)
    for i in range(34):  # motas del corcho
        x = 3 + (i * 7 + (i // 3) * 5) % 26
        y = 3 + (i * 11 + (i // 4) * 3) % 25
        px[x, y] = CORCHO_PUNTO if i % 3 else rgb('#dcb273')
    fotos = [rgb('#e89a8a'), rgb('#e8c26a'), rgb('#9fb8a0'), rgb('#c98aa8')]
    chinches = [CORAZON, DORADO, rgb('#6bb3d9'), CORAZON]
    for (x, y, w, h), f, c in zip(POLAROIDS, fotos, chinches):
        polaroid(px, x, y, w, h, f, c)
    for x in range(14, 18):  # hilo dorado entre los dos de abajo
        px[x, 22] = DORADO_OSC
    esquinas(px, 0, 0, 32, 31)
    return im


# ---------- cuenta (calendario digital) ----------
CAJA = (5, 8, 22, 16)       # caja de dígitos: x, y, w, h
RENGLONES_Y = (8, 17)       # y de cada renglón (alto del dígito 7)
DIGITO_W, DIGITO_H, DIGITO_GAP = 4, 7, 1
DIGITOS_X, DIGITOS_W = 12, 15  # zona de dígitos (alineados a la derecha, hasta 3)
FUENTE = {
    '0': ['1111', '1001', '1001', '1001', '1001', '1001', '1111'],
    '1': ['0010', '0110', '0010', '0010', '0010', '0010', '0111'],
    '2': ['1111', '0001', '0001', '1111', '1000', '1000', '1111'],
    '3': ['1111', '0001', '0001', '0111', '0001', '0001', '1111'],
    '4': ['1001', '1001', '1001', '1111', '0001', '0001', '0001'],
    '5': ['1111', '1000', '1000', '1111', '0001', '0001', '1111'],
    '6': ['1111', '1000', '1000', '1111', '1001', '1001', '1111'],
    '7': ['1111', '0001', '0001', '0010', '0100', '0100', '0100'],
    '8': ['1111', '1001', '1001', '1111', '1001', '1001', '1111'],
    '9': ['1111', '1001', '1001', '1111', '0001', '0001', '1111'],
}


def digitos(px, texto, y, c):
    ancho = len(texto) * (DIGITO_W + DIGITO_GAP) - DIGITO_GAP
    x = DIGITOS_X + DIGITOS_W - ancho
    for ch in texto:
        for j, fila in enumerate(FUENTE[ch]):
            for i, bit in enumerate(fila):
                if bit == '1':
                    px[x + i, y + j] = c
        x += DIGITO_W + DIGITO_GAP


def cuenta():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    rect(px, 1, 31, 30, 1, SOMBRA)
    rect(px, 1, 1, 30, 30, MADERA)
    rect(px, 1, 1, 30, 1, MADERA_LUZ)
    rect(px, 1, 2, 1, 29, MADERA_CLARO)
    rect(px, 30, 2, 1, 29, MADERA_OSC)
    rect(px, 2, 30, 29, 1, MADERA_OSC)
    contorno(px, 1, 1, 30, 30, CONTORNO)
    rect(px, 3, 3, 26, 26, PANTALLA)
    contorno(px, 3, 3, 26, 26, PANTALLA_BORDE)
    rect(px, 4, 4, 24, 1, rgb('#4a2434'))  # reflejo del vidrio
    corazon(px, 13, 5, CORAZON)  # sello de la cabecera
    # iconos de cada renglón: corazón (cita) y chispa (fecha importante)
    corazon(px, 6, RENGLONES_Y[0] + 1, CORAZON)
    y2 = RENGLONES_Y[1]
    pts(px, [(8, y2 + 1), (7, y2 + 2), (9, y2 + 2), (6, y2 + 3), (10, y2 + 3), (7, y2 + 4), (9, y2 + 4),
             (8, y2 + 5)], DORADO)
    px[8, y2 + 3] = DORADO_LUZ
    digitos(px, '12', RENGLONES_Y[0], DIGITO)
    digitos(px, '05', RENGLONES_Y[1], DIGITO2)
    rect(px, 6, 15, 20, 1, PANTALLA_BORDE)  # separador tenue
    for x in (8, 12, 16, 20, 24):
        px[x, 26] = VINO
    esquinas(px, 1, 1, 30, 30)
    return im


# ---------- sofá ----------
def sofa():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    rect(px, 3, 30, 26, 2, SOMBRA)
    rect(px, 4, 29, 2, 2, MADERA_OSC)  # patas
    rect(px, 26, 29, 2, 2, MADERA_OSC)
    # respaldo (y 5..17) con borde redondeado
    rect(px, 3, 5, 26, 13, VINO)
    rect(px, 4, 5, 24, 1, VINO_CLARO)
    esquinas(px, 3, 5, 26, 13)
    # cojines del respaldo
    for x0 in (5, 17):
        rect(px, x0, 7, 10, 10, ROSA_OSC)
        rect(px, x0, 7, 10, 1, ROSA)
        rect(px, x0, 7, 1, 10, ROSA)
        rect(px, x0, 16, 10, 1, VINO)
    pts(px, [(10, 12), (22, 12)], DORADO_OSC)  # botón del capitoné
    # asiento: dos cojines
    rect(px, 6, 18, 20, 8, ROSA)
    rect(px, 6, 18, 20, 1, ROSA_CLARO)
    rect(px, 6, 24, 20, 2, ROSA_OSC)
    rect(px, 15, 18, 2, 8, VINO)
    px[15, 18] = ROSA_CLARO
    # brazos
    for x0 in (2, 25):
        rect(px, x0, 11, 5, 18, VINO)
        rect(px, x0, 11, 5, 2, VINO_CLARO)
        rect(px, x0 + 1, 11, 3, 1, ROSA_OSC)
        rect(px, x0 + 4 if x0 == 2 else x0, 13, 1, 16, VINO_OSC)
        contorno(px, x0, 11, 5, 18, CONTORNO)
        esquinas(px, x0, 11, 5, 18)
    rect(px, 7, 26, 18, 3, VINO_OSC)  # zoclo
    rect(px, 7, 26, 18, 1, VINO)
    rect(px, 7, 29, 18, 1, CONTORNO)
    for x in range(4, 28):
        px[x, 5] = CONTORNO
    for y in range(6, 11):
        px[3, y] = CONTORNO
        px[28, y] = CONTORNO
    pts(px, [(3, 5), (28, 5)], T)
    # cojín crema con dorado
    rect(px, 8, 13, 6, 6, CREMA)
    rect(px, 8, 13, 6, 1, rgb('#ffffff'))
    rect(px, 8, 18, 6, 1, CREMA_SOMBRA)
    rect(px, 10, 15, 2, 2, DORADO)
    contorno(px, 8, 13, 6, 6, CONTORNO)
    pts(px, [(8, 13), (13, 13), (8, 18), (13, 18)], T)
    # cojín rosa claro con corazón
    rect(px, 18, 14, 6, 6, ROSA_CLARO)
    rect(px, 18, 14, 6, 1, rgb('#fff0f2'))
    rect(px, 18, 19, 6, 1, ROSA)
    pts(px, [(19, 16), (21, 16), (19, 17), (20, 17), (21, 17), (20, 18)], VINO_CLARO)
    contorno(px, 18, 14, 6, 6, CONTORNO)
    pts(px, [(18, 14), (23, 14), (18, 19), (23, 19)], T)
    # cobija doblada sobre el brazo derecho
    rect(px, 24, 8, 7, 6, CREMA)
    rect(px, 24, 10, 7, 1, VINO_CLARO)
    rect(px, 24, 12, 7, 1, VINO_CLARO)
    rect(px, 24, 8, 7, 1, rgb('#ffffff'))
    rect(px, 24, 13, 7, 1, CREMA_SOMBRA)
    contorno(px, 24, 8, 7, 6, CONTORNO)
    pts(px, [(25, 14), (27, 14), (29, 14)], DORADO_OSC)  # flecos
    return im


# ---------- lámpara ----------
def lampara():
    im = Image.new('RGBA', (16, 32), T)
    px = im.load()
    for y in range(2, 14):  # resplandor tenue alrededor de la pantalla
        for x in range(0, 16):
            if (x + y) % 2 == 0 and ((x - 7.5) / 8) ** 2 + ((y - 8) / 6.5) ** 2 < 1:
                px[x, y] = rgb('#ffd890', 40)
    rect(px, 4, 30, 8, 1, SOMBRA)
    rect(px, 4, 27, 8, 3, MADERA)  # base redonda
    rect(px, 4, 27, 8, 1, MADERA_CLARO)
    contorno(px, 4, 27, 8, 3, CONTORNO)
    pts(px, [(4, 27), (11, 27)], T)
    rect(px, 7, 13, 2, 14, DORADO_OSC)  # poste
    rect(px, 7, 13, 1, 14, DORADO)
    for y in range(13, 27):
        px[6, y] = CONTORNO
        px[9, y] = CONTORNO
    # pantalla de tela: trapecio crema, más oscuro a la derecha
    filas = [(5, 10), (4, 11), (3, 12), (3, 12), (2, 13), (2, 13), (1, 14), (1, 14)]
    for i, (a, b) in enumerate(filas):
        y = 4 + i
        for x in range(a, b + 1):
            px[x, y] = CREMA if x < a + (b - a) * 0.55 else CREMA_SOMBRA
        px[a, y] = CONTORNO
        px[b, y] = CONTORNO
    rect(px, 6, 3, 4, 1, CONTORNO)
    rect(px, 2, 12, 12, 1, CONTORNO)
    rect(px, 6, 5, 1, 6, rgb('#ffffff'))
    rect(px, 3, 11, 10, 1, rgb('#f2c9a0'))  # ribete rosado
    return im


# ---------- mesita ----------
def mesita():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    rect(px, 3, 30, 26, 2, SOMBRA)
    for x in (3, 26):  # patas
        rect(px, x, 26, 3, 5, MADERA_OSC)
        rect(px, x, 26, 1, 5, MADERA)
    rect(px, 2, 3, 28, 22, MADERA_CLARO)  # tapa (y 3..24)
    rect(px, 2, 3, 28, 1, MADERA_LUZ)
    rect(px, 2, 3, 1, 22, MADERA_LUZ)
    for y in (7, 12, 17, 21):  # vetas
        for x in range(5, 27):
            if (x + y) % 5 != 0:
                px[x, y] = MADERA
    rect(px, 2, 22, 28, 3, MADERA)  # canto frontal
    rect(px, 3, 24, 26, 1, MADERA_OSC)
    contorno(px, 2, 3, 28, 22, CONTORNO)
    pts(px, [(2, 3), (29, 3)], T)
    rect(px, 4, 25, 24, 2, MADERA_OSC)  # faldón
    rect(px, 4, 25, 24, 1, MADERA)
    rect(px, 4, 27, 24, 1, CONTORNO)
    for x in (3, 26):
        contorno(px, x, 26, 3, 5, CONTORNO)
    # vela en platito dorado, a la derecha (el frasco se pone a la izquierda)
    rect(px, 21, 14, 7, 2, DORADO)
    rect(px, 21, 14, 7, 1, DORADO_LUZ)
    contorno(px, 21, 14, 7, 3, CONTORNO)
    pts(px, [(21, 14), (27, 14)], T)
    rect(px, 23, 9, 3, 5, CREMA)
    rect(px, 23, 9, 1, 5, rgb('#ffffff'))
    rect(px, 25, 9, 1, 5, CREMA_SOMBRA)
    px[24, 8] = CONTORNO
    px[24, 7] = DORADO
    px[24, 6] = DORADO_LUZ
    pts(px, [(23, 7), (25, 7)], rgb('#ffcf6b', 120))
    return im


# ---------- escritura ----------
def escribir(id_, im, man):
    carpeta = MUEBLES / id_
    carpeta.mkdir(parents=True, exist_ok=True)
    im.save(carpeta / f'{id_}.png')
    (carpeta / 'manifest.json').write_text(json.dumps(man, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print('listo', carpeta, im.size)


def manifest(id_, name, category, im, fw, fh, bg, wall, surf):
    return {
        'id': id_,
        'name': name,
        'category': category,
        'canPlaceOnWalls': wall,
        'canPlaceOnSurfaces': surf,
        'backgroundTiles': bg,
        'type': 'asset',
        'width': im.width,
        'height': im.height,
        'footprintW': fw,
        'footprintH': fh,
    }


if __name__ == '__main__':
    piezas = [
        ('FRASCO_JAR_LLENO', 'Frasco de citas (lleno)', 'decor', frasco(12), 1, 1, 1, False, True),
        ('FRASCO_JAR_MEDIO', 'Frasco de citas (a la mitad)', 'decor', frasco(20), 1, 1, 1, False, True),
        ('FRASCO_JAR_VACIO', 'Frasco de citas (casi vacío)', 'decor', frasco(None), 1, 1, 1, False, True),
        ('FRASCO_JAR_BRILLA', 'Frasco de citas (brilla)', 'decor', frasco(12, True), 1, 1, 1, False, True),
        ('FRASCO_CORCHO', 'Corcho de recuerdos', 'wall', corcho(), 2, 2, 0, True, False),
        ('FRASCO_CUENTA', 'Cuenta de días', 'wall', cuenta(), 2, 2, 0, True, False),
        ('FRASCO_SOFA', 'Sofá para dos', 'misc', sofa(), 2, 2, 1, False, False),
        ('FRASCO_LAMPARA', 'Lámpara de pie cálida', 'decor', lampara(), 1, 2, 1, False, False),
        ('FRASCO_MESITA', 'Mesita de centro', 'desks', mesita(), 2, 2, 0, False, False),
    ]
    for id_, name, cat, im, fw, fh, bg, wall, surf in piezas:
        escribir(id_, im, manifest(id_, name, cat, im, fw, fh, bg, wall, surf))
    # Muestra x6 sobre fondo oscuro
    salida = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / 'muestra_x6.png'
    k = 6
    ancho = sum(p[3].width * k + 16 for p in piezas) + 16
    hoja = Image.new('RGBA', (ancho, 32 * k + 32), rgb('#1e1a22'))
    x = 16
    for p in piezas:
        im = p[3]
        grande = im.resize((im.width * k, im.height * k), Image.NEAREST)
        hoja.alpha_composite(grande, (x, 16 + (32 - im.height) * k))
        x += im.width * k + 16
    salida.parent.mkdir(parents=True, exist_ok=True)
    hoja.save(salida)
    print('muestra', salida)
