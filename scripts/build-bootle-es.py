"""Genera assets/fonts/Bootle-ES.woff2: los signos que Bootle no trae (tildes, ñ, ¿ ¡, comillas,
guiones) compuestos con sus propias letras, una "b" minúscula de altura normal y un espacio más ancho.
Uso: pip install fonttools brotli && python scripts/build-bootle-es.py
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

D = Path(__file__).resolve().parent.parent / 'assets' / 'fonts'
src = TTFont(D / 'Bootle.ttf')
cmap, gs, hmtx, glyf = src.getBestCmap(), src.getGlyphSet(), src['hmtx'], src['glyf']
out, widths, chars = {}, {}, {}


SIDE = 24  # Bootle abre las letras con kerning; aquí ese aire va en los márgenes


def add(ch, width, *parts):
    """parts: (letra, transformación) o lista de puntos (polígono)."""
    if ch.isalpha():
        width += 2 * SIDE
        parts = [[(x + SIDE, y) for x, y in p] if isinstance(p, list) else (p[0], (*p[1][:4], p[1][4] + SIDE, p[1][5])) for p in parts]
    pen = TTGlyphPen(None)
    for p in parts:
        if isinstance(p, list):
            area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))
            p = p if area < 0 else p[::-1]
            pen.moveTo(p[0])
            for q in p[1:]:
                pen.lineTo(q)
            pen.closePath()
        else:
            rec = DecomposingRecordingPen(gs)
            gs[cmap[ord(p[0])]].draw(rec)
            rec.replay(TransformPen(pen, p[1]))
    name = f'uni{ord(ch):04X}'
    out[name], widths[name], chars[ord(ch)] = pen.glyph(), width, name


def box(ch):
    g = glyf[cmap[ord(ch)]]
    return g.xMin, g.yMin, g.xMax, g.yMax, hmtx[cmap[ord(ch)]][0]


ID = (1, 0, 0, 1, 0, 0)
for low, up, base in zip('áéíóú', 'ÁÉÍÓÚ', 'aeiou'):
    x0, _, x1, _, w = box(base)
    cx = (x0 + x1) // 2
    acute = [(cx - 52, 762), (cx + 30, 925), (cx + 132, 890), (cx + 2, 748)]
    for ch in (low, up):
        add(ch, w, (base, ID), acute)
x0, _, x1, _, w = box('n')
cx = (x0 + x1) // 2
tilde = [(cx - 150, 775), (cx - 128, 850), (cx - 80, 884), (cx - 30, 872), (cx + 40, 836), (cx + 82, 842), (cx + 108, 884),
         (cx + 150, 872), (cx + 128, 796), (cx + 80, 762), (cx + 30, 774), (cx - 40, 810), (cx - 82, 804), (cx - 108, 762)]
for ch in 'ñÑ':
    add(ch, w, ('n', ID), tilde)
x0, _, x1, _, w = box('u')
cx = (x0 + x1) // 2
for ch in 'üÜ':
    add(ch, w, ('u', ID), *[[(cx + d - 46, 770), (cx + d - 46, 876), (cx + d + 46, 876), (cx + d + 46, 770)] for d in (-82, 82)])
for ch, base in (('¿', '?'), ('¡', '!')):
    x0, y0, x1, y1, w = box(base)
    add(ch, w + 40, (base, (-1, 0, 0, -1, x0 + x1, 560 + y0)))
# b minúscula a la altura de las demás (la B mayúscula conserva el tamaño del logo)
x0, _, x1, _, w = box('B')
add('b', round(w * .84), ('B', (.84, 0, 0, 704 / 1104, 0, 0)))
add(' ', 330)
add('·', 250, ('.', (1, 0, 0, 1, 49, 260)))
add('…', 450, *[('.', (1, 0, 0, 1, d, 0)) for d in (0, 150, 300)])
add('–', 500, [(30, 280), (30, 385), (470, 385), (470, 280)])
add('—', 760, [(30, 280), (30, 385), (730, 385), (730, 280)])
add('×', 440, [(60, 190), (130, 120), (380, 370), (310, 440)], [(310, 120), (380, 190), (130, 440), (60, 370)])
for ch, dx in (('’', (0,)), ('”', (0, 150))):
    add(ch, 166 + dx[-1], *[(',', (1, 0, 0, 1, 14 + d, 560)) for d in dx])
for ch, dx in (('‘', (0,)), ('“', (0, 150))):
    add(ch, 166 + dx[-1], *[(',', (-1, 0, 0, -1, 148 + d, 596)) for d in dx])

order = ['.notdef', *out]
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(chars)
fb.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **out})
tab = fb.font['glyf']
fb.setupHorizontalMetrics({'.notdef': (330, 0), **{n: (widths[n], getattr(tab[n], 'xMin', 0) or 0) for n in out}})
h = src['hhea']
fb.setupHorizontalHeader(ascent=h.ascent, descent=h.descent)
fb.setupNameTable({'familyName': 'Bootle ES', 'styleName': 'Regular',
                   'copyright': 'Complemento derivado de BOOTLE (Northern Fonts Ltd., 2001, freeware)'})
fb.setupOS2(sTypoAscender=h.ascent, sTypoDescender=h.descent, usWinAscent=h.ascent, usWinDescent=-h.descent)
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(D / 'Bootle-ES.woff2')
print('unicode-range:', ', '.join(f'U+{c:X}' for c in sorted(chars)))
