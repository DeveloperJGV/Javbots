# Arma el tablero de conexiones (features/conexiones), dibujado por código.
# Uso: python features/conexiones/arte/armar.py
#   CONNECTIONS_RACK  rack de piso 1x2 con 12 focos de 2x2 (2 columnas x 6 filas); en cada fila un cable de color une
#                     dos conectores. Los focos van apagados: la página prende cada uno con el estado de su conexión.
#   CONNECTIONS_CONSOLE  consola de piso 2x2 del HQ: una pantalla con dos contadores (cuántas piezas en rojo y en
#                     amarillo) y dos botones, esta oficina y la otra. La página pinta los números y los botones.
# Las posiciones de los focos tienen que coincidir con RACK_LEDS, y las de la consola con CONSOLE_* en
# features/conexiones/webview/constants.ts.
import json
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).parent
MUEBLES = AQUI.parent / 'assets' / 'furniture'
VISTAS = AQUI / 'vistas'


def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


CONTORNO = rgb('#14161c')
MARCO = rgb('#3a3f4b')
MARCO_CLARO = rgb('#5a6172')
PANEL = rgb('#22252e')
RANURA = rgb('#0b0c10')
TORNILLO = rgb('#8a92a6')
ETIQUETA = rgb('#d8d2bc')
ETIQUETA_TEXTO = rgb('#6b6455')
FOCO_APAGADO = rgb('#2b2b2b')
CABLES = [rgb('#e8475f'), rgb('#4fb3ff'), rgb('#ffd04a'), rgb('#5fd38a'), rgb('#c47bff'), rgb('#ff8a3d')]
PATA = rgb('#1c1e24')
# Consola
PANTALLA = rgb('#0a141c')          # = CONSOLE_SCREEN
PANTALLA_BORDE = rgb('#1f6f82')
DIGITO_APAGADO = rgb('#25404c')    # = CONSOLE_DIGIT_DIM
MESA = rgb('#2c3340')
MESA_CLARA = rgb('#4a5568')
MESA_FRENTE = rgb('#232833')
BOTON_HUECO = rgb('#151820')
BOTON_APAGADO = rgb('#4a5361')     # = CONSOLE_UNSET
ROJO = rgb('#ef4444')
AMARILLO = rgb('#fbbf24')

# Focos: (x, y) del pixel de arriba a la izquierda de cada foco de 2x2, en orden (columna izquierda, luego derecha)
COLUMNAS = (3, 11)
FILA0, PASO = 8, 3
FOCOS = [(x, FILA0 + i * PASO) for x in COLUMNAS for i in range(6)]


def rect(px, x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px[x, y] = c


def rack():
    im = Image.new('RGBA', (16, 32), (0, 0, 0, 0))
    px = im.load()
    # Cuerpo
    rect(px, 1, 2, 14, 29, CONTORNO)
    rect(px, 2, 3, 13, 28, MARCO)
    rect(px, 2, 3, 13, 3, MARCO_CLARO)
    rect(px, 2, 3, 2, 28, MARCO_CLARO)
    # Etiqueta arriba
    rect(px, 3, 4, 12, 6, ETIQUETA)
    for x in (4, 5, 7, 8, 9, 11):
        px[x, 5] = ETIQUETA_TEXTO
    # Panel de conectores
    rect(px, 3, 7, 12, 25, PANEL)
    for x, y in FOCOS:
        rect(px, x, y, x + 1, y + 1, FOCO_APAGADO)
    # Un cable por fila: de un conector a otro, colgando un poco
    for i in range(6):
        y = FILA0 + i * PASO
        c = CABLES[i % len(CABLES)]
        px[6, y] = RANURA
        px[9, y] = RANURA
        for x, yy in ((6, y + 1), (7, y + 2), (8, y + 2), (9, y + 1)):
            px[x, yy] = c
    # Tornillos
    for x, y in ((3, 26), (12, 26), (3, 27), (12, 27)):
        px[x, y] = TORNILLO
    # Patas
    rect(px, 2, 29, 3, 30, PATA)
    rect(px, 12, 29, 13, 30, PATA)
    return im


# Contadores (arriba a la izquierda de cada uno) y botones [x0, y0, x1, y1]: iguales a CONSOLE_* en constants.ts
CONTADOR_ROJO = (5, 8)
CONTADOR_AMARILLO = (19, 8)
BOTON_AQUI = (5, 21, 12, 24)
BOTON_OTRA = (19, 21, 26, 24)
CERO = ['###', '#.#', '#.#', '#.#', '###']


def digito(px, x0, y0, filas, c):
    for dy, fila in enumerate(filas):
        for dx, ch in enumerate(fila):
            if ch == '#':
                px[x0 + dx, y0 + dy] = c


def consola():
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    px = im.load()
    # Pantalla, inclinada hacia quien la mira
    rect(px, 2, 2, 29, 16, CONTORNO)
    rect(px, 3, 3, 28, 15, PANTALLA_BORDE)
    rect(px, 4, 4, 27, 14, PANTALLA)
    # Encima de cada contador, su color (rojo a la izquierda, amarillo a la derecha)
    rect(px, 5, 5, 11, 5, ROJO)
    rect(px, 19, 5, 25, 5, AMARILLO)
    # Separador
    rect(px, 15, 6, 16, 13, PANTALLA_BORDE)
    for x, y in (CONTADOR_ROJO, CONTADOR_AMARILLO):
        digito(px, x, y, CERO, DIGITO_APAGADO)
        digito(px, x + 4, y, CERO, DIGITO_APAGADO)
    # Cuello y mesa
    rect(px, 13, 16, 18, 17, CONTORNO)
    rect(px, 1, 18, 30, 27, CONTORNO)
    rect(px, 2, 19, 29, 26, MESA)
    rect(px, 2, 19, 29, 19, MESA_CLARA)
    # Botones: un hueco y el botón (la página lo pinta del color de cada oficina)
    for x0, y0, x1, y1 in (BOTON_AQUI, BOTON_OTRA):
        rect(px, x0 - 1, y0 - 1, x1 + 1, y1 + 1, BOTON_HUECO)
        rect(px, x0, y0, x1, y1, BOTON_APAGADO)
    # Frente y patas
    rect(px, 2, 27, 29, 28, MESA_FRENTE)
    rect(px, 3, 29, 5, 31, PATA)
    rect(px, 26, 29, 28, 31, PATA)
    return im


def guardar(nombre, im, manifest):
    d = MUEBLES / nombre
    d.mkdir(parents=True, exist_ok=True)
    im.save(d / f'{nombre}.png')
    (d / 'manifest.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    VISTAS.mkdir(parents=True, exist_ok=True)
    im.resize((im.width * 10, im.height * 10), Image.NEAREST).save(VISTAS / f'{nombre}.png')


guardar('CONNECTIONS_RACK', rack(), {
    'id': 'CONNECTIONS_RACK',
    'type': 'asset',
    'canPlaceOnWalls': False,
    'canPlaceOnSurfaces': False,
    'backgroundTiles': 1,
    'width': 16,
    'height': 32,
    'footprintW': 1,
    'footprintH': 2,
    'name': 'Tablero de conexiones',
    'category': 'electronics',
})
guardar('CONNECTIONS_CONSOLE', consola(), {
    'id': 'CONNECTIONS_CONSOLE',
    'type': 'asset',
    'canPlaceOnWalls': False,
    'canPlaceOnSurfaces': False,
    'backgroundTiles': 1,
    'width': 32,
    'height': 32,
    'footprintW': 2,
    'footprintH': 2,
    'name': 'Consola de conexiones',
    'category': 'electronics',
})
print('focos', FOCOS)
