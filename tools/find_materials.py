"""Lists materials whose whole dependency chain uses only packages that match the game's.

usage: python find_materials.py [text the name must contain]
"""
import glob
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upk import Package, guid_cache

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = guid_cache(os.path.join(ROOT, 'game/TakedownGame/CookedPC/GuidCache.upk'))
FILES = {os.path.basename(f)[:-4].lower(): f for f in
         glob.glob(os.path.join(ROOT, 'editor/TakedownGame/Content/**/*.upk'), recursive=True)
         + glob.glob(os.path.join(ROOT, 'editor/Engine/Content/**/*.upk'), recursive=True)}
SCRIPT = {'core', 'engine', 'takedowngame', 'udkbase', 'gameframework', 'unrealed', 'akaudio', 'gfxui', 'ipdrv'}
MATERIALS = ('Material', 'MaterialInstanceConstant')
_packages, _memo = {}, {}


def package(name):
    if name not in _packages:
        p = _packages[name] = Package(FILES[name])
        d = p.d
        n = struct.unpack_from('<i', d, 12)[0]
        o = 16 + (n if n >= 0 else -2 * n) + 4
        o = struct.unpack_from('<7i', d, o)[6]
        p.deps = []
        for _ in p.exports:   # the file's own list of what each object depends on
            c = struct.unpack_from('<i', d, o)[0]
            p.deps.append(struct.unpack_from('<%di' % c, d, o + 4)); o += 4 + 4 * c
        p.inner = {}
        for i, e in enumerate(p.exports):
            p.inner.setdefault(e['outer'], []).append(i)
        p.byname = {p.ref(i + 1).lower(): i for i in range(len(p.exports))}
    return _packages[name]


def problems(pkg, path):
    """Packages that rule this object out, following every reference."""
    bad, todo, seen = set(), [(pkg.lower(), path.lower())], set()
    while todo:
        k = todo.pop()
        if k in seen:
            continue
        seen.add(k); name, path = k
        if name in SCRIPT:
            continue
        if name not in FILES:
            bad.add(name + ' (missing)'); continue
        p = package(name)
        if GAME.get(name) != p.guid:
            bad.add(name); continue
        if path not in p.byname:
            continue
        stack = [p.byname[path]]; local = set()
        while stack:
            i = stack.pop()
            if i in local:
                continue
            local.add(i); stack += p.inner.get(i + 1, [])
            for r in p.deps[i]:
                if r > 0:
                    if p.cls(p.exports[r - 1]) != 'Package':
                        stack.append(r - 1)
                elif r < 0:
                    parts = p.ref(r).split('.')
                    if len(parts) > 1:
                        todo.append((parts[0].lower(), '.'.join(parts[1:]).lower()))
    return bad


if __name__ == '__main__':
    text = sys.argv[1].lower() if len(sys.argv) > 1 else ''
    ok = no = 0
    for name in sorted(FILES):
        if name not in GAME:
            continue
        try:
            p = package(name)
        except (ValueError, struct.error) as err:
            print('# skipped', name, err); continue
        if p.guid != GAME[name]:
            continue
        for i, e in enumerate(p.exports):
            if p.cls(e) in MATERIALS:
                full = os.path.basename(FILES[name])[:-4] + '.' + p.ref(i + 1)
                if text not in full.lower():
                    continue
                if problems(name, p.ref(i + 1)):
                    no += 1
                else:
                    ok += 1; print(p.cls(e), full)
    print('# usable %d, ruled out %d' % (ok, no))
