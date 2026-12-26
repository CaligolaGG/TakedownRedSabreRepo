"""Reads the walkable areas ("navigation mesh") that the editor built into a map, and finds out which places enemies can walk between.

usage: python navmesh.py <map file>               lists every area, grouped by what is connected
       python navmesh.py <map file> --no-drops    closes the "drop down" shortcuts at open floor edges. The game's enemies choose them,
                                                  for example into a stair hole, but never jump: they freeze at the edge.
"""
import collections
import struct
import sys

from upk import Package


class Mesh:
    """polys: list of corner lists (x, y, z), in order round the area. group[i]: areas with the same number are connected."""
    def __init__(self, d, o, end, names):
        def array(fmt, size):
            nonlocal o
            n = struct.unpack_from('<i', d, o)[0]
            if not 0 <= n < 70000:
                raise ValueError('unexpected navigation data')
            v = [struct.unpack_from(fmt, d, o + 4 + i * size) for i in range(n)]; o += 4 + n * size
            return v
        o += 20                                              # object header and two version numbers
        n = struct.unpack_from('<i', d, o)[0]; o += 4; corners = []
        for _ in range(n):
            corners.append(struct.unpack_from('<3f', d, o)); o += 12; array('<H', 2)
        kinds = [names[k[2]] for k in array('<IHii', 14)]; self.kinds = kinds; self.edges = len(kinds); self.links = kinds.count('FNavMeshCrossPylonEdge'); n = struct.unpack_from('<i', d, o)[0]; o += 4
        self.polys, self.joins = [], []
        for _ in range(n):
            self.polys.append([corners[i[0]] for i in array('<H', 2)]); self.joins.append([i[0] for i in array('<H', 2)])
            o += 12 + 12 + 25                                # centre, normal, bounds
            if struct.unpack_from('<i', d, o)[0]:
                array('<24s', 24)                            # cover nearby: not needed here
            else:
                o += 4
            o += 4                                           # height
        boss = list(range(len(self.polys)))

        def top(i):
            while boss[i] != i:
                i = boss[i]
            return i
        first = {}
        for i, js in enumerate(self.joins):
            for j in js:
                boss[top(i)] = top(first.setdefault(j, i))
        self.group = [top(i) for i in range(len(boss))]
        o += 128; array('<3H', 6); self.records = o + 25; self.end = end      # where the connections themselves are stored

    def at(self, x, y, z, below=60, margin=1.5):
        """Number of the area under a point, or None. z is the floor height."""
        for i, p in enumerate(self.polys):
            if min(abs(v[2] - z) for v in p) > below and not min(v[2] for v in p) - 20 <= z <= max(v[2] for v in p) + 20:
                continue
            side = []
            for a, b in zip(p, p[1:] + p[:1]):
                l = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** .5
                if l > .01:
                    side.append(((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l)
            if side and (min(side) > -margin or max(side) < margin):
                return i


def meshes(path):
    """The walkway mesh of every pylon. Each pylon also has a mesh of the walls: that one has no connections."""
    p = Package(path); best = {}
    for e in p.exports:
        if p.cls(e) == 'NavigationMeshBase':
            m = Mesh(p.d, e['off'], e['off'] + e['size'], p.names); k = p.ref(e['outer'])
            m.pylon = e['outer']
            if k not in best or m.edges > best[k].edges:
                best[k] = m
    for m in best.values(): m.doors = crossings(p.d, m)
    return list(best.values())


def crossings(d, m):
    """Where two pylons' walkways touch: [(pylon, area number, other pylon, area number there)]."""
    o, out = m.records, []
    if set(m.kinds) - set(SIZES): return out
    for k in m.kinds:
        if k == 'FNavMeshCrossPylonEdge':
            out.append((*struct.unpack_from('<i', d, o + 42), *struct.unpack_from('<H', d, o + 62), *struct.unpack_from('<i', d, o + 66), *struct.unpack_from('<H', d, o + 86)))
        o += SIZES[k]
    return out


class Whole:
    """All walkways of a map as one, for maps with several pylons."""
    at = Mesh.at

    def __init__(self, path):
        l = meshes(path); self.polys, self.kinds, first = [], [], {}
        for m in l: first[m.pylon] = len(self.polys); self.polys += m.polys; self.kinds += m.kinds
        boss = list(range(len(self.polys)))

        def top(i):
            while boss[i] != i: i = boss[i]
            return i
        for m in l:
            for i, g in enumerate(m.group): boss[top(first[m.pylon] + i)] = top(first[m.pylon] + g)
            for a, i, b, j in m.doors:
                if a in first and b in first: boss[top(first[a] + i)] = top(first[b] + j)
        self.group = [top(i) for i in range(len(boss))]


SIZES = {'FNavMeshEdgeBase': 38, 'FNavMeshOneWayBackRefEdge': 92, 'FNavMeshDropDownEdge': 96, 'FNavMeshCrossPylonEdge': 92}


def close_drops(path):
    raw = bytearray(open(path, 'rb').read()); n = 0
    if bytes(raw) != Package(path).d:
        raise SystemExit('the map is compressed')
    for m in meshes(path):
        if 'FNavMeshDropDownEdge' not in m.kinds:
            continue
        if set(m.kinds) - set(SIZES) or m.records + sum(SIZES[k] for k in m.kinds) != m.end:
            raise SystemExit('unknown kind of connection in the walkways')
        o = m.records
        for k in m.kinds:
            if k == 'FNavMeshDropDownEdge':
                width, drop = struct.unpack_from('<f', raw, o + 12)[0], struct.unpack_from('<f', raw, o + 92)[0]
                if not (0 <= width < 20000 and 0 <= drop <= 1e9):
                    raise SystemExit('unexpected drop: %s %s' % (width, drop))
                struct.pack_into('<f', raw, o + 12, 0.0); struct.pack_into('<f', raw, o + 92, 1e9); n += 1
            o += SIZES[k]
    if n:
        open(path, 'wb').write(raw)
    print('closed drops:', n)


if __name__ == '__main__' and '--no-drops' in sys.argv:
    close_drops(sys.argv[1])
elif __name__ == '__main__':
    for m in meshes(sys.argv[1]):
        c = collections.Counter(m.group); print(len(m.polys), 'areas,', m.edges, 'connections,', len(c), 'separate parts')
        for g, _ in c.most_common():
            for i, p in enumerate(m.polys):
                if m.group[i] == g:
                    print('  part %3d ' % g, *('%s %d..%d' % (n, min(v[k] for v in p), max(v[k] for v in p)) for k, n in enumerate('xyz')))
