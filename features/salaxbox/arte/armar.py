# Arma los muebles del cuarto de videojuegos del piso Personal (look «Medianoche 360»), dibujados por código.
# Uso: python features/salaxbox/arte/armar.py
#   XBOX_WALL_SCREEN      pantalla grande de pared (6x2): pestañas lima, naranja y azul, tarjeta de jugador.
#   XBOX_LIGHT_STRIP      tramo de la tira de luz verde en la base de la pared (1x1, de pared).
#   XBOX_DEMO_STAND       stand de prueba tipo tienda (2x3, dos filas de fondo): tele, consola y control.
#   COLECCION_SHELF_360   el estante de la Colección en plástico blanco con luz verde (2x2, fila de arriba fondo);
#                         abre el mismo panel que COLECCION_SHELF (features/coleccion/webview/constants.ts).
#   COLECCION_MEDALS_FRAME cuadro de pared (2x2) con las cuatro medallas; abre «Tus juegos más valiosos».
# Sin logotipos ni arte oficial: formas genéricas, colores de la paleta B.
# Escribe features/salaxbox/assets/furniture/<ID>/ (PNG + manifest.json) y vista_x6.png con todo junto.
import json
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
MUEBLES = AQUI.parent / 'assets' / 'furniture'


def rgb(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


T = (0, 0, 0, 0)
# Paleta B · Medianoche 360
NOCHE = rgb('#06100A')
LIMA = rgb('#8BE53A')
LIMA_SUAVE = rgb('#8BE53A', 110)
LIMA_HALO = rgb('#8BE53A', 55)
NUCLEO = rgb('#E9FFD2')  # centro del tubo de luz
VERDE = rgb('#4FB82A')
VERDE_OSCURO = rgb('#22601a')
NARANJA = rgb('#F2A53A')
AZUL = rgb('#49A7E8')
HIELO = rgb('#7FE9FF')
BLANCO = rgb('#EEF2EA')
PLATA = rgb('#B9C2B8')
PLATA_OSCURA = rgb('#7d877c')
TINTA = rgb('#0A1A06')
MARCO = rgb('#050805')
PANTALLA = rgb('#0c200e')
TARJETA = rgb('#0d1a10')
TARJETA_LINEA = rgb('#3f5a40')
GRIS_TEXTO = rgb('#5d685d')
NEGRO_CONSOLA = rgb('#1b1f1c')
NEGRO_BRILLO = rgb('#33393a')
CONTORNO = rgb('#0b120b')
PIEL = rgb('#e8b48a')
PIEL_SOMBRA = rgb('#c48a66')
PELO = rgb('#2a1d16')
SOMBRA = rgb('#000000', 80)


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


def tira(px, x0, w, y):
    """La tira de luz: halo tramado arriba y abajo, tubo lima y núcleo claro (sin desenfoque)."""
    for x in range(x0, x0 + w):
        if x % 2 == 0:
            px[x, y - 2] = LIMA_HALO
        px[x, y - 1] = LIMA_SUAVE
        px[x, y] = NUCLEO
        px[x, y + 1] = LIMA
        px[x, y + 2] = CONTORNO
        if x % 2 == 1:
            px[x, y + 3] = LIMA_HALO


# ---------- pantalla de pared ----------
def jugador(px, x0, y0):
    """Imagen de jugador original de 12x12: cara de frente con banda en la cabeza y playera lima."""
    rect(px, x0, y0, 12, 12, VERDE_OSCURO)
    for i in range(0, 12, 3):  # rayitas del fondo
        rect(px, x0 + i, y0, 1, 12, rgb('#2c7a22'))
    rect(px, x0 + 3, y0 + 2, 6, 2, PELO)
    rect(px, x0 + 3, y0 + 4, 6, 4, PIEL)
    rect(px, x0 + 3, y0 + 3, 6, 1, BLANCO)  # banda
    px[x0 + 4, y0 + 5] = TINTA
    px[x0 + 7, y0 + 5] = TINTA
    rect(px, x0 + 5, y0 + 7, 2, 1, PIEL_SOMBRA)
    rect(px, x0 + 2, y0 + 8, 8, 4, LIMA)
    rect(px, x0 + 5, y0 + 9, 2, 2, BLANCO)


def pantalla_pared():
    W, H = 96, 32
    im = Image.new('RGBA', (W, H), T)
    px = im.load()
    # marco y pantalla (y 1..26); abajo, debajo del marco, pasa la tira de luz
    rect(px, 2, 1, 92, 26, MARCO)
    rect(px, 3, 2, 90, 24, PANTALLA)
    contorno(px, 2, 1, 92, 26, CONTORNO)
    # reflejo de la luz en el marco de arriba
    rect(px, 4, 1, 30, 1, rgb('#1f3a1f'))
    # pestañas: lima a la izquierda (la activa), naranja y azul a la derecha
    rect(px, 4, 3, 4, 22, LIMA)
    rect(px, 5, 4, 1, 20, NUCLEO)
    rect(px, 82, 3, 4, 22, NARANJA)
    rect(px, 87, 3, 4, 22, AZUL)
    # tarjeta de jugador
    rect(px, 24, 5, 50, 18, TARJETA)
    rect(px, 24, 5, 50, 1, TARJETA_LINEA)
    jugador(px, 27, 8)
    rect(px, 42, 9, 22, 2, BLANCO)      # gamertag
    rect(px, 42, 13, 14, 2, LIMA)       # puntos
    rect(px, 42, 17, 18, 1, GRIS_TEXTO)  # lema
    rect(px, 42, 19, 12, 1, GRIS_TEXTO)
    # mosaicos de logros (lo que ya tienes prendido, lo que falta apagado)
    for i in range(5):
        c = LIMA if i < 3 else rgb('#1f3a1f')
        rect(px, 66 + (i % 2) * 4, 8 + (i // 2) * 4, 3, 3, c)
    # barra de arriba con «hora» en segmentos (dígitos, nunca manecillas)
    rect(px, 26, 3, 40, 1, rgb('#1f3a1f'))
    # sombra del marco sobre la pared
    rect(px, 3, 27, 91, 1, SOMBRA)
    # la tira pasa por debajo
    tira(px, 0, W, 28)
    return im


def tira_pared():
    im = Image.new('RGBA', (16, 16), T)
    tira(im.load(), 0, 16, 12)
    return im


# ---------- stand de prueba ----------
def stand():
    W, H = 32, 48
    im = Image.new('RGBA', (W, H), T)
    px = im.load()
    # sombra en el suelo
    rect(px, 2, 45, 28, 2, SOMBRA)
    # mueble de exhibición: plástico blanco con franja lima (y 26..45)
    rect(px, 2, 26, 28, 19, BLANCO)
    contorno(px, 2, 26, 28, 19, PLATA_OSCURA)
    rect(px, 3, 27, 26, 1, rgb('#ffffff'))       # canto de arriba con brillo
    rect(px, 3, 41, 26, 3, PLATA)                # zoclo
    rect(px, 3, 39, 26, 1, LIMA)                 # franja de luz
    rect(px, 3, 40, 26, 1, VERDE)
    # hueco con la consola (negra, mitad brillante, mitad rejilla) y su luz
    rect(px, 5, 30, 22, 8, rgb('#2a302b'))
    rect(px, 7, 32, 18, 5, NEGRO_CONSOLA)
    rect(px, 7, 32, 9, 5, NEGRO_BRILLO)
    for x in range(17, 25, 2):
        rect(px, x, 33, 1, 3, rgb('#0d0f0e'))
    px[8, 33] = LIMA                             # botón de encendido prendido
    rect(px, 7, 37, 18, 1, LIMA_SUAVE)           # luz que rebota en la repisa
    # placa con el precio (lima, sin texto largo)
    rect(px, 22, 28, 6, 3, LIMA)
    rect(px, 23, 29, 4, 1, TINTA)
    # poste y tele encima (y 2..24)
    rect(px, 14, 20, 4, 7, PLATA_OSCURA)
    rect(px, 15, 20, 1, 7, PLATA)
    rect(px, 1, 2, 30, 19, MARCO)
    contorno(px, 1, 2, 30, 19, CONTORNO)
    rect(px, 2, 3, 28, 16, PANTALLA)
    # en la tele: una escena de juego (pista verde con horizonte) y la barra de pestañas
    rect(px, 2, 3, 28, 7, rgb('#0f2a3a'))
    rect(px, 2, 10, 28, 1, HIELO)
    for y in range(11, 19):
        ancho = 2 + (y - 11) * 3
        rect(px, 16 - ancho // 2, y, ancho, 1, VERDE)
    rect(px, 15, 11, 2, 8, LIMA)
    rect(px, 21, 5, 4, 2, BLANCO)                 # luna
    rect(px, 3, 4, 2, 14, LIMA)                   # pestaña activa
    rect(px, 2, 19, 28, 1, rgb('#1f3a1f'))
    px[28, 19] = LIMA                             # led de la tele
    # control amarrado, en el canto del mueble
    rect(px, 4, 24, 6, 3, BLANCO)
    rect(px, 3, 25, 1, 2, BLANCO)
    rect(px, 10, 25, 1, 2, BLANCO)
    px[5, 25] = TINTA
    px[8, 25] = VERDE
    rect(px, 10, 23, 1, 1, PLATA_OSCURA)          # cable al poste
    rect(px, 11, 22, 3, 1, PLATA_OSCURA)
    return im


# ---------- estante de la Colección en plástico blanco ----------
CAJAS = [VERDE, rgb('#3c9a2f'), rgb('#e8e8ec'), rgb('#2b5aa8'), VERDE, rgb('#d1262f'), rgb('#2a2a33'), VERDE,
         rgb('#38a8e8'), rgb('#6a5acd'), VERDE, rgb('#e8e8ec')]


def estante_blanco():
    W, H = 32, 32
    im = Image.new('RGBA', (W, H), T)
    px = im.load()
    rect(px, 1, 30, 30, 2, SOMBRA)
    rect(px, 1, 2, 30, 28, BLANCO)
    contorno(px, 1, 2, 30, 28, PLATA_OSCURA)
    rect(px, 2, 3, 28, 1, rgb('#ffffff'))
    fondo = rgb('#142017')
    huecos = [(5, 11), (15, 21)]
    for y0, y1 in huecos:
        rect(px, 3, y0, 26, y1 - y0 + 1, fondo)
        rect(px, 3, y1 + 1, 26, 1, LIMA)          # la luz verde corre por el canto de cada repisa
        rect(px, 3, y1 + 2, 26, 1, PLATA)
    # lomos de cajas (verde de 360 sobre todo)
    for i, x in enumerate(range(4, 27, 2)):
        c = CAJAS[i % len(CAJAS)]
        rect(px, x, 6, 2, 6, c)
        px[x, 6] = BLANCO if c != BLANCO else PLATA
        px[x + 1, 11] = SOMBRA
    for i, x in enumerate(range(4, 19, 2)):
        c = CAJAS[(i + 5) % len(CAJAS)]
        rect(px, x, 16, 2, 6, c)
        px[x, 16] = BLANCO if c != BLANCO else PLATA
    # una consola acostada y un control a la derecha de la repisa de abajo
    rect(px, 20, 19, 8, 3, NEGRO_CONSOLA)
    rect(px, 20, 19, 4, 3, NEGRO_BRILLO)
    px[21, 20] = LIMA
    rect(px, 21, 17, 5, 2, BLANCO)
    px[22, 17] = TINTA
    px[24, 17] = VERDE
    # cajón de abajo con jaladera
    rect(px, 3, 24, 26, 5, PLATA)
    rect(px, 13, 26, 6, 1, PLATA_OSCURA)
    return im


# ---------- cuadro de las medallas (abre «Tus juegos más valiosos») ----------
# Las mismas formas de 7x7 que la Colección (features/coleccion/webview/medalArt.ts) y los colores de la app.
FORMAS_MEDALLA = {
    'bronce': ['..###..', '.#oo##.', '#o####x', '#o####x', '#####xx', '.##xxx.', '..xxx..'],
    'plata': ['rR...rR', '.rR.rR.', '..o#x..', '.o###x.', '.o###x.', '.###xx.', '..xxx..'],
    'oro': ['...o...', '..o##..', 'oo####x', '.o###x.', '..###..', '.##.#x.', '.#...x.'],
    'diamante': ['.......', '.oo##x.', 'o#o#x#x', '.o##xx.', '..#xx..', '...x...', '.......'],
}
METALES = {'bronce': '#CD7F32', 'plata': '#B8BCC8', 'oro': '#F2C230', 'diamante': '#7FDDF0'}


def mezcla(a, b, t):
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return rgb('#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(pa, pb)))


def medalla(px, x0, y0, tier):
    base = METALES[tier]
    tonos = {'#': rgb(base), 'o': mezcla(base, '#ffffff', .55), 'x': mezcla(base, '#000000', .38),
             'r': rgb('#746fff'), 'R': mezcla('#746fff', '#000000', .35)}
    for j, fila in enumerate(FORMAS_MEDALLA[tier]):
        for i, ch in enumerate(fila):
            if ch in tonos:
                px[x0 + i, y0 + j] = tonos[ch]


def cuadro_medallas():
    W, H = 32, 32
    im = Image.new('RGBA', (W, H), T)
    px = im.load()
    rect(px, 2, 30, 28, 2, SOMBRA)
    rect(px, 2, 3, 28, 27, MARCO)
    contorno(px, 2, 3, 28, 27, PLATA_OSCURA)
    rect(px, 3, 4, 26, 25, NOCHE)
    rect(px, 3, 4, 26, 1, rgb('#ffffff', 60))
    # tira de luz lima en el canto de abajo, como la de las repisas
    rect(px, 4, 27, 24, 1, LIMA)
    # la gema arriba, al centro, y moneda, medalla y estrella abajo (la gema en su nicho con halo)
    rect(px, 11, 6, 10, 9, LIMA_HALO)
    medalla(px, 12, 7, 'diamante')
    for x0, tier in ((5, 'bronce'), (13, 'plata'), (21, 'oro')):
        medalla(px, x0, 17, tier)
    # una estrellita fija de destello junto a la gema
    px[20, 8] = BLANCO
    px[21, 7] = BLANCO
    px[21, 9] = BLANCO
    return im


def escribir(carpeta, im, manifest):
    d = MUEBLES / carpeta
    d.mkdir(parents=True, exist_ok=True)
    im.save(d / f'{carpeta}.png')
    (d / 'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n',
                                     encoding='utf-8', newline='\n')
    print('listo', carpeta, im.size)


def manifest(id_, name, category, im, fw, fh, bg, wall):
    return {
        'id': id_,
        'name': name,
        'category': category,
        'canPlaceOnWalls': wall,
        'canPlaceOnSurfaces': False,
        'backgroundTiles': bg,
        'type': 'asset',
        'width': im.width,
        'height': im.height,
        'footprintW': fw,
        'footprintH': fh,
    }


if __name__ == '__main__':
    piezas = [
        ('XBOX_WALL_SCREEN', 'Pantalla de la sala de videojuegos', 'wall', pantalla_pared(), 6, 2, 0, True),
        ('XBOX_LIGHT_STRIP', 'Tira de luz verde', 'wall', tira_pared(), 1, 1, 0, True),
        ('XBOX_DEMO_STAND', 'Stand de prueba de consola', 'electronics', stand(), 2, 3, 2, False),
        ('COLECCION_SHELF_360', 'Colección de juegos (plástico blanco)', 'storage', estante_blanco(), 2, 2, 1,
         False),
        ('COLECCION_MEDALS_FRAME', 'Cuadro de las medallas (Tus juegos más valiosos)', 'wall', cuadro_medallas(), 2, 2,
         0, True),
    ]
    for id_, name, cat, im, fw, fh, bg, wall in piezas:
        escribir(id_, im, manifest(id_, name, cat, im, fw, fh, bg, wall))
    # Vista x6 sobre la pared y el suelo del cuarto
    vista = Image.new('RGBA', (200, 64), rgb('#151d18'))
    rect(vista.load(), 0, 0, 200, 32, rgb('#0f1a12'))
    x = 2
    for _, _, _, im, *_ in piezas:
        vista.alpha_composite(im, (x, 0 if im.height <= 32 else 14))
        x += im.width + 4
    vista.resize((vista.width * 6, vista.height * 6), Image.NEAREST).save(AQUI / 'vista_x6.png')
    print('vista', AQUI / 'vista_x6.png')
