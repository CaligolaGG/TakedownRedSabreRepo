"""Checks that every door in a cooked door layer can be used: its leaf and breach point lie inside its own use area.

usage: python check_doors.py <cooked or source door layer>
"""
import json
import math
import os
import re
import struct
import sys

import assets as A
from upk import Package

p = Package(sys.argv[1]); w = {p.ref(i + 1): i for i in range(len(p.exports))}
P = lambda i: {q[0]: q[3] for q in p.props(p.exports[i])}
live = bad = 0
job = os.path.join(A.ROOT, 'work', re.sub(r'_(Doors2?|Spawn)0*\..*', '', os.path.basename(sys.argv[1])) + '.json')          # models of other doors lie turned
TURN = {t['model'].lower(): t['turn'] for t in json.load(open(job, encoding='utf-8')).get('doorTypes', {}).values()} if os.path.exists(job) else {}
for i, e in enumerate(p.exports):
    if p.cls(e) != 'TDSeqEvent_DoorOpened' or 'PersistentLevel' not in p.ref(i + 1):
        continue
    v = w[P(i)['Originator']]; q = P(v)
    if q.get('Location', (0, 0, -9e9))[2] < -5000:
        continue                                   # a spare one, parked below the map
    live += 1
    comp = P(w[q['BrushComponent']])
    b = struct.unpack_from('<6f', p.d, A.tagged(p, p.exports[w[comp['Brush']]]['off'] + 4)[1])
    inside = lambda pt: all(abs(pt[k] - q['Location'][k] - b[k]) <= b[k + 3] for k in range(3))
    door = next(w[P(k)['ObjValue']] for k, x in enumerate(p.exports) if x['outer'] == e['outer'] and p.cls(x) == 'SeqVar_Object' and 'InterpActor' in P(k)['ObjValue'])
    d = P(door); L = d['Location']; leaf = P(w[d['StaticMeshComponent']]).get('StaticMesh', ''); yaw = d.get('Rotation', (0, 0, 0))[1] * math.pi / 32768 - math.radians(TURN.get(leaf.lower(), 0))
    mid = (L[0] + 71.7 * math.cos(yaw), L[1] + 71.7 * math.sin(yaw), L[2] + 60)
    front = [(mid[0] - s * 95 * math.sin(yaw), mid[1] + s * 95 * math.cos(yaw), mid[2]) for s in (-1, 1)]      # a player on either side
    points = sum(inside(P(k)['Location']) for k, x in enumerate(p.exports) if p.cls(x) == 'TDBreachChargePoint' and 'Location' in P(k))
    ok = inside((L[0], L[1], L[2] + 30)) and inside(mid) and all(map(inside, front)) and points >= 1 and 'BrushAggGeom' in comp and p.exports[w[q['BrushComponent']]]['size'] > 500 and not q.get('Rotation', (0, 0, 0))[1]
    bad += not ok
    print('door at (%d, %d, %d) turned %d, %s: %s' % (*mid, round(math.degrees(yaw)) % 360, leaf.split('.')[-1] or 'plywood', 'ok' if ok else 'NOT USABLE'))
if bad:
    raise SystemExit('%d of %d doors cannot be used' % (bad, live))
print('doors checked:', live)
