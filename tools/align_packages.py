"""Gives content packages in OUR editor copy the ID the released game knows them by.

20 stock packages were re-saved between the game's and the editor's release. Their content ships inside our maps, so
only the ID stops the game from accepting such a map. The original IDs are kept in work/original-package-ids.json.
usage: python align_packages.py [--restore]
"""
import json
import os
import struct
import sys

import find_materials as fm

LOG = os.path.join(fm.ROOT, 'work/original-package-ids.json')


def id_offset(raw):
    n = struct.unpack_from('<i', raw, 12)[0]
    return 16 + (n if n >= 0 else -2 * n) + 4 + 28 + 16


def write(path, new):
    with open(path, 'r+b') as f:
        f.seek(id_offset(f.read(4096))); f.write(bytes.fromhex(new))


done = json.load(open(LOG)) if os.path.exists(LOG) else {}
if '--restore' in sys.argv:
    for k, old in done.items():
        write(fm.FILES[k], old)
    print('restored', len(done)); sys.exit()
for k, f in sorted(fm.FILES.items()):
    if k not in fm.GAME or 'shadercache' in k:
        continue
    try:
        have = fm.package(k).guid
    except (ValueError, struct.error):
        continue
    if have != fm.GAME[k]:
        done.setdefault(k, have)
        json.dump(done, open(LOG, 'w'), indent=1)
        write(f, fm.GAME[k]); print('aligned', os.path.basename(f))
