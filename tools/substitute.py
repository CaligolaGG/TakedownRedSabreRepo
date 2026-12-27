"""Makes stock models usable whose materials the released game has no shaders for.

The model loses its link to such a material in OUR editor copy (4 bytes per surface, logged in work/original-mesh-materials.json),
so the material never gets into a map. Each placed object then gets one of our own materials instead: the same color or picture, as an
instance of a stock material that the game accepts. make_maker_map.py writes those.
usage: python substitute.py [--restore]        run export_assets.py afterwards
"""
import json
import os
import re
import struct
import sys

import assets as A
import find_materials as fm
import mesh

LOG = os.path.join(fm.ROOT, 'work/original-mesh-materials.json')
DETACHED = json.load(open(LOG)) if os.path.exists(LOG) else {}         # model: {surface: [byte offsets, material reference]}

# Bases that are in the game's shader file, with the settings they offer.
PAINT, CHROME = 'PT_Mats_Common_P.MatMaster.PT_Props_M_MAST_PlasticColor', 'TD_Common_Material.MatMaster.TD_M_MASTER_MetalChrome'
PICTURE, GLOW = 'TD-3_Mats_Common_P.MatMaster.TD-3_Props_M_MAST_SatDish', 'TD-4_Mats_Common.MatMaster.TD04_Props_M_MASTER_ColorEmmissive'
FLAT_SPEC, FLAT_NORMAL = 'TD-3_Interiors_P.Textures.TD-3_T_CeilingPanel_spec', 'TD-1_Mats_Common_P.Textures.TD-1_BlankNormal'
TUBE, GLASS = 'PT_Props_ServerRoom_P.Materials.PT_Props_M_LightFixtureEmmissive_INST', 'PT_Props_Furn_P.Materials.PT_Props_M_GlassTable_INST'
# Surfaces whose material is not even in the editor: what they should look like.
BY_HAND = {'PT_Props_ExitSignGreen': {0: ('chrome', (.3, .3, .3)), 1: ('paint', (.7, .7, .7)), 2: ('glow', (.02, .95, .07))},
           'PT_Props_FireAlarm': {0: ('paint', (.5, .02, .02)), 1: ('stock', GLASS)}, 'TD04_TrackLight_Track': {0: ('paint', (.7, .7, .7))},
           'PT_Props_SM_LightFixtureAccent': {0: ('chrome', (.3, .3, .3)), 1: ('stock', TUBE)}, 'PT_Props_Arch_SM_LobbyDoor': {3: ('stock', GLASS)},
           'PT_Props_Arch_SM_ElevEntry': {2: ('chrome', (.2, .2, .2))}, 'TD05_R_square_1dr_m': {4: ('paint', (.02, .02, .02))},
           'PT_Props_Arch_SM_HallSkylight': {1: ('paint', (.2, .2, .2)), 2: ('paint', (.5, .5, .48))},
           'PT_Props_Arch_SM_LobDesk': {1: ('paint', (.05, .05, .05))}, 'TD05_Dummie_Enemy02': {2: ('paint', (.06, .07, .05)), 3: ('paint', (.06, .07, .05))},
           'TD_SM_PictureFrame02': {1: ('paint', (.02, .02, .02))}, 'PT_Props_Arch_SM_ServerRm': {4: ('paint', (.5, .5, .5))}, 'PT_Props_Arch_SM_StairWallsTest': {3: ('paint', (.5, .5, .5))},
           'TD1_SM_LightFloor01': {0: ('chrome', (.4, .4, .4))}, 'TD_1_GirderCraneHook': {0: ('paint', (.55, .38, .02))}, 'TD_1_GirderCraneHook2': {0: ('paint', (.55, .38, .02))},
           'TD_1_Props_SM_Elevator': {4: ('paint', (.3, .3, .3))}, 'TD_2_Prop_DoorLrg': {2: ('paint', (.4, .4, .4))}, 'TD-3_SM_ExitSign': {2: ('glow', (.02, .95, .07))}}
# Rooms and shells that only fit their own map: your own rooms do that job better.
NOT_NEEDED = re.compile(r'Arch_SM_(Airlock|Hall(?!Skylight)|Lab|Lob(Walls|Clg|Col)|Office|Mech|Gar|Roof|Bldg|Server|Stair)|Garage_SM_(Walls|Floor|Clg|Curb|Arch|Beams|ColGroup)|TD05_wall0|Garage_(Hall|Entrance)|ConfCeiling|CeilingPanel|ClgTile|dropclg', re.I)


def surfaces(pkg, i, secs):
    """The material of every surface, as the model came from the developers."""
    p = fm.package(pkg); was = DETACHED.get(A.full_name((pkg, i)), {})
    return [A.locate(p, was[str(k)][1] if str(k) in was else s[0], pkg) for k, s in enumerate(secs)]


def texture_named(info, pattern):
    for k, t in info['tex'].items():
        if t and t[1] is not None and re.search(pattern, fm.package(t[0]).exports[t[1]]['name'], re.I) and all(A.matches(x) for x in (t[0],)):
            return A.full_name(t)


def stand_in(name, k, loc):
    """(kind, details) of the replacement for a surface, or None if there is no good one."""
    hand = BY_HAND.get(name.split('.')[-1], {}).get(k)
    if hand:
        return hand
    if loc is None or loc[1] is None:
        return None
    m = A.material(loc); label = (m['master'] + A.full_name(loc)).lower()
    if 'lightrecessed' in label:
        return 'stock', TUBE
    color = next((v[:3] for n, v in m['vec'].items() if n.lower() in ('diffuse color', 'tile tint', 'diffuse tint') and v), None)
    t = A.base_color(m)
    if t and A.matches(t[0]):
        return 'picture', (A.full_name(t), texture_named(m, r'norm') or FLAT_NORMAL, color or (1, 1, 1))
    if color:
        if 'chromelit' in label:                             # big flat reflectors of lamps: a mirror looks wrong there
            return 'paint', (.35, .35, .4 if color[2] < .05 else .6)
        return 'chrome' if 'chrome' in label else 'paint', color


def key_of(spec):
    kind, v = spec
    if kind == 'stock':
        return None
    flat = '_'.join('%03d' % round(min(x, 9.99) * 100) for x in (v[2] if kind == 'picture' else v))
    return 'TDXS_%s_%s' % (kind, flat) + ('_' + re.sub(r'\W', '', v[0].split('.')[-1]) if kind == 'picture' else '')


def text(spec, ind='         '):
    """The material as Unreal text."""
    kind, v = spec; m = key_of(spec); num, vec, tex = [], [], []
    if kind == 'picture':
        parent, num, vec = PICTURE, [('Spec Intensity', .4), ('Spec Power', 25)], [('Diffuse Tint', v[2])]
        tex = [('Diffuse Texture', v[0]), ('Normal Texture', v[1]), ('Spec Texture', FLAT_SPEC)]
    else:
        parent, vec = {'paint': (PAINT, [('Diffuse Color', v)]), 'chrome': (CHROME, [('Diffuse Color', v)]), 'glow': (GLOW, [('EmissiveColor', v)])}[kind]
        if kind == 'paint': num, tex = [('Spec Intensity', 2)], [('Normal Texture', FLAT_NORMAL)]
    L = ["Begin Object Class=MaterialInstanceConstant Name=%s ObjName=%s Archetype=MaterialInstanceConstant'Engine.Default__MaterialInstanceConstant'" % (m, m)]
    L += ['   ScalarParameterValues(%d)=(ParameterName="%s",ParameterValue=%f)' % (i, a, b) for i, (a, b) in enumerate(num)]
    L += ['   TextureParameterValues(%d)=(ParameterName="%s",ParameterValue=Texture2D\'%s\')' % (i, a, b) for i, (a, b) in enumerate(tex)]
    L += ['   VectorParameterValues(%d)=(ParameterName="%s",ParameterValue=(R=%f,G=%f,B=%f,A=1.000000))' % (i, a, *b) for i, (a, b) in enumerate(vec)]
    return [ind + s for s in L + ["   Parent=Material'%s'" % parent, 'End Object']]


def material_refs(p, e):
    """Byte offsets of the material references: one list per detail level."""
    r = mesh.Reader(p.d, mesh.props_end(p, e)); r.f(7); r.i(); r.f(6); r.raw(); r.raw(); r.i()
    if r.i(): mesh.lod(p, r)
    r.i(); r.i(2); levels = []
    for n in range(r.i()):
        start = r.o; r.bulk(); out = []
        for _ in range(r.i()):
            out.append(r.o); r.o += 36; k = r.i(); r.o += 8 * k + 1
        r.o = start; mesh.lod(p, r); r.raw(); r.raw(); levels.append(out)       # after each level: lines and neighbours, not needed
    return levels


def detach():
    import export_assets as X
    import stock_maps
    done, whole = 0, stock_maps.used()[0]       # the game's own maps, opened in the map maker, need all their pieces
    for name, where, loc, data, _ in A.scan():
        if loc is None: continue
        key = A.full_name(loc); secs = data[3][0]
        if key in DETACHED or key.lower() not in whole and (X.SKIP.search(key) or NOT_NEEDED.search(key)): continue
        mats = surfaces(*loc, secs); bad = [k for k, m in enumerate(mats) if m is None or not A.material(m)['ok']]
        if not bad: continue
        p = fm.package(loc[0]); levels = material_refs(p, p.exports[loc[1]]); at = levels[0]; raw = open(fm.FILES[loc[0]], 'rb').read()
        if len(raw) != len(p.d) or any(stand_in(key, k, mats[k]) is None for k in bad):
            print('cannot replace', key); continue
        log = {}
        for k in bad:
            if struct.unpack_from('<i', raw, at[k])[0] != secs[k][0]: raise SystemExit('unexpected data in ' + key)
            log[str(k)] = [at[k], secs[k][0]]
        for n, level in enumerate(levels[1:], 1):                               # the far-away versions, which our objects never show
            for k, o in enumerate(level):
                ref = struct.unpack_from('<i', raw, o)[0]; m = A.locate(p, ref, loc[0])
                if m is None or not A.material(m)['ok']: log['%d.%d' % (n, k)] = [o, ref]
        DETACHED[key] = log; json.dump(DETACHED, open(LOG, 'w'), indent=1)      # the log first, then the change
        with open(fm.FILES[loc[0]], 'r+b') as f:
            for o, _ in log.values(): f.seek(o); f.write(struct.pack('<i', 0))
        done += 1; print('detached', key.split('.')[-1], bad)
    print('models changed:', done)


if __name__ == '__main__':
    if '--restore' in sys.argv:
        for key, log in DETACHED.items():
            with open(fm.FILES[key.split('.')[0].lower()], 'r+b') as f:
                for at, ref in log.values(): f.seek(at); f.write(struct.pack('<i', ref))
        os.remove(LOG); print('restored', len(DETACHED))
    else:
        detach()
