"""The map maker's local server: serves the editor, stores maps and starts game builds. Only this PC can reach it.

usage: python server.py [port] [--no-browser]
"""
import json
import os
import re
import subprocess
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MAPS = os.path.join(HERE, 'maps')
NAME = re.compile(r'[A-Za-z][A-Za-z0-9]{0,13}')      # also becomes the game's file name: TDX_<name>
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8377)
build = dict(running=False, map=None, ok=None, log=[])
lock = threading.Lock()


def run_build(name):
    try:
        p = subprocess.Popen(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(ROOT, 'tools/build-maker-map.ps1'), '-Name', name],
                             cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True, errors='replace',
                             creationflags=subprocess.CREATE_NO_WINDOW)
        for line in p.stdout:
            if line.strip(): build['log'].append(line.rstrip())
        build['ok'] = p.wait() == 0
    except Exception as err:
        build['log'].append('Could not run the build: %s' % err); build['ok'] = False
    build['running'] = False


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp', '.bin': 'application/octet-stream'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=os.path.join(HERE, 'web'), **k)

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def reply(self, data, code=200):
        b = json.dumps(data).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def allowed(self):
        """Other web pages open in the browser must not be able to use this server."""
        hosts = ('127.0.0.1:%d' % PORT, 'localhost:%d' % PORT)
        origin = self.headers.get('Origin')
        return self.headers.get('Host') in hosts and (origin is None or origin in ['http://' + h for h in hosts])

    def map_name(self):
        m = re.fullmatch(r'/api/(?:maps|build|play)/([^/]+)', self.path)
        return m and NAME.fullmatch(m[1]) and m[1]

    def do_GET(self):
        if not self.allowed(): return self.reply(dict(error='not allowed'), 403)
        if self.path == '/api/maps':
            files = [f for f in os.listdir(MAPS) if f.endswith('.json')]
            files.sort(key=lambda f: -os.path.getmtime(os.path.join(MAPS, f)))
            return self.reply([f[:-5] for f in files])
        if self.path == '/api/build':
            return self.reply(build)
        if self.path.startswith('/api/maps/'):
            f = os.path.join(MAPS, '%s.json' % self.map_name())
            if not self.map_name() or not os.path.exists(f): return self.reply(dict(error='no such map'), 404)
            return self.reply(json.load(open(f, encoding='utf-8')))
        super().do_GET()

    def do_POST(self):
        n = int(self.headers.get('Content-Length') or 0); body = self.rfile.read(n) if n < 50_000_000 else b''
        if not self.allowed() or self.headers.get('Content-Type') != 'application/json': return self.reply(dict(error='not allowed'), 403)
        name = self.map_name()
        if not name: return self.reply(dict(error='Use a name of up to 14 letters and digits, starting with a letter.'), 400)
        if self.path.startswith('/api/maps/'):
            data = json.loads(body); f = os.path.join(MAPS, name + '.json')
            with open(f + '.tmp', 'w', encoding='utf-8') as out: json.dump(data, out, indent=1)
            if os.path.exists(f): os.replace(f, f[:-5] + '.bak')      # one step back, just in case
            os.replace(f + '.tmp', f)
            return self.reply(dict(ok=True))
        if self.path.startswith('/api/build/'):
            data = json.loads(body)
            with lock:
                if build['running']: return self.reply(dict(error='A build is already running.'), 409)
                build.update(running=True, map=name, ok=None, log=[])
            with open(os.path.join(ROOT, 'work', 'TDX_%s.json' % name), 'w', encoding='utf-8') as out: json.dump(data, out)
            threading.Thread(target=run_build, args=(name,), daemon=True).start()
            return self.reply(dict(ok=True))
        if self.path.startswith('/api/play/'):
            if not os.path.exists(os.path.join(ROOT, 'game/TakedownGame/CookedPC/Maps/TDX_%s.umap' % name)):
                return self.reply(dict(error='Build the game version first.'), 409)
            subprocess.Popen(['cmd', '/c', os.path.join(ROOT, 'play-map.bat'), name], cwd=ROOT, creationflags=subprocess.CREATE_NEW_CONSOLE)
            return self.reply(dict(ok=True))
        self.reply(dict(error='unknown'), 404)


if __name__ == '__main__':
    os.makedirs(MAPS, exist_ok=True)
    url = 'http://127.0.0.1:%d/' % PORT
    try:
        s = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    except OSError:
        print('The map maker is already running. Opening it.'); webbrowser.open(url); sys.exit()
    print('Map maker: %s\nKeep this window open while you use it.' % url)
    if '--no-browser' not in sys.argv: webbrowser.open(url)
    s.serve_forever()
