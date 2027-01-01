"""Turns a map from the map maker into source files for the editor. Run it before the editor step.

usage: python make_maker_map.py <name>      reads work/TDX_<name>.json, written by mapmaker/server.py
The map's boxes were already worked out by mapmaker/web/geometry.js; this only writes them down for Unreal.
"""
import glob
import json
import math
import os
import re
import struct
import sys

import numpy as np

import assets
import breaks
import goals
import make_test_room as base
import materials
import patrols
import skies
import substitute
from make_coop_room import simple_actor
from make_test_room import MAPS, WORK, load, new_guid, save, spot_light, static_light, volume
from upk import Package

NAME = sys.argv[1]
MAP = 'TDX_' + NAME
BASE = 'TDX_MakerBase'      # stock Tango Hunt logic with this map's layer names; the editor opens it and saves it as MAP
# Layer names must be exactly as long as the ones they replace.
DOORS = ('TDX_%s_Doors' % NAME).ljust(26, '0')
SPAWNS = ('TDX_%s_Spawn' % NAME).ljust(28, '0')           # empty, or doors 26 to 50
MORE, MORE_WAS = ('TDX_%s_Doors2' % NAME).ljust(20, '0'), 'TD05A_S_AmbientAudio'      # doors 51 to 75: takes the place of the Killhouse's background sounds
PER_LAYER = 25
DOOR_SOURCE, HINGE, VOLUME = 'TD05AD_S_Doors', (-71.7, 2.6, 2.0), (-8.655, 17.193, 143.9)     # hinge in the opening; use area from the hinge


def spin(x, y, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return x * c - y * s, x * s + y * c


def unr(deg):
    return int(round(deg * 65536 / 360)) & 65535


def make_base(more=False):
    p, raw = load('TDX_TemplateCoop')
    for old, new in [('TDX_CoopRoom_GeometryLay01', DOORS), ('TDX_CoopRoom_TangoHuntLayer1', SPAWNS)] + ([(MORE_WAS, MORE)] if more else []):
        a, b = old.encode() + b'\0', new.encode() + b'\0'
        if len(a) != len(b) or not raw.count(a):
            raise SystemExit('cannot name the layer ' + new)
        raw[:] = raw.replace(a, b)
    new_guid(p, raw)
    save(BASE, raw)


# ---------- doors: a stock layer of 25 working doors, moved to where they are needed ----------
def replace_object(p, raw, index, body):
    """Gives an object new contents, stored at the end of the file."""
    e = p.exports[index]; n = struct.unpack_from('<i', raw, 12)[0]
    at = struct.unpack_from('<7i', raw, 16 + (n if n >= 0 else -2 * n) + 4)[3]          # export table
    for _ in range(index):
        at += 48 + 4 * struct.unpack_from('<i', raw, at + 44)[0] + 20
    if struct.unpack_from('<2i', raw, at + 32) != (e['size'], e['off']):
        raise SystemExit('unexpected export table')
    struct.pack_into('<2i', raw, at + 32, len(body), len(raw))
    raw += body


def add_models(name, models, target):
    """Lets a package refer to more models: longer lists of names and imports, stored at its end. -> {model: reference}"""
    p, raw = load(name); n = struct.unpack_from('<i', raw, 12)[0]; head = 16 + (n if n >= 0 else -2 * n) + 4
    counts = list(struct.unpack_from('<7i', raw, head)); names, new, refs = list(p.names), [], {}
    old = {p.ref(-k - 1).lower(): -k - 1 for k in range(len(p.imports))}

    def name_id(s):
        if s not in names: names.append(s)
        return names.index(s)
    for s in ('StaticMesh', 'ObjectProperty', 'DrawScale3D', 'StructProperty', 'Vector'):
        name_id(s)
    for m in models:
        parts = m.split('.'); outer = 0
        for k in range(len(parts)):
            path = '.'.join(parts[:k + 1]).lower()
            if path not in old:
                kind = ('Core', 'Package') if k < len(parts) - 1 else ('Engine', 'StaticMesh')
                new.append((name_id(kind[0]), 0, name_id(kind[1]), 0, outer, name_id(parts[k]), 0)); old[path] = -len(p.imports) - len(new)
            outer = old[path]
        refs[m] = outer
    end = struct.unpack_from('<Q', raw, counts[1] + 4 + len(p.names[0]) + 1)[0]        # the flags every name carries
    at = counts[1]
    for _ in p.names:
        at = p._str(at)[1] + 8
    table = bytes(raw[counts[1]:at]) + b''.join(struct.pack('<i', len(s) + 1) + s.encode() + b'\0' + struct.pack('<Q', end) for s in names[len(p.names):])
    imports = bytes(raw[counts[5]:counts[5] + 28 * len(p.imports)]) + b''.join(struct.pack('<7i', *v) for v in new)
    counts[0], counts[1] = len(names), len(raw); raw += table
    counts[4], counts[5] = len(p.imports) + len(new), len(raw); raw += imports
    struct.pack_into('<7i', raw, head, *counts); save(target, raw)
    return refs


def set_leaf(p, raw, index, ref=0):
    """Prepares a door leaf: its own model if wanted, and no baked light. The stock leaves carry shadows from another room; the editor
    bakes new ones, which is why the build saves the door layer again."""
    e = p.exports[index]; end = e['off'] + e['size']; names = {n: i for i, n in enumerate(p.names)}
    start = next(e['off'] + s for s in range(4, 80) if p._props(e['off'] + s, end))
    tag = lambda n, ty, data: struct.pack('<6i', names[n], 0, names[ty], 0, 0 if ty == 'BoolProperty' else len(data), 0) + data
    body, o, drop = raw[e['off']:start], start, {'IrrelevantLights', 'StaticMesh'}
    while True:                                             # keep the other properties
        n = p.nm(*struct.unpack_from('<ii', p.d, o))
        if n == 'None':
            break
        ta, _, size, _ = struct.unpack_from('<4i', p.d, o + 8); ty = p.names[ta]
        nxt = o + 24 + (8 if ty in ('StructProperty', 'ByteProperty') else 0) + (1 if ty == 'BoolProperty' else size)
        if n not in drop: body += raw[o:nxt]
        o = nxt
    if ref: body += tag('StaticMesh', 'ObjectProperty', struct.pack('<i', ref))
    replace_object(p, raw, index, bytes(body) + bytes(raw[o:o + 8]) + struct.pack('<i', 0))       # no baked light for any detail level


def place_actor(p, raw, index, loc, yaw, brush=0, scale=None):
    """Rewrites an actor with a new position, rotation and, for areas, another shape."""
    e = p.exports[index]; names = {n: i for i, n in enumerate(p.names)}
    end = e['off'] + e['size']
    start = next(e['off'] + s for s in range(4, 80) if p._props(e['off'] + s, end))
    head = lambda n, st: struct.pack('<8i', names[n], 0, names['StructProperty'], 0, 12, 0, names[st], 0)
    tags = {'Location': head('Location', 'Vector') + struct.pack('<3f', *loc), 'Rotation': head('Rotation', 'Rotator') + struct.pack('<3i', 0, unr(yaw), 0)}
    body, o = raw[e['off']:start], start                    # copy every other property as it is
    while True:
        n = p.nm(*struct.unpack_from('<ii', p.d, o))
        if n == 'None':
            break
        ta, _, size, _ = struct.unpack_from('<4i', p.d, o + 8); ty = p.names[ta]
        nxt = o + 24 + (8 if ty in ('StructProperty', 'ByteProperty') else 0) + (1 if ty == 'BoolProperty' else size)
        if n == 'Brush' and brush:
            body += raw[o:nxt - 4] + struct.pack('<i', brush)
        elif n not in tags and not (scale and n == 'DrawScale3D'):
            body += raw[o:nxt]
        o = nxt
    if scale:
        body += head('DrawScale3D', 'Vector') + struct.pack('<3f', *scale)
    body += tags['Location'] + tags['Rotation'] + raw[o:end]
    replace_object(p, raw, index, body)


def make_doors(doors, types, target):
    refs = add_models(DOOR_SOURCE, sorted({types[d['kind']]['model'] for d in doors if d.get('kind', 'Plywood') != 'Plywood'}), target)
    p, raw = load(target)
    where = {p.ref(i + 1): i for i in range(len(p.exports))}
    props = lambda i: {q[0]: q[3] for q in p.props(p.exports[i])}
    sets = []                                                # (door, use area) pairs of the "flip" prefab
    for i, e in enumerate(p.exports):
        if p.cls(e) == 'SeqVar_Object' and 'finalFlip_Seq' in p.ref(i + 1):
            o = where[props(i)['ObjValue']]
            if p.cls(p.exports[o]) == 'InterpActor':
                seq = p.ref(e['outer'])
                vol = next(where[props(k)['Originator']] for k, x in enumerate(p.exports)
                           if x['outer'] == e['outer'] and p.cls(x) == 'TDSeqEvent_DoorOpened')
                sets.append((o, vol, seq))
    charges = [i for i, e in enumerate(p.exports) if p.cls(e) == 'TDBreachChargePoint']
    others = [i for i, e in enumerate(p.exports) if p.cls(e) in ('InterpActor', 'TDDoorUseVolume') and i not in {x for s in sets for x in s[:2]}]
    if len(doors) > len(sets):
        raise SystemExit('too many doors: %d of %d' % (len(doors), len(sets)))
    park = lambda n: (-20000 + 700 * (n % 58), -20000, -30000 + 700 * (n // 58))            # spare ones wait far below the map
    # Use areas store their shape already turned, and some stock ones have no collision shape at all. So each one borrows
    # the shape of a complete stock door that faces the same way, and is moved until its centre is where it should be.
    shapes = {}
    for door, vol, _ in sets:
        v = props(vol); m, c = where[v['Brush']], where[v['BrushComponent']]
        if 'BrushAggGeom' not in props(c) or p.exports[c]['size'] < 500:          # small ones are empty: the door would never react
            continue
        mid = struct.unpack_from('<3f', p.d, assets.tagged(p, p.exports[m]['off'] + 4)[1])
        shapes.setdefault(round(props(door).get('Rotation', (0, 0, 0))[1] / 16384) % 4, (m, c, mid))
    for k in range(4):                                       # none is complete for unturned doors: the opposite one has the same size
        if k not in shapes:
            shapes[k] = shapes[(k + 2) % 4]
    mid = shapes[2][2]; centre = (VOLUME[0] - mid[0], VOLUME[1] - mid[1], VOLUME[2] + mid[2])       # from the hinge, unturned
    used = set()
    for n, (door, vol, _) in enumerate(sets):
        q = props(door); was, turn = q['Location'], q.get('Rotation', (0, 0, 0))[1] * 360 / 65536
        charge = min((c for c in charges if c not in used), key=lambda c: math.dist(props(c)['Location'], was))
        near = math.dist(props(charge)['Location'], was) < 260
        if n < len(doors):
            d = doors[n]; yaw = d['yaw']; hx, hy = spin(HINGE[0], HINGE[1], yaw)
            pos = (d['x'] + hx, d['y'] + hy, d['z'] + HINGE[2])
        else:
            yaw, pos = turn, park(n)
        low = (pos[0], pos[1], pos[2] - (doors[n].get('drop', 0) if n < len(doors) else 0))      # the leaf alone goes down to the floor
        kind = doors[n].get('kind', 'Plywood') if n < len(doors) else 'Plywood'
        if kind == 'Plywood':                                # as the prefab has it
            place_actor(p, raw, door, low, yaw); set_leaf(p, raw, where[props(door)['StaticMeshComponent']])
        else:
            t = types[kind]; place_actor(p, raw, door, low, yaw + t['turn'], scale=t['scale'])
            set_leaf(p, raw, where[props(door)['StaticMeshComponent']], refs[t['model']])
        m, c, mid = shapes[round(yaw / 90) % 4]; cx, cy = spin(centre[0], centre[1], yaw); ce = p.exports[c]
        place_actor(p, raw, vol, (pos[0] + cx - mid[0], pos[1] + cy - mid[1], pos[2] + centre[2] - mid[2]), 0, m + 1)
        replace_object(p, raw, where[props(vol)['BrushComponent']], bytes(p.d[ce['off']:ce['off'] + ce['size']]))
        if near:
            used.add(charge); c = props(charge)['Location']
            ox, oy = spin(c[0] - was[0], c[1] - was[1], yaw - turn)
            place_actor(p, raw, charge, (pos[0] + ox, pos[1] + oy, pos[2] + c[2] - was[2]), props(charge).get('Rotation', (0, 0, 0))[1] * 360 / 65536 + yaw - turn)
    n = len(sets)
    for i in others + [c for c in charges if c not in used]:
        place_actor(p, raw, i, park(n), 0); n += 1
    new_guid(p, raw)
    save(target, raw)
    check = Package(os.path.join(MAPS, target + '.umap'))     # read it back
    for i, e in enumerate(check.exports):
        if check.cls(e) in ('InterpActor', 'TDDoorUseVolume', 'TDBreachChargePoint') and not {'Location', 'Rotation'} <= {q[0] for q in check.props(e)}:
            raise SystemExit('door layer is damaged at ' + e['name'])
    return min(len(doors), len(sets))


# ---------- the map itself ----------
def brush(name, b):
    """An additive box that may be turned, with its texture lined up to the world."""
    c, h, A = b['c'], b['h'], axes(b); seen = b['mat'] != 'Invisible'; s = materials.uv_scale(b['mat']) if seen else 1.0
    v = lambda q: ','.join('%+013.6f' % x for x in q)
    turn = lambda q: tuple(sum(q[j] * A[j][k] for j in range(3)) for k in range(3))
    L = ["      Begin Actor Class=Brush Name=%s Archetype=Brush'Engine.Default__Brush'" % name, '         CsgOper=CSG_Add',
         '         Begin Brush Name=Model_%s' % name, '            Begin PolyList']
    if not seen: L[:2] = ["      Begin Actor Class=BlockingVolume Name=%s Archetype=BlockingVolume'Engine.Default__BlockingVolume'" % name]      # nobody sees it, nobody can pass
    link = 0
    for ax in range(3):
        u, w = [(1, 2), (0, 2), (0, 1)][ax]
        for sg in (1, -1):
            vs = []
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                q = [0, 0, 0]; q[ax] = sg * h[ax]; q[u] = i * h[u]; q[w] = j * h[w]; vs.append(q)
            if (sg > 0) != (ax != 1):                        # wind so that the cross product points along the normal
                vs = vs[::-1]
            n = [0, 0, 0]; n[ax] = sg; tu = [0, 0, 0]; tu[u] = s; tv = [0, 0, 0]; tv[w] = -s if ax < 2 else s
            L += ['               Begin Polygon %sLink=%d ShadowMapScale=16.000000' % ('Texture=%s ' % materials.name(b['mat']) if seen else '', link),
                  '                  Origin   ' + v((0, 0, 0)), '                  Normal   ' + v(turn(n)),
                  '                  TextureU ' + v(turn(tu)), '                  TextureV ' + v(turn(tv))]
            L += ['                  Vertex   ' + v([a + k for a, k in zip(turn(q), c)]) for q in vs]
            L += ['               End Polygon']; link += 1
    return L + ['            End PolyList', '         End Brush', "         Brush=Model'Model_%s'" % name, '      End Actor']


def axes(it):
    y, p, r = (math.radians(it.get(k, 0)) for k in ('yaw', 'pitch', 'roll'))
    cy, sy, cp, sp, cr, sr = math.cos(y), math.sin(y), math.cos(p), math.sin(p), math.cos(r), math.sin(r)
    return (cp * cy, cp * sy, sp), (sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp), (-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp)


def surfaces(it, info, own):
    """The materials that an object has instead of its model's: {surface: text}. own: those of the game's maps, from the library."""
    out = {int(k): "MaterialInstanceConstant'%s'" % (v[1] if v[0] == 'stock' else substitute.key_of(v)) for k, v in info.get('subs', {}).items()}
    for k, n in it.get('mats', {}).items():
        m = own.get(n)
        if m and int(k) < len(info['mats']):
            v = m.get('sub'); out[int(k)] = "%s'%s'" % ((m['cls'], n) if not v else ('MaterialInstanceConstant', v[1] if v[0] == 'stock' else substitute.key_of(v)))
    return out


def static_mesh(name, it, info, own={}, breaks=False):
    s = (it['sx'], it['sy'], it['sz']); lo, hi = info['lo'], info['hi']
    pivot = ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]); A = axes(it)
    at = [it['xyz'[k]] - sum(pivot[j] * s[j] * A[j][k] for j in range(3)) for k in range(3)]
    kind = 'InterpActor' if breaks else 'StaticMeshActor'
    return ["      Begin Actor Class=%s Name=%s Archetype=%s'Engine.Default__%s'" % (kind, name, kind, kind),
            "         Begin Object Class=StaticMeshComponent Name=StaticMeshComponent0 ObjName=StaticMeshComponent_%s Archetype=StaticMeshComponent'Engine.Default__%s:StaticMeshComponent0'" % (name, kind),
            "            StaticMesh=StaticMesh'%s'" % it['model'],
            *['            Materials(%d)=%s' % kv for kv in sorted(surfaces(it, info, own).items())], *(['            ForcedLodModel=1'] if 'subs' in info else []),
            *(['            bUsePrecomputedShadows=True', '            LightingChannels=(bInitialized=True,Static=True)', '            BlockRigidBody=True'] if breaks else []),
            *(['            CastShadow=False'] if it.get('noshadow') or breaks else []), *(['            CollideActors=False', '            BlockActors=False', '            BlockRigidBody=False', '         End Object', '         bCollideActors=False', '         bBlockActors=False'] if it.get('thru') else ['         End Object', '         bCollideActors=True', '         bBlockActors=True'] if breaks else ['         End Object']),
            '         Location=(X=%f,Y=%f,Z=%f)' % tuple(at),
            '         Rotation=(Pitch=%d,Yaw=%d,Roll=%d)' % (unr(it['pitch']), unr(it['yaw']), unr(it['roll'])),
            '         DrawScale3D=(X=%f,Y=%f,Z=%f)' % s, '      End Actor']


def sliding_door(n, d):
    """A door that opens by itself: moving parts, fixed frame and the area that notices people. tools/patrols.py adds the logic."""
    L = []
    for kind, parts in (('InterpActor', d['leaf']), ('StaticMeshActor', d['frame'])):
        for k, q in enumerate(parts):
            name = 'Slide%s_%d_%d' % ('Leaf' if kind == 'InterpActor' else 'Frame', n, k)
            L += ["      Begin Actor Class=%s Name=%s Archetype=%s'Engine.Default__%s'" % (kind, name, kind, kind),
                  "         Begin Object Class=StaticMeshComponent Name=StaticMeshComponent0 ObjName=StaticMeshComponent_%s Archetype=StaticMeshComponent'Engine.Default__%s:StaticMeshComponent0'" % (name, kind),
                  "            StaticMesh=StaticMesh'%s'" % q['model']]
            if kind == 'InterpActor':                        # as in Biolab: lit by the baked light, solid, and enemies know it as a door
                L += ['            bUsePrecomputedShadows=True', '            LightingChannels=(bInitialized=True,Static=True)', '         End Object',
                      '         bCollideActors=True', '         bBlockActors=%s' % (k == 0), '         bDoorThatBlocksAIWhenOpen=%s' % (k == 0)]
            else:
                L += ['         End Object']
            L += ['         Location=(X=%f,Y=%f,Z=%f)' % (q['x'], q['y'], q['z']), '         Rotation=(Pitch=0,Yaw=%d,Roll=0)' % unr(q['yaw']),
                  '         DrawScale3D=(X=%f,Y=%f,Z=%f)' % tuple(q['s']), '      End Actor']
    name = 'SlideArea_%d' % n
    return L + ["      Begin Actor Class=Trigger Name=%s Archetype=Trigger'Engine.Default__Trigger'" % name,
                "         Begin Object Class=CylinderComponent Name=CollisionCylinder ObjName=CylinderComponent_%s Archetype=CylinderComponent'Engine.Default__Trigger:CollisionCylinder'" % name,
                '            CollisionHeight=%f' % 128, '            CollisionRadius=%f' % d['reach'], '         End Object',
                '         bProjTarget=False', '         Location=(X=%f,Y=%f,Z=%f)' % (d['x'], d['y'], d['z'] + 128), '      End Actor']


def inside(b, x, y, margin=0.0):
    lx, ly = spin(x - b['c'][0], y - b['c'][1], -b['yaw'])
    return abs(lx) < b['h'][0] + margin and abs(ly) < b['h'][1] + margin


def stair_helpers(n, it, ramp):
    """The invisible ramp over the steps, on which everybody walks (ramp() in geometry.js; bullets, grenades' owners and bodies don't notice it), and guards along
    the sides and the back of the stair hole, which exist only while the editor works out where enemies can walk. Without them the walkway is a patchwork that
    enemies leave at the sides or get stuck on. Stairs that are too steep for a ramp get it for the walkways only.
    Below open stairs all of it ends just under the steps, so that everybody can go there. -> (names of the temporary ones, text)"""
    w, d, h = it['w'], it['d'], it['h']; n_steps = it.get('n', max(2, math.ceil(h / 16))); run, rise = w / n_steps, h / n_steps; G, UP, FREE = 8, 60, 40        # steps as in geometry.js
    box = lambda x0, x1, z0, z1: [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    low, end = -w / 2 + 8 * run / rise, w / 2 - FREE; hollow = it.get('open') and low < end        # low: where the underside, 8 below the steps, leaves the ground
    under = [(low, 0), (w / 2, h - 8)] if hollow else [(w / 2, 0)]
    guard = [(-w / 2, 0), (low, 0), (end, (end - low) * rise / run), (end, h + UP), (-w / 2, h + UP)] if hollow else box(-w / 2, end, 0, h + UP)
    shapes = [([(-w / 2 - run, 0), *under, (w / 2, h), (w / 2 - run, h)], -d / 2, d / 2), (guard, -d / 2 - G, -d / 2), (guard, d / 2, d / 2 + G),
              (box(-w / 2 - G, -w / 2, h - 16, h + UP), -d / 2 - G, d / 2 + G)]
    v = lambda q: ','.join('%+013.6f' % x for x in q)
    cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    unit = lambda a: [x / math.hypot(*a) for x in a]
    if it.get('prop'): shapes.pop()                          # an object that works as stairs has no hole that needs a guard at its back
    names, L = [], []
    for k, (side, y0, y1) in enumerate(shapes):
        at = lambda q, y: (*spin(q[0], y, it['yaw']), q[1]); stays = ramp and k == 0; name = ('StairRamp%d_%d' if stays else 'StairHelp%d_%d') % (n, k)
        if not stays: names.append(name)
        faces = [[at(q, y0) for q in side], [at(q, y1) for q in side[::-1]]]
        faces += [[at(a, y0), at(a, y1), at(b, y1), at(b, y0)] for a, b in zip(side, side[1:] + side[:1])]
        L += ["      Begin Actor Class=BlockingVolume Name=%s Archetype=BlockingVolume'Engine.Default__BlockingVolume'" % name,
              '         Begin Brush Name=Model_%s' % name, '            Begin PolyList']
        for i, p in enumerate(faces):
            u = unit([p[1][j] - p[0][j] for j in range(3)]); m = unit(cross(u, [p[2][j] - p[0][j] for j in range(3)]))
            L += ['               Begin Polygon Link=%d' % i, '                  Origin   ' + v(p[0]), '                  Normal   ' + v(m),
                  '                  TextureU ' + v(u), '                  TextureV ' + v(cross(m, u))]
            L += ['                  Vertex   ' + v(q) for q in p] + ['               End Polygon']
        L += ['            End PolyList', '         End Brush', "         Brush=Model'Model_%s'" % name, *([] if stays else ['         bCollideActors=False']),
              '         Location=(X=%f,Y=%f,Z=%f)' % (it['x'], it['y'], it['z']), '      End Actor']
    return names, L


def cover_points(solids, props, lib, avoid):
    """Places next to boxes, desks and so on where enemies can take cover."""
    things = [dict(b, z=b['c'][2] - b['h'][2]) for b in solids if b['role'] == 'block' and not b.get('part')]      # nobody hides behind a slanted one
    for it in props:
        i = lib[it['model']]; h = [(i['hi'][k] - i['lo'][k]) * it['s' + 'xyz'[k]] / 2 for k in range(3)]
        if i['solid'] != 'none' and not it['pitch'] and not it['roll'] and not it.get('as'):
            things.append(dict(c=[it['x'], it['y'], it['z'] + h[2]], h=h, yaw=it['yaw'], z=it['z'], role='prop'))
    out = []
    for t in things:
        if not (60 <= 2 * t['h'][2] <= 280 and 30 <= t['h'][0] <= 300 and 20 <= t['h'][1] <= 300):
            continue
        for ax, sg in ((0, -1), (0, 1), (1, -1), (1, 1)):
            q = [0, 0]; q[ax] = sg * (t['h'][ax] + 60); dx, dy = spin(q[0], q[1], t['yaw']); x, y = t['c'][0] + dx, t['c'][1] + dy
            floor = any(b['role'] in ('floor', 'block', 'stairs') and inside(b, x, y) and abs(b['c'][2] + b['h'][2] - t['z']) < 3 for b in solids)
            hit = any(inside(b, x, y, 36) and b['c'][2] + b['h'][2] > t['z'] + 30 and b['c'][2] - b['h'][2] < t['z'] + 170 for b in solids + things if b is not t)
            crowded = any(math.dist((x, y, t['z']), o[:3]) < 90 for o in out)
            if floor and not hit and not crowded and len(out) < 250:
                out.append((x, y, t['z'], t['yaw'] + {(0, -1): 0, (0, 1): 180, (1, -1): 90, (1, 1): 270}[ax, sg]))
    return out


def walk_areas(people, floors, size=4200):
    """Splits a big map into boxes side by side, each with its own walkways: the engine can only handle so much at once.
    -> [(corner, opposite corner, spots on the floor)]"""
    p = np.array(people, float); lo, hi = p.min(0) - (700, 700, 400), p.max(0) + (700, 700, 500); n = np.maximum(1, np.ceil((hi - lo)[:2] / size)).astype(int); out = []
    most = max(4, min(16, 130 // int(n[0] * n[1])))          # with about 250 pylons the editor crashed
    spots = np.concatenate([p, np.array(floors, float).reshape(-1, 3)])
    for i in range(n[0]):
        for j in range(n[1]):
            step = (hi - lo)[:2] / n; a = [*(lo[:2] + step * (i, j)), lo[2]]; b = [*(lo[:2] + step * (i + 1, j + 1)), hi[2]]
            mine = [q for q in spots if a[0] + 40 < q[0] < b[0] - 40 and a[1] + 40 < q[1] < b[1] - 40]
            # Several starting points, because floors may be connected only through the box next door. One on a floor that is done already adds nothing.
            chosen = []
            for q in mine:
                if len(chosen) < most and not any(abs(q[2] - c[2]) < 120 and math.dist(q[:2], c[:2]) < 1300 for c in chosen): chosen.append(q)
            if chosen: out.append((a, b, chosen))
    return out


def portions(L, most=250000, many=450, long=1000000):
    """Big maps are imported bit by bit: for every single object the editor copies all the text that is still to come, which would take
    many gigabytes. Objects, lamps, walls and floors, which nothing refers to, go into files of their own. The rest comes first, in one piece, with
    the first object for each material of our own: a material that nothing uses is thrown away before the next portion. What was imported stays selected, and with more than about 500 selected objects the
    editor asks a question before the next import, which then never happens. So no portion may come near 500 objects, the first one included."""
    for f in glob.glob(os.path.join(WORK, MAP + '-part*.t3d')): os.remove(f)
    if sum(map(len, L)) < 2 * most: return
    a = next(i for i, x in enumerate(L) if x.startswith('      Begin Actor')); b = L.index('   End Level'); one, main, free, kept = [], [], [], set()
    for x in L[a:b]:
        one.append(x)
        if x == '      End Actor':
            ours = set(re.findall(r"\b(TDX[SM]_\w+)", ''.join(one))) - kept if re.search(r'Name=(Thing|Lamp|Cover_|Enemy_|Start[AB]_|EnemyStart_|Route_|Piece)\d', one[0]) else {''}
            (main if ours else free).append(one); kept |= ours; one = []
    parts, size = [main, []], 0
    for x in free:
        if size > long or len(parts[-1]) >= many: parts.append([]); size = 0
        parts[-1].append(x); size += sum(map(len, x))
    if len(parts[0]) > 480: raise SystemExit('the first portion of the map has too many things for one import: %d' % len(parts[0]))
    for n, part in enumerate(parts):
        with open(os.path.join(WORK, '%s-part%d.t3d' % (MAP, n)), 'w', newline='\r\n') as f: f.write('\n'.join(L[:a] + [y for x in part for y in x] + L[b:]))


def make_t3d(data, lib, own={}):
    items, solids = data['items'], data['solids']; of = lambda t: [i for i in items if i['type'] == t]
    props, players, enemies = of('prop'), of('player'), of('enemy')
    missing = sorted({p['model'] for p in props if p['model'] not in lib})
    if missing:
        raise SystemExit('objects not in the library: ' + ', '.join(missing))
    unknown = {b['mat'] for b in solids} - set(materials.LIBRARY) - {'Invisible'}
    if unknown:
        raise SystemExit('unknown surfaces: %s' % unknown)
    if not players or not enemies or not (solids or props):
        raise SystemExit('the map needs rooms, a player spawn and an enemy spawn')
    L = ['Begin Map', '   Begin Level NAME=PersistentLevel'] + materials.holder(sorted({b['mat'] for b in solids} - {'Invisible'}),
        {substitute.key_of(v): v for p in props for v in [*lib[p['model']].get('subs', {}).values(), *(own[n]['sub'] for n in p.get('mats', {}).values() if 'sub' in own.get(n, {}))]})
    if data.get('sky'):
        L[-2:-2] = skies.material(data['sky'])               # into the actor that carries the materials
        L += skies.actors(data['sky'])
    if data.get('skyTest'): L += skies.cloud_sun(-45, -50)   # for tests only (work/ai/skies.mjs): small skies side by side
    if data.get('skyTest'):
        for n, (sky, _, _) in enumerate(data['skyTest']): L[-2:-2] = skies.material(sky, 'TDXS_Sky%d' % n)
        for n, (sky, x, y) in enumerate(data['skyTest']): L += skies.dome(sky, 'SkyTest%d' % n, (x, y, 0), .005, 'TDXS_Sky%d' % n)
    for n, b in enumerate(solids):
        L += brush('Piece%d' % n, b)
    helpers = []
    old = [dict(it, ramp=r) for it, r in zip(of('stairs'), data.get('ramps', [True] * 999))]      # files made before 28 Dec 2026
    for n, it in enumerate(data.get('climbs', old)):
        names, text = stair_helpers(n, it, it['ramp']); helpers += names; L += text
    weak = {b[0]: b for b in breaks.plan(data, lib)}
    for n, it in enumerate(props):
        L += static_mesh(('Break_%d' if n in weak else 'Thing%d') % n, it, lib[it['model']], own, n in weak)
    for n, b in weak.items():
        if b[4]: L += simple_actor('TargetPoint', 'BreakAt_%d' % n, *b[4][:3], unr(b[4][3]))
    for n, l in enumerate(data['lights']):
        col = tuple(int(l['color'][k:k + 2], 16) for k in (1, 3, 5))
        L += spot_light('Lamp%d' % n, l, col) if l.get('spot') else static_light('Lamp%d' % n, l['x'], l['y'], l['z'], l['radius'], l['bright'], col)
    cover = [(x, y, z - 58, yaw) for x, y, z, yaw in data['cover']] if data.get('cover') else cover_points(data.get('columns', solids), props, lib, players + enemies + of('point'))
    for n, (x, y, z, yaw) in enumerate(cover):
        L += simple_actor('CoverLink', 'Cover_%d' % n, x, y, z + 58, unr(yaw))
    for n, s in enumerate(players):                          # the entrance it belongs to; both, if the map has only one: whichever the player's profile asks for
        for tag in s.get('entrance') or 'AB':
            L += simple_actor('TDPlayerStart', 'Start%s_%d' % (tag, n), s['x'], s['y'], s['z'] + 92, unr(s['yaw']), ['InsertionTag="Insertion%s"' % tag])
    for n, s in enumerate(enemies):
        L += simple_actor('TDTeamPlayerStart', 'Enemy_%d' % n, s['x'], s['y'], s['z'] + 92, unr(s['yaw']), ['bDefenderSpot=True'])
    for n in patrols.starts(data):                           # tools/patrols.py connects these after the editor step
        L += simple_actor('Trigger', 'EnemyStart_%d' % n, enemies[n]['x'], enemies[n]['y'], enemies[n]['z'] + 92, 0, ['bProjTarget=False'])
    for n, d in enumerate(data.get('slideDoors', [])):
        lost = {q['model'] for q in d['leaf'] + d['frame']} - set(lib)
        if lost:
            raise SystemExit('door models not in the library: ' + ', '.join(lost))
        L += sliding_door(n, d)
    if data.get('mission'): L += goals.actors(data['mission'], simple_actor)
    c = data.get('counts') or {}                              # the in-game map menu (tools/menu/TDXMenu.uc), which also sets the rules of the match
    menu = simple_actor('TDXMenu', 'MapMenu', players[0]['x'], players[0]['y'], players[0]['z'] + 200, 0, ['Light=%d' % c.get('light', 5), 'Medium=%d' % c.get('medium', 0), 'Heavy=%d' % c.get('heavy', 0),
        'Spots=%d' % len(enemies), 'Minutes=%d' % (data.get('time') or 0), 'Modes="%s"' % ('TO' if data.get('mission') else 'T'),
        'Picks="%s"' % ';'.join('%d%s:%s' % (p['count'], 'z' * p.get('zone', False), ','.join(map(str, p['of']))) for p in (data.get('mission') or {}).get('picks', [])),
        'Goals="%s"' % goals.todo(data.get('mission')),
        *('%s=%d' % (p, (data.get('notice') or {}).get(k, -1)) for k, p in (('see', 'MapSee'), ('shots', 'MapShots'), ('steps', 'MapSteps'), ('calls', 'MapCalls'))),      # what enemies notice here; -1: no limit
        *('Areas(%d)="%d,%d,%d,%d,%d"' % (k, a['n'], round(a['x']), round(a['y']), round(a['w'] / 2), round(a['d'] / 2)) for k, a in enumerate(data.get('areas', [])))])
    L += [s.replace("TakedownGame.Default__TDXMenu", 'TDXMenu.Default__TDXMenu') for s in menu]
    leaves = ['SlideLeaf_%d_%d' % (n, k) for n, d in enumerate(data.get('slideDoors', [])) for k in range(len(d['leaf']))]
    for n, points, *_ in patrols.routes(data):
        for k, q in enumerate(points):
            L += simple_actor('PathNode', 'Route_%d_%d' % (n, k), q['x'], q['y'], q['z'] + 92, 0)
    bounds = data.get('bounds')
    if data.get('stock') and not bounds:
        at = np.array([[p[k] for k in 'xyz'] for p in players + enemies]); bounds = [(at.min(0) - 1200).tolist(), (at.max(0) + 1200).tolist()]
    solids = [b for b in solids if b['mat'] != 'Invisible'] + ([dict(c=[(a + b) / 2 for a, b in zip(*bounds)], h=[(b - a) / 2 for a, b in zip(*bounds)], box=True)] if bounds else [])
    slant = lambda b: b.get('pitch') or b.get('roll'); reach = lambda b, k=0: b['h'][k] if b.get('box') or k == 2 and not slant(b) else math.hypot(*b['h'][:3 if slant(b) else 2])
    lo = [min(b['c'][k] - reach(b, k) for b in solids) for k in range(3)]
    hi = [max(b['c'][k] + reach(b, k) for b in solids) for k in range(3)]
    L += volume('LightmassImportanceVolume', 'Importance', [v - 32 for v in lo], [v + 32 for v in hi])
    mid = [(a + b) / 2 for a, b in zip(lo, hi)]
    s = min(players + enemies, key=lambda s: math.dist((s['x'], s['y']), mid[:2]))         # a spot that surely stands on a floor
    far = max(math.dist((s['x'], s['y']), (x, y)) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]))
    areas = [(s['x'], s['y'], s['z'] + 50, ['ExpansionRadius=%f' % data.get('nav', min(7000, far + 200))])]
    if data.get('stock'):
        areas = []
        for n, (a, b, at) in enumerate(walk_areas([(q['x'], q['y'], q['z']) for q in players + enemies + of('point')], data.get('floors', []))):
            t = volume('TriggerVolume', 'WalkArea%d' % n, a, b); L += t[:-1] + ['         bCollideActors=False'] + t[-1:]
            areas += [(*q[:2], q[2] + 50, ["ExpansionVolumes(0)=TriggerVolume'WalkArea%d'" % n]) for q in at]
    for n, (x, y, z, room) in enumerate(areas):
        L += simple_actor('Pylon', 'Navigation' + (str(n) if n else ''), x, y, z, 0, room
                      + ["OnBuild_EnableCollisionForThese(%d)=BlockingVolume'%s'" % k for k in enumerate(helpers)]
                      + ["OnBuild_DisableCollisionForThese(%d)=InterpActor'%s'" % k for k in enumerate(leaves)])      # closed doors must not cut the walkways
    L += ['   End Level', 'Begin Surface', 'End Surface', 'End Map', '']
    with open(os.path.join(WORK, MAP + '.t3d'), 'w', newline='\r\n') as f:
        f.write('\n'.join(L))
    portions(L)
    return dict(pieces=len(solids), objects=len(props), lights=len(data['lights']), players=len(players), enemies=len(enemies), patrols=len(patrols.routes(data)), weapons=len(data.get('weapons', [])), sliding_doors=len(data.get('slideDoors', [])), objectives=len((data.get('mission') or {}).get('goals', [])), cover=len(cover), skies=int(bool(data.get('sky'))))


if __name__ == '__main__':
    data = json.load(open(os.path.join(WORK, MAP + '.json'), encoding='utf-8'))
    library = json.load(open(os.path.join(base.ROOT, 'mapmaker/web/assets/assets.json'))); lib = {m['id']: m for m in library['models']}
    for f in (MAP, DOORS, SPAWNS, MORE, BASE):                     # our own earlier build
        if os.path.exists(os.path.join(MAPS, f + '.umap')):
            os.remove(os.path.join(MAPS, f + '.umap'))
    counts = make_t3d(data, lib, library.get('materials', {}))
    types = data.get('doorTypes', {})                         # the hinged ones; sliding doors are in data['slideDoors']
    doors = [i for i in data['items'] if i['type'] == 'door' and i.get('kind', 'Plywood') in {'Plywood', *types}]
    parts = [doors[k:k + PER_LAYER] for k in range(0, len(doors), PER_LAYER)] or [[]]
    if len(parts) > 3 or len(parts) > 2 and len(MORE) != len(MORE_WAS): raise SystemExit('too many hinged doors for this map name')
    make_base(len(parts) > 2)
    base.make_empty(SPAWNS)
    counts['doors'] = sum(make_doors(l, types, f) for l, f in zip(parts, (DOORS, SPAWNS, MORE)))
    base.MAP = MAP
    from make_coop_room import make_commands
    import make_coop_room
    make_coop_room.MAP = MAP
    make_commands()
    parts = len(glob.glob(os.path.join(WORK, MAP + '-part*.t3d')))
    if parts:
        f = os.path.join(WORK, MAP + '-build.txt'); L = open(f).read().split('\n'); one = L[0]; assert one.startswith('MAP IMPORTADD')
        open(f, 'w').write('\n'.join([x for n in range(parts) for x in (one.replace('.t3d', '-part%d.t3d' % n),)] + L[1:]))
    if counts['doors'] and not data.get('nolight'):          # the light on the doors is baked into the door layer, so that must be saved too
        for e in (base_map := Package(os.path.join(MAPS, BASE + '.umap'))).exports:
            layer = base_map.cls(e).startswith('LevelStreaming') and {q[0]: q[3] for q in base_map.props(e)}.get('PackageName')
            f = os.path.join(MAPS, '%s.umap' % layer)
            if layer and not layer.startswith('TDX_') and os.path.exists(f):
                os.chmod(f, 0o444)                           # stock layers that are loaded along stay as they are
        with open(os.path.join(WORK, MAP + '-build.txt'), 'a') as f:
            f.write('@MENU File/Save All Writable\n@IDLE 600\n')
    if data.get('nolight'):                                  # for tests only: skips the baked lighting
        f = os.path.join(WORK, MAP + '-build.txt'); L = [x for x in open(f).read().split('\n') if 'LIGHTING' not in x and 'Lighting' not in x and 'Lightmap' not in x]
        open(f, 'w').write('\n'.join(L))
    print('map contents:', ', '.join('%d %s' % (v, k) for k, v in counts.items()))
