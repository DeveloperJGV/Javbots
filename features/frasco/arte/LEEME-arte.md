# Arte de la sala del frasco

## Cómo correrlo
```bash
python features/frasco/arte/armar.py [muestra.png]   # necesita Pillow
node features/frasco/arte/plano.cjs                   # arma features/frasco/planos/frasco.json
```
`armar.py` escribe `features/frasco/assets/furniture/<ID>/<ID>.png` + `manifest.json` y una hoja `muestra_x6.png`
(o la ruta que le pases). Todo en píxeles del sprite (1 tile = 16 px), luz arriba-izquierda.

## Muebles
| ID | Sprite | Footprint | Notas |
| --- | --- | --- | --- |
| `FRASCO_JAR_LLENO/MEDIO/VACIO/BRILLA` | 16x32 | 1x1 | `canPlaceOnSurfaces`, `backgroundTiles` 1. Base del frasco en y=29; sobresale hacia arriba. BRILLA = lleno + halo dorado tramado y chispas. |
| `FRASCO_CORCHO` | 32x32 | 2x2 | pared |
| `FRASCO_CUENTA` | 32x32 | 2x2 | pared, calendario digital |
| `FRASCO_SOFA` | 32x32 | 2x2 | `backgroundTiles` 1, categoría `misc` |
| `FRASCO_LAMPARA` | 16x32 | 1x2 | `backgroundTiles` 1 |
| `FRASCO_MESITA` | 32x32 | 2x2 | categoría `desks`; vela a la derecha (llama en x=24, y=5..7), el frasco va a la izquierda |

## Corcho: 4 huecos de polaroid (x, y, w, h) en píxeles del sprite
Cada hueco es el cuadro blanco completo (borde 1 px). Orden: arriba-izq, arriba-der, abajo-izq, abajo-der.
```
(4, 5, 10, 11)   (18, 5, 10, 11)
(4, 18, 10, 11)  (18, 18, 10, 11)
```
- Foto dentro de cada polaroid: `(1, 1, 8, 7)` relativo a su esquina (x+1, y+1, 8x7). Quedan 3 px de marco abajo.
- Chincheta: cuadro de 2x2 en `(x + 4, y - 2)`, justo arriba del polaroid.
- Sombra sobre el corcho: el mismo rectángulo corrido +1,+1 en negro al 22 %.
- El sprite ya trae polaroids de muestra con un corazón blanco semitransparente en `(x + 3, y + 2)` (5x5) que
  significa «sin foto». Para pintar uno, la página tapa el rectángulo completo (marco crema `#fffaf0`, borde `#d8cbb0`).
- Hilo dorado decorativo en `(14..17, 22)`.

## Cuenta: caja de dígitos (pantalla oscura `#1a0a12`)
- Caja: `x=5, y=8, w=22, h=16` (la página la limpia con `#1a0a12` antes de escribir).
- Renglón 1 (próxima cita): `y=8`. Renglón 2 (próxima fecha importante): `y=17`.
- Dígito: `4 x 7` px, separación `1` px, hasta 3 dígitos, **alineados a la derecha** de la zona `x=12, w=15`
  (el último dígito termina en x=26). Fuente de 4x7 por filas de bits en `FUENTE` de `armar.py`.
- Iconos a la izquierda de cada renglón, `x=6..10`: corazón rosa en el 1, chispa dorada en el 2 (no se tocan).
- Colores: renglón 1 `#ffcf6b`, renglón 2 `#f4a6b8`. Para `--`: dos rayas de 4x1 en y+3 de cada renglón.
- Corazón de cabecera en `(13, 5)`, 5x5, `#ff6f8e`.
- La pantalla completa mide `x=3..28, y=3..28`.
