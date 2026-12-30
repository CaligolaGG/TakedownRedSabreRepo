// Checks the entrances (geometry.js) on a small map and on the finished ones; with `save` also writes work\TDX_AITest.json: node entrances.mjs [save]
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url); let bad = 0; const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'ok   ' : 'WRONG', what, ok ? '' : `${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); };
const room = (id, x) => ({ id, type: 'room', x, y: 0, z: 0, yaw: 0, w: 1600, d: 1000, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor: 'Concrete', wall: 'Concrete', ceil: 'Concrete' });
const way = (id, tag, x, y, yaw = 0) => ({ id, type: 'entrance', tag, x, y, z: 0, yaw, w: 400, d: 200 }), who = (id, x, y, z = 0) => ({ id, type: 'player', x, y, z, yaw: 0 });
const base = [room(1, 0), room(2, 1600), { id: 3, type: 'door', x: 800, y: 0, z: 0, yaw: 90 }, { id: 9, type: 'enemy', x: 2200, y: 300, z: 0, yaw: 180 }], map = items => ({ version: 1, name: 'AITest', enemies: { auto: false, light: 1, medium: 0, heavy: 0 }, items: [...base, ...items] });
const says = m => G.problems(m).filter(p => /ntrance|player spawn/.test(p.text)).map(p => (p.stop ? '!' : '') + p.text), tags = m => { const c = G.compile(m); return [c.entrances, ...c.items.filter(i => i.type === 'player').map(i => i.entrance ?? '-')]; };
const four = (n, x, y) => [0, 1, 2, 3].map(k => who(n + k, x - 120 + k * 80, y));
const none = map(four(10, 0, 0)), one = map([way(20, 'A', 0, 0), ...four(10, 0, 0)]), two = map([way(21, 'B', -300, 300), way(20, 'A', 0, -300), ...four(10, 0, -300), ...four(14, -300, 300)]);
is('no entrance: one for all', tags(none), [1, '-', '-', '-', '-']); is('no complaints', says(none), []);
is('one entrance: one for all', tags(one), [1, '-', '-', '-', '-']); is('no complaints', says(one), []);
is('two entrances', tags(two), [2, 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B']); is('no complaints', says(two), []);
is('outside', says(map([way(20, 'A', 0, 0), ...four(10, 0, 0), who(30, 500, 0)])), ['!A player spawn is outside the entrances. Move it into one, or delete it.']);
is('wrong storey', G.entranceOf(one.items, who(30, 0, 0, 352)), null);
const empty = map([way(20, 'A', 0, -300), way(21, 'B', -300, 300), ...four(10, 0, -300)]); is('empty B', [tags(empty), says(empty)], [[1, '-', '-', '-', '-'], ['Entrance B has no player spawn, so nobody can start there.']]);
is('turned', [G.inEntrance(way(1, 'A', 0, 0, 90), who(2, 90, 190)), G.inEntrance(way(1, 'A', 0, 0, 90), who(2, 190, 90))], [true, false]);
is('back to the edge', G.intoEntrance([way(20, 'A', 0, 0)], who(30, 500, 20)), { x: 166, y: 20, z: 0 });
const again = G.intoEntrance(one.items, who(30, 120, 0)); is('beside the others', [!!again, G.inEntrance(one.items.find(i => i.id === 20), again), Math.min(...one.items.filter(i => i.type === 'player').map(p => Math.hypot(p.x - again.x, p.y - again.y))) >= 70], [true, true, true]);
is('full', G.intoEntrance([{ ...way(20, 'A', 0, 0), w: 100, d: 100 }, who(1, 0, 0)], who(30, 9, 9)), null);
for (const n of ['Demo', 'Office_AI', 'Depot_AI', 'Hotel_AI_Adv', 'Hotel_V1']) { const m = JSON.parse(fs.readFileSync(new URL(`mapmaker/maps/${n}.json`, root))); const t = tags(m); is(`${n} as before`, [t[0], new Set(t.slice(1)).size, says(m).filter(x => x[0] === '!')], [1, 1, []]); }
if (process.argv.includes('save')) fs.writeFileSync(new URL('work/TDX_AITest.json', root), JSON.stringify({ ...G.compile(two), nolight: true, counts: { light: 1, medium: 0, heavy: 0, n: 1 } }));
console.log(bad ? `${bad} WRONG` : 'all right');
