"""Things that break when they are shot: the objects to place (used by make_maker_map.py) and the game logic behind them (used by patrols.py).

Built like the glass of the game's own HQ, Biolab and ship: a movable object that reacts to damage. First its glass cracks, then it bursts: an effect, the
smash, and what is left of the model as a loose piece. BREAKS in mapmaker/web/geometry.js lists the models the game has all this for. Any other object can
break too; kit() then picks what fits best. Names in the map: Break_n the object (n: its number among all objects), BreakAt_n where the effect plays.

Unlike in the game's maps the broken object is not deleted but hidden without collision: so players who join later see it broken as well.
"""
import math
import re

SMASH, KNOCK = 'A_FX_Common.Play_FX_glass_smash', 'A_character.Play_CHAR_kick'; BANK = 'A_FX_Common.WwiseDefaultBank_A_FX_Common'
GLASS = 'FX_Glass.Materials.FX_M_Glass_Cracks_Mesh_Mat'
FX = 'FX_Common.Particles.FX_'; SPARKS = [FX + 'ElectricalExplode_SmOmni_Par', FX + 'ServerBreakTall_Par']; SPLINTERS = [FX + 'Impact_Wood_Par', FX + 'DoorBreach_Par']      # for small and for big things


def spin(x, y, yaw):
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); return x * c - y * s, x * s + y * c


def kit(it, info, kits, lib):
    """What happens to an object the game has nothing for. -> (kit, None or where the effect plays: (x, y, z, yaw))"""
    size = [(info['hi'][k] - info['lo'][k]) * it['s' + 'xyz'[k]] for k in range(3)]; mid = (it['x'], it['y'], it['z'] + size[2] / 2)
    clear = [m for m in info['mats'] if m['blend'] == 'Translucent']; most = sum(m['count'] for m in clear) * 2 >= sum(m['count'] for m in info['mats'])
    if clear and (most or re.search('glass|window|pane', it['model'].split('.')[-1], re.I)):
        flat = [(k, lib[m]) for m, k in kits.items() if k['effect'].startswith('FX_Glass.') and m in lib and lib[m]['hi'][1] - lib[m]['lo'][1] < 10]
        best = lambda q: abs(q[1]['hi'][0] - q[1]['lo'][0] - max(size[:2])) + abs(q[1]['hi'][2] - q[1]['lo'][2] - size[2])       # the pane most like it
        k, m = min(flat, key=best); yaw = it['yaw'] + (90 if size[1] > size[0] else 0); c = [(m['hi'][j] + m['lo'][j]) / 2 for j in range(3)]; dx, dy = spin(c[0], c[1], yaw)
        return dict(crack=GLASS, effect=k['effect']), (mid[0] - dx, mid[1] - dy, mid[2] - c[2], yaw)
    return dict(effect=(SPARKS if info['group'] in ('Electronics', 'Lights') else SPLINTERS)[sorted(size)[1] > 65]), (*mid, it['yaw'])


def plan(data, lib):
    """-> [(number, object, its model, kit, where the effect plays, damage it takes)]"""
    props = [i for i in data['items'] if i['type'] == 'prop']; out = []
    for b in data.get('breaks', []):
        it = props[b['n']]; info = lib[it['model']]
        if info['solid'] == 'none': continue                 # nothing to hit
        k, at = (b['kit'], None) if b.get('kit') else kit(it, info, data['breakKits'], lib)
        out.append((b['n'], it, info, k, at, b['damage']))
    return out


def logic(w, like, main, made, there, data, lib, Board):
    b = Board(w, like, main, made, there, 20000); once = [w.int('MaxTriggerCount', 1), w.flag('bPlayerOnly', 0), w.float('MinDamageAmount', 0)]
    link = [('Instigator', [], None, 1), ('Damage Taken', [], None, 1, 'Engine.SeqVar_Float')]
    b.bank(BANK)
    for n, it, info, k, at, damage in plan(data, lib):
        name = 'Break_%d' % n; me = b.object(name); spot = b.object('BreakAt_%d' % n) if at else me
        hit = lambda amount, then: b.box('Engine.SeqEvent_TakeDamage', [*once, w.float('DamageThreshold', amount), w.ref('Originator', there([name])[0])], [('Out', then)], link)
        crack = []
        if k.get('crack'):
            faces = [i for i, m in enumerate(info['mats']) if m['blend'] == 'Translucent'] if not k.get('keep') else [0]
            crack = [b.box('Engine.SeqAct_SetMaterial', [w.ref('NewMaterial', w.outside(k['crack'], 'Engine.Material' if k['crack'] == GLASS else 'Engine.MaterialInstanceConstant')), w.int('MaterialIndex', i)],
                           [('Out', [])], [('Target', [me], 'Targets', 0)]) for i in faces]
        gone = b.object(); clean = b.wait(5, [b.box('Engine.SeqAct_Destroy', (), [('Out', [])], [('Target', [gone], 'Targets', 0)])])
        dull = k['effect'] in SPLINTERS                       # wood and the like: no sound of glass
        burst = [b.make('Engine.ActorFactoryEmitter', [w.ref('ParticleSystem', w.outside(k['effect'], 'Engine.ParticleSystem')), w.ref('EmitterClass', w.cls('TakedownGame.TDEmitterGlass'))], spot, gone, [clean]),
                 b.box('AkAudio.SeqAct_AkPostEvent', [w.ref('Event', w.outside(KNOCK if dull else SMASH, 'Engine.AkEvent'))], [('Finished', [])], [('Target', [me], 'Targets', 0)])]
        if k.get('keep'): burst += crack; crack = []
        else:
            if k.get('rest'):
                burst.append(b.make('Engine.ActorFactoryRigidBody', [w.ref('StaticMesh', w.outside(k['rest'], 'Engine.StaticMesh')), w.vector('DrawScale3D', (it['sx'], it['sy'], it['sz']))], me, None))
            off = b.box('Engine.SeqAct_ChangeCollision', [w.enum('CollisionType', 'ECollisionType', 'COLLIDE_NoCollision')], [('Out', [])], [('Target', [me], 'Targets', 0)], version=20)
            burst = [(b.show([name]), 0), off] + burst           # away first, or it would push the loose piece
        if crack: hit(damage / 2, crack)
        hit(damage, burst)
