# Muebles nuevos de la farmacia, dibujados por código (16 px por cuadro, contorno oscuro, planos, pocos colores).
# Uso: py dibujar.py <carpeta_assets>  -> <carpeta>/assets/furniture/<ID>/{ID.png,manifest.json} + hoja ampliada
import sys, os, json
from PIL import Image
OUT = sys.argv[1]
O = (22, 26, 44, 255)        # contorno
W1 = (240, 244, 250, 255)    # blanco
W2 = (206, 214, 228, 255)    # blanco sombra
W3 = (160, 172, 194, 255)    # gris azulado
B1 = (46, 110, 214, 255)     # azul hospital
B2 = (30, 76, 160, 255)      # azul oscuro
B3 = (120, 176, 240, 255)    # azul claro
B4 = (190, 222, 252, 255)    # celeste
R1 = (226, 64, 74, 255); R2 = (150, 30, 44, 255)
A1 = (246, 186, 62, 255); A2 = (176, 116, 30, 255)   # ámbar (frasco)
G1 = (70, 190, 120, 255); G2 = (34, 120, 72, 255)
P1 = (240, 140, 190, 255)
GL = (150, 220, 250, 140)    # vidrio
LCD = (14, 30, 40, 255); LED = (90, 230, 255, 255)
T = (0, 0, 0, 0)

def canvas(w, h): return Image.new('RGBA', (w, h), T)
def rect(im, x, y, w, h, c):
    for i in range(x, x + w):
        for j in range(y, y + h):
            if 0 <= i < im.width and 0 <= j < im.height: im.putpixel((i, j), c)
def box(im, x, y, w, h, fill, edge=O):
    rect(im, x, y, w, h, edge); rect(im, x + 1, y + 1, w - 2, h - 2, fill)
def px(im, x, y, c): im.putpixel((x, y), c)

DIGITS = {'0': ['111','101','101','101','111'], '1': ['010','110','010','010','111'], '2': ['111','001','111','100','111'],
          '3': ['111','001','111','001','111'], '4': ['101','101','111','001','001'], '5': ['111','100','111','001','111'],
          '6': ['111','100','111','101','111'], '7': ['111','001','001','001','001'], '8': ['111','101','111','101','111'],
          '9': ['111','101','111','001','111'], ':': ['0','1','0','1','0'], '.': ['0','0','0','0','1'], 'k': ['100','101','110','101','101'],
          'g': ['111','101','111','001','111']}
def text(im, x, y, s, c):
    for ch in s:
        g = DIGITS[ch]
        for j, row in enumerate(g):
            for i, b in enumerate(row):
                if b == '1': px(im, x + i, y + j, c)
        x += len(g[0]) + 1

def bottle(im, x, y, body, cap, h=5, w=3):
    rect(im, x, y + 1, w, h, body); rect(im, x, y, w, 1, cap); px(im, x, y + 2, W1 if body != W1 else W3)
def pillbox(im, x, y, c, w=4, h=3):
    rect(im, x, y, w, h, W1); rect(im, x, y + 1, w, 1, c)

# ---------- anaquel (32x32), tres estados de existencias ----------
def big_bottle(im, x, y, body, cap):   # 4x7
    rect(im, x, y + 2, 4, 5, O); rect(im, x + 1, y, 2, 2, O)
    rect(im, x + 1, y + 1, 2, 1, cap); rect(im, x + 1, y + 3, 2, 3, body)
    rect(im, x + 1, y + 4, 2, 1, W1); px(im, x + 1, y + 3, (255, 255, 255, 200))
def caja(im, x, y, c):                 # 5x5
    box(im, x, y, 5, 5, W1); rect(im, x + 1, y + 2, 3, 1, c)
def anaquel(nivel):
    im = canvas(32, 32)
    box(im, 0, 0, 32, 32, B2)
    rect(im, 2, 2, 28, 28, W2); rect(im, 2, 2, 28, 1, W3)
    for sy in (10, 19, 28):
        rect(im, 2, sy, 28, 2, W1); rect(im, 2, sy + 2, 28 if sy < 28 else 0, 1, W3)
    filas = [
        [('b', B1, W1), ('b', A1, W1), ('c', B1), ('b', G1, W1), ('c', R1), ('b', P1, W1)],
        [('c', G1), ('b', B3, B2), ('b', R1, W1), ('c', A1), ('b', B1, W1), ('b', W1, R1)],
        [('b', A1, W1), ('c', B1), ('b', G1, W1), ('b', B1, W1), ('c', P1), ('b', R1, W1)],
    ]
    lim = {'lleno': 99, 'medio': 3, 'vacio': 1}[nivel]
    for k, (base, fila) in enumerate(zip((10, 19, 28), filas)):
        x = 3; n = 0
        tope = lim if nivel != 'vacio' else (1 if k == 1 else 0)
        for it in fila:
            if n >= tope or x > 25: break
            if it[0] == 'b': big_bottle(im, x, base - 7, it[1], it[2]); x += 5
            else: caja(im, x, base - 5, it[1]); x += 5
            n += 1
    return im

# ---------- vitrina de vidrio (32x48) ----------
def vitrina():
    im = canvas(32, 48)
    box(im, 0, 0, 32, 48, B2)
    rect(im, 2, 2, 28, 34, (176, 214, 240, 255))
    for sy in (12, 23, 34): rect(im, 2, sy, 28, 2, W1)
    items = [(B1, W1), (W1, R1), (A1, W1), (G1, W1), (P1, W1)]
    for k, base in enumerate((12, 23, 34)):
        for j in range(5):
            if (k, j) in ((1, 3), (2, 1)): continue
            b, c = items[(j + k * 2) % 5]; big_bottle(im, 4 + j * 5, base - 7, b, c)
    rect(im, 3, 3, 1, 30, (230, 246, 255, 255)); rect(im, 16, 2, 1, 34, B2)
    box(im, 0, 36, 32, 12, W1); rect(im, 2, 41, 28, 1, W3); px(im, 15, 39, W3); px(im, 16, 39, W3); px(im, 15, 44, W3); px(im, 16, 44, W3)
    return im

# ---------- lista de compras en tablilla (pared, 16x32) ----------
def lista():
    im = canvas(16, 32)
    box(im, 1, 6, 14, 24, (196, 150, 96, 255)); rect(im, 5, 4, 6, 4, W3); rect(im, 5, 4, 6, 1, O)
    box(im, 3, 9, 10, 19, W1)
    for k, y in enumerate((12, 15, 18, 21, 24)):
        c = R1 if k < 3 else W3
        rect(im, 4, y, 2, 2, c); rect(im, 7, y, 5, 1, W3)
    return im

# ---------- cruz grande iluminada (pared, 32x32) ----------
def cruz_grande(on):
    im = canvas(32, 32)
    c, d = (G1, G2) if on else ((90, 120, 104, 255), (50, 70, 60, 255))
    box(im, 1, 1, 30, 30, W1 if on else W2)
    rect(im, 12, 5, 8, 22, O); rect(im, 5, 12, 22, 8, O)
    rect(im, 13, 6, 6, 20, c); rect(im, 6, 13, 20, 6, c)
    rect(im, 13, 6, 6, 1, (170, 240, 200, 255) if on else c); rect(im, 17, 7, 2, 19, d); rect(im, 7, 17, 19, 2, d)
    return im

# ---------- mostrador (48x32) ----------
def mostrador():
    im = canvas(48, 32)
    box(im, 0, 10, 48, 22, W1)
    rect(im, 1, 11, 46, 3, W2)                 # cubierta
    rect(im, 0, 14, 48, 1, O)
    rect(im, 1, 18, 46, 4, B1); rect(im, 1, 22, 46, 1, B2)   # franja azul
    rect(im, 1, 29, 46, 2, W3)
    # cruz blanca al centro de la franja
    rect(im, 22, 17, 4, 6, W1); rect(im, 21, 18, 6, 4, W1); rect(im, 22, 18, 4, 4, W1)
    rect(im, 23, 17, 2, 6, R1); rect(im, 21, 19, 6, 2, R1)
    # caja registradora / pantalla
    box(im, 4, 2, 14, 10, W2); box(im, 6, 4, 10, 5, LCD); rect(im, 10, 5, 2, 3, LED); rect(im, 9, 6, 4, 1, LED)
    rect(im, 5, 9, 12, 1, W3)
    # timbre
    rect(im, 20, 8, 5, 2, A1); rect(im, 21, 7, 3, 1, A1); px(im, 22, 6, A2); rect(im, 19, 10, 7, 1, A2)
    # bolsita de papel
    box(im, 26, 3, 7, 9, (226, 196, 150, 255)); rect(im, 27, 4, 5, 1, (196, 160, 110, 255))
    return im

# ---------- cruz de farmacia (pared, 16x16, encendida/apagada) ----------
def cruz(on):
    im = canvas(16, 16)
    c, d = (G1, G2) if on else ((90, 120, 104, 255), (50, 70, 60, 255))
    for (x, y, w, h) in ((5, 1, 6, 14), (1, 5, 14, 6)): rect(im, x, y, w, h, O)
    rect(im, 6, 2, 4, 12, c); rect(im, 2, 6, 12, 4, c)
    rect(im, 6, 2, 4, 1, W1 if on else c); rect(im, 2, 6, 1, 4, W1 if on else c)
    rect(im, 9, 3, 1, 11, d); rect(im, 3, 9, 11, 1, d)
    return im

# ---------- botiquín de pared (32x32) ----------
def botiquin():
    im = canvas(32, 32)
    box(im, 2, 4, 28, 24, W1)
    rect(im, 3, 5, 26, 2, W2); rect(im, 15, 7, 2, 20, W3)   # puertas
    rect(im, 3, 26, 26, 1, W3)
    rect(im, 7, 11, 4, 10, R1); rect(im, 4, 14, 10, 4, R1)   # cruz roja en la izquierda
    rect(im, 21, 11, 4, 10, R1); rect(im, 18, 14, 10, 4, R1)
    px(im, 14, 16, W3); px(im, 17, 16, W3)                   # jaladeras
    return im

# ---------- báscula (16x32) con pantalla digital ----------
def bascula():
    im = canvas(16, 32)
    rect(im, 7, 6, 2, 20, O); rect(im, 7, 7, 1, 18, W3)
    box(im, 2, 1, 12, 8, W1); box(im, 3, 3, 10, 5, LCD); text(im, 4, 3, '72', LED)
    box(im, 1, 25, 14, 6, W2); rect(im, 2, 26, 12, 1, W1); rect(im, 2, 29, 12, 1, W3)
    return im

# ---------- refrigerador de medicamentos (32x32) ----------
def refri():
    im = canvas(32, 32)
    box(im, 3, 0, 26, 31, W1)
    box(im, 5, 3, 22, 20, (36, 60, 92, 255))
    rect(im, 6, 4, 20, 18, (120, 180, 230, 255))
    for sy in (9, 15, 21): rect(im, 6, sy, 20, 1, W2)
    for x, c in ((7, B1), (11, W1), (15, R1), (19, A1), (23, G1)): rect(im, x, 6, 2, 3, c)
    for x, c in ((8, W1), (12, B1), (18, P1), (22, W1)): rect(im, x, 12, 3, 3, c)
    for x, c in ((7, A1), (13, B1), (20, W1)): rect(im, x, 18, 4, 3, c)
    rect(im, 6, 4, 2, 18, (200, 230, 250, 255))
    box(im, 9, 24, 14, 6, LCD); text(im, 10, 24, '4', LED); px(im, 14, 24, LED); px(im, 14, 25, LED)
    rect(im, 4, 30, 24, 1, W3)
    return im

# ---------- pastillero semanal de pared (32x16): hoy iluminado ----------
def pastillero():
    im = canvas(32, 16)
    box(im, 0, 3, 32, 11, W1)
    cols = [B1, B1, B1, A1, W2, W2, W2]   # pasados tomados (azul), hoy (ámbar), por venir
    for i, c in enumerate(cols):
        x = 2 + i * 4
        box(im, x, 6, 4, 6, c)
    rect(im, 1, 4, 30, 1, W2)
    return im

# ---------- frasco que parpadea (16x16, normal / alerta) ----------
def frasco(alerta):
    im = canvas(16, 16)
    box(im, 4, 4, 8, 11, A1 if not alerta else R1)
    rect(im, 5, 2, 6, 3, W1); rect(im, 4, 2, 8, 1, O); rect(im, 4, 2, 1, 3, O); rect(im, 11, 2, 1, 3, O)
    rect(im, 5, 7, 6, 4, W1); rect(im, 6, 8, 4, 1, B1 if not alerta else R2); rect(im, 6, 9, 3, 1, W3)
    rect(im, 5, 5, 1, 2, (255, 230, 160, 255) if not alerta else (255, 180, 180, 255))
    if alerta:
        px(im, 13, 3, R1); px(im, 14, 2, R1); px(im, 2, 3, R1); px(im, 1, 2, R1)
    return im

# ---------- lavabo (16x32) ----------
def lavabo():
    im = canvas(16, 32)
    box(im, 1, 14, 14, 5, W1); rect(im, 3, 15, 10, 2, B4)
    rect(im, 7, 10, 2, 4, W3); rect(im, 7, 10, 4, 1, W3); px(im, 7, 9, O); px(im, 8, 9, O)
    rect(im, 6, 19, 4, 11, W2); rect(im, 6, 19, 1, 11, O); rect(im, 9, 19, 1, 11, O)
    rect(im, 4, 30, 8, 1, O)
    box(im, 3, 1, 10, 7, B4); rect(im, 4, 2, 3, 1, W1)   # espejo
    return im

# ---------- camita de mascota con plato de medicina (32x16) ----------
def plato():
    im = canvas(16, 16)
    box(im, 2, 9, 12, 5, B1); rect(im, 3, 10, 10, 1, B3)
    rect(im, 5, 8, 2, 1, W1); rect(im, 9, 8, 2, 1, P1)       # pastillas
    return im

PIEZAS = {
    'FARMACIA_VITRINA': (vitrina(), 'Vitrina de medicamentos', 'storage', dict(footprintW=2, footprintH=3, backgroundTiles=1)),
    'FARMACIA_LISTA': (lista(), 'Lista de compras de farmacia', 'wall', dict(footprintW=1, footprintH=2, canPlaceOnWalls=True)),
    'FARMACIA_CRUZ_GRANDE_ON': (cruz_grande(True), 'Cruz grande (encendida)', 'wall', dict(footprintW=2, footprintH=2, canPlaceOnWalls=True)),
    'FARMACIA_CRUZ_GRANDE_OFF': (cruz_grande(False), 'Cruz grande (apagada)', 'wall', dict(footprintW=2, footprintH=2, canPlaceOnWalls=True)),
    'FARMACIA_ANAQUEL_LLENO': (anaquel('lleno'), 'Anaquel de farmacia (lleno)', 'storage', dict(footprintW=2, footprintH=2, backgroundTiles=1)),
    'FARMACIA_ANAQUEL_MEDIO': (anaquel('medio'), 'Anaquel de farmacia (a medias)', 'storage', dict(footprintW=2, footprintH=2, backgroundTiles=1)),
    'FARMACIA_ANAQUEL_VACIO': (anaquel('vacio'), 'Anaquel de farmacia (casi vacío)', 'storage', dict(footprintW=2, footprintH=2, backgroundTiles=1)),
    'FARMACIA_MOSTRADOR': (mostrador(), 'Mostrador de farmacia', 'desks', dict(footprintW=3, footprintH=2, backgroundTiles=1, isDesk=True)),
    'FARMACIA_CRUZ_ON': (cruz(True), 'Cruz de farmacia (encendida)', 'wall', dict(footprintW=1, footprintH=1, canPlaceOnWalls=True)),
    'FARMACIA_CRUZ_OFF': (cruz(False), 'Cruz de farmacia (apagada)', 'wall', dict(footprintW=1, footprintH=1, canPlaceOnWalls=True)),
    'FARMACIA_BOTIQUIN': (botiquin(), 'Botiquín de pared', 'wall', dict(footprintW=2, footprintH=2, canPlaceOnWalls=True)),
    'FARMACIA_BASCULA': (bascula(), 'Báscula', 'misc', dict(footprintW=1, footprintH=2, backgroundTiles=1)),
    'FARMACIA_REFRI': (refri(), 'Refrigerador de medicamentos', 'storage', dict(footprintW=2, footprintH=2, backgroundTiles=1)),
    'FARMACIA_PASTILLERO': (pastillero(), 'Pastillero de la semana', 'wall', dict(footprintW=2, footprintH=1, canPlaceOnWalls=True)),
    'FARMACIA_FRASCO': (frasco(False), 'Frasco', 'decor', dict(footprintW=1, footprintH=1, canPlaceOnSurfaces=True)),
    'FARMACIA_FRASCO_ALERTA': (frasco(True), 'Frasco por caducar', 'decor', dict(footprintW=1, footprintH=1, canPlaceOnSurfaces=True)),
    'FARMACIA_LAVABO': (lavabo(), 'Lavabo', 'misc', dict(footprintW=1, footprintH=2, backgroundTiles=1)),
    'FARMACIA_PLATO_MASCOTA': (plato(), 'Plato con medicina de mascota', 'decor', dict(footprintW=1, footprintH=1)),
}
base = os.path.join(OUT, 'assets', 'furniture')
hoja = []
for pid, (im, nombre, cat, extra) in PIEZAS.items():
    d = os.path.join(base, pid); os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, pid + '.png'))
    man = {'id': pid, 'name': nombre, 'category': cat, 'type': 'asset', 'canPlaceOnWalls': False, 'canPlaceOnSurfaces': False,
           'backgroundTiles': 0, 'width': im.width, 'height': im.height}
    man.update(extra)
    json.dump(man, open(os.path.join(d, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    hoja.append(im)
Wt = sum(i.width + 6 for i in hoja); Ht = max(i.height for i in hoja)
s = Image.new('RGBA', (Wt, Ht + 4), (30, 30, 46, 255)); x = 2
for i in hoja: s.alpha_composite(i, (x, Ht + 2 - i.height)); x += i.width + 6
s.resize((s.width * 5, s.height * 5), Image.NEAREST).save(os.path.join(OUT, 'hoja-muebles-x5.png'))
print('ok', len(PIEZAS))
