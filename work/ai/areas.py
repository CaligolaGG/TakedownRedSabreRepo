# how the walkways of a built map hang together, and who stands where: python work\ai\areas.py <map without TDX_>
import collections, json, sys; sys.path.insert(0, 'tools')
import navmesh as N
n = sys.argv[1]; w = N.Whole('editor/TakedownGame/Content/Maps/TDX_%s.umap' % n); d = json.load(open('work/TDX_%s.json' % n))
l = N.meshes('editor/TakedownGame/Content/Maps/TDX_%s.umap' % n); print('areas:', [(len(m.polys), len(m.doors)) for m in l])
def at(i):
    for g in (1.5, 20, 45):
        k = w.at(i['x'], i['y'], i['z'], margin=g)
        if k is not None: return w.group[k]
c = {t: collections.Counter(at(i) for i in d['items'] if i['type'] == t) for t in ('player', 'enemy')}
size = collections.Counter(w.group); print('players', c['player'], 'enemies', c['enemy'].most_common(12)); print('biggest groups', size.most_common(8))
print('players at', [(i['x'], i['y'], i['z']) for i in d['items'] if i['type'] == 'player'])
