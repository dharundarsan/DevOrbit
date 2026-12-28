"""Generate web-only WOFF2 fonts; keep original fonts for the native app.

Maintenance command: python -m pip install fonttools brotli
Then run: python scripts/build-web-fonts.py
The deployed app/build does not need Python or these packages.
"""
import json
import re
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / 'shared/assets/fonts'
WEB = FONTS / 'web'
WEB.mkdir(exist_ok=True)
tokens = set()
for folder in ['src', 'shared']:
    for source in (ROOT / folder).rglob('*'):
        if WEB not in source.parents and source.suffix in ['.js', '.jsx', '.json', '.css']:
            tokens.update(re.findall(r'[a-z][a-z0-9_]*', source.read_text(encoding='utf-8')))

font = TTFont(FONTS / 'MaterialSymbols.ttf', recalcTimestamp=False)
reverse = {glyph: chr(code) for code, glyph in font.getBestCmap().items() if code < 128}
known = set()
used = set()
for lookup in font['GSUB'].table.LookupList.Lookup:
    for subtable in lookup.SubTable:
        table = getattr(subtable, 'ExtSubTable', subtable)
        if not hasattr(table, 'ligatures'):
            continue
        for first, rows in list(table.ligatures.items()):
            keep = []
            for ligature in rows:
                name = ''.join(reverse.get(glyph, '?') for glyph in [first] + ligature.Component)
                known.add(name)
                if name in tokens:
                    keep.append(ligature)
                    used.add(name)
            if keep:
                table.ligatures[first] = keep
            else:
                del table.ligatures[first]

options = subset.Options()
options.name_IDs = ['*']
options.name_legacy = True
options.name_languages = ['*']
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=''.join(sorted(used)))
subsetter.subset(font)
font.flavor = 'woff2'
font.save(WEB / 'MaterialSymbols.woff2')

for source in FONTS.glob('*.ttf'):
    if source.name == 'MaterialSymbols.ttf':
        continue
    font = TTFont(source, recalcTimestamp=False)
    font.flavor = 'woff2'
    font.save(WEB / (source.stem + '.woff2'))

(WEB / 'icons.json').write_text(json.dumps({
    'source': '../MaterialSymbols.ttf',
    'available': sorted(known),
    'included': sorted(used),
}, indent=2) + '\n', encoding='utf-8')
print(f'Included {len(used)} of {len(known)} icon ligatures.')
for output in WEB.glob('*.woff2'):
    print(output.name, output.stat().st_size)
