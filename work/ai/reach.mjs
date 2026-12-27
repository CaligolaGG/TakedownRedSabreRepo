// Shows for every objective of a map where a player can stand to use it: node reach.mjs [map]...
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
export const sizeOf = it => { const i = lib[it.model]; return i && i.solid !== 'none' && !it.thru ? i.hi.map((v, k) => (v - i.lo[k]) * it['s' + 'xyz'[k]]) : null; };
if (process.argv[1]?.endsWith('reach.mjs')) for (const n of process.argv.slice(2)) {
  const m = JSON.parse(fs.readFileSync(new URL(`mapmaker/maps/${n}.json`, root)));
  for (const g of m.items.filter(i => i.type === 'goal')) { const s = G.standing(m.items, g, sizeOf); console.log(n, g.kind, [g.x, g.y, g.z].join(), s ? 'stand at ' + [s.x, s.y, s.z].map(Math.round) : 'OUT OF REACH'); }
}
