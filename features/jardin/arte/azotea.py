# Arma las piezas del ambiente de azotea («Humo y Estrellas», dirección A), dibujadas por código.
# Uso: python features/jardin/arte/azotea.py
#   AZOTEA_TINACO     tinaco negro sobre su base de fierro (2x2, fila de arriba de fondo); se asoma sobre el pretil.
#   AZOTEA_GUIRNALDA  guirnalda de foquitos entre dos postes (5x1, se camina por debajo). De noche la prende la luz
#                     de la oficina (webview-ui/src/office/effects/lighting.ts).
#   AZOTEA_SILLA      silla plegable de terraza, de frente, de espaldas y de lado (1x1, categoría sillas: es asiento).
#   AZOTEA_MESITA     mesita redonda con un farolito (1x1).
# El cielo con estrellas, la luna, la estrella fugaz, los edificios y la antena se dibujan en la página
# (features/jardin/webview/cielo.ts), no aquí.
# Escribe features/jardin/assets/furniture/<ID>/ (PNG + manifest.json) y vista_x6.png con todo junto.
import json
import math
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).resolve().parent
MUEBLES = AQUI.parent / 'assets' / 'furniture'


def rgb(h, a=255):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


T = (0, 0, 0, 0)
CONTORNO = rgb('#0b0c10')
TINACO = rgb('#22242b')
TINACO_LUZ = rgb('#3b3e48')
TINACO_BRILLO = rgb('#5a5e6b')
TINACO_SOMBRA = rgb('#14151a')
FIERRO = rgb('#6d717b')
FIERRO_OSCURO = rgb('#43464e')
POSTE = rgb('#4a3a2c')
POSTE_LUZ = rgb('#6b5440')
CABLE = rgb('#1d1a17')
FOCO = rgb('#fff1c2')
FOCO_MEDIO = rgb('#f7c768')
FOCO_BASE = rgb('#8c6a3a')
NARANJA = rgb('#d9692f')
NARANJA_OSCURO = rgb('#9c4420')
MADERA = rgb('#c08a52')
MADERA_OSCURA = rgb('#8a5a32')
MESA = rgb('#2f3a3f')
MESA_LUZ = rgb('#4c5c63')
FAROL = rgb('#2b2b2b')
VELA = rgb('#ffd27a')
VELA_CENTRO = rgb('#fff6d8')


def rect(px, x0, y0, w, h, c):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            px[x, y] = c


def tinaco():
    im = Image.new('RGBA', (32, 72), T)
    px = im.load()
    # Base de fierro: cuatro patas, travesaños y zapatas
    for x in (4, 9, 22, 27):
        rect(px, x, 44, 2, 26, FIERRO)
        px[x + 1, 44] = FIERRO_OSCURO
    rect(px, 3, 44, 26, 2, FIERRO)
    rect(px, 3, 46, 26, 1, FIERRO_OSCURO)
    rect(px, 4, 57, 25, 1, FIERRO_OSCURO)
    for i in range(10):  # cruz entre las patas de enfrente
        px[10 + i, 47 + i] = FIERRO_OSCURO
        px[21 - i, 47 + i] = FIERRO_OSCURO
    for x in (3, 8, 21, 26):
        rect(px, x, 69, 4, 2, FIERRO_OSCURO)
    # Cuerpo del tinaco: cilindro con costillas
    for y in range(8, 44):
        for x in range(3, 29):
            t = (x - 3) / 25
            c = TINACO
            if t < 0.12:
                c = TINACO_SOMBRA
            elif 0.22 < t < 0.36:
                c = TINACO_LUZ
            elif t > 0.86:
                c = TINACO_SOMBRA
            px[x, y] = c
        if y in (16, 25, 34):
            for x in range(3, 29):
                px[x, y] = TINACO_SOMBRA
            for x in range(9, 13):
                px[x, y + 1] = TINACO_BRILLO
    for y in range(8, 44):
        px[2, y] = CONTORNO
        px[29, y] = CONTORNO
    rect(px, 2, 43, 28, 1, CONTORNO)
    # Domo de arriba y la tapa
    for y in range(0, 9):
        half = int(round(13 * math.sqrt(max(0.0, 1 - ((8 - y) / 9) ** 2))))
        for x in range(16 - half, 16 + half):
            t = (x - (16 - half)) / max(1, 2 * half)
            px[x, y + 1] = TINACO_LUZ if 0.2 < t < 0.4 else TINACO
        if half:
            px[16 - half - 1, y + 1] = CONTORNO
            px[16 + half, y + 1] = CONTORNO
    rect(px, 11, 0, 10, 3, TINACO_BRILLO)
    rect(px, 11, 3, 10, 1, CONTORNO)
    rect(px, 12, 0, 8, 1, rgb('#7a7f8c'))
    # El flotador asomado (un tubito al lado)
    rect(px, 27, 20, 3, 2, FIERRO_OSCURO)
    rect(px, 30, 20, 1, 24, FIERRO_OSCURO)
    return im


def guirnalda():
    w, h = 80, 40
    im = Image.new('RGBA', (w, h), T)
    px = im.load()
    for x0 in (1, w - 3):  # postes
        rect(px, x0, 3, 2, h - 3, POSTE)
        rect(px, x0, 3, 1, h - 3, POSTE_LUZ)
        rect(px, x0 - 1, h - 2, 4, 2, CABLE)
        rect(px, x0, 2, 2, 1, CABLE)
    # Cable con su panza
    pts = []
    for x in range(2, w - 2):
        t = (x - 2) / (w - 5)
        y = int(round(4 + 13 * math.sin(math.pi * t)))
        px[x, y] = CABLE
        pts.append((x, y))
    # Foquitos cada 6 px, colgando dos pixeles
    for i, (x, y) in enumerate(pts):
        if (x - 4) % 6 or x < 4 or x > w - 6:
            continue
        px[x, y + 1] = FOCO_BASE
        px[x, y + 2] = FOCO_MEDIO
        px[x + 1, y + 2] = FOCO_MEDIO
        px[x, y + 3] = FOCO
        px[x + 1, y + 3] = FOCO_MEDIO
        px[x, y + 4] = FOCO_MEDIO
    return im


def silla(vista):
    im = Image.new('RGBA', (16, 16), T)
    px = im.load()
    if vista == 'front':  # de frente: respaldo atrás, asiento de tablitas, patas
        rect(px, 4, 1, 8, 1, NARANJA_OSCURO)
        for y in (2, 4, 6):
            rect(px, 4, y, 8, 1, MADERA)
            rect(px, 4, y + 1, 8, 1, MADERA_OSCURA)
        rect(px, 3, 1, 1, 14, NARANJA)
        rect(px, 12, 1, 1, 14, NARANJA)
        for y in (8, 10):
            rect(px, 3, y, 10, 1, MADERA)
            rect(px, 3, y + 1, 10, 1, MADERA_OSCURA)
        rect(px, 2, 8, 1, 7, NARANJA_OSCURO)
        rect(px, 13, 8, 1, 7, NARANJA_OSCURO)
        rect(px, 3, 12, 10, 1, NARANJA_OSCURO)
    elif vista == 'back':  # de espaldas: el respaldo tapa a quien se sienta
        rect(px, 3, 4, 1, 11, NARANJA)
        rect(px, 12, 4, 1, 11, NARANJA)
        for y in (4, 6, 8):
            rect(px, 4, y, 8, 1, MADERA_OSCURA)
            rect(px, 4, y + 1, 8, 1, MADERA)
        rect(px, 3, 3, 10, 1, NARANJA_OSCURO)
        rect(px, 3, 10, 10, 1, NARANJA_OSCURO)
        rect(px, 4, 12, 8, 1, NARANJA_OSCURO)
        rect(px, 2, 11, 1, 4, NARANJA_OSCURO)
        rect(px, 13, 11, 1, 4, NARANJA_OSCURO)
    else:  # de lado, mirando a la derecha: respaldo a la izquierda, patas en tijera
        rect(px, 3, 1, 2, 9, NARANJA)
        for y in (2, 4, 6):
            px[5, y] = MADERA
        rect(px, 4, 8, 9, 2, MADERA)
        rect(px, 4, 10, 9, 1, MADERA_OSCURA)
        for i in range(5):
            px[5 + i, 11 + i] = NARANJA
            px[12 - i, 11 + i] = NARANJA_OSCURO
    return im


def mesita():
    im = Image.new('RGBA', (16, 16), T)
    px = im.load()
    rect(px, 3, 8, 10, 2, MESA_LUZ)
    rect(px, 2, 9, 12, 1, MESA)
    rect(px, 3, 10, 10, 1, MESA)
    rect(px, 7, 11, 2, 4, MESA)
    rect(px, 5, 15, 6, 1, MESA)
    # Farolito con su vela
    rect(px, 6, 1, 4, 1, FAROL)
    px[7, 0] = FAROL
    px[8, 0] = FAROL
    rect(px, 5, 2, 6, 6, FAROL)
    rect(px, 6, 3, 4, 4, VELA)
    px[7, 4] = VELA_CENTRO
    px[8, 4] = VELA_CENTRO
    px[7, 5] = VELA_CENTRO
    return im


def escribir(carpeta, archivos, manifest):
    d = MUEBLES / carpeta
    d.mkdir(parents=True, exist_ok=True)
    for nombre, im in archivos:
        im.save(d / f'{nombre}.png')
    # En bytes: igual en Windows y en Mac, y también con el Python 3.9 de la Mac
    (d / 'manifest.json').write_bytes((json.dumps(manifest, indent=2, ensure_ascii=False) + '\n').encode('utf-8'))
    print('listo', carpeta)


def asset(id_, name, category, im, fw, fh, bg):
    return {
        'id': id_,
        'name': name,
        'category': category,
        'canPlaceOnWalls': False,
        'canPlaceOnSurfaces': False,
        'backgroundTiles': bg,
        'type': 'asset',
        'width': im.width,
        'height': im.height,
        'footprintW': fw,
        'footprintH': fh,
    }


if __name__ == '__main__':
    t, g, m = tinaco(), guirnalda(), mesita()
    sillas = {v: silla(v) for v in ('front', 'back', 'side')}
    escribir('AZOTEA_TINACO', [('AZOTEA_TINACO', t)], asset('AZOTEA_TINACO', 'Tinaco', 'misc', t, 2, 2, 1))
    escribir('AZOTEA_GUIRNALDA', [('AZOTEA_GUIRNALDA', g)],
             asset('AZOTEA_GUIRNALDA', 'Guirnalda de foquitos', 'decor', g, 5, 1, 1))
    escribir('AZOTEA_MESITA', [('AZOTEA_MESITA', m)], asset('AZOTEA_MESITA', 'Mesita con farolito', 'decor', m, 1, 1, 0))
    miembros = []
    for v, im in sillas.items():
        miembro = {
            'type': 'asset',
            'id': f'AZOTEA_SILLA_{v.upper()}',
            'file': f'AZOTEA_SILLA_{v.upper()}.png',
            'width': 16,
            'height': 16,
            'footprintW': 1,
            'footprintH': 1,
            'orientation': v,
        }
        if v == 'side':
            miembro['mirrorSide'] = True
        miembros.append(miembro)
    escribir('AZOTEA_SILLA', [(f'AZOTEA_SILLA_{v.upper()}', im) for v, im in sillas.items()], {
        'id': 'AZOTEA_SILLA',
        'name': 'Silla plegable de terraza',
        'category': 'chairs',
        'type': 'group',
        'groupType': 'rotation',
        'rotationScheme': '3-way-mirror',
        'canPlaceOnWalls': False,
        'canPlaceOnSurfaces': False,
        'backgroundTiles': 0,
        'members': miembros,
    })
    # Vista x6 sobre losetas
    vista = Image.new('RGBA', (200, 76), rgb('#7d6a55'))
    x = 2
    for im in (t, g, sillas['front'], sillas['back'], sillas['side'], m):
        vista.alpha_composite(im, (x, 74 - im.height))
        x += im.width + 4
    vista.resize((vista.width * 6, vista.height * 6), Image.NEAREST).save(AQUI / 'vista_azotea_x6.png')
    print('vista', AQUI / 'vista_azotea_x6.png')
