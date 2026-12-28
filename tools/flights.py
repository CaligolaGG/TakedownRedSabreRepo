"""Finds the steps in the stair models, so that the map maker can treat such an object like its own stairs ("Works as: stairs").

A flight is a row of steps of the same size going the same way. Each gets its foot and its head, as seen from the object's own origin in the map maker
(middle of its box, lower end): [foot x, y, z, head x, y, z, width, number of steps]. The foot is one step before the first edge, on the floor below it.
Steps are flat faces of the model, side by side and each a bit higher. Stairs that wind or stand at an angle are not found.

usage: python flights.py      adds them to mapmaker/web/assets/assets.json (export_assets.py does so by itself)
"""
import json
import os
import struct
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RISE, RUN, WIDE = (6, 36), (12, 64), 50          # sizes that count as a step


def load(folder, m):
    b = open(os.path.join(folder, 'm', m['file'] + '.bin'), 'rb').read(); nv, ni, nc, nt = struct.unpack_from('<4I', b)
    pos = np.frombuffer(b, '<f4', nv * 3, 16).reshape(-1, 3); idx = np.frombuffer(b, '<u2', ni, 16 + nv * 32 + nc * 12 + nt * 4).reshape(-1, 3)
    nrm = np.frombuffer(b, '<f4', nv * 3, 16 + nv * 20).reshape(-1, 3); return pos, idx[nrm[idx][:, :, 2].mean(1) > .5]          # only what faces up


def treads(pos, idx):
    """The flat upper faces: [x0, y0, x1, y1, z], joined where they touch at the same height."""
    t = pos[idx]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); l = np.linalg.norm(n, axis=1); t, n, l = t[l > 1e-3], n[l > 1e-3], l[l > 1e-3]
    t = t[abs(n[:, 2]) / l > .97]; z = t[:, :, 2].mean(1); out = []
    for t, z in sorted(zip(t, z), key=lambda q: q[1]):
        r = [*t[:, :2].min(0), *t[:, :2].max(0), z]
        while True:                                          # joining may make it touch others
            hit = next((o for o in out if abs(o[4] - r[4]) < 1.5 and r[0] < o[2] + 1 and o[0] < r[2] + 1 and r[1] < o[3] + 1 and o[1] < r[3] + 1), None)
            if hit is None: break
            out.remove(hit); r = [min(r[0], hit[0]), min(r[1], hit[1]), max(r[2], hit[2]), max(r[3], hit[3]), max(r[4], hit[4])]
        out.append(r)
    return [r for r in out if min(r[2] - r[0], r[3] - r[1]) > 8 and max(r[2] - r[0], r[3] - r[1]) > WIDE]


def flights(pos, idx):
    T = treads(pos, idx); lo, hi = pos.min(0), pos.max(0); mid = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]); found = []
    if not 3 <= len(T) < 600: return []
    for ax in (0, 1):
        for sg in (1, -1):
            side = 1 - ax; near = lambda r: r[ax] if sg > 0 else -r[ax + 2]; far = lambda r: r[ax + 2] if sg > 0 else -r[ax]; a0, a1 = side, side + 2
            nxt = {}
            for i, a in enumerate(T):
                best = None
                for j, b in enumerate(T):
                    rise, run = b[4] - a[4], near(b) - near(a)
                    if not (RISE[0] <= rise <= RISE[1] and RUN[0] <= run <= RUN[1]) or near(b) - far(a) > 14: continue
                    if min(a[a1], b[a1]) - max(a[a0], b[a0]) < .75 * min(a[a1] - a[a0], b[a1] - b[a0]): continue
                    if best is None or rise < best[0]: best = rise, j
                if best: nxt[i] = best[1]
            heads = set(nxt) - set(nxt.values())
            for i in heads:
                row = [i]
                while row[-1] in nxt and nxt[row[-1]] not in row: row.append(nxt[row[-1]])
                k = 0
                while k + 2 < len(row):                      # split where the size of the steps changes
                    rise, run = T[row[k + 1]][4] - T[row[k]][4], near(T[row[k + 1]]) - near(T[row[k]]); e = k + 1
                    while e + 1 < len(row) and abs(T[row[e + 1]][4] - T[row[e]][4] - rise) < 3 and abs(near(T[row[e + 1]]) - near(T[row[e]]) - run) < 4: e += 1
                    if e - k >= 2: found.append((ax, sg, [T[q] for q in row[k:e + 1]]))
                    k = max(e, k + 1)
    out = []
    for ax, sg, row in found:
        side = 1 - ax; n = len(row); near = [r[ax] if sg > 0 else r[ax + 2] for r in row]; run = abs(near[-1] - near[0]) / (n - 1); rise = (row[-1][4] - row[0][4]) / (n - 1)
        steps = row[:-1]; w0, w1 = np.median([r[side] for r in steps]), np.median([r[side + 2] for r in steps])      # the last one is often a landing
        foot, head = np.zeros(3), np.zeros(3); foot[ax] = near[0] - sg * run; head[ax] = near[-1]; foot[side] = head[side] = (w0 + w1) / 2
        foot[2] = row[0][4] - rise; head[2] = row[-1][4]
        if foot[2] < lo[2] + 3: foot[2] = lo[2]
        q = [*(foot - mid), *(head - mid), w1 - w0, n]
        out.append(q)
    # Parts of a longer flight, and second layers of the same one, are left out.
    keep = []
    for q in sorted(out, key=lambda q: (-q[7], -q[5])):
        def along(o, p):
            a, d = np.array(o[:3]), np.subtract(o[3:6], o[:3]); L = np.linalg.norm(d); t = np.dot(p - a, d) / L; return -20 < t < L + 20 and np.linalg.norm(p - a - d / L * t) < 45
        if not any(along(o, (np.array(q[:3]) + q[3:6]) / 2) for o in keep): keep.append(q)
    out = keep
    return [[round(float(v), 1) for v in q[:7]] + [q[7]] for q in sorted(out, key=lambda q: q[2])]


def add(folder, models):
    n = 0
    for m in models:
        m.pop('flights', None)
        if m['tris'] > 5000 or m['hi'][2] - m['lo'][2] < 24 or max(m['hi'][k] - m['lo'][k] for k in (0, 1)) < 60: continue
        f = flights(*load(folder, m))
        if f: m['flights'] = f; n += 1
    return n


if __name__ == '__main__':
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'mapmaker/web/assets'); f = os.path.join(folder, 'assets.json'); lib = json.load(open(f)); print('models with steps:', add(folder, lib['models']))
    json.dump(lib, open(f + '.new', 'w'), separators=(',', ':')); os.replace(f + '.new', f)
