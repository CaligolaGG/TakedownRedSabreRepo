"""Draws simple stand-in pictures of the skies for the map maker, so that it works without photographs from the game.

Only the editor and Test map show them; the game always has the real skies. tools/skies.py makes the real pictures (see CLAUDE.md).
usage: python draft_skies.py        writes only the files that are missing in mapmaker/web/skies
"""
import os

import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mapmaker/web/skies')
# name (as in SKIES in mapmaker/web/geometry.js): color overhead, color at the horizon
SKIES = {'Day': ('#3f6fa8', '#b9d2e6'), 'Cloudy': ('#5f83ad', '#d5dfe8'), 'Harbor': ('#7f8a99', '#c3c8ce'), 'Storm': ('#3d444d', '#8a929b'),
         'Morning': ('#4a6b9a', '#f0c3a0'), 'Evening': ('#4b4f7a', '#e08a4e'), 'Moon': ('#05070d', '#1b2433'), 'NightClouds': ('#0c1424', '#2b3d59'),
         'Dark': ('#020305', '#0b0f16')}


def rgb(s):
    return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def draw(top, horizon, w, h):
    """A view all around: straight up at the top edge, the horizon in the middle, straight down at the bottom."""
    t = np.abs(np.linspace(-1, 1, h, dtype=np.float32))[:, None] ** .6
    rows = rgb(horizon) * (1 - t) + rgb(top) * t
    rows[h // 2:] *= .55                                   # the ground side, darker
    return Image.fromarray(np.repeat(rows[:, None], w, 1).round().astype(np.uint8))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); n = 0
    for name, (top, horizon) in SKIES.items():
        for f, w, h, part in ((name + '.webp', 1024, 512, None), (name + '-s.webp', 160, 256, (0, 0, 160, 128))):
            f = os.path.join(OUT, f)
            if os.path.exists(f): continue
            im = draw(top, horizon, w, h)
            (im.crop(part) if part else im).save(f, quality=85); n += 1
    print('sky pictures drawn:', n)
