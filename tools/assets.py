"""Works out which stock models the released game accepts, and what they look like.

A model is usable when every material it draws with has shaders in the game's shader file. The game also refuses
to join a server whose map uses a package with a different ID, so those packages are reported too.
"""
import collections
import functools
import glob
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import find_materials as fm
import mesh
from upk import Package

ROOT = fm.ROOT
REF = open(os.path.join(ROOT, 'work/refcache-sm3.bin'), 'rb').read()


@functools.lru_cache(None)
def shader_ids(name):
    """IDs under which the game has shaders for a material of this name."""
    k = struct.pack('<i', len(name) + 1) + name.encode() + b'\0'
    out, i = [], REF.find(k)
    while i >= 0:
        out.append(REF[i + len(k):i + len(k) + 16]); i = REF.find(k, i + 1)
    return out


def tagged(p, o):
    """Properties as {name: (type, struct name, value offset, size)}; bools give their value."""
    out = {}
    while True:
        a, b = struct.unpack_from('<ii', p.d, o); o += 8
        name = p.nm(a, b)
        if name == 'None':
            return out, o
        ta, tb, size, idx = struct.unpack_from('<4i', p.d, o); o += 16
        ty = p.names[ta]; extra = ''
        if ty in ('StructProperty', 'ByteProperty'):
            extra = p.nm(*struct.unpack_from('<ii', p.d, o)); o += 8
        if ty == 'BoolProperty':
            out.setdefault(name, (ty, extra, bool(p.d[o]), 1)); o += 1
        else:
            out.setdefault(name, (ty, extra, o, size)); o += size


def obj_props(p, i):
    return tagged(p, p.exports[i]['off'] + 4)[0]


def value(p, t):
    ty, extra, o, size = t
    if ty == 'BoolProperty': return o
    if ty == 'ObjectProperty': return struct.unpack_from('<i', p.d, o)[0]
    if ty == 'FloatProperty': return struct.unpack_from('<f', p.d, o)[0]
    if ty == 'IntProperty': return struct.unpack_from('<i', p.d, o)[0]
    if ty == 'NameProperty' or ty == 'ByteProperty' and size == 8: return p.nm(*struct.unpack_from('<ii', p.d, o))
    if ty == 'StrProperty': return p._str(o)[0]
    if extra in ('LinearColor',): return struct.unpack_from('<4f', p.d, o)
    return None


def structs(p, t):
    """The elements of an array of structs."""
    o = t[2]; n = struct.unpack_from('<i', p.d, o)[0]; o += 4; out = []
    for _ in range(n):
        q, o = tagged(p, o); out.append({k: value(p, v) for k, v in q.items()})
    return out


def locate(p, r, home):
    """An object reference -> (package, export index), following imports."""
    if r > 0:
        return home, r - 1
    if r == 0:
        return None
    parts = p.ref(r).split('.')
    n = parts[0].lower()
    if len(parts) < 2 or n in fm.SCRIPT or n not in fm.FILES:
        return (n, None)
    q = fm.package(n)
    return n, q.byname.get('.'.join(parts[1:]).lower())


def full_name(loc):
    return os.path.basename(fm.FILES[loc[0]])[:-4] + '.' + fm.package(loc[0]).ref(loc[1] + 1)


def matches(pkg):
    return pkg in fm.FILES and fm.GAME.get(pkg) == fm.package(pkg).guid


@functools.lru_cache(None)
def material(loc):
    """Follows a material to its master: shaders present?, packages used, textures, color, transparency."""
    info = dict(ok=True, why='', pkgs=set(), tex={}, vec={}, num={}, blend='BLEND_Opaque', master='', two=False)
    if loc is None or loc[1] is None:
        return dict(info, ok=False, why='missing')
    chain, seen = [], set()
    while loc and loc[1] is not None and loc not in seen:
        seen.add(loc); chain.append(loc)
        p = fm.package(loc[0]); e = p.exports[loc[1]]; q = obj_props(p, loc[1]); info['pkgs'].add(loc[0])
        if p.cls(e) == 'Material':
            break
        if value(p, q['bHasStaticPermutationResource']) if 'bHasStaticPermutationResource' in q else False:
            if not shader_ids(e['name']):
                info.update(ok=False, why='own shaders missing: ' + e['name'])
        loc = locate(p, value(p, q['Parent']), loc[0]) if 'Parent' in q else None
    p = fm.package(chain[-1][0]); e = p.exports[chain[-1][1]]
    if p.cls(e) != 'Material':
        return dict(info, ok=False, why='no master')
    info['master'] = full_name(chain[-1])
    raw = p.d[e['off']:e['off'] + e['size']]
    if info['ok'] and not any(g in raw for g in shader_ids(e['name'])):
        info.update(ok=False, why='shaders missing: ' + e['name'])
    q = obj_props(p, chain[-1][1])
    if 'BlendMode' in q: info['blend'] = value(p, q['BlendMode'])
    if 'TwoSided' in q: info['two'] = value(p, q['TwoSided'])
    for k in p.inner.get(chain[-1][1] + 1, []):     # the master's own texture samples and colors
        c = p.cls(p.exports[k])
        if 'Texture' not in c and 'VectorParameter' not in c:
            continue
        s = obj_props(p, k)
        name = value(p, s['ParameterName']) if 'ParameterName' in s else 'sample%d' % k
        if 'Texture' in s and value(p, s['Texture']):
            info['tex'][name] = locate(p, value(p, s['Texture']), chain[-1][0])
        if 'DefaultValue' in s and s['DefaultValue'][1] == 'LinearColor':
            info['vec'][name] = value(p, s['DefaultValue'])
    for loc in reversed(chain[:-1]):                # then each instance overrides them
        p = fm.package(loc[0]); q = obj_props(p, loc[1])
        for key, dst in (('TextureParameterValues', 'tex'), ('VectorParameterValues', 'vec'), ('ScalarParameterValues', 'num')):
            for s in structs(p, q[key]) if key in q else ():
                v = s.get('ParameterValue')
                if v is None: continue
                if dst == 'tex':
                    v = locate(p, v, loc[0])
                    if v is None: continue
                info[dst][s['ParameterName']] = v
    for t in info['tex'].values():
        if t: info['pkgs'].add(t[0])
    return info


def base_color(info):
    """The texture that carries the surface's color, by parameter name and then by texture name."""
    best, score = None, 0
    for k, t in info['tex'].items():
        if not t or t[1] is None: continue
        n, tn = k.lower(), fm.package(t[0]).exports[t[1]]['name'].lower()
        if fm.package(t[0]).cls(fm.package(t[0]).exports[t[1]]) != 'Texture2D': continue
        if re.search(r'norm|nrm|_d?n\d*$|cube|flat|spec|reflect|mask', tn) or 'normal' in full_name(t).lower(): continue
        s = 1
        if 'diffuse' in n or 'color' in n or n in ('base', 'texture'): s += 4
        if 'color' in tn or 'diff' in tn or tn.endswith(('_d', '_c')): s += 5
        if any(w in tn or w in n for w in ('normal', 'spec', 'cube', 'mask', '_n', 'reflect', 'noise', 'detail', 'rough')): s -= 6
        if any(w in n for w in ('second', '2', 'overlay', 'dirt')): s -= 2
        if s > score: best, score = t, s
    return best


def used_in_maps(patterns):
    use = collections.defaultdict(set)
    for label, pats in patterns.items():
        for pat in pats:
            for f in glob.glob(os.path.join(ROOT, 'game/TakedownGame/CookedPC/Maps', pat)):
                p = Package(f)
                for i, e in enumerate(p.exports):
                    if p.cls(e) == 'StaticMesh':
                        use[p.ref(i + 1).lower()].add(label)
    return use


MAPS = {'Biolab': ['TD00_*.umap'], 'HQ': ['TD04_*.umap'], 'Killhouse': ['TD05*.umap']}


def scan():
    """Every model used in the game's maps, with the materials of its first detail level."""
    import stock_maps
    for name, where in sorted({**stock_maps.used()[0], **used_in_maps(MAPS)}.items()):
        pkg, path = name.split('.', 1)
        if pkg not in fm.FILES or path not in fm.package(pkg).byname:
            yield name, where, None, None, None; continue
        p = fm.package(pkg); i = p.byname[path]
        data = mesh.static_mesh(p, p.exports[i])
        yield name, where, (pkg, i), data, [locate(p, s[0], pkg) for s in data[3][0]]


if __name__ == '__main__':
    stat, why, badpk = collections.Counter(), collections.Counter(), collections.Counter()
    for name, where, loc, data, mats in scan():
        if loc is None:
            stat['no source'] += 1; continue
        infos = [material(m) for m in mats if m]
        ok = all(m['ok'] for m in infos)
        pk = {loc[0]} | set().union(*[m['pkgs'] for m in infos]) if infos else {loc[0]}
        bad = {k for k in pk if not matches(k)}
        stat[('shaders ok' if ok else 'shaders missing') + (', other IDs' if bad else '')] += 1
        for m in infos:
            if not m['ok']: why[m['why']] += 1
        badpk.update(bad)
    print(stat); print(why.most_common(40)); print(badpk)
