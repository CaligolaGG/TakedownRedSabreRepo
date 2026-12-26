"""Unpacks a compressed package to a plain file, using several processes. usage: python unpack.py <package> <output>"""
import os
import struct
import sys
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from upk import lzo1x


def job(a):
    return a[0], lzo1x(a[1], a[2])


if __name__ == '__main__':
    d = open(sys.argv[1], 'rb').read()
    n = struct.unpack_from('<i', d, 12)[0]; o = 16 + (n if n >= 0 else -2 * n) + 4 + 28 + 32
    g = struct.unpack_from('<i', d, o)[0]; o += 4 + 12 * g + 8
    nc = struct.unpack_from('<i', d, o + 4)[0]
    ch = [struct.unpack_from('<4i', d, o + 8 + 16 * k) for k in range(nc)]
    out = bytearray(max(c[0] + c[1] for c in ch)); out[:ch[0][0]] = d[:ch[0][0]]
    jobs = []
    for uo, us, co, cs in ch:
        _, bs, ct, ut = struct.unpack_from('<4I', d, co)
        nb = (ut + bs - 1) // bs; p = co + 16 + 8 * nb; w = uo
        for k in range(nb):
            c, u = struct.unpack_from('<II', d, co + 16 + 8 * k)
            jobs.append((w, d[p:p + c], u)); p += c; w += u
    with Pool(max(2, (os.cpu_count() or 4) - 4)) as pool:
        for w, b in pool.imap_unordered(job, jobs, 4):
            out[w:w + len(b)] = b
    open(sys.argv[2], 'wb').write(out)
    print('unpacked', len(out))
