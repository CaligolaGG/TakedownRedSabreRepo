"""Our own models for the map maker, drawn here in code: things that the game's maps do not have (bed, toilet, car...).

They are simple shapes with plain colors, so they hold nothing from the game. A model is a list of closed parts, each with a surface.
Units and axes are Unreal's; every model stands on 0 with its front to +X. The game shows them with our own materials, like the models in substitute.py.

usage: python models.py            puts them into the map maker (mapmaker/web/assets), after export_assets.py
       python models.py --source   writes the text files and commands from which the editor makes the package TDXModels (tools/build-models.ps1)
       python models.py --finish   cuts the link to the stand-in materials in that package
"""
import json
import math
import os
import struct
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import substitute

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKAGE, WORK = 'TDXModels', os.path.join(ROOT, 'work')
FILE = os.path.join(ROOT, 'editor/TakedownGame/Content', PACKAGE + '.upk')
ORDER = os.path.join(WORK, 'models-order.json')      # which surface the editor put first, second... in each model; written by --finish

paint = lambda *c: ('paint', c)
chrome = lambda *c: ('chrome', c)
GLASS = ('stock', substitute.GLASS)
WHITE, STEEL, BLACK = paint(.8, .8, .78), chrome(.45, .45, .47), paint(.02, .02, .022)
OAK, WALNUT = paint(.33, .17, .075), paint(.13, .06, .028)


# ---------- shapes: each gives a list of faces (lists of points) that together close off one part ----------
def box(x0, y0, z0, x1, y1, z1, top=(1, 1), cut=0):
    """top: how wide the upper end is compared with the lower one. cut: bevelled upright edges."""
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    c = min(cut, hx * .9, hy * .9)
    ring = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)] if not c else [(-hx + c, -hy), (hx - c, -hy), (hx, -hy + c), (hx, hy - c), (hx - c, hy), (-hx + c, hy), (-hx, hy - c), (-hx, -hy + c)]
    return loft([[(cx + x, cy + y, z0) for x, y in ring], [(cx + x * top[0], cy + y * top[1], z1) for x, y in ring]])


def slab(x0, y0, z0, x1, y1, z1, r=3):
    """A box with all edges softened: cushions, mattresses, lids."""
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2; r = min(r, (z1 - z0) / 2.01, hx * .9, hy * .9)
    ring = lambda q, z, c: [(cx + x, cy + y, z) for x, y in ((-hx + q + c, -hy + q), (hx - q - c, -hy + q), (hx - q, -hy + q + c), (hx - q, hy - q - c), (hx - q - c, hy - q), (-hx + q + c, hy - q), (-hx + q, hy - q - c), (-hx + q, -hy + q + c))]
    return loft([ring(r, z0, r), ring(0, z0 + r, r), ring(0, z1 - r, r), ring(r, z1, r)])


def loft(rings, caps=(True, True)):
    out = [[a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]] for a, b in zip(rings, rings[1:]) for i in range(len(a))]
    return out + ([rings[0][::-1]] if caps[0] else []) + ([rings[-1]] if caps[1] else [])


def lathe(cx, cy, profile, n=12, sx=1, sy=1, caps=(True, True), at=None):
    """Turned around an upright axis. profile: (radius, z[, shift in x]) from bottom to top."""
    return loft([[(cx + (q[2] if len(q) > 2 else 0) + q[0] * sx * math.cos(2 * math.pi * (i + .5) / n), cy + q[0] * sy * math.sin(2 * math.pi * (i + .5) / n), q[1]) for i in range(n)] for q in profile], caps)


def rod(a, b, r, n=8, r2=None):
    """A round bar from a to b."""
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u)
    ring = lambda c, r: [tuple(c + r * (u * math.cos(2 * math.pi * (i + .5) / n) + v * math.sin(2 * math.pi * (i + .5) / n))) for i in range(n)]
    return loft([ring(a, r), ring(b, r if r2 is None else r2)])


def prism(points, y0, y1, taper=None):
    """A side view (x, z) stretched along y. taper: the same number of points for the y1 end."""
    return loft([[(x, y0, z) for x, z in points], [(x, y1, z) for x, z in (taper or points)]])


def turn(part, deg, at=(0, 0)):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [[(at[0] + (x - at[0]) * c - (y - at[1]) * s, at[1] + (x - at[0]) * s + (y - at[1]) * c, z) for x, y, z in f] for f in part]


def shift(part, dx=0, dy=0, dz=0): return [[(x + dx, y + dy, z + dz) for x, y, z in f] for f in part]


# ---------- the models: (surface, part) ----------
def bed():
    sheet, cover, wood = paint(.78, .76, .7), paint(.16, .03, .035), WALNUT; o = []
    o += [(wood, box(-124, -104, 0, -112, 104, 128)), (wood, box(-126, -108, 128, -110, 108, 134)), (wood, box(-112, -100, 14, 124, 100, 34))]
    o += [(wood, box(x, y, 0, x + 12, y + 12, 14)) for x in (-108, 108) for y in (-98, 86)]
    o += [(sheet, slab(-111, -98, 34, 122, 98, 62, 6)), (cover, slab(-48, -103, 40, 126, 103, 67, 5)), (sheet, slab(-62, -102, 42, -40, 102, 70, 5))]
    o += [(sheet, turn(slab(-106, y - 38, 61, -62, y + 38, 78, 7), a, (-84, y))) for y, a in ((-50, 3), (50, -4))]
    return o


def nightstand():
    o = [(WALNUT, box(-26, -29, 8, 26, 29, 58)), (OAK, slab(-28, -31, 58, 29, 31, 63, 1.5))]
    o += [(BLACK, box(x, y, 0, x + 6, y + 6, 8)) for x in (-24, 18) for y in (-27, 21)]
    for z in (12, 36): o += [(OAK, box(26, -26, z, 28, 26, z + 20)), (STEEL, rod((31, -9, z + 11), (31, 9, z + 11), 1.3, 6))] + [(STEEL, rod((27, y, z + 11), (31, y, z + 11), 1, 5)) for y in (-7, 7)]
    return o


def wardrobe():
    o = [(BLACK, box(-34, -76, 0, 32, 76, 8)), (WALNUT, box(-37, -80, 8, 35, 80, 226)), (WALNUT, slab(-39, -83, 226, 39, 83, 234, 2))]
    for y0, y1, h in ((-78, -1, -9), (1, 78, 9)):
        o += [(OAK, box(35, y0, 11, 37.5, y1, 223)), (STEEL, rod((41, h, 100), (41, h, 130), 1.5, 6)), (STEEL, rod((37, h, 103), (41, h, 103), 1.1, 5)), (STEEL, rod((37, h, 127), (41, h, 127), 1.1, 5))]
        o += [(WALNUT, box(37.5, y0 + 10, z0, 38.3, y1 - 10, z1)) for z0, z1 in ((22, 92), (138, 212))]
    return o


def curtains():
    """For a window of about 200: a rail with two drapes, 210 high. Hang it with its lower end about 50 above the floor."""
    cloth = paint(.24, .05, .045); o = [(STEEL, rod((0, -142, 208), (0, 142, 208), 2.2, 8))]
    o += [(STEEL, lathe(0, y, [(2, 204), (4.5, 206), (4.5, 210), (2, 212)], 8)) for y in (-144, 144)] + [(STEEL, box(-12, y - 1.5, 206, 0, y + 1.5, 209)) for y in (-132, 132)]
    for y0, y1 in ((-138, -72), (72, 138)):
        n = 7; w = (y1 - y0) / n
        for i in range(n):                                   # pleats, held together at a third of the height
            y = y0 + w * (i + .5); mid = (y0 + y1) / 2 + math.copysign(12, y0); f = lambda k: y + (mid - y) * k
            o += [(cloth, loft([[(d * math.cos(2 * math.pi * j / 6), f(k) + w * .62 * (1 - k * .55) * math.sin(2 * math.pi * j / 6), z) for j in range(6)] for z, k, d in ((0, .05, 7), (70, .38, 6), (120, .12, 6), (205, 0, 4.5))]))]
        o += [(OAK, box(-7, (y0 + y1) / 2 + math.copysign(12, y0) - 24, 68, 7, (y0 + y1) / 2 + math.copysign(12, y0) + 24, 73))]
    return o


def oval(cx, z, rx, ry, n=16): return [(cx + rx * math.cos(2 * math.pi * (i + .5) / n), ry * math.sin(2 * math.pi * (i + .5) / n), z) for i in range(n)]


def bowl(out, inn, water=None):
    """A hollow thing: outside and inside rings, from the bottom up."""
    n = len(out[0]); return loft(out, (True, False)) + [[a, b, c, d] for r0, r1 in [(out[-1], inn[-1])] for a, b, c, d in ((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]) for i in range(n))] + loft([r for r in inn[::-1]], (False, True))


def toilet():
    o = [(WHITE, loft([oval(-2, 0, 25, 14), oval(-2, 10, 24, 13), oval(2, 30, 26, 16), oval(8, 48, 32, 23)], (True, True)))]
    o += [(WHITE, bowl([oval(8, 47, 32, 23), oval(8, 51, 33, 24)], [oval(8, 38, 14, 10), oval(8, 51, 23, 15)])), (paint(.25, .38, .42), loft([oval(8, 42, 17, 11.5), oval(8, 42.6, 17, 11.5)]))]
    o += [(paint(.72, .72, .7), bowl([oval(8, 51, 33.5, 24.5), oval(8, 54, 33, 24)], [oval(8, 51, 22, 14), oval(8, 54, 22.5, 14.5)]))]
    lid = [(-22, -21), (-26, 21), (-26, 21), (-22, -21)]
    o += [(paint(.72, .72, .7), loft([[(-21 - (z - 54) * .14 - t, y, z) for z, y in zip((56, 56, 62, 90, 98, 98, 90, 62), (-18, 18, 23, 21, 11, -11, -21, -23))] for t in (0, 3)]))]
    o += [(WHITE, box(-46, -27, 46, -28, 27, 92, (1, 1), 3)), (WHITE, slab(-48, -29, 92, -26, 29, 98, 2)), (WHITE, box(-40, -12, 0, -20, 12, 48)), (STEEL, lathe(-37, 0, [(4, 98), (4, 99.5)], 10))]
    return o


def basin():
    r = lambda z, a, b, cx=4: oval(cx, z, a, b)
    o = [(WHITE, loft([oval(-8, 0, 15, 14), oval(-8, 8, 12, 11), oval(-8, 70, 10, 10), oval(-4, 80, 14, 16)]))]
    o += [(WHITE, bowl([r(76, 14, 17, 0), r(86, 26, 31), r(100, 30, 37)], [r(84, 9, 12, 2), r(90, 20, 26), r(100, 25, 32)])), (WHITE, box(-32, -37, 84, -14, 37, 101, (1, 1), 4))]
    o += [(STEEL, lathe(-20, 0, [(4, 101), (3, 103), (2.6, 116)], 8)), (STEEL, rod((-20, 0, 115), (-2, 0, 118), 2.4)), (STEEL, rod((-3, 0, 118), (-2, 0, 112), 2.2))]
    o += [(STEEL, lathe(-22, y, [(3.6, 101), (3, 107)], 8)) for y in (-13, 13)] + [(BLACK, lathe(2, 0, [(3, 84), (3, 84.6)], 8))]
    return o


def shower():
    """A closed cabin for a corner: 118 x 118, walls behind (-X) and at +Y."""
    T = 59; o = [(WHITE, slab(-T, -T, 0, T, T, 14, 3)), (paint(.45, .55, .58), box(-T, -T, 14, -T + 3, T, 226)), (paint(.45, .55, .58), box(-T, T - 3, 14, T, T, 226))]
    o += [(GLASS, box(T - 3, -T + 3, 18, T - 1.5, T - 3, 220)), (GLASS, box(-T + 3, -T + 1.5, 18, T - 3, -T + 3, 220))]
    o += [(STEEL, box(x, y, 14, x + 4, y + 4, 226)) for x, y in ((T - 4, -T), (T - 4, T - 4), (-T, -T), (T - 4, -2))]
    o += [(STEEL, box(T - 4, -T, z, T, T, z + 4)) for z in (14, 222)] + [(STEEL, box(-T, -T, z, T, -T + 4, z + 4)) for z in (14, 222)]
    o += [(STEEL, rod((T + 3, 8, 105), (T + 3, 8, 135), 1.5, 6)), (STEEL, rod((T - 1, 8, 108), (T + 3, 8, 108), 1.1, 5)), (STEEL, rod((T - 1, 8, 132), (T + 3, 8, 132), 1.1, 5))]
    o += [(STEEL, rod((-T + 6, 0, 100), (-T + 6, 0, 205), 1.5, 6)), (STEEL, rod((-T + 6, 0, 205), (-T + 26, 0, 210), 1.5, 6)), (STEEL, lathe(-T + 28, 0, [(9, 203), (7, 206), (2, 210)], 10)), (STEEL, box(-T + 3, -10, 96, -T + 9, 10, 103)), (BLACK, lathe(0, 0, [(5, 14), (5, 14.6)], 8))]
    return o


def stove():
    o = [(BLACK, box(-40, -58, 0, 34, 58, 10)), (STEEL, box(-42, -60, 10, 38, 60, 104)), (BLACK, box(-34, -57, 104, 40, 57, 107)), (STEEL, box(-42, -60, 104, -36, 60, 136))]
    o += [(BLACK, box(38, -52, 26, 40, 52, 78)), (paint(.09, .1, .11), box(40, -40, 36, 40.8, 40, 68)), (STEEL, rod((46, -46, 83), (46, 46, 83), 2, 8))] + [(STEEL, rod((38, y, 83), (46, y, 83), 1.5, 5)) for y in (-40, 40)]
    o += [(paint(.62, .05, .03), rod((38, y, 95), (43, y, 95), 4, 10)) for y in (-48, -32, -16, 16, 32, 48)]
    for x in (-15, 21):
        for y in (-38, 0, 38):
            o += [(paint(.1, .1, .1), lathe(x, y, [(11, 107), (11, 109), (6, 110.5)], 10))] + [(STEEL, box(x - 16, y + d - 1, 111, x + 16, y + d + 1, 113)) for d in (-8, 8)] + [(STEEL, box(x + d - 1, y - 16, 111, x + d + 1, y + 16, 113)) for d in (-8, 8)]
    return o


def machine(dryer):
    body = WHITE; o = [(BLACK, box(-36, -36, 0, 34, 36, 5)), (body, box(-40, -40, 5, 38, 40, 100, cut=2)), (body, slab(-41, -41, 100, 40, 41, 105, 1.5)), (paint(.07, .08, .1), box(38, -38, 85, 39.5, 38, 98))]
    ring = lambda r, x: [(x, r * math.cos(2 * math.pi * (i + .5) / 16), 47 + r * math.sin(2 * math.pi * (i + .5) / 16)) for i in range(16)]
    r = 29 if dryer else 26
    o += [(STEEL, loft([ring(r, 38), ring(r - 2, 42)])), (BLACK, loft([ring(r - 7, 42), ring(r - 9, 44.5)])), (STEEL, box(42, r - 6, 41, 45, r - 1, 53))]
    o += [(STEEL, rod((39.5, -24 if dryer else 0, 91.5), (43, -24 if dryer else 0, 91.5), 4.5, 12)), (('glow', (.1, .6, .9)) if not dryer else ('glow', (.9, .35, .05)), box(39.5, 14, 89, 40, 30, 95)), (body, box(39.5, -36 if not dryer else 0, 87, 40.5, -16 if not dryer else 8, 96))]
    return o


def cart():
    canvas, linen = paint(.09, .16, .3), paint(.75, .74, .7); o = []
    o += [(STEEL, rod((x, y, 14), (x, y, 92), 1.8, 6)) for x in (-60, 60) for y in (-36, 36)]
    for z in (16, 90): o += [(STEEL, rod((-60, y, z), (60, y, z), 1.8, 6)) for y in (-36, 36)] + [(STEEL, rod((x, -36, z), (x, 36, z), 1.8, 6)) for x in (-60, 60)]
    o += [(canvas, box(-54, -30, 20, 54, 30, 88, (1.08, 1.15))), (linen, slab(-55, -31, 84, 10, 32, 100, 7)), (linen, turn(slab(-10, -28, 86, 52, 28, 106, 8), 12, (20, 0))), (paint(.45, .55, .62), turn(slab(-40, -20, 96, 14, 18, 110, 6), -18, (-12, 0)))]
    for x in (-54, 54):
        for y in (-32, 32): o += [(BLACK, rod((x, y - 2.5, 6), (x, y + 2.5, 6), 6, 10)), (STEEL, box(x - 2, y - 4, 6, x + 2, y + 4, 16))]
    return o + [(STEEL, rod((-70, -30, 104), (-70, 30, 104), 2, 6))] + [(STEEL, rod((-60, y, 90), (-70, y, 104), 1.8, 6)) for y in (-30, 30)]


def car():
    """A family car, 540 long. The first surface is the paint: another color makes another car."""
    body, glass, trim, tyre = paint(.3, .02, .02), paint(.015, .02, .028), paint(.03, .03, .03), paint(.02, .02, .02); W = 104; o = []
    side = lambda pts, y0, y1, inset: loft([[(x, y0 + inset, z) for x, z in pts], [(x, y1 - inset, z) for x, z in pts]])
    # lower body in slices between the wheels, so that the wheel arches stay open
    sill = [(-105, 34), (105, 34), (105, 92), (-105, 96)]; o += [(body, side(sill, -W, W, 0))]
    o += [(body, side([(-262, 40), (-218, 34), (-218, 98), (-262, 92)], -W + 5, W - 5, 0)), (body, side([(218, 34), (262, 40), (258, 78), (218, 86)], -W + 5, W - 5, 0))]
    for a, b, za, zb in ((-218, -105, 98, 96), (105, 218, 92, 86)):
        m = (a + b) / 2; o += [(body, side([(a, 74), (a + 22, 84), (b - 22, 84), (b, 74), (b, zb), (a, za)], -W, W, 0)), (trim, side([(a, 34), (b, 34), (b, 74), (a, 74)], -W + 34, W - 34, 0))]
        o += [(body, side([(a, 34), (a + 6, 62), (a + 22, 84), (a, 84)], -W, W, 0)), (body, side([(b, 34), (b, 84), (b - 22, 84), (b - 6, 62)], -W, W, 0))]
        for y0, y1, f in ((-W + 1, -W + 27, -1), (W - 27, W - 1, 1)):
            o += [(tyre, rod((m, y0, 33), (m, y1, 33), 33, 16))]; e = y0 if f < 0 else y1
            o += [(STEEL, rod((m, e, 33), (m, e + f * 1.2, 33), 21, 10)), (tyre, rod((m, e + f * 1.2, 33), (m, e + f * 1.8, 33), 6, 8))]
    # bonnet and boot rise a little to the middle, then the cabin
    o += [(body, loft([[(x, y, z) for x, y, z in ((105, -W, 92), (262 - 4, -W + 6, 78), (262 - 4, W - 6, 78), (105, W, 92))], [(x, y, z) for x, y, z in ((92, -W + 14, 101), (236, -W + 22, 88), (236, W - 22, 88), (92, W - 14, 101))]]))]
    o += [(body, loft([[(-262, -W + 5, 92), (-105, -W, 96), (-105, W, 96), (-262, W - 5, 92)], [(-252, -W + 16, 101), (-105, -W + 12, 104), (-105, W - 12, 104), (-252, W - 16, 101)]]))]
    low, top = [(-196, 96), (104, 94)], [(-138, 158), (28, 160)]; w0, w1 = W - 3, W - 26
    cab = lambda k0, k1, e=0: [[(low[0][0] + (top[0][0] - low[0][0]) * k - e, -(w0 + (w1 - w0) * k) - e, 96 + 63 * k), (low[1][0] + (top[1][0] - low[1][0]) * k + e, -(w0 + (w1 - w0) * k) - e, 95 + 64 * k),
                                (low[1][0] + (top[1][0] - low[1][0]) * k + e, w0 + (w1 - w0) * k + e, 95 + 64 * k), (low[0][0] + (top[0][0] - low[0][0]) * k - e, w0 + (w1 - w0) * k + e, 96 + 63 * k)] for k in (k0, k1)]
    o += [(glass, loft(cab(0, .96))), (body, loft(cab(0, .1, .8)))]
    t = cab(.92, 1, 1.2); o += [(body, loft([t[0], [(x * .97 - 1, y * .97, z + 2) for x, y, z in t[1]]]))]
    for f in (-1, 1):                                        # posts between the windows, as thin strips on the glass
        P = lambda x0, x1, xt0, xt1: (body, loft([[(x0, f * (w0 + .8), 96), (x1, f * (w0 + .8), 96), (x1, f * (w0 - 4), 96), (x0, f * (w0 - 4), 96)], [(xt0, f * (w1 + 1.8), 157), (xt1, f * (w1 + 1.8), 157), (xt1, f * (w1 - 4), 157), (xt0, f * (w1 - 4), 157)]]))
        o += [P(-197, -168, -139, -124), P(-50, -40, -50, -40), P(91, 104, 17, 28)]
        o += [(trim, box(58, min(f * W, f * (W + 16)), 98, 72, max(f * W, f * (W + 16)), 110)), (trim, box(-60, min(f * W, f * (W + 1.5)), 82, -42, max(f * W, f * (W + 1.5)), 85)), (trim, box(44, min(f * W, f * (W + 1.5)), 82, 62, max(f * W, f * (W + 1.5)), 85))]
        o += [(paint(.75, .76, .7), box(250, min(f * 62, f * 94), 62, 263, max(f * 62, f * 94), 75)), (paint(.45, .01, .01), box(-264, min(f * 66, f * 96), 70, -250, max(f * 66, f * 96), 88))]
    return o + [(trim, box(254, -52, 48, 263, 52, 70)), (trim, box(-265, -100, 38, -250, 100, 50)), (trim, box(250, -100, 36, 266, 100, 47)), (paint(.7, .7, .66), box(-265, -26, 54, -262, 26, 66))]


def setting():
    """For the round table (147 across): four covers and a candle."""
    china = paint(.82, .82, .8); o = [(paint(.45, .4, .3), lathe(0, 0, [(7, 0), (8, 1.5), (2, 3), (2, 10), (4, 12)], 10)), (china, lathe(0, 0, [(1.8, 12), (1.6, 22)], 8))]
    for a in (0, 90, 180, 270):
        p = [(china, lathe(48, 0, [(8, 0), (14, 1.8), (14.5, 2)], 14)), (paint(.68, .68, .66), lathe(48, 0, [(9, 2), (9, 2.3)], 14)), (GLASS, lathe(30, 18, [(2.4, 6), (4, 9), (3.6, 17)], 8)), (GLASS, lathe(30, 18, [(3.6, 0), (3.6, .5)], 8)), (GLASS, lathe(30, 18, [(.6, .5), (.6, 6)], 5))]
        p += [(STEEL, box(41, y, 0, 58, y + 1.6, .7)) for y in (-19, 17.5, 21)] + [(paint(.24, .04, .04), box(40, -30, 0, 58, -22, 1.5))]
        o += [(m, turn(f, a)) for m, f in p]
    return o


def plates():
    china = paint(.82, .82, .8); o = []
    for x, y, n in ((0, -20, 9), (2, 16, 6)): o += [(china if k % 2 else paint(.66, .66, .64), lathe(x + (k % 3 - 1) * .5, y, [(9, k * 2.4), (15, k * 2.4 + 2.2)], 14)) for k in range(n)]
    return o


def glasses(): return [(GLASS, lathe(x, y, [(3, 0), (4, 14)], 10)) for x in (-10, 0, 10) for y in (-15, -5, 5, 15)] + [(STEEL, slab(-18, -23, -1.5, 18, 23, 0, .5))]


def sign():
    """HOTEL in letters of light on a dark board, 620 wide and 150 high. Read from +X."""
    red = 'glow', (1.0, .16, .03); o = [(BLACK, box(-12, -310, 0, 0, 310, 150)), (STEEL, box(-14, -315, -4, 4, 315, 0)), (STEEL, box(-14, -315, 150, 4, 315, 154))]
    o += [(STEEL, box(-14, y, 0, 4, y + 5, 150)) for y in (-315, 310)]
    S = 16; H = 110; w = 80; bars = {'H': [(0, 0, S, H), (w - S, 0, w, H), (S, H / 2 - S / 2, w - S, H / 2 + S / 2)], 'O': [(0, 0, S, H), (w - S, 0, w, H), (S, 0, w - S, S), (S, H - S, w - S, H)], 'T': [(0, H - S, w, H), (w / 2 - S / 2, 0, w / 2 + S / 2, H - S)],
         'E': [(0, 0, S, H), (S, 0, w, S), (S, H - S, w, H), (S, H / 2 - S / 2, w - 14, H / 2 + S / 2)], 'L': [(0, 0, S, H), (S, 0, w, S)]}
    for n, c in enumerate('HOTEL'):
        for a, z0, b, z1 in bars[c]: y = 260 - n * 110; o += [(red, box(0, y - b, 20 + z0, 9, y - a, 20 + z1))]
    return o


# ---------- fast food ----------
RED, YELLOW, SCREEN = paint(.42, .02, .015), paint(.75, .42, .02), ('glow', (.75, .8, .85))
BUN, MEAT, SALAD = paint(.5, .23, .06), paint(.09, .035, .015), paint(.1, .32, .03)
FONT = {'A': '01110 10001 10001 11111 10001 10001 10001', 'B': '11110 10001 10001 11110 10001 10001 11110', 'E': '11111 10000 10000 11110 10000 10000 11111', 'G': '01111 10000 10000 10111 10001 10001 01110', 'M': '10001 11011 10101 10101 10001 10001 10001',
        'N': '10001 11001 10101 10011 10001 10001 10001', 'O': '01110 10001 10001 10001 10001 10001 01110', 'R': '11110 10001 10001 11110 10100 10010 10001', 'S': '01111 10000 10000 01110 00001 00001 11110', 'U': '10001 10001 10001 10001 10001 10001 01110', 'D': '11110 10001 10001 10001 10001 10001 11110', 'H': '10001 10001 10001 11111 10001 10001 10001',
        '1': '00100 01100 00100 00100 00100 00100 01110', '2': '01110 10001 00001 00110 01000 10000 11111', '3': '11110 00001 00001 01110 00001 00001 11110', '5': '11111 10000 11110 00001 00001 10001 01110', '9': '01110 10001 10001 01111 00001 00001 01110', '.': '00000 00000 00000 00000 00000 00000 00100', ' ': ' '.join(['00000'] * 7)}


def text(s, left, z, cell, x0, x1):
    """Letters made of little blocks, read from +X: they run from `left` towards -Y, z is their foot. Blocks in a row or column are joined."""
    out = []
    for n, c in enumerate(s):
        on = {(i, 6 - j) for j, row in enumerate(FONT[c].split()) for i, v in enumerate(row) if v == '1'}
        while on:
            i, j = min(on); w = h = 1
            while (i, j + h) in on: h += 1
            if h == 1:
                while (i + w, j) in on: w += 1
            on -= {(i + a, j + b) for a in range(w) for b in range(h)}; y = left - (n * 6 + i) * cell; out.append(box(x0, y - w * cell, z + j * cell, x1, y, z + (j + h) * cell))
    return out


def burger(y, z, s, x0, x1):
    """The picture of a burger, 2s wide: flat, seen from +X."""
    side = lambda p: loft([[(x, y + a * s, z + b * s) for a, b in p] for x in (x0, x1)]); arc = [(math.cos(math.pi * k / 8), .72 + .62 * math.sin(math.pi * k / 8)) for k in range(9)]
    return [(BUN, side(arc)), (SALAD, side([(-1.06, .6), (1.06, .6), (1, .72), (-1, .72)])), (MEAT, side([(-.98, .38), (.98, .38), (.98, .6), (-.98, .6)])), (YELLOW, side([(-1, .32), (1, .32), (1, .38), (-1, .38)])), (BUN, side([(-.86, 0), (.86, 0), (1, .14), (1, .32), (-1, .32), (-1, .14)]))]


def food_sign():
    """BURGER BASE in letters of light, with a burger, 800 wide and 170 high. Read from +X."""
    red = 'glow', (1.0, .12, .02); o = [(BLACK, box(-14, -400, 0, 0, 400, 160)), (YELLOW, box(-16, -406, -6, 5, 406, 0)), (YELLOW, box(-16, -406, 160, 5, 406, 166))] + [(YELLOW, box(-16, y, 0, 5, y + 6, 160)) for y in (-406, 400)]
    return o + burger(312, 34, 68, 0, 8) + [(red, p) for p in text('BURGER BASE', 222, 47, 9.2, 0, 8)]


def menu_board():
    """Three lit boards with prices, 330 wide and 100 high, to hang over the counter."""
    o = [(BLACK, box(-6, -166, 0, 2, 166, 100))]; price = 'glow', (1.0, .62, .08)
    for k, (p, name) in enumerate((('3.95', 'BURGER'), ('5.99', 'MENU'), ('1.25', 'SODA'))):
        m = 110 - 110 * k; o += [(price, q) for q in text(p, m + 30, 10, 2.6, 3, 4)] + [(SCREEN, q) for q in text(name, m + 3 * len(name) * 2.2, 76, 2.2, 3, 4)]
        if k < 2: o += [(a, b) for a, b in burger(m + (26 if k else 0), 32, 22, 3, 5)]
        if k: y = m - (20 if k == 1 else 0); o += [(RED, loft([[(x, y - 9, 32), (x, y + 9, 32), (x, y + 13, 62), (x, y - 13, 62)] for x in (3, 5)])), (SCREEN, box(3, y - 14.5, 62, 5.5, y + 14.5, 66)), (SCREEN, box(3, y + 2, 66, 4.5, y + 4.5, 73))]
    return o


def till():
    """For the counter. The cashier stands at +X; the customer sees the small display at the back."""
    o = [(BLACK, box(-20, -21, 0, 20, 21, 11, cut=2)), (STEEL, box(20, -19, 2, 21, 19, 9)), (BLACK, box(21, -5, 5, 22.5, 5, 7)), (BLACK, box(-6, -5, 11, 2, 5, 22))]
    tilt = lambda x, z0, z1, y0, y1, d: loft([[(x + d, y, z0) for y in (y0, y1)] + [(x - 9 * (z1 - z0) / 26 + d, y, z1) for y in (y1, y0)] for d in (0, d)])
    at = lambda z: 9 - 9 * (z - 18) / 26
    o += [(BLACK, tilt(9, 18, 44, -20, 20, -3)), (SCREEN, tilt(at(19.5) + .05, 19.5, 42.5, -18.5, 18.5, .5))]
    for r in range(3):
        for c in range(4): z = 21 + 7 * r; o += [((RED, YELLOW, SALAD, ('glow', (.08, .3, .8)))[(r + c) % 4], tilt(at(z) + .5, z, z + 5, 17 - 9 * c - 7, 17 - 9 * c, .5))]
    return o + [(BLACK, box(-16, -9, 11, -13, 9, 34)), (('glow', (.05, .8, .5)), box(-16.5, -8, 25, -16, 8, 32)), (BLACK, box(-19, 11, 11, -9, 19, 14)), (STEEL, box(-18, 12, 14, -10, 18, 14.6))]


def order_stand():
    """The automatic ordering stand: a tall screen on a foot. One orders from +X."""
    o = [(BLACK, slab(-26, -34, 0, 26, 34, 5, 2)), (WHITE, box(-12, -30, 5, 6, 30, 74, cut=3)), (RED, box(-10, -34, 74, 6, 34, 184, cut=3)), (RED, slab(-12, -36, 184, 9, 36, 206, 3)), (BLACK, box(6, -31, 79, 8, 31, 180)), (SCREEN, box(8, -28.5, 82, 8.6, 28.5, 177))]
    o += [(WHITE, q) for q in text('ORDER', 24.5, 189.5, 1.7, 9, 10)] + burger(0, 146, 17, 8.6, 9.4)
    for r in range(3):
        for c in range(2): y = 25 - 27 * c; o += [((YELLOW, RED, SALAD)[(r + c) % 3], box(8.6, y - 23, 97 + 15.5 * r, 9.2, y, 109 + 15.5 * r))]
    o += [(SALAD, box(8.6, -25, 85, 9.4, 25, 93)), (BLACK, turn(box(6, -8, 52, 14, 8, 68), 0)), (SCREEN, box(14, -5, 61, 14.4, 5, 66)), (BLACK, box(6, 14, 62, 7, 26, 64)), (WHITE, box(6, 16, 54, 7.5, 24, 62))]
    return o


def fryer():
    """Two pans of hot oil with baskets, 84 wide. Its back belongs against a wall."""
    oil, fries = paint(.3, .15, .015), paint(.72, .45, .08); o = [(BLACK, box(-38, -40, 0, 32, 40, 8)), (STEEL, box(-42, -42, 8, 38, 42, 80)), (STEEL, box(-42, -42, 80, -34, 42, 128)), (STEEL, box(28, -42, 80, 38, 42, 94))] + [(STEEL, box(-34, y - 2, 80, 28, y + 2, 94)) for y in (-40, 0, 40)]
    for m in (-20, 20):
        o += [(oil, box(-34, m - 18, 80, 28, m + 18, 88)), (STEEL, box(38, m - 17, 12, 39.2, m + 17, 66)), (BLACK, box(39.2, m - 8, 58, 41, m + 8, 61)), (RED, rod((38, m, 73), (42, m, 73), 3.6, 10)), (('glow', (1.0, .3, .02)), box(38, m + 9, 72, 38.6, m + 12, 75))]
        up = 6 if m > 0 else 0; z = 86 + up; x0, x1 = -26, 14
        o += [(STEEL, rod((x0, m + s * 13, z + 14), (x1, m + s * 13, z + 14), .9, 5)) for s in (-1, 1)] + [(STEEL, rod((x, m - 13, z + 14), (x, m + 13, z + 14), .9, 5)) for x in (x0, x1)]
        o += [(STEEL, box(x0 + 8 * i, m + s * 13 - .4, z, x0 + 8 * i + .8, m + s * 13 + .4, z + 14)) for s in (-1, 1) for i in range(6)] + [(fries, box(x0 + 1, m - 12, z, x1 - 1, m + 12, z + (10 if up else 4)))]
        o += [(STEEL, rod((x1, m, z + 14), (44, m, z + 22), 1.3, 6)), (BLACK, rod((36, m, z + 19.7), (54, m, z + 25), 2.2, 8))]
        if up: o += [(fries, turn(box(-22 + 8 * i, m - 10 + (i * 7) % 11, z + 9, -10 + 8 * i, m - 8 + (i * 7) % 11, z + 11.5), 35 * i, (-16 + 8 * i, m))) for i in range(4)]
    return o


def soda():
    """A soda fountain for a counter at least 50 deep, 92 wide: five taps, cups on top."""
    tint = [RED, YELLOW, SALAD, ('glow', (.08, .3, .8)), RED]; o = [(BLACK, box(-22, -46, 0, 22, 46, 6)), (STEEL, box(-12, -43, 6, 20, 43, 7)), (STEEL, box(-22, -46, 6, -12, 46, 74)), (STEEL, box(-12, -46, 46, 14, 46, 74)), (RED, slab(-23, -47, 74, 16, 47, 80, 2)), (SCREEN, box(14, -43, 57, 14.6, 43, 72))]
    for k, m in enumerate((-34, -17, 0, 17, 34)): o += [(tint[k], box(14.6, m - 6, 59, 15.2, m + 6, 70)), (BLACK, box(14, m - 4, 47, 18, m + 4, 55)), (BLACK, lathe(8, m, [(2, 38), (3.2, 41), (3.2, 46)], 8)), (STEEL, box(8, m - 1, 34, 9.4, m + 1, 40))]
    o += [(WHITE, lathe(x, m, [(3.2, 80), (4.6, 80 + h)], 10)) for x, m, h in ((-8, -30, 26), (4, -30, 18), (-8, -18, 22), (4, -18, 12), (-8, 28, 20))] + [(RED, lathe(4, 28, [(3.2, 80), (4.6, 91)], 10))]
    return o


# name in the package: (title, group in the map maker, parts, something to bump into)
MODELS = {'Bed_Double': ('Double bed', 'Hotel', bed, True), 'Nightstand': ('Nightstand', 'Hotel', nightstand, True), 'Wardrobe': ('Wardrobe', 'Hotel', wardrobe, True), 'Curtains': ('Curtains', 'Hotel', curtains, False),
          'Toilet': ('Toilet', 'Hotel', toilet, True), 'Washbasin': ('Washbasin', 'Hotel', basin, True), 'Shower': ('Shower cabin', 'Hotel', shower, True), 'Stove': ('Stove', 'Hotel', stove, True),
          'Washer': ('Washing machine', 'Hotel', lambda: machine(False), True), 'Dryer': ('Dryer', 'Hotel', lambda: machine(True), True), 'Laundry_Cart': ('Laundry cart', 'Hotel', cart, True), 'Car': ('Car', 'Vehicles', car, True),
          'Table_Setting': ('Plates and glasses for four', 'Hotel', setting, False), 'Plates': ('Stacks of plates', 'Hotel', plates, False), 'Glasses': ('Tray of glasses', 'Hotel', glasses, False), 'Hotel_Sign': ('Hotel sign', 'Hotel', sign, False),
          'Burger_Sign': ('Fast food sign', 'Fast food', food_sign, False), 'Menu_Board': ('Menu board', 'Fast food', menu_board, False), 'Till': ('Till', 'Fast food', till, True), 'Order_Stand': ('Automatic ordering stand', 'Fast food', order_stand, True), 'Fryer': ('Fryer', 'Fast food', fryer, True), 'Soda_Machine': ('Soda machine', 'Fast food', soda, True)}
# Other colors for the paint of the car, chosen per object: item.mats = {0: name}
COLORS = {'TDX.CarBlue': (.02, .05, .16), 'TDX.CarSilver': (.36, .37, .39), 'TDX.CarBlack': (.015, .015, .018), 'TDX.CarGreen': (.02, .09, .05)}


def normal(f):
    """Newell's method: also right for faces with points on one line."""
    n = np.zeros(3)
    for a, b in zip(f, f[1:] + f[:1]): n += np.cross(a, b)
    l = np.linalg.norm(n); return n / l if l > 1e-6 else None


def faces(parts):
    """-> [(surface number, points, normal)], outside faces only, and the list of surfaces."""
    mats, out = [], []
    for q in parts:
        m, part = q[0], q[1]
        if m not in mats: mats.append(m)
        part = [[p for k, p in enumerate(f) if math.dist(p, f[k - 1]) > 1e-4] for f in part]; part = [f for f in part if len(f) > 2]
        # The rings of a part all run the same way round, so its faces are all right or all wrong: its volume tells.
        mid = np.mean([p for f in part for p in f], 0); wrong = sum(np.dot(np.subtract(f[0], mid), np.cross(np.subtract(f[i], mid), np.subtract(f[i + 1], mid))) for f in part for i in range(1, len(f) - 1)) < 0
        for f in part:
            n = normal(f)
            if n is None: continue
            if wrong: f, n = f[::-1], -n
            flat = max(abs(np.dot(n, np.subtract(p, f[0]))) for p in f) < .02
            for g in [f] if flat else [[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)]:
                k = normal(g)
                if k is not None: out.append((mats.index(m), g, k))
    return mats, out


def frame(n):
    """Directions of the picture on a face."""
    u = np.cross((0, 0, 1), n) if abs(n[2]) < .9 else np.array((0., 1, 0)); u /= np.linalg.norm(u); return u, np.cross(n, u)


def export(out):
    """Writes the map maker's files: out/m/<file>.bin. -> library entries"""
    good, order = [], json.load(open(ORDER)) if os.path.exists(ORDER) else {}
    for key, (title, group, make, solid) in MODELS.items():
        mats, fs = faces(make()); o = order.get(key, range(len(mats)))
        if sorted(o) != list(range(len(mats))): raise SystemExit('%s has changed: run tools/build-models.ps1' % key)
        mats, fs = [mats[k] for k in o], [(list(o).index(m), f, n) for m, f, n in fs]; pos, nrm, uv, idx, info = [], [], [], [], []
        for m, spec in enumerate(mats):
            first = len(idx)
            for k, f, n in fs:
                if k != m: continue
                u, v = frame(n); b = len(pos); pos += f; nrm += [n] * len(f); uv += [(np.dot(p, u) / 128, np.dot(p, v) / 128) for p in f]; idx += [b + i for j in range(1, len(f) - 1) for i in (0, j, j + 1)]
            c = (.6, .7, .75) if spec[0] == 'stock' else spec[1]; name = spec[1] if spec[0] == 'stock' else substitute.key_of(spec)
            info.append(dict(tex=None, color=[round(min(x, 1), 3) for x in c], first=first, count=len(idx) - first, two=False, blend='Translucent' if spec == GLASS else 'Opaque', name=name))
        P = np.array(pos, '<f4'); name = '%s_%s' % (PACKAGE, key); I = np.array(idx, '<u4')
        with open(os.path.join(out, 'm', name + '.bin'), 'wb') as f:
            f.write(struct.pack('<4I', len(P), len(I), 0, len(I) if solid else 0)); f.write(P.tobytes()); f.write(np.array(uv, '<f4').tobytes()); f.write(np.array(nrm, '<f4').tobytes())
            if solid: f.write(I.tobytes())
            f.write(I.astype('<u2').tobytes())
        good.append(dict(id='%s.%s' % (PACKAGE, key), file=name, name=title, group=group, maps=['Our own'], solid='exact' if solid else 'none', mats=info, lo=[round(float(v), 1) for v in P.min(0)], hi=[round(float(v), 1) for v in P.max(0)], tris=len(I) // 3, subs={k: s for k, s in enumerate(mats)}))
    return good


def colors(): return {n: dict(cls='MaterialInstanceConstant', sub=['paint', c], tex=None, color=c, two=False, blend='Opaque') for n, c in COLORS.items()}


def merge(folder):
    f = os.path.join(folder, 'assets.json'); lib = json.load(open(f)); new = export(folder)
    lib['models'] = [m for m in lib['models'] if not m['id'].startswith(PACKAGE + '.')] + new; lib['materials'].update(colors())
    json.dump(lib, open(f + '.new', 'w'), separators=(',', ':')); os.replace(f + '.new', f); return new


# ---------- the package for the game, made by the editor out of brushes ----------
# One stock material per surface keeps the surfaces apart while the editor makes the model. --finish removes them again.
STAND_IN = ['PT_Props_Doors_P.Materials.PT_Props_M_MetalDoor_INST', 'PT_Props_Doors_P.Materials.PT_Props_M_WoodDoor_INST', 'PT_Props_Doors_P.Materials.PT_Props_M_AirLockDoor_INST', 'PT_Props_Doors_P.Materials.PT_Props_M_AirLockDoorHandle_INST',
            'TD05_Props_M.Materials.TD05_M_PlyWooddoor_INST', 'TD-1_Doors_P.Materials.TD-3_M_MetalDoor_INST', 'PT_Props_Furn_P.Materials.PT_Props_M_GlassTable_INST', 'PT_Props_ServerRoom_P.Materials.PT_Props_M_LightFixtureEmmissive_INST']


def source():
    cmd = []; v3 = lambda q: ','.join('%+013.6f' % x for x in q)
    for key, (_, _, make, _) in MODELS.items():
        mats, fs = faces(make()); assert len(mats) <= len(STAND_IN), key; name = 'Make_' + key
        L = ['Begin Map', '   Begin Level NAME=PersistentLevel', "      Begin Actor Class=Brush Name=%s Archetype=Brush'Engine.Default__Brush'" % name, '         CsgOper=CSG_Add', '         Begin Brush Name=Model_%s' % name, '            Begin PolyList']
        for i, (m, f, n) in enumerate(fs):
            u, v = frame(n)
            L += ['               Begin Polygon Texture=%s Link=%d' % (STAND_IN[m], i), '                  Origin   ' + v3((0, 0, 0)), '                  Normal   ' + v3(n), '                  TextureU ' + v3(u), '                  TextureV ' + v3(v)]
            L += ['                  Vertex   ' + v3(p) for p in f] + ['               End Polygon']
        L += ['            End PolyList', '         End Brush', "         Brush=Model'Model_%s'" % name, '      End Actor', '   End Level', 'Begin Surface', 'End Surface', 'End Map', '']
        t = os.path.join(WORK, 'model-%s.t3d' % key); open(t, 'w', newline='\r\n').write('\n'.join(L))
        cmd += ['SELECT NONE', 'MAP IMPORTADD FILE="%s"' % t, 'STATICMESH FROM SELECTION PACKAGE=%s NAME=%s' % (PACKAGE, key), 'ACTOR DELETE']
    cmd += ['OBJ SAVEPACKAGE PACKAGE=%s FILE="%s"' % (PACKAGE, os.path.normpath(FILE)), '@IDLE 120']
    open(os.path.join(WORK, 'models-build.txt'), 'w').write('\n'.join(cmd) + '\n'); print('models to make:', len(MODELS))


def finish():
    """Notes in which order the editor put the surfaces of each model, then cuts them loose from the stand-ins: every placed object gets our own materials."""
    import mesh
    from upk import Package
    p = Package(FILE); raw = open(FILE, 'rb').read(); order, cut = {}, []
    if len(raw) != len(p.d): raise SystemExit('unexpected package format')
    for e in p.exports:
        if p.cls(e) != 'StaticMesh': continue
        secs = mesh.static_mesh(p, e)[3][0]; names = [p.ref(s[0]) for s in secs]; order[e['name']] = [STAND_IN.index(n) for n in names]
        at = substitute.material_refs(p, e)[0]
        if [struct.unpack_from('<i', raw, o)[0] for o in at] != [s[0] for s in secs]: raise SystemExit('unexpected data in ' + e['name'])
        cut += at
    if set(order) != set(MODELS): raise SystemExit('models missing: %s' % (set(MODELS) - set(order)))
    json.dump(order, open(ORDER, 'w'))
    n = struct.unpack_from('<i', raw, 12)[0]; at = 16 + (n if n >= 0 else -2 * n); flags = struct.unpack_from('<I', raw, at)[0]
    with open(FILE, 'r+b') as f:
        f.seek(at); f.write(struct.pack('<I', flags | 4))      # ServerSideOnly, like TDXMenu: otherwise a host refuses players, whose game does not know the package before the map is loaded
        for o in cut: f.seek(o); f.write(struct.pack('<i', 0))
    solid(); print('models ready:', len(order))


def solid():
    """A model normally uses simple collision shapes, and ours have none: people, looks and shots went through them (found 2026-12-28).
    These three settings make their triangles count. Each model moves to the end of the file, because it gets longer."""
    import mesh
    from upk import Package
    p = Package(FILE); raw = bytearray(open(FILE, 'rb').read()); keys = ['UseSimpleLineCollision', 'UseSimpleBoxCollision', 'UseSimpleRigidBodyCollision']
    if len(raw) != len(p.d): raise SystemExit('unexpected package format')
    if keys[0] in p.names: return print('models are solid already')
    n = struct.unpack_from('<i', raw, 12)[0]; head = 16 + (n if n >= 0 else -2 * n) + 4; counts = list(struct.unpack_from('<7i', raw, head))
    names = list(p.names); names += [k for k in keys + ['BoolProperty'] if k not in names]
    flags = raw[counts[1] + 4 + len(p.names[0]) + 1:][:8]; at = counts[1]
    for _ in p.names: at = p._str(at)[1] + 8
    table = bytes(raw[counts[1]:at]) + b''.join(struct.pack('<i', len(k) + 1) + k.encode() + b'\0' + flags for k in names[len(p.names):])
    tags = b''.join(struct.pack('<6i', names.index(k), 0, names.index('BoolProperty'), 0, 0, 0) + b'\0' for k in keys); o = counts[3]
    for e in p.exports:
        entry = o; o += 48 + 4 * struct.unpack_from('<i', raw, o + 44)[0] + 20
        if p.cls(e) != 'StaticMesh': continue
        if mesh.props_end(p, e) != e['off'] + 12: raise SystemExit('unexpected settings in ' + e['name'])
        body = bytearray(raw[e['off']:e['off'] + e['size']]); r = mesh.Reader(p.d, e['off'] + 12); r.f(7); r.i(); r.f(6); r.raw(); r.raw(); r.i()      # up to the source triangles, which note their own place in the file
        if r.i(): raise SystemExit('unexpected data in ' + e['name'])
        for _ in range(r.i()): raise SystemExit('unexpected data in ' + e['name'])
        r.i(3); q = r.o - e['off']; move = len(raw) + len(tags) - e['off']
        if struct.unpack_from('<i', body, q + 12)[0] != r.o + 16: raise SystemExit('source triangles are elsewhere in ' + e['name'])
        struct.pack_into('<i', body, q + 12, r.o + 16 + move)
        struct.pack_into('<2i', raw, entry + 32, e['size'] + len(tags), len(raw)); raw += body[:4] + tags + body[4:]
    counts[0], counts[1] = len(names), len(raw); raw += table; struct.pack_into('<7i', raw, head, *counts)
    open(FILE, 'wb').write(raw); p = Package(FILE)
    for e in p.exports:
        if p.cls(e) == 'StaticMesh': mesh.static_mesh(p, e)      # still readable
    print('models are solid now')


if __name__ == '__main__':
    if '--source' in sys.argv: source()
    elif '--finish' in sys.argv: finish()
    elif '--solid' in sys.argv: solid()
    else:
        for m in merge(os.path.join(ROOT, 'mapmaker/web/assets')): print('%-14s %4d triangles, %d surfaces, %s' % (m['id'].split('.')[1], m['tris'], len(m['mats']), ' x '.join('%g' % round(b - a) for a, b in zip(m['lo'], m['hi']))))
