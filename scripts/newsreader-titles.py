#!/usr/bin/env python3
"""Cuts the Newsreader of the titles (src/assets/fonts/newsreader-titles.woff2) from the one of @fontsource-variable/newsreader.

The whole file has 132 KB: every weight from 200 to 800, sizes from 6 to 72 and the letters of all of Western Europe. The titles of the
museum and of the library use weights from 400 to 600, from 18 pixels up, and what Portuguese, English, Spanish and French write. The
licence (OFL-1.1, public/licenses/Newsreader-OFL.txt) allows it, and the authors reserve no name.

Run by hand when the package changes: pip install fonttools brotli && python3 scripts/newsreader-titles.py
"""
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
# The same list is the unicode-range of src/styles/newsreader.css (tests/editorial.test.ts).
LETTERS = [*range(0x20, 0x7F), *range(0xA0, 0x100), *range(0x152, 0x154), *range(0x2010, 0x2016), *range(0x2018, 0x201F), 0x2022, 0x2026, *range(0x2032, 0x2034), 0x20AC, 0x2212]

font = TTFont(ROOT / 'node_modules/@fontsource-variable/newsreader/files/newsreader-latin-opsz-normal.woff2')
font = instantiateVariableFont(font, {'wght': (400, 400, 600), 'opsz': (18, 18, 72)})
options = Options()
options.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'liga', 'lnum', 'pnum', 'ordn']
options.flavor = 'woff2'
cut = Subsetter(options)
cut.populate(unicodes=LETTERS)
cut.subset(font)
font.flavor = 'woff2'
out = ROOT / 'src/assets/fonts/newsreader-titles.woff2'
font.save(out)
print(out.relative_to(ROOT), out.stat().st_size, 'bytes')
