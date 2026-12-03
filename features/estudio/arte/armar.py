# Arma los muebles del estudio de video de la planta baja (carbón, espuma acústica, neón coral y luz cálida), dibujados
# por código. Cambiar el look es cambiar la paleta de abajo (o reemplazar los PNG con las mismas medidas y zonas).
# Uso: python features/estudio/arte/armar.py [muestra.png]
#   ESTUDIO_ROTULO        fondo acústico 32x32 (2x2) con rótulo de neón y contador; el texto y los dígitos los pinta
#                         la página (zonas en LEEME-arte.md y en webview/constants.ts).
#   ESTUDIO_EDICION       escritorio de edición 32x32 (2x2) con monitor ancho; la página pinta la línea de tiempo.
#   ESTUDIO_CAMARA        cámara en tripié 16x32 (1x2), con luz de grabación y pantallita de dígitos.
#   ESTUDIO_LUZ           aro de luz 16x32 (1x2) prendido; ESTUDIO_LUZ_APAGADA, el mismo apagado.
#   ESTUDIO_MICRO         micrófono de pedestal 16x32 (1x2), con anillo de luz y plaquita de dígitos.
# Escribe features/estudio/assets/furniture/<ID>/ (PNG + manifest.json) y muestra_x6.png con todo junto.
# Luz desde arriba a la izquierda; contorno oscuro y 2-3 tonos por material. Sin manecillas.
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
# Paleta «estudio»: carbón azulado, espuma gris, acero, neón coral y luz cálida
CONTORNO = rgb('#0d0e12')
CARBON = rgb('#1b1d24')
CARBON_CLARO = rgb('#2a2e38')
ESPUMA_OSC = rgb('#2f3441')
ESPUMA = rgb('#3d4352')
ESPUMA_LUZ = rgb('#4b5264')
ACERO_OSC = rgb('#4e5566')
ACERO = rgb('#8a93a6')
ACERO_LUZ = rgb('#c3cad6')
NEON = rgb('#ff5a4e')
NEON_HALO = rgb('#ff5a4e', 90)
PANTALLA = rgb('#0b1420')
PANTALLA_BORDE = rgb('#16202e')
LCD = rgb('#10161c')
DIGITO = rgb('#ffb347')
MADERA_OSC = rgb('#3a2b22')
MADERA = rgb('#5a4334')
MADERA_LUZ = rgb('#7a5d48')
TECLA = rgb('#6b7385')
REC = rgb('#e0342b')
REC_APAGADO = rgb('#5a2a2a')
AROLUZ = rgb('#fff4d6')
AROLUZ_TIBIA = rgb('#ffd98a')
AROLUZ_HALO = rgb('#fff1c4', 80)
ARO_APAGADO = rgb('#5a6070')
ARO_APAGADO_OSC = rgb('#3f4452')
SOMBRA = rgb('#000000', 70)


def rect(px, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            if 0 <= x < len(px[0]) and 0 <= y < len(px):
                px[y][x] = c


def punto(px, x, y, c):
    if 0 <= x < len(px[0]) and 0 <= y < len(px):
        px[y][x] = c


def marco(px, x0, y0, w, h, c):
    rect(px, x0, y0, w, 1, c)
    rect(px, x0, y0 + h - 1, w, 1, c)
    rect(px, x0, y0, 1, h, c)
    rect(px, x0 + w - 1, y0, 1, h, c)


def lienzo(w, h):
    return [[T] * w for _ in range(h)]


def espuma(px, x0, y0, w, h):
    """Acoustic foam: wedges in a checker of light and dark."""
    rect(px, x0, y0, w, h, ESPUMA)
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            cx, cy = (x - x0) // 4, (y - y0) // 4
            dx, dy = (x - x0) % 4, (y - y0) % 4
            if (cx + cy) % 2 == 0:
                if dy == 0 or dx == 0:
                    punto(px, x, y, ESPUMA_LUZ)
                elif dy == 3 or dx == 3:
                    punto(px, x, y, ESPUMA_OSC)
            else:
                if dx == 0:
                    punto(px, x, y, ESPUMA_LUZ)
                elif dx == 3:
                    punto(px, x, y, ESPUMA_OSC)


def rotulo():
    px = lienzo(32, 32)
    # Panel de fondo con marco
    rect(px, 0, 0, 32, 28, CARBON)
    marco(px, 0, 0, 32, 28, CONTORNO)
    # Caja del neón: fondo negro y tubo coral alrededor (zona del texto x=2..29, y=4..8)
    rect(px, 1, 1, 30, 11, CONTORNO)
    marco(px, 1, 2, 30, 9, NEON)
    for x in range(2, 30, 3):
        punto(px, x, 1, NEON_HALO)
        punto(px, x, 11, NEON_HALO)
    # Espuma acústica abajo
    espuma(px, 1, 12, 30, 15)
    # Pantallita del contador (zona de dígitos x=11..21, y=15..19)
    rect(px, 9, 13, 15, 9, CONTORNO)
    rect(px, 10, 14, 13, 7, LCD)
    # Triángulo de «play» a la izquierda
    for i in range(5):
        rect(px, 5, 15 + i, 1 + min(i, 4 - i), 1, NEON)
    # Patas y sombra
    rect(px, 3, 28, 2, 3, ACERO_OSC)
    rect(px, 27, 28, 2, 3, ACERO_OSC)
    rect(px, 1, 31, 30, 1, SOMBRA)
    return px


def edicion():
    px = lienzo(32, 32)
    # Monitor ancho: marco y pantalla (zona de la línea de tiempo x=5..26, y=4..13)
    rect(px, 3, 2, 26, 14, CONTORNO)
    rect(px, 4, 3, 24, 12, PANTALLA_BORDE)
    rect(px, 5, 4, 22, 10, PANTALLA)
    punto(px, 4, 3, ACERO_OSC)
    # Pie del monitor
    rect(px, 14, 16, 4, 2, ACERO_OSC)
    rect(px, 12, 17, 8, 1, ACERO)
    # Bocinitas a los lados
    for x0 in (0, 29):
        rect(px, x0, 9, 3, 9, CONTORNO)
        rect(px, x0, 10, 3, 7, CARBON_CLARO)
        punto(px, x0 + 1, 12, ACERO)
        punto(px, x0 + 1, 15, ACERO_OSC)
    # Escritorio de madera oscura
    rect(px, 0, 18, 32, 5, MADERA)
    rect(px, 0, 18, 32, 1, MADERA_LUZ)
    rect(px, 0, 22, 32, 1, MADERA_OSC)
    # Teclado y ratón
    rect(px, 9, 19, 13, 3, CONTORNO)
    for x in range(10, 21, 2):
        punto(px, x, 20, TECLA)
    rect(px, 24, 19, 2, 3, CONTORNO)
    punto(px, 24, 19, ACERO)
    # Frente del escritorio y patas
    rect(px, 0, 23, 32, 6, MADERA_OSC)
    marco(px, 0, 23, 32, 6, CONTORNO)
    rect(px, 2, 29, 2, 2, CONTORNO)
    rect(px, 28, 29, 2, 2, CONTORNO)
    rect(px, 1, 31, 30, 1, SOMBRA)
    return px


def camara():
    px = lienzo(16, 32)
    # Cuerpo de la cámara (pantallita de dígitos x=5..11, y=7..11) y lente hacia la izquierda
    rect(px, 3, 4, 11, 10, CONTORNO)
    rect(px, 4, 5, 9, 8, CARBON_CLARO)
    rect(px, 4, 5, 9, 1, ACERO_OSC)
    rect(px, 5, 7, 7, 5, LCD)
    rect(px, 0, 6, 4, 6, CONTORNO)
    rect(px, 1, 7, 2, 4, ACERO_OSC)
    punto(px, 1, 7, ACERO_LUZ)
    # Luz de grabación (la página la prende o la apaga en x=12, y=3)
    rect(px, 11, 2, 3, 3, CONTORNO)
    punto(px, 12, 3, REC_APAGADO)
    # Cabeza del tripié y patas
    rect(px, 6, 14, 4, 2, ACERO_OSC)
    rect(px, 7, 16, 2, 9, ACERO)
    for i in range(7):
        punto(px, 6 - i // 2, 24 + i, ACERO_OSC)
        punto(px, 9 + i // 2, 24 + i, ACERO_OSC)
        punto(px, 7, 24 + i, ACERO)
    rect(px, 2, 31, 12, 1, SOMBRA)
    return px


def aro(px, encendido):
    cx, cy, r_ext, r_int = 7.5, 7.5, 7.2, 4.2
    for y in range(16):
        for x in range(16):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
            if r_int <= d <= r_ext:
                if encendido:
                    px[y][x] = AROLUZ if d < r_ext - 1.2 else AROLUZ_TIBIA
                else:
                    px[y][x] = ARO_APAGADO if d < r_ext - 1.2 else ARO_APAGADO_OSC
            elif r_ext < d <= r_ext + 0.9:
                px[y][x] = CONTORNO
            elif r_int - 0.9 <= d < r_int:
                px[y][x] = CONTORNO
            elif d < r_int - 0.9 and encendido:
                px[y][x] = AROLUZ_HALO


def luz(encendido):
    px = lienzo(16, 32)
    aro(px, encendido)
    # Pedestal y base
    rect(px, 7, 16, 2, 13, ACERO)
    rect(px, 7, 16, 1, 13, ACERO_LUZ)
    rect(px, 3, 29, 10, 2, CONTORNO)
    rect(px, 4, 29, 8, 1, ACERO_OSC)
    rect(px, 2, 31, 12, 1, SOMBRA)
    return px


def micro():
    px = lienzo(16, 32)
    # Cápsula con rejilla
    rect(px, 5, 1, 6, 9, CONTORNO)
    rect(px, 6, 2, 4, 7, ACERO)
    for y in range(3, 9, 2):
        rect(px, 6, y, 4, 1, ACERO_OSC)
    punto(px, 6, 2, ACERO_LUZ)
    # Anillo de luz bajo la cápsula (la página lo prende en y=10, x=5..10)
    rect(px, 5, 10, 6, 1, REC_APAGADO)
    # Soporte y pedestal
    rect(px, 7, 11, 2, 17, ACERO)
    rect(px, 7, 11, 1, 17, ACERO_LUZ)
    # Plaquita de dígitos colgada del pedestal (zona x=4..11, y=18..22)
    rect(px, 2, 16, 12, 9, CONTORNO)
    rect(px, 3, 17, 10, 7, LCD)
    # Base de tres patas
    rect(px, 3, 28, 10, 1, ACERO_OSC)
    punto(px, 2, 29, ACERO_OSC)
    punto(px, 13, 29, ACERO_OSC)
    rect(px, 7, 28, 2, 2, ACERO)
    rect(px, 2, 31, 12, 1, SOMBRA)
    return px


PIEZAS = [
    # id, nombre, píxeles, ancho y alto en casillas, fila de fondo
    ('ESTUDIO_ROTULO', 'Rótulo del estudio', rotulo(), 2, 2, 1),
    ('ESTUDIO_EDICION', 'Pantalla de edición', edicion(), 2, 2, 1),
    ('ESTUDIO_CAMARA', 'Cámara en tripié', camara(), 1, 2, 1),
    ('ESTUDIO_LUZ', 'Aro de luz', luz(True), 1, 2, 1),
    ('ESTUDIO_LUZ_APAGADA', 'Aro de luz apagado', luz(False), 1, 2, 1),
    ('ESTUDIO_MICRO', 'Micrófono de pedestal', micro(), 1, 2, 1),
]


def guardar(ident, nombre, px, fw, fh, fondo):
    alto, ancho = len(px), len(px[0])
    img = Image.new('RGBA', (ancho, alto))
    img.putdata([c for fila in px for c in fila])
    carpeta = MUEBLES / ident
    carpeta.mkdir(parents=True, exist_ok=True)
    img.save(carpeta / f'{ident}.png')
    manifest = {
        'id': ident,
        'name': nombre,
        'category': 'electronics',
        'canPlaceOnWalls': False,
        'canPlaceOnSurfaces': False,
        'backgroundTiles': fondo,
        'type': 'asset',
        'width': ancho,
        'height': alto,
        'footprintW': fw,
        'footprintH': fh,
    }
    (carpeta / 'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', 'utf8')
    return img


def main():
    imgs = [guardar(*p) for p in PIEZAS]
    if len(sys.argv) > 1:
        ancho = sum(i.width for i in imgs) + 4 * (len(imgs) + 1)
        muestra = Image.new('RGBA', (ancho, 40), rgb('#3a3f4c'))
        x = 4
        for i in imgs:
            muestra.alpha_composite(i, (x, 4))
            x += i.width + 4
        muestra.resize((ancho * 6, 40 * 6), Image.NEAREST).save(sys.argv[1])


if __name__ == '__main__':
    main()
