"""Turns the game's own maps into maps for the map maker, so that people can make their own versions of them.

usage: python stock_maps.py [name ...]      writes mapmaker/web/stock/<name>.json; run export_assets.py first
Nearly everything in these maps is a placed model, so each one becomes an object that can be moved, copied or deleted. Doors, lamps and spawns become
the map maker's own ones. Read from the game's files, for use on this PC only: don't publish the result.
"""
import functools
import json
import math
import os
import re
import struct
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np

import assets as A
import find_materials as fm
from upk import Package

OUT = os.path.join(A.ROOT, 'mapmaker/web/stock')
# name in the map maker: title, main file, sky, layer with the doors, layer with the spawns
MAPS = {
    'Biolab': ('Biolab', 'TD00_Biolab', 'Moon', 'TD00_S_Doors', 'TD00D_S_tangohunt'),
    'HQ': ('HQ', 'TD04_HQ', 'Cloudy', 'TD04_S_Doors', 'TD04D_S_tangohunt'),
    'HQNight': ('Night HQ', 'TD12_HQRelight', 'Dark', 'TD12_S_Doors', 'TD12D_S_tangohunt'),
    'Radar': ('Radar Base', 'TD02_RadarBase', 'Storm', 'TD02_S_Doors', 'TD02D_S_tangohunt'),
    'Storm': ('Radar Storm', 'TD10_RadarRelight', 'NightClouds', 'TD10_S_Doors', 'TD10D_S_tangohunt'),
    'Cargo': ('Cargo Ship', 'TD03_CargoShip', 'Dark', None, 'TD03D_S_tangohunt'),
    'CargoDay': ('Cargo Day', 'TD13_CargoShipRelight', 'Harbor', None, 'TD13D_S_tangohunt'),
    'Facility': ('Facility', 'TD01_Facility', None, 'TD01_S_Doors', 'TD01D_S_tangohunt'),
    'Killhouse': ('Killhouse', 'TD052_KillHouse_TH', 'Day', None, 'TD05D_Killhouse_TH_tangohunt'),
    'Breach': ('Killhouse Breach', 'TD05_KillHouse_AttDef', 'Day', 'TD05AD_S_Doors', 'TD05AD_S_TangoHunt'),
    'Bases': ('Killhouse Bases', 'TD05_KillHouse_bases', 'Day', None, 'TD05D_Bases_S_teamdm'),
    'Small': ('Killhouse Small', 'TD05PvP_KillHouse', 'Day', None, 'TD05PvPD_S_teamdm'),
}
path_of = lambda name: next((f for f in (os.path.join(A.ROOT, 'game/TakedownGame/CookedPC', d, name + '.umap') for d in ('Maps', 'DLC')) if os.path.exists(f)), None)
MAPS = {k: v for k, v in MAPS.items() if path_of(v[1])}       # some came later, as free add-ons
OTHER_LAYERS = re.compile(r'^TD\d\d(D|A|B|XB)_S_|PvPD_S_(?!layout)|D_(Killhouse|Bases)|05AD_S_(?!Art)|05AD_LMS|Audio|Cinem|TEMP|Doors|ShadowShell|Background|Flythrough|_FX$|Snow', re.I)


@functools.lru_cache(None)
def layer(name):
    f = path_of(name)
    if not f: raise SystemExit('the game has no map file ' + name)
    return Package(f)


def props(p, i):
    """Properties of an object as {name: value}, including what it takes over from the prefab it was made from."""
    e = p.exports[i]; out = props(p, e['arch'] - 1) if e['arch'] > 0 else {}
    end = e['off'] + e['size']; start = next((e['off'] + s for s in (4, 8, *range(5, 80)) if p._props(e['off'] + s, end)), None)
    if start is None: return out
    for k, t in A.tagged(p, start)[0].items():
        ty, extra, o, size = t
        if extra == 'Vector' and size == 12: out[k] = struct.unpack_from('<3f', p.d, o)
        elif extra == 'Rotator' and size == 12: out[k] = struct.unpack_from('<3i', p.d, o)
        elif extra == 'Color' and size == 4: out[k] = (p.d[o + 2], p.d[o + 1], p.d[o])               # stored as B, G, R, A
        elif ty == 'ArrayProperty' and k == 'Materials': out[k] = struct.unpack_from('<%di' % struct.unpack_from('<i', p.d, o)[0], p.d, o + 4)
        elif ty == 'ComponentProperty': out[k] = struct.unpack_from('<i', p.d, o)[0]
        else: out[k] = A.value(p, t)
    return out


def actors(p):
    for i, e in enumerate(p.exports):
        if e['outer'] > 0 and p.exports[e['outer'] - 1]['name'] == 'PersistentLevel':
            yield p.cls(e), e['name'], i


def layers(main):
    """The main file and the layers it loads, as far as they hold the building."""
    p = layer(main); out = [main]
    for i, e in enumerate(p.exports):
        if p.cls(e).startswith('LevelStreaming') and p.cls(e) != 'LevelStreamingVolume':
            n = props(p, i).get('PackageName')
            if n and n not in out and not OTHER_LAYERS.search(n): out.append(n)
    return out


deg = lambda r: [round(v * 360 / 65536 % 360, 2) for v in r]
spin = lambda x, y, a: (x * math.cos(math.radians(a)) - y * math.sin(math.radians(a)), x * math.sin(math.radians(a)) + y * math.cos(math.radians(a)))


def axes(yaw, pitch, roll):
    y, p, r = map(math.radians, (yaw, pitch, roll)); cy, sy, cp, sp, cr, sr = math.cos(y), math.sin(y), math.cos(p), math.sin(p), math.cos(r), math.sin(r)
    return np.array([(cp * cy, cp * sy, sp), (sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp), (-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp)])


def meshes(p):
    """Every visible model in a layer: (actor class, model, its own materials, origin, rotation, scale, settings)."""
    for cls, name, i in actors(p):
        if cls not in ('StaticMeshActor', 'InterpActor', 'KActor'): continue
        q = props(p, i); c = q.get('StaticMeshComponent') or q.get('CollisionComponent') or 0
        if c <= 0 or q.get('bHidden'): continue
        m = props(p, c - 1); ref = m.get('StaticMesh') or 0
        if not ref or m.get('HiddenGame'): continue
        s = np.array(q.get('DrawScale3D', (1, 1, 1)), float) * q.get('DrawScale', 1.0); own = np.array(m.get('Scale3D', (1, 1, 1)), float) * m.get('Scale', 1.0)
        rot = q.get('Rotation', (0, 0, 0)); yaw, pitch, roll = deg((rot[1], rot[0], rot[2])); at = np.array(q.get('Location', (0, 0, 0)), float)
        if 'Translation' in m: at = at + (np.array(m['Translation']) * s) @ axes(yaw, pitch, roll)
        r = deg(m.get('Rotation', (0, 0, 0)))
        if any(r):
            if pitch or roll or r[0] or r[2]: continue                                        # does not occur with solid pieces
            yaw = (yaw + r[1]) % 360
        yield cls, p.ref(ref), {k: p.ref(v) for k, v in enumerate(m.get('Materials', ())) if v}, at, (yaw, pitch, roll), s * own, dict(
            thru=q.get('bCollideActors') is False or m.get('CollideActors') is False, noshadow=m.get('CastShadow') is False)


FAMILY = {'00': 'Biolab', '01': 'Facility', '02': 'Radar Base', '03': 'Cargo Ship', '04': 'HQ', '05': 'Killhouse', '10': 'Radar Base', '12': 'HQ', '13': 'Cargo Ship'}
SKY = re.compile(r'sky(?!light)|blocker|ocean|backdrop|clouds|LightCone|Godray', re.I)           # skies are the map maker's own, blockers only close off parts for other modes


def needs(name):
    got = [(m, own) for _, m, own, *_ in meshes(layer(name)) if not SKY.search(m)]
    return FAMILY[name[2:4]], {m.lower() for m, _ in got}, {x for _, own in got for x in own.values()}


@functools.lru_cache(None)
def used():
    """What the maps need from the library: {model: maps} and the materials given to single objects."""
    models, mats = {}, set(); names = sorted({n for v in MAPS.values() for n in layers(v[1])})
    with ProcessPoolExecutor(6) as ex:
        for title, m, own in ex.map(needs, names):
            mats |= own
            for x in m: models.setdefault(x, set()).add(title)
    return models, mats




# ---------- one map ----------
LEAF = [(r'DoorsWoodWin', 'WoodWindow'), (r'DoorsWood', 'Wood'), (r'DoorsBasement', 'Basement'), (r'DoorsMetalBlue|DoorsMetalGray', 'Blue'), (r'DoorsMetal', 'Metal'),
        (r'Door_Interior', 'Office'), (r'MetalDoorRotate', 'Steel'), (r'DoorWoodPF|woodlDoorClosed', 'Plywood')]
HINGE = (-71.7, 2.6, 2.0)                                    # as in make_maker_map.py
MAX_DOORS, EYE = 75, 92                                      # EYE: from the floor to the middle of a person


def doors(name, lib, notes):
    out = []
    for cls, model, own, at, (yaw, pitch, roll), s, opt in meshes(layer(name)):
        n = model.split('.')[-1]; m = lib.get(model.lower())
        if n == 'PT_Props_SM_AirLockDoor':                   # the frame is part of the map already
            x, y, turn = SLIDE['x'], SLIDE['y'], SLIDE['turn']; a = (yaw - turn) % 360; dx, dy = spin(x, y, a)
            out.append(dict(type='door', kind='AirLock', bare=True, x=at[0] - dx, y=at[1] - dy, z=at[2] - SLIDE['z'], yaw=a)); continue
        kind = next((k for r, k in LEAF if re.search(r, n)), None)
        if not kind: continue
        mid = BOUNDS(model, lib); a = (yaw + 90 * round(math.degrees(math.atan2(mid[1] * s[1], mid[0] * s[0])) / 90)) % 360      # where the closed leaf points to
        dx, dy = spin(HINGE[0], HINGE[1], a)
        out.append(dict(type='door', x=at[0] - dx, y=at[1] - dy, z=at[2] - HINGE[2], yaw=round(a, 1), **({} if kind == 'Plywood' else {'kind': kind})))
    hinged = [d for d in out if d.get('kind') != 'AirLock']
    if len(hinged) > MAX_DOORS:
        notes.append('%d of %d hinged doors left out' % (len(hinged) - MAX_DOORS, len(hinged)))
        out = [d for d in out if d.get('kind') == 'AirLock'] + hinged[:MAX_DOORS]
    return out


def BOUNDS(model, lib):
    """The middle of a door leaf, seen from its hinge."""
    m = lib.get(model.lower())
    if not m:
        a, b = model.split('.', 1); p = fm.package(a.lower()); v = A.mesh.static_mesh(p, p.exports[p.byname[b.lower()]])[0]; return v[:3]
    return [(m['lo'][k] + m['hi'][k]) / 2 for k in range(3)]


def lamps(p):
    for cls, _, i in actors(p):
        kind = 'spot' if cls.startswith('SpotLight') else 'point' if cls.startswith('PointLight') else None
        if not kind: continue
        q = props(p, i); m = props(p, q['LightComponent'] - 1) if q.get('LightComponent', 0) > 0 else {}
        if q.get('bEnabled') is False or m.get('bEnabled') is False or m.get('Brightness', 1) <= 0: continue
        at = q.get('Location', (0, 0, 0)); L = dict(type='light', x=at[0], y=at[1], z=at[2], radius=round(m.get('Radius', 1024.0)), bright=round(m.get('Brightness', 1.0), 3), color='#%02x%02x%02x' % m.get('LightColor', (255, 255, 255)))
        if 'FalloffExponent' in m: L['falloff'] = round(m['FalloffExponent'], 2)
        if kind == 'spot':
            r = deg(q.get('Rotation', (-16384, 0, 0))); L.update(spot=round(m.get('OuterConeAngle', 44.0), 1), inner=round(m.get('InnerConeAngle', 0.0), 1), yaw=r[1], pitch=r[0])
        yield L


def ground(tris, x, y, z):
    """The height of the floor under a point, or None."""
    a, b, c = tris[:, 0], tris[:, 1], tris[:, 2]
    near = (tris[:, :, 0].min(1) <= x) & (tris[:, :, 0].max(1) >= x) & (tris[:, :, 1].min(1) <= y) & (tris[:, :, 1].max(1) >= y); a, b, c = a[near], b[near], c[near]
    d = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1]); ok = np.abs(d) > 1e-3; a, b, c, d = a[ok], b[ok], c[ok], d[ok]
    u = ((b[:, 1] - c[:, 1]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (y - c[:, 1])) / d; v = ((c[:, 1] - a[:, 1]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (y - c[:, 1])) / d
    h = (u * a[:, 2] + v * b[:, 2] + (1 - u - v) * c[:, 2])[(u >= -.01) & (v >= -.01) & (u + v <= 1.01)]; h = h[(h < z + 20) & (h > z - 400)]
    return float(h.max()) if len(h) else None


def floor_points(tris, a, step=450, around=2600):
    """Spots on the floors where people are (a: their places, in the same coordinates), in a wide grid: from these the editor starts to work out where enemies can walk."""
    lo, hi, out = tris.min(1), tris.max(1), []
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]); flat = np.abs(n[:, 2]) > .7 * np.linalg.norm(n, axis=1).clip(1e-6)
    for x in np.arange(a[:, 0].min() - 600, a[:, 0].max() + 600, step):
        col = (lo[:, 0] <= x) & (hi[:, 0] >= x) & (a[:, 2].min() - 300 < hi[:, 2]); T, L, H, F = tris[col], lo[col], hi[col], flat[col]
        for y in np.arange(a[:, 1].min() - 600, a[:, 1].max() + 600, step):
            level = a[np.hypot(a[:, 0] - x, a[:, 1] - y) < around, 2]
            if not len(level): continue
            k = (L[:, 1] <= y) & (H[:, 1] >= y); t, f = T[k], F[k]; A, B, C = t[:, 0], t[:, 1], t[:, 2]
            d = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1]); ok = np.abs(d) > 1e-3; A, B, C, d, f = A[ok], B[ok], C[ok], d[ok], f[ok]
            u = ((B[:, 1] - C[:, 1]) * (x - C[:, 0]) + (C[:, 0] - B[:, 0]) * (y - C[:, 1])) / d; v = ((C[:, 1] - A[:, 1]) * (x - C[:, 0]) + (A[:, 0] - C[:, 0]) * (y - C[:, 1])) / d
            on = (u >= 0) & (v >= 0) & (u + v <= 1); z = (u * A[:, 2] + v * B[:, 2] + (1 - u - v) * C[:, 2])[on]; f = f[on]
            out += [(x, y, float(q)) for q, g in zip(z, f) if g and np.abs(level - q).min() < 90 and not ((z > q + 8) & (z < q + 185)).any()]
    return out


def collision(m):
    """The solid triangles of a model of the library."""
    b = open(os.path.join(A.ROOT, 'mapmaker/web/assets/m', m['file'] + '.bin'), 'rb').read(); nv, ni, nc, nt = struct.unpack_from('<4I', b)
    pos = np.frombuffer(b, '<f4', nv * 3, 16).reshape(-1, 3); o = 16 + nv * 32; cv = np.frombuffer(b, '<f4', nc * 3, o).reshape(-1, 3)
    return {'simple': cv, 'exact': pos}.get(m['solid'], np.zeros((0, 3)))[np.frombuffer(b, '<u4', nt, o + 12 * nc)].reshape(-1, 3, 3) if nt else np.zeros((0, 3, 3))


def box_of(p, i):
    """A volume's box: (middle, half size, yaw), or None for a tilted one."""
    q = props(p, i); m = props(p, q['BrushComponent'] - 1).get('Brush', 0) if q.get('BrushComponent', 0) > 0 else q.get('Brush', 0)
    if not m or m < 0: return None
    e = p.exports[m - 1]; b = struct.unpack_from('<6f', p.d, A.tagged(p, e['off'] + 4)[1]); r = deg(q.get('Rotation', (0, 0, 0))); s = np.array(q.get('DrawScale3D', (1, 1, 1))) * q.get('DrawScale', 1.0)
    if r[0] or r[2]: return None
    mid = np.array(q.get('Location', (0, 0, 0))) + ((np.array(b[:3]) - np.array(q.get('PrePivot', (0, 0, 0)))) * s) @ axes(r[1], 0, 0); return mid, np.abs(np.array(b[3:]) * s), r[1]


def convert(name):
    title, main, sky, door_layer, spawn_layer = MAPS[name]; data = json.load(open(os.path.join(A.ROOT, 'mapmaker/web/assets/assets.json')))
    lib = {m['id'].lower(): m for m in data['models']}; notes, items, tris, lost, solid = [], [], [], {}, {}
    for n in layers(main):
        for cls, model, own, at, (yaw, pitch, roll), s, opt in meshes(layer(n)):
            m = lib.get(model.lower())
            if SKY.search(model): continue
            if not m: lost[model] = lost.get(model, 0) + 1; continue
            lo, hi = np.array(m['lo']), np.array(m['hi']); X = axes(yaw, pitch, roll); pivot = np.array([*(lo + hi)[:2] / 2, lo[2]]); c = at + (pivot * s) @ X
            it = dict(type='prop', model=m['id'], x=c[0], y=c[1], z=c[2], yaw=yaw, pitch=pitch, roll=roll, sx=round(float(s[0]), 4), sy=round(float(s[1]), 4), sz=round(float(s[2]), 4))
            own = {str(k): v for k, v in own.items() if v in data['materials'] and k < len(m['mats'])}
            if own: it['mats'] = own
            if opt['thru']: it['thru'] = True
            if opt['noshadow']: it['noshadow'] = True
            if cls == 'InterpActor' and m['id'] in SLIDE['breaks'] and not opt['thru']: it['breaks'] = True      # glass and screens that can be shot, as in the original
            items.append(it)
            if not opt['thru']:
                if model not in solid: solid[model] = collision(m)
                tris.append((solid[model] * s) @ X + at)
        items += lamps(layer(n))
    cover = []
    for n in layers(main):
        for cls, _, i in actors(layer(n)):
            q = props(layer(n), i) if cls == 'CoverLink' else {}
            if cls == 'CoverLink' and 'Location' in q: cover.append([*q['Location'], deg(q.get('Rotation', (0, 0, 0)))[1]])
            if cls == 'BlockingVolume':                          # invisible walls that keep players inside
                b = box_of(layer(n), i)
                if b and max(b[1]) < 9000: items.append(dict(type='block', mat='Invisible', x=b[0][0], y=b[0][1], z=b[0][2] - b[1][2], yaw=b[2], w=round(float(b[1][0]) * 2), d=round(float(b[1][1]) * 2), h=round(float(b[1][2]) * 2)))
    tris = np.concatenate(tris).astype(np.float32)
    if door_layer: items += doors(door_layer, lib, notes)
    people = []
    for cls, _, i in actors(layer(spawn_layer)):
        if not cls.endswith('PlayerStart'): continue
        q = props(layer(spawn_layer), i); at = q.get('Location', (0, 0, 0)); yaw = deg(q.get('Rotation', (0, 0, 0)))[1]; enemy = cls == 'TDTeamPlayerStart' and bool(q.get('bDefenderSpot'))
        if q.get('bEnabled') is False or not enemy and q.get('InsertionTag', 'InsertionA') != 'InsertionA': continue
        spot = next(((dx, dy, h) for dx, dy in ((0, 0), (25, 0), (-25, 0), (0, 25), (0, -25)) for up in (0, 70) for h in [ground(tris, at[0] + dx, at[1] + dy, at[2] + up)] if h is not None), None)
        if not spot: notes.append('no floor under %s at %d, %d, %d' % (cls, *at)); continue
        at, z = (at[0] + spot[0], at[1] + spot[1]), spot[2]
        if any(math.dist((at[0], at[1], z), (o['x'], o['y'], o['z'])) < 72 for o in people): continue
        people.append(dict(type='enemy' if enemy else 'player', x=at[0], y=at[1], z=z, yaw=yaw))
    items += sorted(people, key=lambda p: p['type'] == 'enemy')
    # To the middle of the drawing, with the lowest used floor at height 0. Storeys are where people stand.
    a = np.array([[p['x'], p['y'], p['z']] for p in people]); mid = np.round((a[:, :2].min(0) + a[:, :2].max(0)) / 2 / 256) * 256; low = float(a[:, 2].min()); floors = []
    for z in sorted(a[:, 2] - low):
        if not floors or z > floors[-1] + 170: floors.append(float(z))
    items = [it for it in items if math.dist((it['x'], it['y']), mid) < 30000]             # mountains on the horizon are drawn by the sky here
    for k, it in enumerate(items, 1):
        it['id'] = k; it['x'] = round(float(it['x'] - mid[0]), 2); it['y'] = round(float(it['y'] - mid[1]), 2); it['z'] = round(float(it['z'] - low), 2)
    count = sum(p['type'] == 'enemy' for p in people); auto = count <= 12
    m = dict(version=1, name=name, stock=name, fastLight=True, levels=[round(f) for f in floors], enemies=dict(auto=auto, light=10, medium=12, heavy=7) if count >= 29 else dict(auto=True, light=5, medium=2, heavy=1), items=items, **({'sky': sky} if sky else {}))
    move = lambda v: [round(float(v[0] - mid[0])), round(float(v[1] - mid[1])), round(float(v[2] - low))]
    m['cover'] = [[*move(c), round(c[3])] for c in cover]
    m['floors'] = [move(q) for q in floor_points(tris, a)]
    b = a - [*mid, low]; m['bounds'] = [[round(v) for v in b.min(0) - (1200, 1200, 500)], [round(v) for v in b.max(0) + (1200, 1200, 1200)]]      # good light is worked out in here
    os.makedirs(OUT, exist_ok=True); json.dump(m, open(os.path.join(OUT, name + '.json'), 'w'), separators=(',', ':'))
    kinds = {t: sum(i['type'] == t for i in items) for t in ('prop', 'light', 'door', 'player', 'enemy')}
    far = np.abs(np.array([[i['x'], i['y']] for i in items])).max()
    return dict(name=name, title=title, **kinds), '%s %s cover %d, floor points %d, floors %s, reach %d%s%s' % (name, kinds, len(cover), len(m['floors']), m['levels'], far, ', not available: %s' % lost if lost else '', ', ' + '; '.join(sorted(set(notes))) if notes else '')


SLIDE = {}
def start(slide): SLIDE.update(slide)


if __name__ == '__main__':
    import subprocess
    js = "import('file:///%s/mapmaker/web/geometry.js').then(G=>console.log(JSON.stringify([...G.DOORS.AirLock.frame[0],Object.keys(G.BREAKS)])))" % A.ROOT.replace(os.sep, '/')
    v = json.loads(subprocess.check_output(['node', '-e', js])); slide = dict(x=v[1], y=v[2], z=v[3], turn=v[4], breaks=set(v[-1])); names = sys.argv[1:] or list(MAPS)
    with ProcessPoolExecutor(6, initializer=start, initargs=(slide,)) as ex: res = list(ex.map(convert, names))
    for _, text in res: print(text)
    if not sys.argv[1:]: json.dump([r for r, _ in res], open(os.path.join(OUT, 'index.json'), 'w'), indent=1)
