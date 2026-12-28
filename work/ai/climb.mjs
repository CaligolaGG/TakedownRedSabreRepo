// A test map for objects that work as stairs or floor: node climb.mjs    then tools\build-maker-map.ps1 -Name AITest, delete the TDX_AITest* files afterwards.
// Two storeys. The only way up are the game's own stairs: a straight flight, one with a landing in the middle. An enemy walks a route over each.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m])), find = n => Object.keys(lib).find(k => k.endsWith('.' + n));
let id = 1; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: 0, ...o }), it.at(-1));
const prop = (n, x, y, yaw, z, o = {}) => { const m = lib[find(n)]; return add({ type: 'prop', model: m.id, x, y, z, yaw, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, ...o, ...(o.as === 'stairs' ? { flights: m.flights, cut: true } : {}) }); };
const enemy = (x, y, z, yaw, ps) => { const e = add({ type: 'enemy', x, y, z, yaw }); for (const [a, b, c] of ps) add({ type: 'point', of: e.id, x: a, y: b, z: c }); };
for (const z of [0, 352]) add({ type: 'room', x: 0, y: 0, z, w: 3200, d: 1600, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor: 'FloorTile', wall: 'SmoothConcrete', ceil: 'CeilingPanel' });
const a = prop('TD05_Stairs01', -700, 300, 0, 0, { as: 'stairs' }), up = a.flights.at(-1)[5]; a.sz = 352 / up;
const b = prop('TD_3_SM_ShipStair2', 700, 300, 0, 0, { as: 'stairs' }); b.sz = 352 / b.flights.at(-1)[5];
prop('TD01_SM_StairLanding', 0, -500, 0, 0, { as: 'floor' });
for (const x of [-60, 60]) add({ type: 'player', x, y: -700, yaw: 90 });
enemy(-1200, 0, 0, 0, [[-1200, 0, 352]]); enemy(1300, 0, 0, 180, [[1300, -300, 352]]); enemy(0, 600, 352, 270, []);
const map = { version: 1, name: 'AITest', enemies: { auto: false, light: 3, medium: 0, heavy: 0 }, items: it }; if (process.argv.includes('nolight')) map.nolight = 1;
console.log(G.problems(map).map(p => p.text)); for (const r of G.routes(it)) console.log('enemy', r.n, r.lost ?? 'way found', r.stops.map(s => [s.x, s.y, s.z].map(Math.round).join()).join(' > '));
for (const c of G.climbs(it)) console.log('flight', JSON.stringify(c), 'ramp', !!G.ramp(c));
fs.writeFileSync(new URL('work/TDX_AITest.json', root), JSON.stringify({ ...G.compile(map), counts: { light: 3, medium: 0, heavy: 0, n: 3 } })); fs.writeFileSync(new URL('work/ai/climb-map.json', root), JSON.stringify(map));
