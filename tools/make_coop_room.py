"""Prepares the co-op (Tango Hunt) map's source files. Run it before the editor step.

Layout: a 3x3 grid of rooms. Players start in the south-west room, enemies spawn in the six rooms that are not next to it.
Same method as make_test_room.py, but the wrapper is the stock Tango Hunt map TD052_KillHouse_TH.
"""
import os
import random
import struct
import sys

import make_test_room as base
import materials
from make_test_room import MAPS, WORK, box, load, new_guid, save, static_light, volume

MAP = 'TDX_CoopRoom'
base.WRAPPER = WRAPPER = 'TDX_WrapperCoop'
TEMPLATE = 'TDX_TemplateCoop'   # the wrapper after one clean save in the editor; rooms are imported into this
base.RENAME = RENAME = {
    'TD052_S_KillHouse_Struc_TH': 'TDX_CoopRoom_GeometryLay01',
    'TD05D_Killhouse_TH_tangohunt': 'TDX_CoopRoom_TangoHuntLayer1',
}

HALF = 1600          # half the building's width and length
CELL = 2 * HALF / 3
HEIGHT = 320
WALL = 32
INNER = 16           # inner wall thickness
DOOR = 170           # doorway width
FLOOR, CEILING, OUTER, PARTITION, COVER = 'FloorTile', 'CeilingPanel', 'Concrete', 'WallPanel', 'Plywood'   # see materials.py
BRIGHTNESS = 0.4     # of each room's light, before bounced light is added
CELLS = [((i - 1) * CELL, (j - 1) * CELL) for j in range(3) for i in range(3)]
START = CELLS[0]


def make_wrapper():
    p, raw = load('TD052_KillHouse_TH')
    print('stock objects cleared:', clear_actors(p, raw))
    for old, new in RENAME.items():
        assert len(old) == len(new), (old, new)
        a = struct.pack('<i', len(old) + 1) + old.encode() + b'\0'
        b = struct.pack('<i', len(new) + 1) + new.encode() + b'\0'
        assert 1 <= raw.count(a) <= 2, (old, raw.count(a))
        raw[:] = raw.replace(a, b)
    new_guid(p, raw)
    save(WRAPPER, raw)


def clear_actors(p, raw):
    """Blanks every entry in the level's actor list except WorldInfo and the default brush.

    The editor drops unlisted actors when it saves. Its own SELECT ALL + DELETE does nothing on this map.
    """
    lv = next(e for e in p.exports if p.cls(e) == 'Level')
    refs = [i + 1 for i, e in enumerate(p.exports) if p.cls(e) == 'WorldInfo']
    d = p.d
    for o in range(lv['off'], lv['off'] + 400):
        n, first = struct.unpack_from('<ii', d, o)
        if first == refs[0] and 2 < n < 100000:
            break
    else:
        raise SystemExit('actor list not found')
    cleared = 0
    for k in range(n):
        at = o + 4 + 4 * k
        r = struct.unpack_from('<i', d, at)[0]
        if not 0 <= r <= len(p.exports):
            raise SystemExit('actor list looks wrong at entry %d' % k)
        if r and k > 1:
            raw[at:at + 4] = b'\0\0\0\0'; cleared += 1
    keep = [p.cls(p.exports[struct.unpack_from('<i', d, o + 4 + 4 * k)[0] - 1]) for k in (0, 1)]
    if keep != ['WorldInfo', 'Brush']:
        raise SystemExit('unexpected first actors: %s' % keep)
    return cleared


def make_spawn_layer():
    p, raw = load('TD05D_Killhouse_TH_tangohunt')
    idx = {n: i for i, n in enumerate(p.names)}
    loc = struct.pack('<8i', idx['Location'], 0, idx['StructProperty'], 0, 12, 0, idx['Vector'], 0)
    rot = struct.pack('<8i', idx['Rotation'], 0, idx['StructProperty'], 0, 12, 0, idx['Rotator'], 0)
    rng = random.Random(1)
    ring = [(-350, -350), (350, 350), (-350, 350), (350, -350), (0, 350), (0, -350), (350, 0), (-350, 0)]
    # No enemies in the start room or in the two rooms next to it: they would shoot the players as they appear.
    enemy = [(cx + dx, cy + dy) for dx, dy in ring for cx, cy in CELLS
             if abs(cx - START[0]) + abs(cy - START[1]) > CELL * 1.5]
    player = [(START[0] + dx, START[1] + dy) for dx in (-300, -150, 0) for dy in (-300, -120)]
    used = {'TDTeamPlayerStart': 0, 'TDPlayerStart': 0, 'InterpActor': 0}
    for e in p.exports:
        c = p.cls(e)
        if c not in used:
            continue
        n = used[c]; used[c] += 1
        if c == 'TDTeamPlayerStart':
            x, y = enemy[n]; z = 80; yaw = rng.randrange(65536)
        elif c == 'TDPlayerStart':
            x, y = player[n]; z = 80; yaw = 8192
        else:   # the stock insertion markers: park them under the floor
            x, y, z, yaw = 0, 0, -400, 0
        for key, val, needed in ((loc, struct.pack('<3f', x, y, z), True), (rot, struct.pack('<3i', 0, yaw, 0), False)):
            at = raw.find(key, e['off'], e['off'] + e['size'])
            if at >= 0:
                raw[at + 32:at + 44] = val
            elif needed:
                raise SystemExit('no location to patch on ' + e['name'])
    new_guid(p, raw)
    save(RENAME['TD05D_Killhouse_TH_tangohunt'], raw)
    return used


def simple_actor(cls, name, x, y, z, yaw=0, extra=()):
    pkg = 'TakedownGame' if cls.startswith('TD') else 'Engine'
    return ["      Begin Actor Class=%s Name=%s Archetype=%s'%s.Default__%s'" % (cls, name, cls, pkg, cls),
            *['         ' + s for s in extra],
            '         Location=(X=%f,Y=%f,Z=%f)' % (x, y, z),
            '         Rotation=(Pitch=0,Yaw=%d,Roll=0)' % yaw,
            '      End Actor']


def make_t3d():
    H, Z = HALF, HEIGHT
    o = H + WALL
    L = ['Begin Map', '   Begin Level NAME=PersistentLevel']
    L += materials.holder((FLOOR, CEILING, OUTER, PARTITION, COVER))
    L += box('Floor', (-o, -o, -WALL), (o, o, 0), FLOOR)
    L += box('Ceiling', (-o, -o, Z), (o, o, Z + WALL), CEILING)
    L += box('WallN', (-o, H, 0), (o, o, Z), OUTER)
    L += box('WallS', (-o, -o, 0), (o, -H, Z), OUTER)
    L += box('WallE', (H, -H, 0), (o, H, Z), OUTER)
    L += box('WallW', (-o, -H, 0), (-H, H, Z), OUTER)
    t = INNER / 2
    n = 0
    for w in (-CELL / 2, CELL / 2):          # two inner walls each way, with a doorway in every room
        doors = [c for c in (-CELL, 0, CELL)]
        edges = [-H] + [v for d in doors for v in (d - DOOR / 2, d + DOOR / 2)] + [H]
        for a, b in zip(edges[::2], edges[1::2]):
            L += box('InnerX%d' % n, (w - t, a, 0), (w + t, b, Z), PARTITION)
            # split where the crossing walls run, so brushes never overlap
            cuts = [a] + [c for s in (-CELL / 2, CELL / 2) for c in (s - t, s + t) if a < c < b] + [b]
            for k in range(0, len(cuts), 2):
                L += box('InnerY%d_%d' % (n, k), (cuts[k], w - t, 0), (cuts[k + 1], w + t, Z), PARTITION)
            n += 1
    c = 0
    for i, (cx, cy) in enumerate(CELLS):
        L += static_light('RoomLight%d' % i, cx, cy, Z - 50, 900, BRIGHTNESS)
        if (cx, cy) == START:
            continue
        s, h = 90, (90 if i % 2 else 200)
        L += box('Cover%d' % i, (cx - s, cy - s, 0), (cx + s, cy + s, h), COVER)
        # A cover point on each side, facing the box. The path builder snaps them to it.
        for dx, dy, yaw in ((-1, 0, 0), (1, 0, 32768), (0, -1, 16384), (0, 1, 49152)):
            L += simple_actor('CoverLink', 'RoomCover_%d' % c, cx + dx * (s + 100), cy + dy * (s + 100), 58, yaw)
            c += 1
    L += volume('LightmassImportanceVolume', 'RoomImportance', (-o, -o, -WALL), (o, o, Z + WALL))
    # Players who chose insertion point B in their profile need spawns too, or they could appear among the enemies.
    for k in range(6):
        L += simple_actor('TDPlayerStart', 'StartB_%d' % k, START[0] + 150 + 150 * (k % 2), START[1] - 300 + 180 * (k // 2), 80,
                          8192, ['InsertionTag="InsertionB"'])
    L += simple_actor('Pylon', 'RoomPylon', START[0], START[1] + 250, 50, 0, ['ExpansionRadius=4000.000000'])
    L += ['   End Level', 'Begin Surface', 'End Surface', 'End Map', '']
    with open(os.path.join(WORK, MAP + '.t3d'), 'w', newline='\r\n') as f:
        f.write('\n'.join(L))
    return c


def make_commands():
    lines = ['MAP IMPORTADD FILE="%s"' % os.path.join(WORK, MAP + '.t3d'),
             '@IDLE 600', 'MAP REBUILD', '@IDLE 600', 'BUILDPATHS', '@WAITLOG 5400 Navigation mesh built successfully', '@IDLE 1500', 'BUILDLIGHTING', '@CLICK Lighting Build Options|OK',
             '@WAITLOG 10800 Lightmap texture memory', '@IDLE 600',
             '@SAVEAS ' + os.path.join(MAPS, MAP + '.umap')]
    with open(os.path.join(WORK, MAP + '-build.txt'), 'w') as f:
        f.write('\n'.join(lines) + '\n')


if __name__ == '__main__':
    os.makedirs(WORK, exist_ok=True)
    if '--template' in sys.argv:   # one-time step, see tools/build-map.ps1
        make_wrapper()
        with open(os.path.join(WORK, TEMPLATE + '-build.txt'), 'w') as f:
            f.write('@SAVEAS ' + os.path.join(MAPS, TEMPLATE + '.umap') + '\n')
        sys.exit()
    if os.path.exists(os.path.join(MAPS, MAP + '.umap')):   # our own earlier build
        os.remove(os.path.join(MAPS, MAP + '.umap'))
    base.make_empty(RENAME['TD052_S_KillHouse_Struc_TH'])
    print('spawns:', make_spawn_layer())
    print('cover points:', make_t3d())
    make_commands()
    print('ready:', MAP)
