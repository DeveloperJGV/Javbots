# Arma las piezas de noche de la azotea, dibujadas por código.
# Uso: python features/jardin/arte/azotea_noche.py
#   AZOTEA_FOGATA   fogata de piedras con leña y brasas (2x2). La flama, las chispas y el humo los pinta la página
#                   (features/jardin/webview/ambiente/pintar.ts), por eso aquí va sin fuego.
#   AZOTEA_HAMACA   hamaca de rayas entre dos postes (4x3, se pasa por detrás).
#   AZOTEA_FAROL    farol de jardín (1x3, se pasa por detrás).
# Escribe features/jardin/assets/furniture/<ID>/ (PNG + manifest.json) y vista_azotea_noche_x6.png.
import math

from PIL import Image

from azotea import AQUI, CABLE, CONTORNO, FAROL, POSTE, POSTE_LUZ, T, VELA, VELA_CENTRO, asset, escribir, rect, rgb

PIEDRA = [rgb('#8d8a92'), rgb('#75727c'), rgb('#9c98a0'), rgb('#6a6772')]
PIEDRA_LUZ = rgb('#bab5bd')
PIEDRA_SOMBRA = rgb('#4a4753')
CENIZA = rgb('#2a2226')
CENIZA_LUZ = rgb('#43353a')
BRASA = rgb('#ff7a2e')
BRASA_OSCURA = rgb('#b53a1c')
TRONCO = rgb('#7a4a2a')
TRONCO_LUZ = rgb('#a06a3c')
TRONCO_SOMBRA = rgb('#4d2c1a')
CORTE = rgb('#d8a868')
# Las rayas de la hamaca, de orilla a orilla
RAYAS = [rgb(c) for c in ('#c8385a', '#f0a63c', '#f6e3b4', '#2f9c95', '#2c6f9e', '#f6e3b4', '#f0a63c', '#c8385a')]
FLECO = rgb('#f3e6c8')
CUERDA = rgb('#d9c197')


def oscuro(c, k):
    return tuple(int(v * k) for v in c[:3]) + (255,)


def fogata():
    im = Image.new('RGBA', (32, 32), T)
    px = im.load()
    cx, cy = 15.5, 21.5
    # La cama de ceniza
    for y in range(32):
        for x in range(32):
            d = math.hypot((x - cx) / 12, (y - cy) / 7)
            if d < 1:
                px[x, y] = CENIZA_LUZ if (x * 7 + y * 13) % 11 == 0 else CENIZA
    # Brasas regadas al centro
    for x, y in ((11, 20), (14, 19), (18, 20), (20, 22), (13, 23), (16, 24), (10, 22), (22, 20), (17, 22)):
        px[x, y] = BRASA
        px[x + 1, y] = BRASA_OSCURA

    def piedra(x, y, w, h, i):
        for dy in range(h):
            for dx in range(w):
                orilla = dx in (0, w - 1) and dy in (0, h - 1)
                if orilla:
                    continue
                c = PIEDRA[i % 4]
                if dy == 0 or (dy == 1 and dx == 1):
                    c = PIEDRA_LUZ
                elif dy == h - 1 or dx == w - 1:
                    c = PIEDRA_SOMBRA
                px[x + dx, y + dy] = c
        for dx in range(1, w - 1):
            if y + h < 32:
                px[x + dx, y + h] = CONTORNO

    # Las piedras de atrás, la leña y las de adelante
    for i, (x, y) in enumerate(((7, 13), (12, 12), (17, 12), (22, 14))):
        piedra(x, y, 5, 4, i)
    for i in range(16):  # dos troncos cruzados
        for k, (x, y) in enumerate(((8 + i, 24 - i // 3), (8 + i, 19 + i // 3))):
            px[x, y - 1] = TRONCO_LUZ
            px[x, y] = TRONCO if i % 5 else TRONCO_SOMBRA
            px[x, y + 1] = TRONCO_SOMBRA
    for x, y in ((8, 24), (23, 24), (8, 19), (23, 19)):
        rect(px, x, y - 1, 1, 2, CORTE)
    for i, (x, y) in enumerate(((2, 17), (2, 22), (25, 17), (25, 22), (6, 25), (11, 26), (16, 26), (21, 25))):
        piedra(x, y, 5, 4 if i < 4 else 5, i + 1)
    return im


def hamaca():
    w, h = 64, 40
    im = Image.new('RGBA', (w, h), T)
    px = im.load()
    for x0 in (2, w - 5):  # postes con su remate y su base
        rect(px, x0, 4, 3, h - 5, POSTE)
        rect(px, x0, 4, 1, h - 5, POSTE_LUZ)
        rect(px, x0 - 1, 2, 5, 2, POSTE_LUZ)
        rect(px, x0 - 1, 4, 5, 1, CABLE)
        rect(px, x0 - 2, h - 2, 7, 2, CABLE)
    izq, der = 13, w - 14
    panza = lambda x: 13 * math.sin(math.pi * (x - 4) / (w - 9))
    # Cuerdas en abanico, del poste a la orilla de la tela
    for lado, (a, b) in (('i', (5, izq)), ('d', (w - 6, der))):
        for n in (0, 4, 8):
            for i in range(9):
                t = i / 8
                x = round(a + (b - a) * t)
                y = round(9 + (panza(b) + 4 + n - 1) * t)
                px[x, min(h - 1, y)] = CUERDA
    # La tela: rayas a lo largo, con luz arriba y sombra en la panza
    for x in range(izq, der + 1):
        arriba = 11 + panza(x)
        grueso = 9 + 3 * math.sin(math.pi * (x - izq) / (der - izq))
        y0, y1 = round(arriba), round(arriba + grueso)
        for y in range(y0, y1):
            t = (y - y0) / (y1 - y0)
            c = RAYAS[min(7, int(t * 8))]
            px[x, y] = oscuro(c, 0.74) if t > 0.72 else oscuro(c, 0.9) if (x // 2 + y) % 5 == 0 else c
        px[x, y0 - 1] = CONTORNO
        px[x, y1] = CONTORNO
        if x % 3 == 0 and izq < x < der:  # fleco
            px[x, y1 + 1] = FLECO
            px[x, y1 + 2] = oscuro(FLECO, 0.75)
    # Un cojín en la cabecera
    rect(px, 18, 18, 8, 4, rgb('#f6e3b4'))
    rect(px, 18, 21, 8, 1, rgb('#c9ab78'))
    rect(px, 19, 17, 6, 1, rgb('#fff3d2'))
    return im


def farol():
    im = Image.new('RGBA', (16, 40), T)
    px = im.load()
    rect(px, 7, 14, 2, 23, FAROL)  # poste
    rect(px, 7, 14, 1, 23, rgb('#55565e'))
    rect(px, 6, 24, 4, 1, rgb('#55565e'))
    rect(px, 5, 36, 6, 2, FAROL)
    rect(px, 4, 38, 8, 2, CONTORNO)
    rect(px, 7, 0, 2, 1, FAROL)  # techito
    rect(px, 6, 1, 4, 1, rgb('#55565e'))
    rect(px, 4, 2, 8, 1, FAROL)
    rect(px, 3, 3, 10, 1, CONTORNO)
    rect(px, 4, 4, 8, 8, FAROL)  # la caja con sus vidrios
    rect(px, 5, 4, 6, 7, VELA)
    rect(px, 6, 6, 4, 4, VELA_CENTRO)
    rect(px, 7, 4, 1, 2, FAROL)
    rect(px, 4, 12, 8, 1, CONTORNO)
    rect(px, 6, 13, 4, 1, FAROL)
    return im


def al_pie(im):
    # A 48 px de alto (3 cuadros), con la pieza apoyada abajo
    out = Image.new('RGBA', (im.width, 48), T)
    out.alpha_composite(im, (0, 48 - im.height))
    return out


if __name__ == '__main__':
    f, ha, fa = fogata(), al_pie(hamaca()), al_pie(farol())
    escribir('AZOTEA_FOGATA', [('AZOTEA_FOGATA', f)], asset('AZOTEA_FOGATA', 'Fogata', 'decor', f, 2, 2, 0))
    escribir('AZOTEA_HAMACA', [('AZOTEA_HAMACA', ha)], asset('AZOTEA_HAMACA', 'Hamaca', 'decor', ha, 4, 3, 2))
    escribir('AZOTEA_FAROL', [('AZOTEA_FAROL', fa)], asset('AZOTEA_FAROL', 'Farol de jardín', 'decor', fa, 1, 3, 2))
    vista = Image.new('RGBA', (126, 54), rgb('#55703c'))
    x = 2
    for im in (f, ha, fa):
        vista.alpha_composite(im, (x, 52 - im.height))
        x += im.width + 4
    vista.resize((vista.width * 6, vista.height * 6), Image.NEAREST).save(AQUI / 'vista_azotea_noche_x6.png')
