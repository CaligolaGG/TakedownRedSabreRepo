"""Prepares the test room's source files. Run it before the editor step.

It writes, from stock Killhouse files in our editor copy:
  TDX_Wrapper.umap wrapper: stock logic (layer loading, loading movie, match start). Contents are cleared in the editor.
  <MAP>_...umap    two empty layers and two spawn layers (Team Deathmatch, Last Man Standing)
  work/<MAP>.t3d   the room itself: brushes and lights, as Unreal text
  work/<MAP>-build.txt   the commands for tools/ued-exec.ps1
"""
import os
import struct
import sys
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import materials
from upk import Package

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, 'editor', 'TakedownGame', 'Content', 'Maps')
WORK = os.path.join(ROOT, 'work')
MAP = 'TDX_TestRoom'
WRAPPER = 'TDX_Wrapper'   # the prepared template; the editor saves the finished map as MAP

# Layer names live in the wrapper's name table, so each new name must be exactly as long as the old one.
RENAME = {
    'TD05_KillHouse_StructuresPvP': 'TDX_TestRoom_GeometryLayer01',
    'TD05PvPD_S_layout': 'TDX_TestRoom_layt',
    'TD05PvPD_S_teamdm': 'TDX_TestRoom_tdm1',
    'TD05PvPD_S_lastman': 'TDX_TestRoom_lms01',
}

HALF = 1200      # half the room's width and length, in Unreal units
HEIGHT = 400
WALL = 32
# Only use packages whose ID matches the game's; tools/install_map.py checks this.
FLOOR_MAT = WALL_MAT = BOX_MAT = 'EngineMaterials.DefaultMaterial'


def load(name):
    path = os.path.join(MAPS, name + '.umap')
    p = Package(path)
    raw = bytearray(open(path, 'rb').read())
    if bytes(raw) != p.d:
        raise SystemExit(name + ': source map is compressed, cannot patch it in place')
    return p, raw


def new_guid(p, raw):
    old = bytes.fromhex(p.guid)
    at = raw.index(old)
    raw[at:at + 16] = uuid.uuid4().bytes


def save(name, raw):
    with open(os.path.join(MAPS, name + '.umap'), 'wb') as f:
        f.write(raw)


def make_wrapper():
    p, raw = load('TD05PvP_KillHouse')
    for old, new in RENAME.items():
        assert len(old) == len(new), (old, new)
        a = struct.pack('<i', len(old) + 1) + old.encode() + b'\0'
        b = struct.pack('<i', len(new) + 1) + new.encode() + b'\0'
        # Once in the name table, and once in the header's list of extra packages to cook.
        assert 1 <= raw.count(a) <= 2, (old, raw.count(a))
        raw[:] = raw.replace(a, b)
    new_guid(p, raw)
    save(WRAPPER, raw)


def make_empty(name):
    p, raw = load('TD05_S_FX')
    new_guid(p, raw)
    save(name, raw)


def make_spawns(source, name, place):
    p, raw = load(source)
    idx = {n: i for i, n in enumerate(p.names)}
    loc = struct.pack('<8i', idx['Location'], 0, idx['StructProperty'], 0, 12, 0, idx['Vector'], 0)
    rot = struct.pack('<8i', idx['Rotation'], 0, idx['StructProperty'], 0, 12, 0, idx['Rotator'], 0)
    starts = [e for e in p.exports if p.cls(e) == 'TDTeamPlayerStart']
    for n, e in enumerate(starts):
        props = {q[0]: q[3] for q in p.props(e)}
        x, y, yaw = place(n, len(starts), props.get('TeamNumber', 0))
        for key, val in ((loc, struct.pack('<3f', x, y, 80.0)), (rot, struct.pack('<3i', 0, yaw, 0))):
            at = raw.find(key, e['off'], e['off'] + e['size'])
            if at < 0:
                raise SystemExit('%s: %s has no location or rotation to patch' % (source, e['name']))
            raw[at + 32:at + 44] = val
    new_guid(p, raw)
    save(name, raw)
    return len(starts)


def tdm_place():
    count = {0: 0, 1: 0}

    def place(n, total, team):
        k = count[team]; count[team] += 1
        x = (k % 3 - 1) * 150
        y = 1000 - (k // 3) * 150
        return (x, y, -16384) if team == 0 else (x, -y, 16384)
    return place


def lms_place(n, total, team):
    cols = 4
    step = 2 * (HALF - 200) / (cols - 1)
    return (n % cols) * step - (HALF - 200), (n // cols % 4) * step - (HALF - 200), 0


def static_light(name, x, y, z, radius=1400, bright=1.0, color=(255, 244, 229)):
    """A light that is baked into the map by BUILDLIGHTING."""
    return ["      Begin Actor Class=PointLight Name=%s Archetype=PointLight'Engine.Default__PointLight'" % name,
            "         Begin Object Class=PointLightComponent Name=PointLightComponent0 ObjName=PointLightComponent_%s Archetype=PointLightComponent'Engine.Default__PointLight:PointLightComponent0'" % name,
            '            Radius=%f' % radius, '            Brightness=%f' % bright,
            '            LightColor=(B=%d,G=%d,R=%d,A=0)' % color[::-1],
            '         End Object',
            '         Location=(X=%f,Y=%f,Z=%f)' % (x, y, z),
            '      End Actor']


def spot_light(name, l, color):
    """A lamp that shines in one direction, baked like the others."""
    u = lambda d: int(round(d * 65536 / 360)) & 65535
    return ["      Begin Actor Class=SpotLight Name=%s Archetype=SpotLight'Engine.Default__SpotLight'" % name,
            "         Begin Object Class=SpotLightComponent Name=SpotLightComponent0 ObjName=SpotLightComponent_%s Archetype=SpotLightComponent'Engine.Default__SpotLight:SpotLightComponent0'" % name,
            '            InnerConeAngle=%f' % l['inner'], '            OuterConeAngle=%f' % l['spot'], '            Radius=%f' % l['radius'], '            Brightness=%f' % l['bright'],
            '            LightColor=(B=%d,G=%d,R=%d,A=0)' % color[::-1], '         End Object', '         Location=(X=%f,Y=%f,Z=%f)' % (l['x'], l['y'], l['z']),
            '         Rotation=(Pitch=%d,Yaw=%d,Roll=0)' % (u(l['pitch']), u(l['yaw'])), '      End Actor']


def volume(cls, name, lo, hi):
    """A box-shaped volume actor, written like a brush."""
    L = box(name, lo, hi, 'None')
    L[0] = "      Begin Actor Class=%s Name=%s Archetype=%s'Engine.Default__%s'" % (cls, name, cls, cls)
    return [s for s in L if 'CsgOper' not in s]


def box(name, lo, hi, mat):
    """An additive box brush, with outward-facing polygons."""
    (x0, y0, z0), (x1, y1, z1) = lo, hi
    faces = [
        ((0, 0, 1), [(x0, y0, z1), (x0, y1, z1), (x1, y1, z1), (x1, y0, z1)], (1, 0, 0), (0, 1, 0)),
        ((0, 0, -1), [(x0, y1, z0), (x0, y0, z0), (x1, y0, z0), (x1, y1, z0)], (1, 0, 0), (0, 1, 0)),
        ((0, 1, 0), [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (1, 0, 0), (0, 0, -1)),
        ((0, -1, 0), [(x1, y0, z0), (x0, y0, z0), (x0, y0, z1), (x1, y0, z1)], (1, 0, 0), (0, 0, -1)),
        ((1, 0, 0), [(x1, y1, z0), (x1, y0, z0), (x1, y0, z1), (x1, y1, z1)], (0, 1, 0), (0, 0, -1)),
        ((-1, 0, 0), [(x0, y0, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0, z1)], (0, 1, 0), (0, 0, -1)),
    ]
    s = 1.0
    own = mat in materials.LIBRARY
    if own:   # one of our materials: scale it, and line it up across neighbouring blocks
        s, mat = materials.uv_scale(mat), materials.name(mat)
    v = lambda q: ','.join('%+013.6f' % c for c in q)
    out = ["      Begin Actor Class=Brush Name=%s Archetype=Brush'Engine.Default__Brush'" % name,
           '         CsgOper=CSG_Add',
           '         Begin Brush Name=Model_%s' % name,
           '            Begin PolyList']
    for link, (n, vs, u, w) in enumerate(faces):
        # Stock maps wind every face so that the cross product points along the normal.
        # Wound the other way, the editor flips the face and the block is not solid.
        a, b, c = vs[:3]
        e1 = [b[i] - a[i] for i in range(3)]; e2 = [c[i] - b[i] for i in range(3)]
        cr = (e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0])
        if sum(cr[i] * n[i] for i in range(3)) < 0:
            vs = vs[::-1]
        out += ['               Begin Polygon Texture=%s Link=%d ShadowMapScale=16.000000' % (mat, link),
                '                  Origin   ' + v((0, 0, 0) if own else vs[0]), '                  Normal   ' + v(n),
                '                  TextureU ' + v([c * s for c in u]), '                  TextureV ' + v([c * s for c in w])]
        out += ['                  Vertex   ' + v(q) for q in vs]
        out += ['               End Polygon']
    out += ['            End PolyList', '         End Brush', "         Brush=Model'Model_%s'" % name,
            '      End Actor']
    return out


def light(name, x, y, z, radius=1400, bright=1.2):
    return ["      Begin Actor Class=PointLightMovable Name=%s Archetype=PointLightMovable'Engine.Default__PointLightMovable'" % name,
            "         Begin Object Class=PointLightComponent Name=PointLightComponent0 ObjName=PointLightComponent_%s Archetype=PointLightComponent'Engine.Default__PointLightMovable:PointLightComponent0'" % name,
            '            Radius=%f' % radius, '            Brightness=%f' % bright,
            '         End Object',
            '         Location=(X=%f,Y=%f,Z=%f)' % (x, y, z),
            '      End Actor']


def make_t3d():
    H, W, Z = HALF, WALL, HEIGHT
    o = H + W
    L = ['Begin Map', '   Begin Level NAME=PersistentLevel']
    L += box('Floor', (-o, -o, -W), (o, o, 0), FLOOR_MAT)
    L += box('Ceiling', (-o, -o, Z), (o, o, Z + W), WALL_MAT)
    L += box('WallN', (-o, H, 0), (o, o, Z), WALL_MAT)
    L += box('WallS', (-o, -o, 0), (o, -H, Z), WALL_MAT)
    L += box('WallE', (H, -H, 0), (o, H, Z), WALL_MAT)
    L += box('WallW', (-o, -H, 0), (-H, H, Z), WALL_MAT)
    for i, (x, y, w, d, h) in enumerate([(0, 0, 500, 32, 220), (-650, 350, 200, 200, 90), (650, -350, 200, 200, 90),
                                         (-600, -450, 32, 400, 220), (600, 450, 32, 400, 220)]):
        L += box('Cover%d' % i, (x - w / 2, y - d / 2, 0), (x + w / 2, y + d / 2, h), BOX_MAT)
    for i, (x, y) in enumerate([(-600, -600), (600, -600), (-600, 600), (600, 600)]):
        L += light('RoomLight%d' % i, x, y, HEIGHT - 60)
    L += ['   End Level', 'Begin Surface', 'End Surface', 'End Map', '']
    with open(os.path.join(WORK, MAP + '.t3d'), 'w', newline='\r\n') as f:
        f.write('\n'.join(L))


def make_commands():
    lines = ['ACTOR SELECT ALL', 'DELETE',
             'MAP IMPORTADD FILE="%s"' % os.path.join(WORK, MAP + '.t3d'),
             'MAP REBUILD', '@SAVEAS ' + os.path.join(MAPS, MAP + '.umap')]
    with open(os.path.join(WORK, MAP + '-build.txt'), 'w') as f:
        f.write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True)
    if os.path.exists(os.path.join(MAPS, MAP + '.umap')):   # our own earlier build
        os.remove(os.path.join(MAPS, MAP + '.umap'))
    make_wrapper()
    make_empty(RENAME['TD05_KillHouse_StructuresPvP'])
    make_empty(RENAME['TD05PvPD_S_layout'])
    print('team deathmatch spawns:', make_spawns('TD05PvPD_S_teamdm', RENAME['TD05PvPD_S_teamdm'], tdm_place()))
    print('last man standing spawns:', make_spawns('TD05PvPD_S_lastman', RENAME['TD05PvPD_S_lastman'], lms_place))
    make_t3d()
    make_commands()
    print('ready:', MAP)
