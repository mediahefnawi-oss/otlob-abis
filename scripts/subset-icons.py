#!/usr/bin/env python3
"""Shrinks the Ionicons font to the icons this app actually uses (389 KB -> ~80 KB).

The web build ships the whole icon font otherwise: 1357 glyphs for the ~300 names the code mentions. The subset keeps
every name that appears in the source, plus the names the services table, the tab bar and the owner's settings can ask
for, so no screen loses an icon. If fontTools is missing the build carries on with the full font (never a failure).
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf')
MAP = os.path.join(ROOT, 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json')
EXTRA = [
    'restaurant', 'cart', 'medkit', 'pulse', 'storefront', 'color-palette', 'home', 'receipt', 'person', 'heart',
    'headset', 'settings', 'chatbubbles', 'pricetag', 'cube', 'flask', 'car', 'bicycle', 'time', 'star', 'cash',
    'close', 'checkmark', 'chevron-back', 'chevron-forward', 'chevron-down', 'chevron-up', 'search', 'location',
    'notifications', 'menu', 'grid', 'add', 'remove', 'trash', 'create', 'camera', 'image', 'call', 'logo-whatsapp',
    'share-social', 'download', 'log-out', 'refresh',
]


def main() -> int:
    try:
        from fontTools import subset  # noqa: F401
    except Exception:
        print('subset-icons: fontTools not installed, keeping the full font')
        return 0
    if not os.path.exists(FONT) or not os.path.exists(MAP):
        print('subset-icons: font not found, nothing to do')
        return 0
    glyphs = json.load(open(MAP, encoding='utf-8'))
    used = set(EXTRA)
    for pattern in ('*.tsx', '*.ts', 'screens/*.tsx', 'components/*.tsx', 'lib/*.ts'):
        for path in glob.glob(os.path.join(ROOT, pattern)):
            try:
                text = open(path, encoding='utf-8').read()
            except OSError:
                continue
            for m in re.finditer(r"['\"]([a-z0-9-]{2,30})['\"]", text):
                if m.group(1) in glyphs:
                    used.add(m.group(1))
    for name in list(used):  # the code builds '<name>-outline' / '<name>' at runtime in places
        if name + '-outline' in glyphs:
            used.add(name + '-outline')
        if name.endswith('-outline') and name[:-8] in glyphs:
            used.add(name[:-8])
    codes = sorted({int(glyphs[n]) for n in used if n in glyphs})
    if not codes:
        return 0
    out = '/tmp/Ionicons-subset.ttf'
    try:
        subprocess.run(
            [sys.executable, '-m', 'fontTools.subset', FONT, '--unicodes=' + ','.join('U+%04X' % c for c in codes),
             '--output-file=' + out, '--layout-features=*', '--no-hinting'],
            check=True, capture_output=True)
        before, after = os.path.getsize(FONT), os.path.getsize(out)
        if after < before:
            os.replace(out, FONT)
            print('subset-icons: %d icons, %d -> %d bytes' % (len(codes), before, after))
    except Exception as e:  # a missing tool must never break the build
        print('subset-icons: skipped (%s)' % e)
    return 0


if __name__ == '__main__':
    sys.exit(main())
