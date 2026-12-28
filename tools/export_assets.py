"""Exports the usable stock models of the game's maps for the map maker (mapmaker/web/assets).

Per model: geometry, the game's own collision shapes, and a small picture of each surface's color texture.
Extracted from the game's files, for use on this PC only: don't publish the result.
"""
import json
import os
import re
import shutil
import struct
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import assets as A
import find_materials as fm
import materials
import mesh
import models
import stock_maps
import substitute

FINAL = os.path.join(A.ROOT, 'mapmaker/web/assets'); OUT = FINAL + '.new'       # swapped in once everything worked

# First match wins, on the model's name.
GROUPS = [
    ('Killhouse modules', r'^td05_[bryg]_|strysquare|shoothouse|ballistic|trackrail'),
    ('Desks & tables', r'desk|table|counter|bench(?!mark)|workstation|podium|casework|basecab|worktop'),
    ('Seating', r'chair|couch|sofa|stool|seat|loveseat'),
    ('Shelves & cabinets', r'shel(f|v)|cabinet|locker|bookcase|book|rack|drawer|cab(?![a-z])|filing|safe'),
    ('Office walls', r'cubicle|partition|divider|whiteboard|bulletin|curtain|blind'),
    ('Lab & medical', r'fume|micro|centrif|beaker|flask|incub|lab|hood|tank|cryo|specimen|biohaz|freezer|fridge|refrig|sink|glassware'),
    ('Electronics', r'antenna|video|outlet|scale|wires|comput|monitor|server|keyboard|mouse|phone|printer|copier|tv|screen|laptop|camera|console|projector|router|switch|panel|electr|battery|generator|ups|fuse|breaker'),
    ('Lights', r'(?<!sky)light|lamp|sconce|flo\d|recessed|fixture|exit'),
    ('Crates & barrels', r'crate|box|barrel|pallet|container|drum|bin|trash|garbage|dumpster|bag|can(?![a-z])|cart|dolly|tire'),
    ('Doors & windows', r'door|window|skylight|lobwin|glass|garage|pane|entrance|gate(?!way)'),
    ('Stairs & railings', r'stair|rail|ladder|step|catwalk|ramp|handrail|elevator'),
    ('Pipes & vents', r'pipe|duct|vent|valve|hvac|sprinkler|conduit|pump|boiler|chiller|ahu|fan'),
    ('Plants', r'elephant|plant|tree|bush|foliage|fern|grass|palm|shrub|planter|ivy|flower'),
    ('Signs', r'sign|poster|logo|letter|number|board|picture|painting|frame|flag|map|clock'),
    ('Safety & cleaning', r'exting|mop|bucket|cooler|bottle|hydrant|firehose|alarm'),
    ('Vehicles', r'car(?![a-z])|truck|vehicle|van(?![a-z])|humvee|forklift|suv'),
    ('Targets & dummies', r'dummy|dummies|target|tango|mannequin'),
    ('Building pieces', r'wall|column|floor|ceiling|beam|roof|arch|trim|pillar|tile|soffit|panel|clg|fence|retain|truss|walkway|hall|office|room|overlook|lattice|guardhouse|cafe|corner|concrete|curb|facade|mullion|shoothouse|plywood|support|struct'),
]
# Glass splinters, skies, landscapes and building shells that only fit their own map.
SKIP = re.compile(r'^FX_|Broken|Sky(?!light)|Mountain|Landscape|backdrop|_State\d|MapTemplates|blocker', re.I)
# The parts of the mission objectives (OBJECTIVES in mapmaker/web/geometry.js). They get no source map, which keeps them out of the Objects list.
OBJECTIVES = ['PT_Props_Objectives_P.Mesh.PT_Props_SM_' + n for n in ('BombArmed', 'BombDisArmed', 'ServerKeyboard', 'ServerMonitor')] + ['TD_Common_Objective_Props.Mesh.' + n for n in (
    'TD01_SM_BreakerObjective', 'TD01_SM_BreakerFlap', 'TD01_SM_KeyBoard', 'TD02_SM_SatObjective', 'TD_OP_BriefCase', 'TD_OP_ManillaFolder', 'TD_OP_PortableHD', 'TD_OP_PortableHD_damaged')]
DROP = {'TD', 'PT', 'SM', 'PROPS', 'PROP', 'FURN', 'MESH', 'S', 'COMMON', 'ARCH', 'P', 'HQ', 'M', 'FINAL', 'NEW', 'KH', 'GEN'}


def friendly(path):
    n = path.split('.')[-1]
    n = re.sub(r'^(TD|PT)[-_]?\d*_?', '', n)
    n = re.sub(r'(?<=[a-z])(?=[A-Z0-9])', ' ', n.replace('_', ' ').replace('-', ' '))
    words = [w for w in n.split() if w.upper() not in DROP and not re.fullmatch(r'(TD|PT)\d+', w, re.I)]
    words = [str(int(w)) if w.isdigit() else w for w in words]
    n = ' '.join(words) or path.split('.')[-1]
    return n[:1].upper() + n[1:]


def group(path):
    n = path.split('.')[-1].lower()
    return next((g for g, r in GROUPS if re.search(r, n)), 'Other')


def hulls(p, ref):
    """The simplified collision shapes, as (points, triangles)."""
    if ref <= 0:
        return []
    q = A.obj_props(p, ref - 1)
    if 'AggGeom' not in q:
        return []
    agg = A.tagged(p, q['AggGeom'][2])[0]; out = []
    if 'ConvexElems' in agg:
        o = agg['ConvexElems'][2]; n = struct.unpack_from('<i', p.d, o)[0]; o += 4
        for _ in range(n):
            e, o = A.tagged(p, o)
            if 'VertexData' not in e: continue
            a = e['VertexData'][2]; c = struct.unpack_from('<i', p.d, a)[0]
            v = np.frombuffer(p.d, '<f4', c * 3, a + 4).reshape(-1, 3)
            if 'FaceTriData' in e:
                a = e['FaceTriData'][2]; c = struct.unpack_from('<i', p.d, a)[0]
                out.append((v, np.frombuffer(p.d, '<i4', c, a + 4)))
    if 'BoxElems' in agg:
        o = agg['BoxElems'][2]; n = struct.unpack_from('<i', p.d, o)[0]; o += 4
        for _ in range(n):
            e, o = A.tagged(p, o)
            s = [A.value(p, e[k]) if k in e else 0 for k in 'XYZ']
            m = np.eye(4, dtype=np.float32)
            if 'TM' in e and e['TM'][3] == 64:
                m = np.frombuffer(p.d, '<f4', 16, e['TM'][2]).reshape(4, 4)
            c = np.array([[x, y, z, 1] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * [*s, 1]
            out.append(((c @ m)[:, :3].astype(np.float32),
                        np.array([0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3], np.int32)))
    return out


def tint(info):
    for k, v in info['vec'].items():
        n = k.lower()
        if v and ('diff' in n or n in ('color', 'main color', 'base color', 'tint', 'color tint', 'paint color')):
            return [round(min(max(c, 0), 1), 3) for c in v[:3]]


def spec_loc(name):
    pkg, path = name.split('.', 1)
    return pkg.lower(), fm.package(pkg.lower()).byname[path.lower()]


def export_mesh(job):
    pkg, i, where, whole = job                               # whole: the game's own maps are built from it (tools/stock_maps.py)
    p = fm.package(pkg); path = p.ref(i + 1); key = '%s.%s' % (os.path.basename(fm.FILES[pkg])[:-4], path)
    bounds, body, tris, (secs, pos, nrm, uv, idx) = mesh.static_mesh(p, p.exports[i])
    mats, pkgs = [], {pkg}
    odd = SKIP.search(key) or len(pos) == 0 or max(bounds[3:6]) < 2 or max(bounds[3:6]) > 2500
    if odd and not whole or len(pos) == 0:
        return key, 'not useful'
    if odd or whole and substitute.NOT_NEEDED.search(key):
        where = ()                                           # stays out of the Objects list
    subs = {}
    for k, (s, loc) in enumerate(zip(secs, substitute.surfaces(pkg, i, secs))):
        m = A.material(loc)
        if str(k) in substitute.DETACHED.get(key, {}):       # gets one of our own materials
            subs[k] = spec = substitute.stand_in(key, k, loc); kind, v = spec
            if kind == 'stock':
                q = spec_loc(v); m = A.material(q); t = A.base_color(m)
                mats.append(dict(tex=A.full_name(t) if t else None, color=tint(m), first=s[2], count=s[3] * 3, two=m['two'], blend=m['blend'].replace('BLEND_', ''), name=v))
            else:
                c = v[2] if kind == 'picture' else v
                mats.append(dict(tex=v[0] if kind == 'picture' else None, color=[round(min(max(x, 0), 1), 3) for x in c], first=s[2], count=s[3] * 3, two=False, blend='Opaque', name=substitute.key_of(spec)))
            continue
        if not m['ok']:
            return key, m['why']
        pkgs |= m['pkgs']
        t = A.base_color(m)
        grey = '|grey' if m['num'].get('Desaturation', 0) >= .5 else ''        # the game takes the color out
        wire = dict(wire=[m['num'].get('Diffuse %s Tile' % x, 20) for x in 'UV']) if 'GlassWire' in m['master'] else {}      # how often the wire repeats; 20 is what the material itself says
        mats.append(dict(tex=A.full_name(t) + grey if t else None, color=tint(m), first=s[2], count=s[3] * 3, two=m['two'],
                         blend=m['blend'].replace('BLEND_', ''), name=A.full_name(loc), **wire))
    # A package the editor does not have at all only costs a picture: nothing of it ends up in a map.
    bad = sorted(k for k in pkgs if not A.matches(k) and k in fm.FILES)
    if bad:
        return key, 'package ' + bad[0]
    hs = hulls(p, body)
    if hs:                                          # the game's simplified shapes
        cv = np.concatenate([h[0] for h in hs]); ci, base = [], 0
        for v, t in hs:
            ci.append(t + base); base += len(v)
        ci = np.concatenate(ci).astype('<u4'); solid = 'simple'
    else:                                           # otherwise it collides with the drawn triangles
        solid = 'exact' if any(s[1] for s in secs) and len(tris) else 'none'
        cv = np.zeros((0, 3), np.float32); ci = tris[:, :3].reshape(-1).astype('<u4') if solid == 'exact' else np.zeros(0, '<u4')
    fn = re.sub(r'\W+', '_', key)
    idx = idx.astype('<u2')
    with open(os.path.join(OUT, 'm', fn + '.bin'), 'wb') as f:
        f.write(struct.pack('<4I', len(pos), len(idx), len(cv), len(ci)))
        f.write(pos.astype('<f4').tobytes()); f.write(uv.astype('<f4').tobytes()); f.write(nrm.astype('<f4').tobytes())
        f.write(cv.astype('<f4').tobytes()); f.write(ci.tobytes()); f.write(idx.tobytes())
    lo, hi = pos.min(0), pos.max(0)
    return key, dict(id=key, file=fn, name=friendly(path), group=group(path), maps=sorted(where), solid=solid, mats=mats,
                     lo=[round(float(v), 1) for v in lo], hi=[round(float(v), 1) for v in hi], tris=len(idx) // 3, **(dict(subs=subs) if subs else {}))


def own_material(name):
    """A material that the game's maps give to a single object: (name, how it looks and what stands in for it), or None if the model's own must do."""
    pkg, _, path = name.partition('.'); pkg = pkg.lower()
    if pkg not in fm.FILES or path.lower() not in fm.package(pkg).byname: return None
    loc = pkg, fm.package(pkg).byname[path.lower()]; m = A.material(loc); out = dict(cls=fm.package(pkg).cls(fm.package(pkg).exports[loc[1]]))
    if m['ok'] and not any(not A.matches(k) for k in m['pkgs'] if k in fm.FILES):
        t = A.base_color(m); grey = '|grey' if m['num'].get('Desaturation', 0) >= .5 else ''
        return name, dict(out, tex=A.full_name(t) + grey if t else None, color=tint(m), two=m['two'], blend=m['blend'].replace('BLEND_', ''))
    spec = substitute.stand_in(name, 0, loc)
    if not spec: return None
    kind, v = spec; c = v[2] if kind == 'picture' else (.6, .7, .75) if kind == 'stock' else v
    return name, dict(out, sub=spec, tex=v[0] if kind == 'picture' else None, color=[round(min(max(x, 0), 1), 3) for x in c], two=False, blend='Translucent' if v == substitute.GLASS else 'Opaque')


def export_texture(name):
    pkg, path = name.split('|')[0].split('.', 1); p = fm.package(pkg.lower()); i = p.byname[path.lower()]
    q = A.obj_props(p, i); fn = re.sub(r'\W+', '_', name) + '.webp'
    try:
        im = mesh.texture(p, p.exports[i], A.value(p, q['Format']) if 'Format' in q else 'PF_A8R8G8B8')
        if max(im.size) > 256: im.thumbnail((256, 256))
        if name.endswith('|grey'): im = im.convert('L').convert('RGB')
        im.save(os.path.join(OUT, 't', fn), quality=82)
        return name, fn
    except Exception as err:
        return name, 'ERROR %r' % err


if __name__ == '__main__':
    if os.path.isdir(OUT): shutil.rmtree(OUT)       # left over from a failed export
    for d in 'mt': os.makedirs(os.path.join(OUT, d))
    jobs, missing = [], 0; whole, own = stock_maps.used()
    for name, where in sorted({**whole, **A.used_in_maps(A.MAPS), **{n.lower(): () for n in OBJECTIVES}}.items()):
        pkg, path = name.split('.', 1)
        if pkg in fm.FILES and path in fm.package(pkg).byname: jobs.append((pkg, fm.package(pkg).byname[path], set(where) | whole.get(name, set()) if where else where, name in whole))
        else: missing += 1
    with ProcessPoolExecutor(6) as ex:
        res = list(ex.map(export_mesh, jobs, chunksize=16))
        good = [r for _, r in res if isinstance(r, dict)]
        surf = {k: '%s.%s' % (v[0], v[1]) for k, v in materials.LIBRARY.items()}
        extra = dict(filter(None, ex.map(own_material, sorted(own), chunksize=8)))
        names = {m['tex'] for m in [*(m for r in good for m in r['mats']), *extra.values()] if m['tex']} | set(surf.values())
        tex = dict(ex.map(export_texture, sorted(names), chunksize=8))
    errs = {k: v for k, v in tex.items() if v.startswith('ERROR')}
    for m in [*(m for r in good for m in r['mats']), *extra.values()]: m['tex'] = None if m['tex'] in errs else tex.get(m['tex'])
    json.dump(dict(models=good, materials=extra, surfaces={k: dict(tex=tex[v], size=materials.LIBRARY[k][5], grey=materials.FADED.get(k, 0)) for k, v in surf.items()}),
              open(os.path.join(OUT, 'assets.json'), 'w'), separators=(',', ':'))
    models.merge(OUT)                               # our own models
    os.system('"%s" "%s" "%s"' % (sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'flights.py'), OUT))      # where stairs have their steps
    if os.path.isdir(FINAL): shutil.rmtree(FINAL)   # our own earlier export
    os.rename(OUT, FINAL)
    import collections
    print('models', len(good), 'textures', len(tex) - len(errs), 'without source', missing)
    print('left out:', collections.Counter(r for _, r in res if isinstance(r, str)).most_common(30))
    print('texture errors:', list(errs.items())[:8]); print(collections.Counter(r['group'] for r in good)); print(collections.Counter(r['solid'] for r in good))
    print([r['name'] for r in good if r['group'] == 'Other'])
