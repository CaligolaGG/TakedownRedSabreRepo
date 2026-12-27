"""Gives enemies their patrol routes and weapons and makes sliding doors and mission objectives (goals.py) work: adds the game's own logic for that (Kismet) to a map saved by the editor.
Run it after the editor step and before cooking.

usage: python patrols.py <MapName>          e.g. TDX_Demo

make_maker_map.py places, for enemy number n, a trigger EnemyStart_n on its spawn and path nodes Route_n_k (0: at the spawn too). Whoever spawns in the trigger
gets the route and the weapon: the game picks spawns at random, so both belong to a spawn point and not to one certain enemy.
For sliding door n it places the moving parts SlideLeaf_n_k and the trigger SlideArea_n around them.
work/<MapName>.json says where the routes go, which ones loop and how long the enemy waits at each stop.
"""
import json
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import breaks
import goals
from upk import Package

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENEMIES = ('TDEnemyPawn_Light', 'TDEnemypawn_Medium', 'TDEnemyPawn_Heavy')
DELAY = 2.5                 # the enemy first has to draw its weapon
# The game's enemies take a comrade's footsteps for a suspicious noise (loudness .35 + .1 x this value, heard about 600 units away): one patrol
# would set off everybody around. So a patrolling enemy gets a value that makes its steps silent for other enemies. Players sound as always.
QUIET = ('MyArmorNoiseIncrease', '-3.5')


def routes(data):
    """[(enemy number, stops, loop, shortest wait, longest wait)] - worked out by route() in mapmaker/web/geometry.js; the first stop is the spawn"""
    return [(r['n'], r['stops'], r['loop'], max(0, r['wait']) * .7, max(0, r['wait']) * 1.3) for r in data.get('routes', [])]


def starts(data):
    """Numbers of the enemies that need a trigger on their spawn."""
    return sorted({r['n'] for r in data.get('routes', []) + data.get('weapons', [])})


class Writer:
    """A package that gets more names, imports and objects. The longer lists are stored at the end of the file."""
    def __init__(self, path):
        self.p = p = Package(path); self.raw = raw = bytearray(open(path, 'rb').read())
        if bytes(raw) != p.d:
            raise SystemExit('%s is compressed' % path)
        n = struct.unpack_from('<i', raw, 12)[0]; self.head = 16 + (n if n >= 0 else -2 * n) + 4
        self.count = list(struct.unpack_from('<7i', raw, self.head)); c = self.count
        self.names = list(p.names); self.imports = []; self.known = {p.ref(-k - 1): -k - 1 for k in range(len(p.imports))}
        self.entries, o = [], c[3]
        for _ in p.exports:
            size = 48 + 4 * struct.unpack_from('<i', raw, o + 44)[0] + 20; self.entries.append(bytearray(raw[o:o + size])); o += size
        self.bodies = {}

    def name(self, s):
        """'Thing_3' is stored as 'Thing' with number 3."""
        m = re.fullmatch(r'(.*\D)_(0|[1-9]\d*)', s); s, k = (m[1], int(m[2]) + 1) if m else (s, 0)
        if s not in self.names: self.names.append(s)
        return struct.pack('<2i', self.names.index(s), k)

    def cls(self, path):
        """Reference to a script class such as Engine.SeqEvent_Touch."""
        return self.outside(path, 'Core.Class')

    def outside(self, path, cls):
        """Reference to an object in another package, such as A_Props.Play_PROP_airlock_open_start of class Engine.AkEvent."""
        parts = path.split('.')
        for k in range(1, len(parts) + 1):
            ref = '.'.join(parts[:k])
            if ref not in self.known:
                where, kind = (cls if k == len(parts) else 'Core.Package').split('.')
                self.imports.append(self.name(where) + self.name(kind) + struct.pack('<i', self.known['.'.join(parts[:-1][:k - 1])] if k > 1 else 0) + self.name(parts[k - 1]))
                self.known[ref] = -len(self.p.imports) - len(self.imports)
        return self.known[path]

    def add(self, like, cls, name, outer=0):
        """Reserves a new object with the same flags as `like`, and the same owner unless `outer` is given. -> its reference"""
        e = bytearray(self.entries[like]); e[0:4] = struct.pack('<i', self.cls(cls)); e[12:20] = self.name(name)
        if outer: e[8:12] = struct.pack('<i', outer)
        self.entries.append(e); return len(self.entries)

    def save(self, path):
        raw, c = self.raw, self.count; first = raw[c[1] + 4 + len(self.p.names[0]) + 1:][:8]; o = c[1]
        for _ in self.p.names:
            o = self.p._str(o)[1] + 8
        names = bytes(raw[c[1]:o]) + b''.join(struct.pack('<i', len(s) + 1) + s.encode() + b'\0' + first for s in self.names[len(self.p.names):])
        imports = bytes(raw[c[5]:c[5] + 28 * c[4]]) + b''.join(self.imports); o = c[6]
        for _ in self.p.exports:
            o += 4 + 4 * struct.unpack_from('<i', raw, o)[0]
        needs = bytes(raw[c[6]:o]) + b'\0\0\0\0' * (len(self.entries) - len(self.p.exports))
        gens = self.head + 28 + 16 + 16; gens += 4 + 12 * (struct.unpack_from('<i', raw, gens)[0] - 1); net = struct.unpack_from('<i', raw, gens + 8)[0]
        for k, (ref, body) in enumerate(self.bodies.items()):
            if ref > len(self.p.exports): body = struct.pack('<i', net + k) + body[4:]          # every object has its own number for network play
            self.entries[ref - 1][32:40] = struct.pack('<2i', len(body), len(raw)); raw += body
        c[0], c[1] = len(self.names), len(raw); raw += names
        c[4], c[5] = c[4] + len(self.imports), len(raw); raw += imports
        c[2], c[3] = len(self.entries), len(raw); raw += b''.join(self.entries)
        c[6] = len(raw); raw += needs
        struct.pack_into('<7i', raw, self.head, *c)
        struct.pack_into('<3i', raw, gens, c[2], c[0], net + len(self.bodies))
        with open(path, 'wb') as f:
            f.write(raw)

    # ---------- property lists ----------
    def tag(self, name, ty, data, extra=b''):
        return self.name(name) + self.name(ty) + struct.pack('<2i', 0 if ty == 'BoolProperty' else len(data), 0) + extra + data

    def ref(self, n, v): return self.tag(n, 'ObjectProperty', struct.pack('<i', v))
    def int(self, n, v): return self.tag(n, 'IntProperty', struct.pack('<i', v))
    def float(self, n, v): return self.tag(n, 'FloatProperty', struct.pack('<f', v))
    def vector(self, n, v): return self.tag(n, 'StructProperty', struct.pack('<3f', *v), self.name('Vector'))
    def flag(self, n, v): return self.tag(n, 'BoolProperty', bytes([v]))
    def text(self, n, s): return self.tag(n, 'StrProperty', struct.pack('<i', len(s) + 1) + s.encode() + b'\0')
    def label(self, n, s): return self.tag(n, 'NameProperty', self.name(s))
    def enum(self, n, kind, v): return self.tag(n, 'ByteProperty', self.name(v), self.name(kind))
    def refs(self, n, l): return self.tag(n, 'ArrayProperty', struct.pack('<%di' % (len(l) + 1), len(l), *l))
    def structs(self, n, l): return self.tag(n, 'ArrayProperty', struct.pack('<i', len(l)) + b''.join(x + self.name('None') for x in l))
    def curve(self, n, times, values):
        """A movement track: where the thing is at which time."""
        vec = lambda f, v: self.tag(f, 'StructProperty', struct.pack('<3f', *v), self.name('Vector'))
        points = self.structs('Points', [self.float('InVal', t) + vec('OutVal', v) + vec('ArriveTangent', (0, 0, 0)) + vec('LeaveTangent', (0, 0, 0)) + self.enum('InterpMode', 'EInterpCurveMode', 'CIM_CurveAutoClamped') for t, v in zip(times, values)])
        return self.tag(n, 'StructProperty', points + self.name('None'), self.name('InterpCurveVector'))
    def body(self, *tags): return struct.pack('<i', 0) + b''.join(tags) + self.name('None')


def add_logic(path, data):
    w = Writer(path); p = w.p; where = {e['name']: i + 1 for i, e in enumerate(p.exports)}
    main = next(i for i, e in enumerate(p.exports) if p.ref(i + 1).endswith('PersistentLevel.Main_Sequence'))
    like = next(i for i, e in enumerate(p.exports) if e['outer'] == main + 1 and p.cls(e) == 'SeqAct_Delay')
    obj = w.cls('Engine.SeqVar_Object'); enemies = [w.cls('TakedownGame.' + c) for c in ENEMIES]; made = []; var = 900

    def output(desc, targets=(), delay=0.0):
        return w.structs('Links', [w.ref('LinkedOp', t) + w.int('InputLinkIdx', 0) for t in targets]) + w.text('LinkDesc', desc) + w.float('ActivateDelay', delay)

    def variables(desc, links, prop, most, writes=0):
        return (w.ref('ExpectedType', obj) + w.refs('LinkedVariables', links) + w.text('LinkDesc', desc) + w.label('PropertyName', prop)
                + w.flag('bWriteable', writes) + w.int('MinVars', 1) + w.int('MaxVars', most))

    def variable(value=0):
        nonlocal var
        r = w.add(like, 'Engine.SeqVar_Object', 'SeqVar_Object_%d' % var); var += 1; made.append(r)
        w.bodies[r] = w.body(*([w.ref('ObjValue', value)] if value else []), w.int('ObjInstanceVersion', 1), w.ref('ParentSequence', main + 1),
                             w.int('ObjPosX', 100 * (var % 30)), w.int('ObjPosY', 1600 + 100 * (var // 30)))
        return r
    def there(names):
        lost = [x for x in names if x not in where]
        if lost:
            raise SystemExit('the editor did not import ' + ', '.join(lost))
        return [where[x] for x in names]

    def action(cls, n, tags, links, x, k, then=(), delay=0.0):
        """One box of logic. links: its variable connections; then: what runs after it, `delay` seconds later."""
        r = w.add(like, cls, '%s_%d' % (cls.split('.')[1], 900 + n)); made.append(r)
        w.bodies[r] = w.body(*tags, w.structs('InputLinks', [w.text('LinkDesc', 'In')]), w.structs('OutputLinks', [output('Out', then, delay)]), w.structs('VariableLinks', links),
                             w.int('ObjInstanceVersion', 1), w.ref('ParentSequence', main + 1), w.int('ObjPosX', x), w.int('ObjPosY', 1000 + 300 * k))
        return r
    walks, arms = {r[0]: r[1:] for r in routes(data)}, {a['n']: a['loadout'] for a in data.get('weapons', [])}
    for k, n in enumerate(starts(data)):
        who = variable(); target = [variables('Target', [who], 'Targets', 255)]; now, later = [], []          # the walking starts later than the rest
        if n in walks:
            points, loop, low, high = walks[n]
            stops = [variable(x) for x in there(['Route_%d_%d' % (n, i) for i in range(len(points))])]          # the first one is at the spawn itself
            later = [action('TakedownGame.TDSeqAct_AIPatrolPoints', n, ([] if loop else [w.enum('PatrolDirection', 'EPatrolDirection', 'PD_PingPong')]) + [w.float('PauseTimeMin', low), w.float('PauseTimeMax', high)],
                            [variables('AI Bot', [who], 'Targets', 1), variables('Patrol Points', stops, 'None', 100)], -600, k),
                     action('GameFramework.SeqAct_ModifyProperty', n, [w.structs('Properties', [w.label('PropertyName', QUIET[0]) + w.flag('bModifyProperty', 1) + w.text('PropertyValue', QUIET[1])])], target, -300, k)]
        if n in arms:                                        # what the game handed out at random goes, then comes the chosen weapon
            give = action('TakedownGame.TDSeqAct_GiveLoadout', n, [w.text('LoadoutToGive', arms[n])], [variables('Target', [who], 'Target', 1)], 300, k, later, DELAY)
            now = [action('Engine.SeqAct_GiveInventory', n, [w.flag('bClearExisting', 1)], target, 0, k, [give])]
        start = w.add(like, 'Engine.SeqEvent_Touch', 'SeqEvent_Touch_%d' % (900 + n)); made.append(start)
        w.bodies[start] = w.body(w.refs('ClassProximityTypes', enemies), w.ref('Originator', there(['EnemyStart_%d' % n])[0]), w.int('MaxTriggerCount', 1), w.flag('bPlayerOnly', 0),
                                 w.structs('OutputLinks', [output('Touched', now or later, 0 if now else DELAY), output('UnTouched'), output('Empty')]), w.structs('VariableLinks', [variables('Instigator', [who], 'None', 255, 1)]),
                                 w.int('ObjInstanceVersion', 2), w.ref('ParentSequence', main + 1), w.int('ObjPosX', -900), w.int('ObjPosY', 1000 + 300 * k))
    for n, d in enumerate(data.get('slideDoors', [])):
        slide(w, like, main, made, there, output, variables, variable, n, d, 1000 + 300 * len(starts(data)) + 500 * n)
    if data.get('mission'): goals.logic(w, like, main, made, there, data['mission'])
    if data.get('slideDoors'): goals.Board(w, like, main, made, there, 15000).bank(AIRLOCK)
    if data.get('breaks'):
        lib = {m['id']: m for m in json.load(open(os.path.join(ROOT, 'mapmaker/web/assets/assets.json')))['models']}; breaks.logic(w, like, main, made, there, data, lib, goals.Board)
    e = p.exports[main]; b = p.d[e['off']:e['off'] + e['size']]; o = b.index(w.name('SequenceObjects') + w.name('ArrayProperty'))      # the list of everything in it
    size, _, n = struct.unpack_from('<3i', b, o + 16); old = struct.unpack_from('<%di' % n, b, o + 28)
    w.bodies[main + 1] = b[:o] + w.refs('SequenceObjects', [*old, *made]) + b[o + 24 + size:]
    w.save(path)
    q = Package(path)                                        # read it back
    if [x['name'] for x in q.exports[:len(p.exports)]] != [x['name'] for x in p.exports] or any(not q.props(q.exports[r - 1]) for r in made):
        raise SystemExit('the enemy logic was not written correctly')


# The sounds of Biolab's air lock, for all sliding doors. They are not in the bank that the events name (A_Props), only in Biolab's own: without it they are silent.
SOUNDS = ('airlock_open_start', 'airlock_open_stop', 'airlock_close_start', 'airlock_close_stop'); AIRLOCK = 'A_TD00_environment.WwiseDefaultBank_A_TD00_environment'


def slide(w, like, main, made, there, output, variables, variable, n, d, y):
    """One sliding door, built like those of Biolab: somebody enters the area > it opens; the area is empty again > it closes."""
    place = lambda x, dy=0: (w.int('ObjInstanceVersion', 1), w.ref('ParentSequence', main + 1), w.int('ObjPosX', x), w.int('ObjPosY', y + dy))
    link = lambda desc, to=(), port=0: w.structs('Links', [w.ref('LinkedOp', t) + w.int('InputLinkIdx', port if k == 0 else 0) for k, t in enumerate(to) if t]) + w.text('LinkDesc', desc)
    parts = [variable(r) for r in there(['SlideLeaf_%d_%d' % (n, k) for k in range(len(d['leaf']))])]; sounds = []
    for k, s in enumerate(SOUNDS):
        r = w.add(like, 'AkAudio.SeqAct_AkPostEvent', 'SeqAct_AkPostEvent_%d' % (900 + 4 * n + k)); made.append(r); sounds.append(r)
        w.bodies[r] = w.body(w.ref('Event', w.outside('A_Props.Play_PROP_' + s, 'Engine.AkEvent')), w.structs('InputLinks', [w.text('LinkDesc', 'Post')]), w.structs('OutputLinks', [output('Finished')]),
                             w.structs('VariableLinks', [variables('Target', parts[:1], 'Targets', 255)]), *place(300, 100 * k))
    film = w.add(like, 'Engine.InterpData', 'InterpData_%d' % (900 + n)); made.append(film); groups = []        # the movement, one group for each part
    for k, move in enumerate(d['move']):
        g = w.add(like, 'Engine.InterpGroup', 'InterpGroup_%d' % k, film); t = w.add(like, 'Engine.InterpTrackMove', 'InterpTrackMove_0', g); groups.append(g)
        w.bodies[g] = w.body(w.refs('InterpTracks', [t]), w.label('GroupName', 'Part%d' % (k + 1)))
        look = w.tag('LookupTrack', 'StructProperty', w.structs('Points', [w.label('GroupName', 'None') + w.float('Time', q) for q in (0, 1)]) + w.name('None'), w.name('InterpLookupTrack'))
        w.bodies[t] = w.body(w.curve('PosTrack', (0, 1), ((0, 0, 0), move)), w.curve('EulerTrack', (0, 1), ((0, 0, 0), (0, 0, 0))), look, w.enum('MoveFrame', 'EInterpTrackMoveFrame', 'IMF_RelativeToInitial'))
    w.bodies[film] = w.body(w.float('InterpLength', 1), w.refs('InterpGroups', groups), *place(0, 200))
    play = w.add(like, 'Engine.SeqAct_Interp', 'SeqAct_Interp_%d' % (900 + n)); made.append(play)
    data = w.ref('ExpectedType', w.cls('Engine.InterpData')) + w.refs('LinkedVariables', [film]) + w.text('LinkDesc', 'Data') + w.int('MinVars', 1) + w.int('MaxVars', 1)
    w.bodies[play] = w.body(w.float('PlayRate', 1.3), w.structs('InputLinks', [w.text('LinkDesc', s) for s in ('Play', 'Reverse', 'Stop', 'Pause', 'Change Dir')]),
                            w.structs('OutputLinks', [link('Completed', [sounds[1]]), link('Reversed', [sounds[3]])]),
                            w.structs('VariableLinks', [data] + [variables('Part%d' % (k + 1), [v], 'None', 255) for k, v in enumerate(parts)]), *place(0)) + struct.pack('<i', 0)       # this kind of object ends with one more list, empty here
    start = w.add(like, 'Engine.SeqEvent_Touch', 'SeqEvent_Touch_%d' % (1900 + n)); made.append(start)
    w.bodies[start] = w.body(w.ref('Originator', there(['SlideArea_%d' % n])[0]), w.int('MaxTriggerCount', 0), w.flag('bPlayerOnly', 0),
                             w.structs('OutputLinks', [link('Touched', [play, sounds[0]]), link('UnTouched'), link('Empty', [play, sounds[2]], 1)]),
                             w.structs('VariableLinks', [variables('Instigator', [], 'None', 255, 1)]), *place(-300))


if __name__ == '__main__':
    name = sys.argv[1]; data = json.load(open(os.path.join(ROOT, 'work', name + '.json'), encoding='utf-8'))
    if starts(data) or data.get('slideDoors') or data.get('mission') or data.get('breaks'):
        add_logic(os.path.join(ROOT, 'editor/TakedownGame/Content/Maps', name + '.umap'), data)
    for what, l in (('patrols', data.get('routes')), ('weapons', data.get('weapons')), ('sliding doors', data.get('slideDoors')), ('objectives', data.get('mission') and data['mission']['goals']), ('breakable objects', data.get('breaks'))):
        if l: print('%s: %d' % (what, len(l)))
