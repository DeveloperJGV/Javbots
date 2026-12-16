# Arma las piezas de «Humo y Estrellas» de la azotea, dibujadas por código.
# Uso: python features/jardin/arte/azotea_humo.py
#   AZOTEA_LETRERO     letrero de neón «HUMO Y ESTRELLAS» sobre el pretil (9x2, de pared). Aquí va apagado: de noche
#                      lo prende la página (features/jardin/webview/ambiente/letrero.ts), que busca sus tubos por color.
#   AZOTEA_TENDEDERO   tendedero de postales (5x2, de pared). Aquí va vacío: las postales las cuelga la bitácora
#                      (features/jardin/webview/humo/humoFurniture.ts).
#   AZOTEA_FRASQUITOS  repisa de frasquitos (3x2, de pared), también vacía.
#   AZOTEA_SOFA        el sofá naranja de la cafetería con su propio id, para que aquí nadie «vea la tele» (3x2).
#   AZOTEA_MESA        mesa de centro con cenicero (3x2, se pasa por detrás). El humo lo pinta la página.
#   AZOTEA_PUF         puf morado (1x1, categoría sillas: es asiento).
#   AZOTEA_CASITA      casita de los perritos (3x3, se pasa por detrás).
#   AZOTEA_ESTACION    estación de carga de PIX (2x2) y AZOTEA_PERCHA, percha de PIXEL (2x2). Cada uno se para enfrente.
# Escribe features/jardin/assets/furniture/<ID>/ (PNG + manifest.json) y vista_azotea_humo_x6.png.
import math

from PIL import Image

from azotea import AQUI, CABLE, CONTORNO, MADERA, MADERA_OSCURA, POSTE, POSTE_LUZ, T, asset, escribir, rect, rgb

OFICINA = AQUI.parents[2] / 'webview-ui' / 'public' / 'assets' / 'furniture'

# Los tubos del letrero, apagados. `letrero.ts` los reconoce por estos dos colores: si cambian aquí, cambian allá.
TUBO = rgb('#c9955c')
TUBO_LUZ = rgb('#e8c08a')
FIERRO = rgb('#3a3d49')
FIERRO_LUZ = rgb('#565b6b')
FONDO_TUBO = rgb('#1b1a26')

# Letras de 7 x 11, con trazo de 2
LETRAS = {
    'H': ['11...11'] * 4 + ['1111111'] * 2 + ['11...11'] * 5,
    'U': ['11...11'] * 8 + ['111.111', '.11111.', '..111..'],
    'M': ['11...11', '111.111', '1111111', '1111111', '11.1.11'] + ['11...11'] * 6,
    'O': ['..111..', '.11111.', '111.111'] + ['11...11'] * 5 + ['111.111', '.11111.', '..111..'],
    'Y': ['11...11'] * 3 + ['111.111', '.11111.', '..111..'] + ['...11..'] * 5,
    'E': ['1111111'] * 2 + ['11.....'] * 2 + ['111111.'] * 2 + ['11.....'] * 3 + ['1111111'] * 2,
    'S': ['.111111', '1111111', '11.....', '11.....', '111111.', '.111111', '.....11', '.....11', '.....11',
          '1111111', '111111.'],
    'T': ['1111111'] * 2 + ['...11..'] * 9,
    'R': ['111111.', '1111111', '11...11', '11...11', '1111111', '111111.', '11.11..', '11..11.', '11..11.',
          '11...11', '11...11'],
    'L': ['11.....'] * 9 + ['1111111'] * 2,
    'A': ['..111..', '.11111.', '111.111'] + ['11...11'] * 3 + ['1111111'] * 2 + ['11...11'] * 3,
}


def letrero():
    im = Image.new('RGBA', (144, 32), T)
    px = im.load()
    texto = 'HUMO Y ESTRELLAS'
    ancho = sum(5 if c == ' ' else 9 for c in texto) - 2
    # La estructura: dos rieles y sus patas, apoyadas en el pretil
    x0 = (144 - ancho) // 2
    for y in (17, 21):
        rect(px, 3, y, 138, 1, FIERRO)
    rect(px, 3, 16, 138, 1, FIERRO_LUZ)
    for x in (8, 38, 70, 102, 134):
        rect(px, x, 16, 2, 16, FIERRO)
        rect(px, x, 16, 1, 16, FIERRO_LUZ)
    for x in range(3, 141):  # la celosía entre los rieles
        if x % 8 in (0, 4):
            rect(px, x, 18, 1, 3, FIERRO)
    x = x0
    for c in texto:
        if c == ' ':
            x += 5
            continue
        puntos = [(x + i, 3 + j) for j, fila in enumerate(LETRAS[c]) for i, p in enumerate(fila) if p == '1']
        # El respaldo oscuro de cada letra, para que se lea sobre los edificios
        for (a, b) in puntos:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    if px[a + dx, b + dy] in (T, FIERRO, FIERRO_LUZ):
                        px[a + dx, b + dy] = FONDO_TUBO
        for (a, b) in puntos:
            px[a, b] = TUBO
        for (a, b) in puntos:  # el filo de luz, arriba a la izquierda
            if (a - 1, b) not in puntos and (a, b - 1) not in puntos:
                px[a, b] = TUBO_LUZ
        x += 9
    return im


def tendedero():
    im = Image.new('RGBA', (80, 32), T)
    px = im.load()
    for x in (1, 76):  # los postes, con su pie
        rect(px, x, 4, 3, 27, POSTE)
        rect(px, x, 4, 1, 27, POSTE_LUZ)
        rect(px, x - 1, 3, 5, 1, CONTORNO)
        rect(px, x - 1, 30, 5, 2, CONTORNO)
    for x in range(4, 76):  # la cuerda, apenas colgada
        y = 7 + round(3 * math.sin(math.pi * (x - 4) / 71))
        px[x, y] = rgb('#d8cba8')
        px[x, y + 1] = rgb('#8f8264')
    for i in range(4):  # cuatro pinzas esperando postales
        x = 13 + i * 18
        y = 7 + round(3 * math.sin(math.pi * (x - 4) / 71))
        rect(px, x, y - 1, 2, 4, MADERA)
        px[x + 1, y + 2] = MADERA_OSCURA
    return im


def frasquitos():
    im = Image.new('RGBA', (48, 32), T)
    px = im.load()
    # Un mueblecito de madera con dos entrepaños; el fondo queda oscuro para que se vean los frascos
    rect(px, 1, 1, 46, 30, CONTORNO)
    rect(px, 2, 2, 44, 28, MADERA_OSCURA)
    rect(px, 4, 4, 40, 11, rgb('#33241a'))
    rect(px, 4, 17, 40, 11, rgb('#33241a'))
    rect(px, 2, 2, 44, 1, rgb('#d9a66a'))
    for y in (15, 28):
        rect(px, 2, y, 44, 1, MADERA)
        rect(px, 2, y + 1, 44, 1, rgb('#6d4526'))
    rect(px, 4, 4, 40, 1, rgb('#241810'))
    rect(px, 4, 17, 40, 1, rgb('#241810'))
    return im


def mesa():
    im = Image.new('RGBA', (48, 32), T)
    px = im.load()
    for x in (6, 39):  # patas
        rect(px, x, 24, 3, 7, rgb('#5b3a20'))
        rect(px, x, 24, 1, 7, MADERA_OSCURA)
    rect(px, 4, 12, 40, 13, CONTORNO)
    rect(px, 3, 13, 42, 11, CONTORNO)
    rect(px, 4, 13, 40, 9, MADERA)
    for y in (15, 18, 20):  # veta
        for x in range(6, 42):
            if (x * 7 + y * 5) % 11 < 6:
                px[x, y] = rgb('#b07c46')
    rect(px, 4, 13, 40, 1, rgb('#dcae74'))
    rect(px, 4, 22, 40, 2, MADERA_OSCURA)
    # El cenicero de vidrio, al centro, con su colilla prendida
    rect(px, 20, 14, 9, 5, rgb('#24505a'))
    rect(px, 19, 15, 11, 3, rgb('#24505a'))
    rect(px, 20, 15, 9, 2, rgb('#7fc6cf'))
    rect(px, 21, 16, 7, 1, rgb('#3c7882'))
    rect(px, 20, 14, 9, 1, rgb('#b8ecef'))
    for i in range(5):
        px[24 + i, 15 - i // 2] = rgb('#f3ead2')
    px[23, 15] = rgb('#ff7a2e')
    px[24, 15] = rgb('#ffb45a')
    # Una taza y una revista
    rect(px, 35, 14, 4, 4, rgb('#efe6d4'))
    px[39, 15] = rgb('#efe6d4')
    rect(px, 36, 14, 2, 1, rgb('#5b3a20'))
    rect(px, 8, 15, 7, 5, rgb('#6f4aa8'))
    rect(px, 9, 16, 5, 1, rgb('#f2c14e'))
    rect(px, 9, 18, 3, 1, rgb('#cdb6ee'))
    return im


def puf():
    im = Image.new('RGBA', (16, 16), T)
    px = im.load()
    claro, medio, oscuro, orilla = rgb('#9a6bd0'), rgb('#7448ad'), rgb('#53307f'), rgb('#2c1a47')
    for y in range(3, 15):
        medioancho = [4, 6, 7, 7, 7, 7, 7, 7, 7, 7, 6, 5][y - 3]
        for x in range(8 - medioancho, 8 + medioancho):
            borde = x in (8 - medioancho, 7 + medioancho) or y in (3, 14)
            px[x, y] = orilla if borde else claro if y < 7 else medio if y < 11 else oscuro
    for x in (5, 8, 11):  # costuras
        for y in range(7, 13):
            px[x, y] = oscuro
    rect(px, 7, 5, 2, 1, rgb('#d9bdf5'))
    return im


def casita():
    im = Image.new('RGBA', (48, 48), T)
    px = im.load()
    azul, azul_luz, azul_osc = rgb('#3f6fa8'), rgb('#6a9bd0'), rgb('#2b4c78')
    # Paredes de tablas
    rect(px, 7, 22, 34, 25, CONTORNO)
    for y in range(23, 46):
        rect(px, 8, y, 32, 1, azul_osc if y % 5 == 0 else azul)
    rect(px, 8, 23, 1, 23, azul_luz)
    rect(px, 38, 23, 2, 23, azul_osc)
    # Techo a dos aguas
    for i in range(22):
        y = 3 + i
        rect(px, 24 - i - 2, y, 2 * i + 4, 1, CONTORNO)
        if i:
            rect(px, 24 - i - 1, y, 2 * i + 2, 1, rgb('#b8452f') if i % 4 else rgb('#8c3021'))
            px[24 - i - 1, y] = rgb('#e37a5c')
    rect(px, 1, 25, 46, 1, CONTORNO)
    # La entrada, en arco, con su interior oscuro
    for y in range(28, 46):
        m = 8 if y > 33 else [4, 6, 7, 7, 8, 8][y - 28]
        rect(px, 24 - m - 1, y, 2 * m + 2, 1, azul_luz)
        rect(px, 24 - m, y, 2 * m, 1, rgb('#141019'))
    rect(px, 17, 42, 14, 4, rgb('#5a4632'))  # cobija
    rect(px, 17, 42, 14, 1, rgb('#8a6d4c'))
    # Una huellita en el frontón
    hueso = rgb('#f3e7cc')
    rect(px, 22, 18, 4, 3, hueso)
    for (x, y) in ((20, 16), (22, 14), (25, 14), (27, 16)):
        rect(px, x, y, 1, 2, hueso)
    rect(px, 7, 46, 34, 1, azul_osc)
    return im


def estacion():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    caja, luz, osc = rgb('#3a4f86'), rgb('#6b86c9'), rgb('#24325c')
    rect(px, 4, 1, 24, 28, CONTORNO)
    rect(px, 5, 2, 22, 26, caja)
    rect(px, 5, 2, 22, 1, luz)
    rect(px, 5, 2, 1, 26, luz)
    rect(px, 25, 3, 2, 25, osc)
    # La pila en la pantalla; sus barras las mueve la luz de la página
    rect(px, 8, 5, 16, 12, rgb('#0d1526'))
    rect(px, 10, 8, 11, 6, rgb('#8fd8ff'))
    rect(px, 11, 9, 9, 4, rgb('#0d1526'))
    rect(px, 21, 10, 1, 2, rgb('#8fd8ff'))
    for i in range(3):
        rect(px, 12 + i * 3, 10, 2, 2, rgb('#38e1ff'))
    # El rayo y el conector
    for (x, y) in ((17, 19), (16, 20), (15, 21), (16, 21), (17, 21), (16, 22), (15, 23)):
        px[x, y] = rgb('#ff4fb0')
    rect(px, 9, 20, 3, 4, osc)
    rect(px, 10, 21, 1, 1, rgb('#38e1ff'))
    # El tapete con flechas donde se estaciona
    rect(px, 1, 28, 30, 4, CONTORNO)
    rect(px, 2, 28, 28, 3, rgb('#565b6b'))
    for x in (6, 12, 18, 24):
        rect(px, x, 29, 3, 1, rgb('#f2c14e'))
    return im


def percha():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    blanco, gris, cian, hondo = rgb('#eef2f7'), rgb('#aab3c2'), rgb('#38e1ff'), rgb('#12556b')
    # El aro donde flota, parado sobre su pie
    for y in range(26):
        for x in range(32):
            r = math.hypot(x - 15.5, (y - 12.5) * 1.02)
            if 8.6 < r <= 13:
                px[x, y] = (CONTORNO if r > 12.1 or r <= 9.4 else cian if 10.2 < r <= 11.2
                            else gris if y > 14 else blanco)
    rect(px, 14, 24, 4, 4, gris)
    rect(px, 14, 24, 1, 4, blanco)
    rect(px, 6, 28, 20, 4, CONTORNO)
    rect(px, 7, 28, 18, 3, blanco)
    rect(px, 7, 30, 18, 1, gris)
    rect(px, 11, 29, 10, 1, cian)
    rect(px, 10, 29, 1, 1, hondo)
    rect(px, 21, 29, 1, 1, hondo)
    return im


def pared(m):
    return {**m, 'canPlaceOnWalls': True}


if __name__ == '__main__':
    sofa = Image.open(OFICINA / 'SOFA_ORANGE' / 'SOFA_ORANGE.png').convert('RGBA')
    piezas = [
        ('AZOTEA_LETRERO', 'Letrero Humo y Estrellas', 'wall', letrero(), 9, 2, 0),
        ('AZOTEA_TENDEDERO', 'Tendedero de postales', 'wall', tendedero(), 5, 2, 0),
        ('AZOTEA_FRASQUITOS', 'Repisa de frasquitos', 'wall', frasquitos(), 3, 2, 0),
        ('AZOTEA_SOFA', 'Sofá naranja de la azotea', 'chairs', sofa, 3, 2, 1),
        ('AZOTEA_MESA', 'Mesa de centro con cenicero', 'decor', mesa(), 3, 2, 1),
        ('AZOTEA_PUF', 'Puf morado', 'chairs', puf(), 1, 1, 0),
        ('AZOTEA_CASITA', 'Casita de los perritos', 'misc', casita(), 3, 3, 2),
        ('AZOTEA_ESTACION', 'Estación de carga de PIX', 'electronics', estacion(), 2, 2, 1),
        ('AZOTEA_PERCHA', 'Percha de PIXEL', 'electronics', percha(), 2, 2, 1),
    ]
    vista = Image.new('RGBA', (300, 92), rgb('#55703c'))
    x, y = 4, 4
    for id_, nombre, categoria, im, w, h, bg in piezas:
        m = asset(id_, nombre, categoria, im, w, h, bg)
        if categoria == 'chairs':
            m['orientation'] = 'front'
        escribir(id_, [(id_, im)], pared(m) if categoria == 'wall' else m)
        if x + im.width > 296:
            x, y = 4, 40
        vista.alpha_composite(im, (x, y))
        x += im.width + 6
    vista.resize((vista.width * 6, vista.height * 6), Image.NEAREST).save(AQUI / 'vista_azotea_humo_x6.png')
