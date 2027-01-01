#!/usr/bin/env python3
"""Cuts the Google Sans Flex of the interface (src/assets/fonts/google-sans-flex-ui.woff2) from the one of
@fontsource-variable/google-sans-flex.

The whole file has 117 KB, with weights from 1 to 1000; every page waits for it. The site uses weights from 400 to 700, and sizes from
10 pixels up. The letters are all those of the file. The licence (OFL-1.1, public/licenses/GoogleSansFlex-OFL.txt) allows it.

Run by hand when the package changes: pip install fonttools brotli && python3 scripts/interface-font.py
"""
from io import BytesIO
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
font = TTFont(ROOT / 'node_modules/@fontsource-variable/google-sans-flex/files/google-sans-flex-latin-opsz-normal.woff2')
letters = sorted(font.getBestCmap())
font = instantiateVariableFont(font, {'wght': (400, 400, 700), 'opsz': (10, 18, 144)})
# Written and read again: the cutter does not take what the line above leaves in memory.
whole = BytesIO()
font.flavor = None
font.save(whole)
whole.seek(0)
font = TTFont(whole)
options = Options()
options.layout_features = ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'liga', 'calt', 'lnum', 'pnum', 'tnum', 'frac', 'numr', 'dnom']
cut = Subsetter(options)
cut.populate(unicodes=letters)
cut.subset(font)
font.flavor = 'woff2'
out = ROOT / 'src/assets/fonts/google-sans-flex-ui.woff2'
font.save(out)
print(out.relative_to(ROOT), out.stat().st_size, 'bytes')
