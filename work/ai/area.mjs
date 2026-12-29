// A test map for movement areas and the map's own "Enemies notice": node area.mjs    then tools\build-maker-map.ps1 -Name AITest, delete the TDX_AITest* files afterwards.
// Two storeys with stairs. Enemy 0 walks a route over the stairs inside its area, one point lies outside; enemies 1 and 2 have an area too, 3 has none.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url); let id = 1; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: 0, ...o }), it.at(-1));
for (const z of [0, 352]) add({ type: 'room', x: 0, y: 0, z, w: 3200, d: 1600, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor: 'FloorTile', wall: 'SmoothConcrete', ceil: 'CeilingPanel' });
add({ type: 'stairs', x: -900, y: 500, w: 528, d: 144, h: G.STOREY, mat: 'OldConcrete', cut: true });
for (const x of [-60, 60, 180, 300]) add({ type: 'player', x, y: -700, yaw: 90 });
const e = add({ type: 'enemy', x: -1400, y: 300, area: { x: 500, y: 100, w: 1200, d: 700 }, wait: 0 }); for (const [x, y, z] of [[-1300, 100, 0], [-500, 200, 352], [1300, 0, 352]]) add({ type: 'point', of: e.id, x, y, z });
add({ type: 'enemy', x: 1200, y: 300, yaw: 180, area: { x: 0, y: 0, w: 400, d: 400 } }); add({ type: 'enemy', x: 0, y: 600, z: 352, area: { x: 0, y: 0, w: 600, d: 300 } }); add({ type: 'enemy', x: 1200, y: -500, yaw: 180 });
const map = { version: 1, name: 'AITest', nolight: 1, enemies: { auto: false, light: 4, medium: 0, heavy: 0 }, notice: { see: 5000, shots: 1200, calls: 0 }, items: it };
console.log(G.problems(map).map(p => p.text)); for (const r of G.routes(it)) console.log(r.n, r.lost ?? 'way found', r.stops.map(s => [s.x, s.y, s.z].map(Math.round).join()).join(' > '));
fs.writeFileSync(new URL('work/TDX_AITest.json', root), JSON.stringify({ ...G.compile(map), counts: { light: 4, medium: 0, heavy: 0, n: 4 } }));
