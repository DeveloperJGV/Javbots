"""Redraws «½» in the office's pixel font: a small 1, a slash and a small 2 that read apart at 1x.

The font's own glyph packed them into 5x7 pixels and looked like «%». Run from the repo root:
python features/farmacia/arte/glifo_medio.py
"""

from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FONT = Path(__file__).resolve().parents[3] / "webview-ui/public/fonts/FSPixelSansUnicode-Regular.ttf"
PX = 128  # font units per pixel
BAJA = 1  # pixels under the baseline

DIBUJO = (
    ".X....X",
    "XX...X.",
    ".X..X..",
    "...X...",
    "..X.XX.",
    ".X....X",
    "X....X.",
    "....XXX",
)


def main(path=FONT):
    font = TTFont(path, recalcTimestamp=False)
    name = font.getBestCmap()[0x00BD]
    pen = TTGlyphPen(None)
    for row, line in enumerate(DIBUJO):
        y = (len(DIBUJO) - 1 - row - BAJA) * PX
        for col, c in enumerate(line):
            if c != "X":
                continue
            x = col * PX
            pen.moveTo((x, y))
            pen.lineTo((x, y + PX))
            pen.lineTo((x + PX, y + PX))
            pen.lineTo((x + PX, y))
            pen.closePath()
    glyph = pen.glyph()
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = ((len(DIBUJO[0]) + 1) * PX, glyph.xMin)
    font.save(path)


if __name__ == "__main__":
    import sys

    main(Path(sys.argv[1]) if len(sys.argv) > 1 else FONT)
