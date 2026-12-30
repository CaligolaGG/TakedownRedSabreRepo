// Checks a map made by a script, and saves it if wanted: things that stick in each other, the map maker's own checks, and how much room there is to walk.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
const sizeOf = it => { const i = lib[it.model]; return i && i.solid !== 'none' && !it.thru ? i.hi.map((v, k) => (v - i.lo[k]) * it['s' + 'xyz'[k]]) : null; };
export function report(map, save) {
  const n = t => map.items.filter(i => i.type === t).length, e = map.enemies;
  for (const p of map.items.filter(i => i.type === 'prop')) if (!lib[p.model]) console.log('unknown model', p.model);
  console.log(map.name, `${n('room')} rooms, ${n('door')} doors, ${n('prop')} objects, ${e.light + e.medium + e.heavy} enemies on ${n('enemy')} places, ${G.solids(map.items).length} pieces`);
  console.log(`  ${(map.items.filter(i => i.type === 'room').reduce((a, r) => a + r.w * r.d, 0) / 1e6).toFixed(1)} million square units of floor`);
  // furniture that sticks in a wall, in other furniture or in a doorway
  const box = o => { const s = o.type === 'goal' ? G.GOALS[o.kind].solid && G.GOALS[o.kind].size : sizeOf(o); return s && { id: o.id, n: (o.model || o.kind).split('.').pop(), c: [o.x, o.y, o.z + s[2] / 2], h: s.map(v => v / 2), yaw: o.yaw || 0 }; }, meets = (a, b, gap = 6) => [a, b].every(p => [0, 1].every(k => { const [ux, uy] = G.rot(k ? 0 : 1, k ? 1 : 0, p.yaw), reach = q => { const [ax, ay] = G.rot(q.h[0], 0, q.yaw), [bx, by] = G.rot(0, q.h[1], q.yaw); return Math.abs(ax * ux + ay * uy) + Math.abs(bx * ux + by * uy); }; return Math.abs((a.c[0] - b.c[0]) * ux + (a.c[1] - b.c[1]) * uy) < reach(a) + reach(b) - gap; })) && Math.abs(a.c[2] - b.c[2]) < a.h[2] + b.h[2] - gap;
  const things = map.items.filter(i => i.type === 'prop' || i.type === 'goal').map(box).filter(Boolean), walls = G.upright(G.solids(map.items)).map(b => ({ ...b, n: b.role })), ways = map.items.filter(i => i.type === 'door' || i.type === 'opening' && i.h > 200).map(d => ({ n: 'way ' + (d.kind || ''), c: [d.x, d.y, d.z + 100], h: [60, 100, 90], yaw: d.yaw }));
  things.forEach((t, k) => { for (const o of [...things.slice(0, k), ...walls, ...ways]) if (meets(t, o) && !(/Chair/.test(t.n) && /Table/.test(o.n))) console.log('  touches:', t.n, t.c.slice(0, 2).map(Math.round).join(), Math.round(t.c[2]), 'and', o.n, o.c.map(Math.round).join()); });
  for (const p of G.problems(map, sizeOf)) { const i = map.items.find(i => i.id === p.id); console.log(p.stop ? ' STOP' : ' note', p.text, i ? `(${i.type} ${i.x},${i.y},${i.z})` : ''); }
  if (save) {
    fs.writeFileSync(new URL(`mapmaker/maps/${map.name}.json`, root), JSON.stringify(map, null, 1));
    fs.writeFileSync(new URL(`work/TDX_${map.name}.json`, root), JSON.stringify({ ...G.compile(map), counts: { light: e.light, medium: e.medium, heavy: e.heavy, n: n('enemy') } }));
  }
}

// How wide is the widest way from `from` to every spot on a storey, with all hinged doors open? A person is 68 wide.
export function room(map, z, from, spots, area, least = 110) {
  const S = 8, [x0, y0, x1, y1] = area, nx = Math.ceil((x1 - x0) / S), ny = Math.ceil((y1 - y0) / S), solid = new Uint8Array(nx * ny), put = (cx, cy, hx, hy, yaw) => {
    const r = Math.hypot(hx, hy); for (let i = Math.max(0, Math.floor((cx - r - x0) / S)); i <= Math.min(nx - 1, (cx + r - x0) / S); i++) for (let j = Math.max(0, Math.floor((cy - r - y0) / S)); j <= Math.min(ny - 1, (cy + r - y0) / S); j++) {
      const [lx, ly] = G.rot(x0 + (i + .5) * S - cx, y0 + (j + .5) * S - cy, -yaw); if (Math.abs(lx) < hx && Math.abs(ly) < hy) solid[i * ny + j] = 1; } };
  const boxes = G.upright(G.solids(map.items)), floor = new Uint8Array(nx * ny);
  for (const b of boxes) if (b.role !== 'wall' && b.role !== 'ceil' && Math.abs(b.c[2] + b.h[2] - z) < 20) { const keep = solid.slice(); solid.fill(0); put(b.c[0], b.c[1], b.h[0], b.h[1], b.yaw); solid.forEach((v, i) => { floor[i] |= v; }); solid.set(keep); }
  floor.forEach((v, i) => { if (!v) solid[i] = 1; });
  for (const b of boxes) if (b.c[2] + b.h[2] > z + 32 && b.c[2] - b.h[2] < z + 175) put(b.c[0], b.c[1], b.h[0], b.h[1], b.yaw);
  for (const o of map.items) { const s = o.type === 'prop' && sizeOf(o); if (s && o.z + s[2] > z + 32 && o.z < z + 175) put(o.x, o.y, s[0] / 2, s[1] / 2, o.yaw); }
  for (const d of map.items) if (d.type === 'door' && !G.slides(d) && Math.abs(d.z - z) < 20) { const [x, y] = G.rot(-71.7, -72, d.yaw); put(d.x + x, d.y + y, 7, 72, d.yaw); }
  // distance to the nearest solid cell, by two sweeps (accurate to a few percent)
  const D = Float32Array.from(solid, v => v ? 0 : 1e6), at = (i, j) => i < 0 || j < 0 || i >= nx || j >= ny ? 0 : D[i * ny + j];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) D[i * ny + j] = Math.min(at(i, j), at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.414, at(i - 1, j + 1) + 1.414);
  for (let i = nx - 1; i >= 0; i--) for (let j = ny - 1; j >= 0; j--) D[i * ny + j] = Math.min(at(i, j), at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.414, at(i + 1, j - 1) + 1.414);
  const cell = ([x, y]) => Math.floor((x - x0) / S) * ny + Math.floor((y - y0) / S), best = new Float32Array(nx * ny), via = new Int32Array(nx * ny).fill(-1), heap = Array.from({ length: 200 }, () => []); let s = cell(from); best[s] = D[s]; heap[Math.min(199, Math.round(D[s] * 2))].push(s);
  for (let h = 199; h > 0; h--) while (heap[h].length) { const c = heap[h].pop(), i = Math.floor(c / ny), j = c % ny; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u * ny + v; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const w = Math.min(best[c], D[k]); if (w > best[k] + .01) { best[k] = w; via[k] = D[k] < best[c] ? k : via[c]; heap[Math.min(h, Math.max(1, Math.round(w * 2)))].push(k); } } }
  let small = 0; for (const [name, x, y] of spots) { let k = cell([x, y]), m = k; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const q = k + a * ny + b; if (best[q] > best[m]) m = q; } const w = Math.round(best[m] * 2 * S); if (w < least) { small++; const p = via[m]; console.log(`  narrow: ${name} at ${Math.round(x)},${Math.round(y)}: ${w} wide, at ${p < 0 ? '?' : [x0 + Math.floor(p / ny) * S, y0 + p % ny * S]}`); } }
  console.log(`storey at ${z}: ${spots.length} spots, ${small} reached by less than ${least}`);
  return { D, best, nx, ny, S, x0, y0 };
}
export const spotsOn = (map, z, lib2 = sizeOf) => map.items.filter(i => Math.abs(i.z - z) < 90 && ['goal', 'enemy', 'point', 'player'].includes(i.type)).map(g => { const s = g.type === 'goal' ? G.standing(map.items, g, lib2) || g : g; return [g.type + ' ' + (g.kind || ''), s.x, s.y]; })
  .concat(map.items.filter(d => d.type === 'door' && Math.abs(d.z - z) < 20).flatMap(d => [-1, 1].map(k => { const [x, y] = G.rot(0, k * 60, d.yaw); return ['door ' + (d.kind || ''), d.x + x, d.y + y]; })));
