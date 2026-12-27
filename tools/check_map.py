"""Compares a map saved by the editor with the text file it was built from. Stops the build if anything is missing.

usage: python check_map.py <MapName>
"""
import collections
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import navmesh
from upk import Package

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
name = sys.argv[1]
text = open(os.path.join(ROOT, 'work', name + '.t3d')).read()
p = Package(os.path.join(ROOT, 'editor/TakedownGame/Content/Maps', name + '.umap'))
have = collections.Counter(p.cls(e) for e in p.exports)
want = collections.Counter(re.findall(r'Begin Actor Class=(\w+)', text))
want += collections.Counter(re.findall(r'Begin Object Class=(Material\w*) ', text))
bad = ['%s: %d of %d' % (c, have[c], n) for c, n in want.items() if have[c] < n]
mesh = navmesh.Whole(os.path.join(ROOT, 'editor/TakedownGame/Content/Maps', name + '.umap'))
if want['Pylon'] and not (mesh and mesh.polys):
    bad.append('enemy navigation is empty')
commands = open(os.path.join(ROOT, 'work', name + '-build.txt')).read()
if want['PointLight'] and 'BUILDLIGHTING' in commands and not have['LightMapTexture2D']:
    bad.append('baked lighting')
if bad:
    raise SystemExit('The editor did not build %s correctly. Missing: %s' % (name, '; '.join(bad)))
print('checked:', ', '.join('%d %s' % (n, c) for c, n in sorted(want.items())))

# Enemy walkways: every enemy should be able to reach the players. A map with an enemy on a closed balcony is still allowed.
if mesh and want['TDTeamPlayerStart']:
    spots = {}
    for cls, who, x, y, z in re.findall(r"Begin Actor Class=(TDPlayerStart|TDTeamPlayerStart) Name=(\S+).*?Location=\(X=([-\d.]+),Y=([-\d.]+),Z=([-\d.]+)\)", text, re.S):
        spots[who] = (cls, float(x), float(y), float(z) - 92)
    part = {w: mesh.group[i] if i is not None else None for w, i in ((w, next((k for k in (mesh.at(*s[1:], margin=g) for g in (1.5, 20, 45)) if k is not None), None)) for w, s in spots.items())}
    home = {part[w] for w, s in spots.items() if s[0] == 'TDPlayerStart'} - {None}
    lost = [s[1:] for w, s in spots.items() if s[0] == 'TDTeamPlayerStart' and part[w] not in home]
    for n, x, y, z in re.findall(r"Begin Actor Class=PathNode Name=Route_(\d+)_\d+.*?Location=\(X=([-\d.]+),Y=([-\d.]+),Z=([-\d.]+)\)", text, re.S):
        q = [float(x), float(y), float(z) - 92]; k = next((k for k in (mesh.at(*q, margin=g) for g in (1.5, 20, 45)) if k is not None), None)
        if k is None or mesh.group[k] != part['Enemy_' + n]:
            print('NOTE: an enemy cannot walk to its route point at X %d, Y %d, Z %d.' % tuple(q))
    # Objectives: somewhere within reach a player must be able to stand, on the walkways that start at the players.
    goals = re.findall(r"Begin Actor Class=(TDObj_Bomb|Trigger) Name=(Goal(?:Zone)?_\d+) .*?CollisionRadius=([\d.]+).*?\n         Location=\(X=([-\d.]+),Y=([-\d.]+),Z=([-\d.]+)\)", text, re.S); far = 0
    for cls, who, r, x, y, z in goals:
        x, y, z, r = float(x), float(y), float(z), float(r); r, z = (r + 14, z - 60) if cls == 'TDObj_Bomb' else (r * .6, z - 128)
        near = (mesh.at(x + d * math.cos(a * math.pi / 12), y + d * math.sin(a * math.pi / 12), z) for d in (r, r * .8, r * .6, r * .3) for a in range(24))
        if not any(k is not None and mesh.group[k] in home for k in near):
            far += 1; print('NOTE: players cannot walk to the objective at X %d, Y %d, Z %d.' % (x, y, z))
    if goals: print('objectives: players can walk to %d of %d' % (len(goals) - far, len(goals)))
    enemies = want['TDTeamPlayerStart']
    print('walkways: %d of %d enemies can reach the players' % (enemies - len(lost), enemies))
    if len(lost) > 12: print('NOTE: only the first 12 enemies without a way are listed.')
    for x, y, z in lost[:12]:
        print('NOTE: the enemy at X %d, Y %d, Z %d has no way to walk to the players.' % (x, y, z))
