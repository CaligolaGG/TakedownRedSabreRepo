"""Reads static meshes and textures from the editor's uncooked packages (version 859)."""
import io
import struct

import numpy as np

from upk import Package, lzo1x


class Reader:
    def __init__(self, d, o):
        self.d, self.o = d, o

    def i(self, n=1):
        v = struct.unpack_from('<%di' % n, self.d, self.o); self.o += 4 * n
        return v[0] if n == 1 else v

    def f(self, n):
        v = struct.unpack_from('<%df' % n, self.d, self.o); self.o += 4 * n
        return v

    def raw(self):
        """A bulk-serialized array: element size, count, data."""
        s, n = self.i(2)
        if not (0 <= s <= 256 and 0 <= n < 5000000):
            raise ValueError('bad array %d x %d at %d' % (s, n, self.o))
        b = self.d[self.o:self.o + s * n]; self.o += s * n
        return s, n, b

    def bulk(self):
        """An FByteBulkData stored inside the package."""
        flags, n, size, off = self.i(4)
        if flags & 0x20 or n == 0 and size <= 0:     # unused
            return b''
        if flags & 1:
            raise ValueError('data is in another file')
        b = self.d[self.o:self.o + size]
        if off != self.o and not flags & 0x40:
            pass   # packages rewritten in place keep old offsets; data still follows
        self.o += size
        if flags & 0x10:
            _, block, ct, ut = struct.unpack_from('<4I', b, 0)
            nb = (ut + block - 1) // block; p = 16 + 8 * nb; out = []
            for k in range(nb):
                c, u = struct.unpack_from('<II', b, 16 + 8 * k)
                out.append(lzo1x(b[p:p + c], u)); p += c
            b = b''.join(out)
        elif flags & 0x02 or flags & 0x80:
            raise ValueError('compression %x' % flags)
        return b


def props_end(p, e):
    """Position right after an object's properties."""
    o, end = e['off'] + 4, e['off'] + e['size']
    while True:
        a, b = struct.unpack_from('<ii', p.d, o); o += 8
        if p.nm(a, b) == 'None':
            return o
        ta, tb, size, idx = struct.unpack_from('<4i', p.d, o); o += 16
        ty = p.names[ta]
        if ty in ('StructProperty', 'ByteProperty'):
            o += 8
        o += 1 if ty == 'BoolProperty' else size
        if o > end:
            raise ValueError('bad properties')


def lod(p, r):
    r.bulk()                                  # raw triangles, only for rebuilding in the editor
    secs = []
    n = r.i()
    if not 0 <= n < 200:
        raise ValueError('sections %d' % n)
    for _ in range(n):
        mat = r.i(); col, _, shadow, first, tris, vmin, vmax, idx = r.i(8)
        nf = r.i(); r.o += 8 * nf             # fragments
        if r.d[r.o]:                          # platform data
            raise ValueError('platform data')
        r.o += 1
        secs.append((mat, bool(col), first, tris, idx))
    stride, nv = r.i(2)
    s, c, pos = r.raw()
    if (s, c) != (stride, nv) or stride != 12:
        raise ValueError('positions %s' % ((stride, nv, s, c),))
    pos = np.frombuffer(pos, '<f4').reshape(-1, 3)
    nt, stride, nv2, full = r.i(4)
    s, c, uvb = r.raw()
    if c != nv or not 1 <= nt <= 8:
        raise ValueError('uvs')
    uvb = np.frombuffer(uvb, np.uint8).reshape(nv, s)
    nrm = uvb[:, 4:7].astype(np.float32) / 127.5 - 1
    if full:
        uv = uvb[:, 8:16].copy().view('<f4')
    else:
        uv = uvb[:, 8:12].copy().view('<f2').astype(np.float32)
    cs, cn = r.i(2)                           # vertex colors
    if cn:
        r.raw()
    if r.i() != nv:
        raise ValueError('vertex count')
    s, c, ib = r.raw()
    if s != 2:
        raise ValueError('index size %d' % s)
    return secs, pos, nrm, uv, np.frombuffer(ib, '<u2')


def static_mesh(p, e):
    """Bounds, body object, collision triangles, and the first detail level."""
    r = Reader(p.d, props_end(p, e))
    bounds = r.f(7); body = r.i()
    r.f(6)                                    # collision tree bounds
    r.raw(); _, _, tris = r.raw()
    r.i()                                     # format version
    if r.i():                                 # source data for the mesh simplifier
        lod(p, r)
    for _ in range(r.i()):
        raise ValueError('simplifier settings')
    r.i(2)
    if not 1 <= r.i() <= 10:
        raise ValueError('detail levels')
    return bounds, body, np.frombuffer(tris, '<u2').reshape(-1, 4), lod(p, r)


FORMATS = {'PF_DXT1': b'DXT1', 'PF_DXT3': b'DXT3', 'PF_DXT5': b'DXT5'}


def texture(p, e, fmt, limit=256):
    """The largest mip of a Texture2D that is not bigger than `limit`, as a PIL image."""
    from PIL import Image
    r = Reader(p.d, props_end(p, e))
    r.bulk()                                  # source art
    best = None
    for _ in range(r.i()):
        start = r.o; b = None
        flags, n, size, off = r.i(4)
        r.o += 0 if flags & 0x20 else size
        w, h = r.i(2)
        if best is None or max(w, h) >= limit:
            if not flags & 1: best = (start, w, h)
    if best is None:
        raise ValueError('no mips')
    r.o, w, h = best; b = r.bulk()
    if fmt in FORMATS:
        head = struct.pack('<4s7I44x2I4s5I5I', b'DDS ', 124, 0x81007, h, w, len(b), 0, 0, 32, 4, FORMATS[fmt], 0, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0)
        return Image.open(io.BytesIO(head + b)).convert('RGBA')
    if fmt == 'PF_A8R8G8B8':
        return Image.frombytes('RGBA', (w, h), b, 'raw', 'BGRA')
    if fmt == 'PF_G8':
        return Image.frombytes('L', (w, h), b).convert('RGBA')
    raise ValueError('format ' + str(fmt))
