"""The mission objectives of a map: the things to place (used by make_maker_map.py) and the game logic behind them (used by patrols.py).

The game's missions use one class for everything a player does for some seconds: TDObj_Bomb. Only its models and texts differ. Hard drives are plain
objects that react to damage, hostages are spawned by the game's own logic. The list of kinds is GOALS in mapmaker/web/geometry.js; its mission()
works everything out. Names in the map: Goal_n the spot to use, GoalOn_n_k / GoalOff_n_k parts before and after, Hostage_n, ExtractArea, *Arrow*.

The map runs in the game's bomb mode, which ends when all its bombs are done. GoalHold is one more bomb, far below the map, so that never happens
by itself: our own logic decides when the mission is won.
"""
import struct

MESSAGES = dict(hostages=2, enemies=4, extract=12, killed=19)          # TDKismetMessage
unr = lambda deg: int(round(deg * 65536 / 360)) & 65535


# ---------- things in the map ----------
def spot(name, x, y, z, yaw=0, radius=None, time=5, use='BombDisarm'):
    L = ["      Begin Actor Class=TDObj_Bomb Name=%s Archetype=TDObj_Bomb'TakedownGame.Default__TDObj_Bomb'" % name]
    if radius:
        L += ["         Begin Object Class=CylinderComponent Name=CollisionCylinder ObjName=CylinderComponent_%s Archetype=CylinderComponent'TakedownGame.Default__TDObj_Bomb:CollisionCylinder'" % name,
              '            CollisionHeight=60.000000', '            CollisionRadius=%f' % radius, '         End Object']
    for k in ('Armed', 'Disarmed'):                          # without its own models: even the bomb stays black in baked light, so all models are separate parts
        L += ["         Begin Object Class=StaticMeshComponent Name=%sMeshComp ObjName=StaticMeshComponent_%s%s Archetype=StaticMeshComponent'TakedownGame.Default__TDObj_Bomb:%sMeshComp'" % (k, name, k, k),
              '            StaticMesh=None', '         End Object']
    return L + ['         bAnyoneCanCapture=True', '         CaptureTime=%f' % time, "         ContextMessageClass=Class'TakedownGame.TDContextMsg_%s'" % use,
                '         Location=(X=%f,Y=%f,Z=%f)' % (x, y, z), '         Rotation=(Pitch=0,Yaw=%d,Roll=0)' % unr(yaw), '      End Actor']


def part(name, q):
    """One model. Parts that change are movable objects, lit by the baked light like the sliding doors."""
    kind = 'InterpActor' if q.get('when') else 'StaticMeshActor'; off = q.get('when') == 'off'
    L = ["      Begin Actor Class=%s Name=%s Archetype=%s'Engine.Default__%s'" % (kind, name, kind, kind),
         "         Begin Object Class=StaticMeshComponent Name=StaticMeshComponent0 ObjName=StaticMeshComponent_%s Archetype=StaticMeshComponent'Engine.Default__%s:StaticMeshComponent0'" % (name, kind),
         "            StaticMesh=StaticMesh'%s'" % q['model']]
    for k, m in (q.get('mats') or {}).items():
        L += ["            Materials(%s)=MaterialInstanceConstant'%s'" % (k, m)]
    if kind == 'InterpActor':
        solid = q.get('solid') and not off
        L += ['            bUsePrecomputedShadows=True', '            LightingChannels=(bInitialized=True,Static=True)', '            BlockRigidBody=%s' % bool(solid),
              '         End Object', '         bCollideActors=%s' % bool(solid), '         bBlockActors=%s' % bool(solid)] + (['         bHidden=True'] if off else [])
    else:
        L += ['         End Object']
    return L + ['         Location=(X=%f,Y=%f,Z=%f)' % (q['x'], q['y'], q['z']), '         Rotation=(Pitch=%d,Yaw=%d,Roll=0)' % (unr(q['pitch']), unr(q['yaw'])),
                '         DrawScale3D=(X=%f,Y=%f,Z=%f)' % ((q['s'],) * 3), '      End Actor']


def arrow(name, x, y, z, extract=False):
    return ["      Begin Actor Class=LensFlareSource Name=%s Archetype=LensFlareSource'Engine.Default__LensFlareSource'" % name,
            "         Begin Object Class=LensFlareComponent Name=LensFlareComponent0 ObjName=LensFlareComponent_%s Archetype=LensFlareComponent'Engine.Default__LensFlareSource:LensFlareComponent0'" % name,
            "            Template=LensFlare'TD_Common_ObjectiveMarkers.Markers.TD_Common_LF_Arrow%s'" % ('Extract' if extract else '2'), '         End Object'] + (
            ['         bHidden=True'] if extract else []) + ['         Location=(X=%f,Y=%f,Z=%f)' % (x, y, z), '      End Actor']


def actors(mission, node):
    L = spot('GoalHold', 0, 0, -9000)
    for g in mission['goals']:
        n = g['n']
        if g.get('at'):
            a = g['at']; L += spot('Goal_%d' % n, a['x'], a['y'], a['z'], g['yaw'], a['r'], g['time'], g['use'])
        for k, q in enumerate(g['parts']):
            L += part('Goal%s_%d_%d' % ({'on': 'On', 'off': 'Off'}.get(q.get('when'), 'Fix'), n, k), q)
        if g['kind'] == 'Hostage':
            L += node('PathNode', 'Hostage_%d' % n, g['x'], g['y'], g['z'] + 92, unr(g['yaw']))
        if g.get('arrow'):
            L += arrow('GoalArrow_%d' % n, *(g['arrow'][k] for k in 'xyz'))
    e = mission.get('extract')
    if e:
        L += ["      Begin Actor Class=Trigger Name=ExtractArea Archetype=Trigger'Engine.Default__Trigger'",
              "         Begin Object Class=CylinderComponent Name=CollisionCylinder ObjName=CylinderComponent_ExtractArea Archetype=CylinderComponent'Engine.Default__Trigger:CollisionCylinder'",
              '            CollisionHeight=128.000000', '            CollisionRadius=%f' % e['r'], '         End Object', '         bProjTarget=False',
              '         Location=(X=%f,Y=%f,Z=%f)' % (e['x'], e['y'], e['z'] + 128), '      End Actor']
        if e.get('arrow'):
            L += arrow('ExtractArrow', *(e['arrow'][k] for k in 'xyz'), True)
    return L


# ---------- the logic ----------
class Board:
    """Boxes of logic and their connections. Boxes are created first and described afterwards, so they can form loops."""
    IN = {'Engine.SeqAct_Delay': ('Start', 'Stop', 'Pause'), 'Engine.SeqAct_ToggleHidden': ('Hide', 'UnHide', 'Toggle'), 'Engine.SeqAct_ActorFactory': ('Spawn Actor', 'Enable', 'Disable', 'Toggle'),
          'AkAudio.SeqAct_AkPostEvent': ('Post',)}
    COMPARE = ('A <= B', 'A > B', 'A == B', 'A < B', 'A >= B')

    def __init__(self, w, like, main, made, there):
        self.w, self.like, self.main, self.made, self.there, self.n, self.vars = w, like, main, made, there, 5000, {}

    def new(self, cls):
        self.n += 1; r = self.w.add(self.like, cls, '%s_%d' % (cls.split('.')[1], self.n)); self.made.append(r); return r

    def place(self):
        self.n += 1; return self.w.int('ObjInstanceVersion', 1) + self.w.ref('ParentSequence', self.main + 1) + self.w.int('ObjPosX', 200 * (self.n % 20)) + self.w.int('ObjPosY', 6000 + 150 * (self.n // 20 % 100))

    def var(self, cls, *tags):
        r = self.new(cls); self.w.bodies[r] = self.w.body(*tags, self.place()); return r

    def number(self, v=0): return self.var('Engine.SeqVar_Int', *([self.w.int('IntValue', v)] if v else []))

    def object(self, name=None):
        if name and name in self.vars: return self.vars[name]
        r = self.var('Engine.SeqVar_Object', *([self.w.ref('ObjValue', self.there([name])[0])] if name else []))
        if name: self.vars[name] = r
        return r

    def links(self, l, kind='Engine.SeqVar_Object'):
        """l: (label, variables, property, written to?[, kind of variable])"""
        w = self.w
        return w.structs('VariableLinks', [w.ref('ExpectedType', w.cls(x[4] if len(x) > 4 else kind)) + w.refs('LinkedVariables', x[1]) + w.text('LinkDesc', x[0]) + w.label('PropertyName', x[2] or 'None')
                                           + w.flag('bWriteable', bool(x[3])) + w.int('MinVars', 1) + w.int('MaxVars', 255) for x in l])

    def set(self, r, cls, tags=(), out=(), links=(), kind='Engine.SeqVar_Object', events=()):
        """out: (label, [box or (box, input number)])"""
        w = self.w; outs = []
        for label, to in out:
            to = [t if isinstance(t, tuple) else (t, 0) for t in to if t]
            outs.append(w.structs('Links', [w.ref('LinkedOp', t) + w.int('InputLinkIdx', i) for t, i in to]) + w.text('LinkDesc', label))
        entry = [] if 'Event_' in cls.split('.')[1] else [w.structs('InputLinks', [w.text('LinkDesc', s) for s in self.IN.get(cls, ('In',))])]
        ev = [w.structs('EventLinks', [w.ref('ExpectedType', w.cls('Engine.SequenceEvent')) + w.refs('LinkedEvents', list(events)) + w.text('LinkDesc', 'Event')])] if events else []
        w.bodies[r] = w.body(*tags, *entry, w.structs('OutputLinks', outs), *([self.links(links, kind)] if links else []), *ev, self.place())
        return r

    def box(self, cls, *a, **k): return self.set(self.new(cls), cls, *a, **k)
    def message(self, n, then=()): return self.box('TakedownGame.TDSeqAct_BroadcastMessage', [self.w.int('MessageSwitch', n)], [('Out', then)])
    def show(self, names): return self.box('Engine.SeqAct_ToggleHidden', (), [('Out', [])], [('Target', [self.object(x) for x in names], 'Targets', 0)])       # input 0 hides, 1 shows
    def wait(self, sec, then, r=0): return self.set(r or self.new('Engine.SeqAct_Delay'), 'Engine.SeqAct_Delay', [self.w.float('Duration', sec)], [('Finished', then), ('Aborted', [])])
    def compare(self, a, b, label, then, other=(), against=None, alive='Engine.SeqVar_Int'):
        return self.box('Engine.SeqCond_CompareInt', (), [(s, then if s == label else other if s == against else []) for s in self.COMPARE], [('A', [a], 'ValueA', 0), ('B', [b], 'ValueB', 0)], 'Engine.SeqVar_Int')

    def enemies(self, yes, no):
        """Waits until all enemies are dead (yes, checked every 2 seconds), or the other way round."""
        c = 'TakedownGame.TDSeqAct_EnemiesAllDisabled'; r = self.new(c); again = self.wait(2, [r])
        return self.set(r, c, (), [('Yes', yes or [again]), ('No', no or [again])])


def bomb_mode(w):
    """The map's own start logic only knows Tango Hunt; it asks for the exact mode. So that entry becomes the bomb mode.
    The game follows the connection whose label is the name of the mode, so the label changes too (one letter more)."""
    p = w.p; r = next(i for i, e in enumerate(p.exports) if p.cls(e) == 'TDSeqCond_GameType'); e = p.exports[r]; body = bytearray(p.d[e['off']:e['off'] + e['size']])
    old, new = struct.pack('<i', w.cls('TakedownGame.TDTangoHuntGame')), struct.pack('<i', w.cls('TakedownGame.TDBombDisarmGame'))
    o = body.index(w.name('GameTypes') + w.name('ArrayProperty')) + 24; n = struct.unpack_from('<i', body, o)[0]
    k = [body[o + 4 + 4 * i:o + 8 + 4 * i] for i in range(n)].index(old); body[o + 4 + 4 * k:o + 8 + 4 * k] = new
    label = w.text('LinkDesc', 'TDTangoHuntGame'); assert body.count(label) == 1
    k = body.index(w.name('OutputLinks') + w.name('ArrayProperty')) + 16; struct.pack_into('<i', body, k, struct.unpack_from('<i', body, k)[0] + 1)
    w.bodies[r + 1] = bytes(body).replace(label, w.text('LinkDesc', 'TDBombDisarmGame'))


def logic(w, like, main, made, there, mission):
    bomb_mode(w)
    b = Board(w, like, main, made, there); goals, e = mission['goals'], mission.get('extract')
    won = b.box('TakedownGame.TDSeqAct_MissionCompleted', (), [('Out', [])])
    if e:                                                    # everybody who is still alive has to be in the zone
        zone, none, one = b.number(), b.number(), b.number(1); alive = b.var('TakedownGame.TDSeqVar_AliveTeammates'); again = b.new('Engine.SeqAct_Delay')
        full = b.compare(zone, alive, 'A >= B', [won], [again], 'A < B'); some = b.compare(zone, none, 'A > B', [full], [again], 'A <= B'); b.wait(1, [some], again)
        count = lambda cls: b.box('Engine.SeqAct_' + cls, (), [('Out', [])], [('A', [zone], 'ValueA', 0), ('B', [one], 'ValueB', 0), ('IntResult', [zone], 'IntResult', 1)], 'Engine.SeqVar_Int')
        b.box('Engine.SeqEvent_Touch', [w.ref('Originator', there(['ExtractArea'])[0]), w.int('MaxTriggerCount', 0), w.flag('bPlayerOnly', 1)],
              [('Touched', [count('AddInt')]), ('UnTouched', [count('SubtractInt')]), ('Empty', [])], [('Instigator', [], None, 1)])
        done = [b.wait(2, [b.message(MESSAGES['extract']), again] + ([(b.show(['ExtractArrow']), 1)] if e.get('arrow') else []))]
    else:
        done = [b.wait(3, [won])]
    if mission['win'] == 'all':
        done = [b.enemies([b.wait(1, [b.message(MESSAGES['enemies'])]), *done], None)]
    if not goals:                                            # nothing to do first: begin once the enemies are there
        b.box('Engine.SeqEvent_LevelLoaded', (), [('Loaded and Visible', [b.wait(5, [b.enemies(None, done)])]), ('Beginning of Level', []), ('Level Reset', [])])
        return
    so_far, total = b.number(), b.number(len(goals))
    for g in goals:
        n = g['n']; names = lambda on: ['Goal%s_%d_%d' % ('On' if on else 'Off', n, k) for k, q in enumerate(g['parts']) if q.get('when') == ('on' if on else 'off')]
        then = [b.box('Engine.SeqCond_Increment', (), [(s, done if s == 'A >= B' else []) for s in b.COMPARE], [('A', [so_far], 'ValueA', 0), ('B', [total], 'ValueB', 0)], 'Engine.SeqVar_Int'), b.message(g['msg'])]
        hide = names(True) + (['GoalArrow_%d' % n] if g.get('arrow') else [])
        if hide: then.append((b.show(hide), 0))
        if names(False): then.append((b.show(names(False)), 1))
        if g.get('sound'):
            then.append(b.box('AkAudio.SeqAct_AkPostEvent', [w.ref('Event', w.outside('A_Props.Play_' + g['sound'], 'AkAudio.AkEvent'))], [('Finished', [])], [('Target', [b.object('Goal_%d' % n)], 'Targets', 0)]))
        if g['shoot']:                                       # any hit destroys it
            b.box('Engine.SeqEvent_TakeDamage', [w.float('DamageThreshold', 1), w.ref('Originator', there([names(True)[0]])[0])], [('Out', then)], [('Instigator', [], None, 1), ('Damage Taken', [], None, 1, 'Engine.SeqVar_Float')])
        else:
            b.box('TakedownGame.TDSeqEvent_ObjectiveCaptured', [w.ref('Originator', there(['Goal_%d' % n])[0])], [('Out', then)], [('Instigator', [], None, 1)])
        if g['kind'] == 'Hostage':                           # a person without a mind of their own; the mission fails if they die
            who = b.object(); dead = b.box('Engine.SeqEvent_Death', (), [('Out', [b.message(MESSAGES['killed']), b.wait(1.5, [b.box('TakedownGame.TDSeqAct_MissionFailed', (), [('Out', [])])])])], [('Instigator', [], None, 1)])
            attach = b.box('Engine.SeqAct_AttachToEvent', (), [('Out', [])], [('Attachee', [who], None, 0)], events=[dead])
            c = 'Engine.SeqAct_ActorFactory'; make = b.new(c); f = w.add(like, 'Engine.ActorFactoryAI', 'ActorFactoryAI_0', make)
            w.bodies[f] = w.body(w.ref('ControllerClass', 0), w.ref('PawnClass', w.cls('TakedownGame.TDPawn_' + g['who'])), w.int('TeamIndex', 0))
            b.set(make, c, [w.ref('Factory', f)], [('Finished', [attach]), ('Aborted', [])], [('Spawn Point', [b.object('Hostage_%d' % n)], 'SpawnPoints', 0), ('Spawned', [who], None, 1)])
            b.box('Engine.SeqEvent_LevelLoaded', (), [('Loaded and Visible', [make]), ('Beginning of Level', []), ('Level Reset', [])])
