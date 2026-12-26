"""Compiles the in-game menu (tools/menu/*.uc) in our editor copy and puts it into the game copy. Does nothing if it is up to date.

Every map from the map maker also contains the menu, for friends. In our game copy the file made here replaces it, so a changed menu needs no new maps to try it.

usage: python menu.py
"""
import glob
import hashlib
import os
import re
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E = os.path.join(ROOT, 'editor'); CFG = os.path.join(E, 'TakedownGame/Config'); SCRIPT = os.path.join(E, 'TakedownGame/Script')
SRC = os.path.join(E, 'Development/Src/TDXMenu/Classes'); OUT = os.path.join(SCRIPT, 'TDXMenu.u'); GAME = os.path.join(ROOT, 'game/TakedownGame/CookedPC/TDXMenu.u'); STAMP = os.path.join(ROOT, 'work/setup/menu.txt')


def settings(name):
    """The editor only knows classes from packages in this list."""
    f = os.path.join(CFG, 'TakedownEngine.ini'); s = open(f, encoding='latin-1', newline='').read()
    if not re.search(r'(?m)^EditPackages=TDXMenu', s):
        s = re.sub(r'(?m)^(EditPackages=TakedownGame)(\r?)$', r'\1\2\nEditPackages=TDXMenu\2', s, count=1)
        if 'EditPackages=TDXMenu' not in s: raise SystemExit('unexpected editor settings')
    open(os.path.join(CFG, name), 'w', encoding='latin-1', newline='').write(s)


def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'tools/menu/*.u*')))
    key = hashlib.md5(b''.join(open(f, 'rb').read().replace(b'\r', b'') for f in files)).hexdigest()
    if os.path.exists(OUT) and os.path.exists(GAME) and os.path.exists(STAMP) and open(STAMP).read() == key:
        settings('TakedownEngine.ini'); print('menu: up to date'); return
    others = {f: open(f, 'rb').read() for f in glob.glob(os.path.join(SCRIPT, '*.*')) if os.path.basename(f) != 'TDXMenu.u'}
    shutil.rmtree(os.path.dirname(SRC), ignore_errors=True); os.makedirs(SRC)
    for f in files: shutil.copy(f, SRC)
    if os.path.exists(OUT): os.remove(OUT)
    settings('TDX-MakeEngine.ini')
    log = subprocess.run([os.path.join(E, 'Binaries/Win64/TakedownGame.com'), 'make', r'-ENGINEINI=..\..\TakedownGame\Config\TDX-MakeEngine.ini', '-nopause', '-unattended'],
                         cwd=os.path.join(E, 'Binaries/Win64'), stdin=subprocess.DEVNULL, capture_output=True, text=True, errors='replace', timeout=300).stdout
    open(os.path.join(ROOT, 'work/menu-build.txt'), 'w', encoding='utf-8').write(log)
    for f, data in others.items():                           # the game's own scripts must stay exactly as they are
        if not os.path.exists(f) or open(f, 'rb').read() != data: open(f, 'wb').write(data); print('put back', os.path.basename(f))
    if not os.path.exists(OUT) or 'Success - 0 error' not in log:
        raise SystemExit('The menu did not compile:\n' + '\n'.join(l for l in log.splitlines() if 'Error' in l)[:2000])
    settings('TakedownEngine.ini')
    cooked = os.path.join(E, 'TakedownGame/CookedPC/TDXMenu.u')
    if os.path.exists(cooked): os.remove(cooked)
    log = subprocess.run([os.path.join(E, 'Binaries/Win64/TakedownGame.com'), 'CookPackages', 'TDXMenu', '-platform=PC', '-nopause'],
                         cwd=os.path.join(E, 'Binaries/Win64'), stdin=subprocess.DEVNULL, capture_output=True, text=True, errors='replace', timeout=600).stdout
    if not os.path.exists(cooked) or 'Success - 0 error' not in log: raise SystemExit('The menu could not be packed:\n' + log[-1500:])
    shutil.copy2(cooked, GAME)
    os.makedirs(os.path.dirname(STAMP), exist_ok=True); open(STAMP, 'w').write(key); print('menu: compiled')


if __name__ == '__main__':
    main()
