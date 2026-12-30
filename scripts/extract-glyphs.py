"""Turn the three OFL fonts into scripts/fonts/glyphs.json (outlines + kerning).

Only needed to change a font. The card generator reads the JSON and has no dependencies.
  pip install fonttools uharfbuzz
  python scripts/extract-glyphs.py BricolageGrotesque.ttf Inter.ttf JetBrainsMono.ttf
The variable .ttf files are in github.com/google/fonts under ofl/.
"""
import io
import json
import pathlib
import sys

import uharfbuzz as hb
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

CHARS = [chr(c) for c in range(32, 127)] + ["·", "•", "’"]
bricolage, inter, mono = sys.argv[1:4]
CUTS = {
    "display": (bricolage, {"opsz": 96, "wdth": 100, "wght": 800}),
    "heading": (bricolage, {"opsz": 48, "wdth": 100, "wght": 700}),
    "sans": (inter, {"opsz": 14, "wght": 450}),
    "sansBold": (inter, {"opsz": 14, "wght": 650}),
    "mono": (mono, {"wght": 720}),
}


class Pen(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.out = []

    def add(self, cmd, *points):
        self.out.append([cmd, *(round(v) for p in points for v in p)])

    def _moveTo(self, p):
        self.add("M", p)

    def _lineTo(self, p):
        self.add("L", p)

    def _curveToOne(self, a, b, c):
        self.add("C", a, b, c)

    def _qCurveToOne(self, a, b):
        self.add("Q", a, b)

    def _closePath(self):
        self.add("Z")


result = {}
for name, (path, axes) in CUTS.items():
    font = instantiateVariableFont(TTFont(path), axes)
    data = io.BytesIO()
    font.save(data)
    shaper = hb.Font(hb.Face(data.getvalue()))

    def width(text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(shaper, buf, {"liga": False, "calt": False, "clig": False, "ccmp": False})
        return sum(p.x_advance for p in buf.glyph_positions)

    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    chars, kern = {}, {}
    for ch in CHARS:
        pen = Pen(glyphs)
        glyphs[cmap[ord(ch)]].draw(pen)
        chars[ch] = [width(ch), pen.out]
    if name != "mono":
        for a in CHARS:
            for b in CHARS:
                k = width(a + b) - chars[a][0] - chars[b][0]
                if k:
                    kern[a + b] = k
    result[name] = {"upem": font["head"].unitsPerEm, "chars": chars, "kern": kern}

out = pathlib.Path(__file__).parent / "fonts" / "glyphs.json"
out.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n")
