"""Shows where each enemy walked during tools\\ai-test.ps1 and which doors opened.

usage: python ai_report.py <Map> [first enemy number to show ...]
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = open(os.path.join(ROOT, 'work/ai', sys.argv[1] + '.log'), errors='replace').read()
place, was = {}, {}
for t, kind, name, prop, val in re.findall(r'^\[([\d.]+)\] Log: \d+\) (\w+) \S+PersistentLevel\.(\w+)\.(\w+) = (.*)$', T, re.M):
    v = tuple(round(float(x)) for x in re.findall(r'=(-?[\d.]+)', val))
    if kind == 'TDDoorUseVolume' and prop == 'Location':
        place[name] = v
    elif prop == 'bDoorIsOpen' and place.get(name, (0, 0, -9999))[2] > -5000:
        if was.get(name, 'False') != val.strip():
            print('%7.1f  door at %s: %s' % (float(t), place[name], 'OPEN' if val.strip() == 'True' else 'closed'))
        was[name] = val.strip()
    elif prop == 'Location' and 'pawn' in kind.lower() and was.get(name) != v:
        print('%7.1f  %s %s' % (float(t), 'PLAYER' if kind.startswith('TDPawn') else name.replace('TDEnemyPawn_', 'enemy ').replace('TDEnemypawn_', 'enemy '), v)); was[name] = v
for line in re.findall(r'^\[[\d.]+\] (?!Log|ScriptWarning|Init|Dev|Error).*$', T, re.M)[:20]:
    print(line[:200])
