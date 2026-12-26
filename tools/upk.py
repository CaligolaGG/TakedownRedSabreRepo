"""Read-only inspector for this game's UE3 packages (version 859), cooked or not.

usage: python upk.py <package> list [ClassFilter]
       python upk.py <package> props <ClassFilter> [max]
       python upk.py <package> summary
"""
import collections
import struct
import sys


def lzo1x(s, outlen):
    o = bytearray(); i = 0; n = len(s); st = 0

    def ext(i, base):
        t = 0
        while s[i] == 0:
            t += 255; i += 1
        return t + base + s[i], i + 1

    def copy(d, l):
        p = len(o) - d
        if p < 0:
            raise ValueError('bad LZO distance')
        if d >= l:
            o.extend(o[p:p + l])
        else:
            for k in range(l):
                o.append(o[p + k])
    if s[0] > 17:
        l = s[0] - 17; i = 1; o += s[i:i + l]; i += l; st = min(l, 4)
    while i < n:
        t = s[i]; i += 1
        if t < 16:
            if st == 0:
                l = t + 3
                if t == 0:
                    l, i = ext(i, 18)
                o += s[i:i + l]; i += l; st = 4
                continue
            b = s[i]; i += 1
            if st == 4:
                copy((b << 2) + (t >> 2) + 2049, 3)
            else:
                copy((b << 2) + (t >> 2) + 1, 2)
            k = t & 3
        elif t >= 64:
            b = s[i]; i += 1
            copy((b << 3) + ((t >> 2) & 7) + 1, (t >> 5) + 1); k = t & 3
        elif t >= 32:
            l = (t & 31) + 2
            if l == 2:
                l, i = ext(i, 33)
            w = s[i] | s[i + 1] << 8; i += 2
            copy((w >> 2) + 1, l); k = w & 3
        else:
            l = (t & 7) + 2
            if l == 2:
                l, i = ext(i, 9)
            w = s[i] | s[i + 1] << 8; i += 2
            d = ((t & 8) << 11) + (w >> 2)
            if d == 0:
                break
            copy(d + 16384, l); k = w & 3
        o += s[i:i + k]; i += k; st = k
    if len(o) != outlen:
        raise ValueError('LZO length mismatch')
    return bytes(o)


class Package:
    def __init__(self, path):
        d = open(path, 'rb').read()
        if d[:4] != b'\xc1\x83\x2a\x9e':
            raise ValueError('not a UE3 package')
        n = struct.unpack_from('<i', d, 12)[0]
        o = 16 + (n if n >= 0 else -2 * n) + 4
        t = struct.unpack_from('<7i', d, o); o += 28 + 16
        self.guid = d[o:o + 16].hex(); o += 16
        g = struct.unpack_from('<i', d, o)[0]; o += 4 + 12 * g + 8
        flag, nc = struct.unpack_from('<Ii', d, o); o += 8
        if nc:
            if flag != 2:
                raise ValueError('unsupported compression %d' % flag)
            ch = [struct.unpack_from('<4i', d, o + 16 * k) for k in range(nc)]
            out = bytearray(max(c[0] + c[1] for c in ch)); out[:ch[0][0]] = d[:ch[0][0]]
            for uo, us, co, cs in ch:
                _, bs, ct, ut = struct.unpack_from('<4I', d, co)
                nb = (ut + bs - 1) // bs
                p = co + 16 + 8 * nb; w = uo
                for k in range(nb):
                    c, u = struct.unpack_from('<II', d, co + 16 + 8 * k)
                    out[w:w + u] = lzo1x(d[p:p + c], u); p += c; w += u
            d = bytes(out)
        self.d = d; self.names = []; o = t[1]
        for _ in range(t[0]):
            s, o = self._str(o); self.names.append(s); o += 8
        self.imports = []
        for k in range(t[4]):
            v = struct.unpack_from('<7i', d, t[5] + 28 * k)
            self.imports.append((self.nm(v[2], v[3]), v[4], self.nm(v[5], v[6])))
        self.exports = []; o = t[3]
        for _ in range(t[2]):
            v = struct.unpack_from('<10i', d, o); gc = struct.unpack_from('<i', d, o + 44)[0]
            self.exports.append(dict(cls=v[0], arch=v[5], outer=v[2], name=self.nm(v[3], v[4]), size=v[8], off=v[9]))
            o += 48 + 4 * gc + 20

    def _str(self, o):
        l = struct.unpack_from('<i', self.d, o)[0]; o += 4
        if l >= 0:
            return self.d[o:o + max(l - 1, 0)].decode('latin1'), o + l
        return self.d[o:o - 2 * l - 2].decode('utf-16le'), o - 2 * l

    def nm(self, a, b):
        return self.names[a] + ('_%d' % (b - 1) if b else '')

    def ref(self, r):
        if r == 0:
            return 'None'
        parts = []
        while r:
            if r < 0:
                e = self.imports[-r - 1]; parts.append(e[2]); r = e[1]
            else:
                e = self.exports[r - 1]; parts.append(e['name']); r = e['outer']
        return '.'.join(reversed(parts))

    def cls(self, e):
        r = e['cls']
        return 'Class' if r == 0 else self.imports[-r - 1][2] if r < 0 else self.exports[r - 1]['name']

    def _props(self, o, end):
        out = []
        while True:
            if o + 8 > end:
                return None
            a, b = struct.unpack_from('<ii', self.d, o); o += 8
            if not 0 <= a < len(self.names) or not 0 <= b < 1 << 20:
                return None
            name = self.nm(a, b)
            if name == 'None':
                return out
            if o + 16 > end:
                return None
            ta, tb, size, idx = struct.unpack_from('<4i', self.d, o); o += 16
            if not 0 <= ta < len(self.names) or not 0 <= size <= end - o or not 0 <= idx < 4096:
                return None
            ty = self.names[ta]
            if not ty.endswith('Property'):
                return None
            extra = ''
            if ty in ('StructProperty', 'ByteProperty'):
                sa, sb = struct.unpack_from('<ii', self.d, o); o += 8
                if not 0 <= sa < len(self.names):
                    return None
                extra = self.nm(sa, sb)
            if ty == 'BoolProperty':
                v = bool(self.d[o]); o += 1
            else:
                r = self.d[o:o + size]; o += size; v = r[:32].hex()
                if ty == 'IntProperty' and size == 4: v = struct.unpack('<i', r)[0]
                elif ty == 'FloatProperty' and size == 4: v = round(struct.unpack('<f', r)[0], 4)
                elif ty in ('ObjectProperty', 'ComponentProperty', 'ClassProperty', 'InterfaceProperty') and size == 4:
                    try: v = self.ref(struct.unpack('<i', r)[0])
                    except IndexError: return None
                elif ty == 'NameProperty' and size == 8: v = self.nm(*struct.unpack('<ii', r))
                elif ty == 'ByteProperty': v = r[0] if size == 1 else self.nm(*struct.unpack('<ii', r))
                elif ty == 'StrProperty' and size >= 4: v = self._str(o - size)[0]
                elif extra == 'Vector' and size == 12: v = tuple(round(x, 2) for x in struct.unpack('<3f', r))
                elif extra == 'Rotator' and size == 12: v = struct.unpack('<3i', r)
                elif ty == 'ArrayProperty' and size >= 4: v = 'array[%d] %s' % (struct.unpack('<i', r[:4])[0], r[4:28].hex())
            out.append((name + ('[%d]' % idx if idx else ''), ty.replace('Property', ''), extra, v))

    def props(self, e):
        end = e['off'] + e['size']
        for skip in range(4, 80):   # skips NetIndex and an optional state frame or component header
            p = self._props(e['off'] + skip, end)
            if p:
                return p
        return []


def guid_cache(path):
    """Package name -> ID, for every package the game (or server) knows."""
    p = Package(path)
    e = next(x for x in p.exports if p.cls(x) == 'GuidCache')
    b = p.d[e['off']:e['off'] + e['size']]
    for s in range(4, 40):
        n = struct.unpack_from('<i', b, s)[0]
        if n > 0 and 0 <= len(b) - (s + 4 + n * 24) < 8:
            return {p.nm(*struct.unpack_from('<ii', b, s + 4 + 24 * k)).lower(): b[s + 12 + 24 * k:s + 28 + 24 * k].hex()
                    for k in range(n)}
    raise ValueError('cannot read ' + path)


def main():
    p = Package(sys.argv[1]); mode = sys.argv[2] if len(sys.argv) > 2 else 'summary'
    flt = sys.argv[3].lower() if len(sys.argv) > 3 else ''
    if mode == 'summary':
        print('guid', p.guid)
        for k, n in collections.Counter(p.cls(e) for e in p.exports).most_common():
            print('%6d %s' % (n, k))
        return
    left = int(sys.argv[4]) if len(sys.argv) > 4 else 10 ** 9
    for i, e in enumerate(p.exports):
        if flt and p.cls(e).lower() != flt:
            continue
        print('%s %s' % (p.cls(e), p.ref(i + 1)))
        if mode == 'props':
            for q in p.props(e):
                print('    %s (%s %s) = %s' % q)
        left -= 1
        if left <= 0:
            break


if __name__ == '__main__':
    main()
