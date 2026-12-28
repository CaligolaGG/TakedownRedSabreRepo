"""Checks a cooked map and copies it into our game and server copies (never the Steam folders).

usage: python install_map.py <MapPrefix>
"""
import glob
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upk import Package, guid_cache

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
prefix = sys.argv[1]
if not prefix.startswith('TDX_'):
    raise SystemExit('custom maps must start with TDX_, so they can never replace a stock file')
pc = sorted(f for f in glob.glob(os.path.join(ROOT, 'editor/TakedownGame/CookedPC/Maps', prefix + '*.umap'))
            if re.fullmatch(re.escape(prefix) + r'(_(Doors|Spawn|Geometry|TangoHunt|layt|lms|tdm)\w*)?', os.path.basename(f)[:-5]))      # not another map like <name>_AI
if not pc:
    raise SystemExit('no cooked game maps found')
# The game refuses to join if the map uses packages whose ID differs from the ones it knows.
game_ids = guid_cache(os.path.join(ROOT, 'game/TakedownGame/CookedPC/GuidCache.upk'))
our_ids = guid_cache(os.path.join(ROOT, 'editor/TakedownGame/CookedPC/GuidCache.upk'))
bad = set()
pairs = []
for f in pc:
    name = os.path.basename(f)[:-5]
    s = os.path.join(ROOT, 'editor/TakedownGame/CookedPCServer', name + '.upk')
    a, b = Package(f), Package(s)
    if a.guid != b.guid:
        raise SystemExit(name + ': game and server versions come from different saves, cook both again')
    for e in a.exports:
        need = {'SeqAct_AkPostEvent': 'Event', 'SeqAct_AkLoadBank': 'Bank', 'ActorFactoryEmitter': 'ParticleSystem', 'ActorFactoryRigidBody': 'StaticMesh', 'SeqAct_SetMaterial': 'NewMaterial'}.get(a.cls(e))
        if need and not e['arch'] and not any(q[0] == need and q[3] != 'None' for q in a.props(e)):          # the cooker drops references it can't find without a word
            raise SystemExit('%s: %s has lost its %s' % (name, e['name'], need))
        if a.cls(e) == 'Package' and e['outer'] == 0 and not e['name'].startswith(prefix) and e['name'] not in ('TDXMenu', 'TDXModels'):      # our own menu and models travel inside the map
            k = e['name'].lower()
            if k not in game_ids or game_ids[k] != our_ids.get(k):
                bad.add(e['name'])
        if a.cls(e) == 'Texture2D' and any(q[0] == 'TextureFileCacheName' for q in a.props(e)):
            raise SystemExit(name + ': texture %s needs an external texture cache' % e['name'])
    pairs.append((f, s))
if bad:
    raise SystemExit('NOT installed. These packages differ from the game: ' + ', '.join(sorted(bad)))
for f, s in pairs:
    shutil.copy2(f, os.path.join(ROOT, 'game/TakedownGame/CookedPC/Maps'))
    shutil.copy2(s, os.path.join(ROOT, 'server/TakedownGame/CookedPCServer'))
    print('installed', os.path.basename(f), os.path.getsize(f), '/', os.path.basename(s), os.path.getsize(s))
