# Elevador: marco de PixelLab (create_image_pixen 32x48, view=side, low detail; originales/marco1.png) + puertas
# cerradas, pantalla y botón de llamada dibujados por código. La página anima las puertas y la pantalla encima
# (webview-ui/src/office/elevator/): toma las hojas de este mismo dibujo y las recorre, así que las medidas de aquí
# (PUERTA_*, PANTALLA_*) tienen su espejo en ELEVATOR_DOORWAY y ELEVATOR_DISPLAY de constants.ts.
# Uso: python arte/pixellab/elevador/armar.py
import sys
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from muebles import abrir, guardar  # noqa: E402

# Hueco de las puertas (dentro del borde negro del marco) y pantalla, en px del sprite
PUERTA_X0, PUERTA_X1, PUERTA_Y0, PUERTA_Y1 = 5, 26, 7, 44
PANTALLA_X0, PANTALLA_X1, PANTALLA_Y0, PANTALLA_Y1 = 9, 22, 0, 6

CONTORNO = (22, 24, 34, 255)
MARCO = (121, 135, 144, 255)
MARCO_LUZ = (196, 204, 210, 255)
MARCO_SOMBRA = (80, 91, 102, 255)
HOJA = (150, 160, 170, 255)
HOJA_LUZ = (184, 192, 200, 255)
HOJA_SOMBRA = (104, 116, 126, 255)
PANTALLA = (18, 12, 8, 255)
BOTON = (255, 184, 74, 255)

PALETA = [(0, 0, 0, 0), CONTORNO, MARCO, MARCO_LUZ, MARCO_SOMBRA, (160, 159, 159, 255), (65, 64, 74, 255)]


def cercano(c):
    if c[3] < 128:
        return (0, 0, 0, 0)
    return min(PALETA[1:], key=lambda q: sum((a - b) ** 2 for a, b in zip(c[:3], q[:3])))


def rect(p, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            p[x, y] = c


im = abrir(AQUI, 'marco1.png')
p = im.load()
# Pocos colores, como el resto de la oficina (PixelLab trae 36 casi iguales)
for y in range(im.height):
    for x in range(im.width):
        p[x, y] = cercano(p[x, y])
# Píxeles sueltos en las esquinas de arriba y de abajo
for x, y in ((0, 0), (31, 0), (0, 47), (31, 47)):
    p[x, y] = (0, 0, 0, 0)
# El negro puro del marco pasa al contorno azulado de la oficina
for y in range(im.height):
    for x in range(im.width):
        if p[x, y] == (0, 0, 0, 255):
            p[x, y] = CONTORNO

# Puertas cerradas: dos hojas con su luz a la izquierda, su sombra a la derecha y la junta al centro
medio = (PUERTA_X0 + PUERTA_X1) // 2
for x0, x1 in ((PUERTA_X0, medio), (medio + 1, PUERTA_X1)):
    rect(p, x0, PUERTA_Y0, x1, PUERTA_Y1, HOJA)
    rect(p, x0, PUERTA_Y0, x0, PUERTA_Y1, HOJA_LUZ)
    rect(p, x1, PUERTA_Y0, x1, PUERTA_Y1, HOJA_SOMBRA)
    # Una ranura a media altura, para que se lean como puertas de metal
    rect(p, x0 + 2, PUERTA_Y0 + 17, x1 - 2, PUERTA_Y0 + 17, HOJA_SOMBRA)
rect(p, medio, PUERTA_Y0, medio + 1, PUERTA_Y1, CONTORNO)

# Pantalla digital apagada (la página escribe el piso en ámbar)
rect(p, PANTALLA_X0, PANTALLA_Y0, PANTALLA_X1, PANTALLA_Y1, CONTORNO)
rect(p, PANTALLA_X0 + 1, PANTALLA_Y0 + 1, PANTALLA_X1 - 1, PANTALLA_Y1 - 1, PANTALLA)

# Botón de llamada a la derecha
rect(p, 28, 22, 30, 26, CONTORNO)
p[29, 24] = BOTON

guardar('ELEVATOR', 'Elevador', im, 2, 3, category='wall', canPlaceOnWalls=True, backgroundTiles=2)
im.resize((im.width * 10, im.height * 10), Image.NEAREST).save(AQUI / 'elevador_x10.png')
