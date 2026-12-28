// Writes what a build needs (work\TDX_<name>.json) from the saved maps, as the Build for game button does, and names what is wrong with them: node prepare.mjs <map>...
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs'; import { sizeOf } from './reach.mjs';
const root = new URL('../../', import.meta.url);
for (const n of process.argv.slice(2)) {
  const m = JSON.parse(fs.readFileSync(new URL(`mapmaker/maps/${n}.json`, root))), e = m.enemies, c = m.items.filter(i => i.type === 'enemy').length, h = Math.floor(c / 6), d = Math.floor(c / 4);
  const counts = e.auto ? { light: c - h - d, medium: d, heavy: h, n: c } : { light: e.light, medium: e.medium, heavy: e.heavy, n: c }, l = G.problems(m, sizeOf);
  console.log(n, JSON.stringify(counts), `${G.solids(m.items).length} pieces, ${m.items.filter(i => i.type === 'door').length} doors`); for (const p of l) { const i = m.items.find(i => i.id === p.id); console.log(p.stop ? '  STOP' : '  note', p.text, i ? `(${i.type} ${i.x},${i.y},${i.z})` : ''); }
  if (!l.some(p => p.stop)) fs.writeFileSync(new URL(`work/TDX_${n}.json`, root), JSON.stringify({ ...G.compile(m), counts }));
}
