// Made Hotel_Temp roomier (2026-12-29): node bigger.mjs [save]. Reads work\Hotel_Temp-before.json, the user's map before it. Don't save again once the user has edited the map.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
const map = JSON.parse(fs.readFileSync(new URL('work/Hotel_Temp-before.json', root))), it = map.items, F2 = 352, X = 4160, X0 = -2000, Y0 = -200, X1 = X0 + 1.5 * X, UP = 704, TOP = 1408;
const by = Object.fromEntries(it.map(i => [i.id, i])), done = new Set(), r8 = v => Math.round(v / 4) * 4, old = Object.fromEntries(it.map(i => [i.id, { ...i }]));
const bx = x => X0 + 1.5 * x, byy = y => Y0 + 1.5 * y, lerp = t => v => { let k = t.findIndex((p, n) => n && v <= p[0]); if (k < 0) k = t.length - 1; const [a, b] = [t[k - 1], t[k]]; return b[1] + (v - b[0]) * (b[1] - a[1]) / (a[0] === b[0] ? 1 : b[0] - a[0]); };
// edges that keep what lies on them at the same distance: walls and their lines
const EX = [0, 2048, 2304, 2720, 3136, X, 3536, ...[1, 2, 3, 4].map(n => 832 * n), ...[0, 1, 2, 3, 4].map(n => 832 * n + 368)], EY = [0, 416, 768, 1184, 1440, 1568, 2088, 2464];
const snap = (E, f) => v => { const e = E.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); return Math.abs(e - v) <= 24 ? f(e) + v - e : f(v); }, sx = snap(EX, bx), sy = snap(EY, byy);
// outside: from the west trees to the east ones, from the south trees to the north ones
const ox = lerp([[-2064, -4288], [-696, -2920], [0, X0], [X, X1], [4856, 5160], [6888, 6888]]);
const south = [[-3712, -4544], [-2368, -3200], [-1784, -2500], [0, Y0]], oyL = lerp([...south, [1184, 1576], [1920, 2560], [2968, 4150], [4184, 5366]]), oyR = lerp([...south, [2464, 3496], [2968, 4150], [4184, 5366]]), oy = (x, y) => (x < 2048 && y > 1184 ? oyL : oyR)(y);
const zz = z => z >= 2 * F2 - 1 ? z + F2 * 2 : z >= F2 - 1 ? z + F2 : z;
const within = i => i.x > 0 && i.x < X && i.y > 0 && (i.y < 1184 || i.x > 3136 && i.y < 2464 || i.x > 2048 && i.y < 1440 && i.z < 300);
const set = (id, o) => { Object.assign(by[id], o); done.add(id); }, drop = id => { it.splice(it.findIndex(i => i.id === id), 1); done.add(id); };
let next = Math.max(...it.map(i => i.id)) + 1; const add = o => { it.push(o = { ...o, id: next++ }); done.add(o.id); return o; };

// ---- cars, plants and the like at the main entrance move as one piece
const ENTRY = bx(3648) - 3648; for (const i of it) if (i.x > 3300 && i.x < 4000 && i.y < 20 && i.y > -560 && i.z < 330 && i.type !== 'room') set(i.id, { x: i.x + ENTRY, y: i.y + Y0 });
const GATE = Math.round(ox(3764)) - 3764; for (const id of [600, 601, 602, 603, 804]) set(id, { x: by[id].x + GATE, y: by[id].y - 832 });

// ---- rooms, walls, floors and columns of the building
const stretch = (i, fx, fy) => { const turn = i.yaw % 180 !== 0, w = turn ? i.d : i.w, d = turn ? i.w : i.d, x0 = fx(i.x - w / 2), x1 = fx(i.x + w / 2), y0 = fy(i.y - d / 2), y1 = fy(i.y + d / 2); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.round(turn ? y1 - y0 : x1 - x0), d: Math.round(turn ? x1 - x0 : y1 - y0) }; };
for (const i of it) {
  if (done.has(i.id)) continue;
  if (i.type === 'room' && i.id !== 331) { set(i.id, { ...stretch(i, bx, byy), z: zz(i.z), h: 672, lamps: Math.round(i.lamps * 7) / 4 }); continue; }
  if (i.type === 'wall' && within(i)) { const s = stretch(i, sx, sy); set(i.id, { ...s, z: zz(i.z), h: i.h === 320 ? 672 : i.h, ...(i.yaw ? { d: i.d, x: sx(i.x) } : { d: i.d, y: sy(i.y) }) }); continue; }
  if (i.type === 'floor' && within(i)) { set(i.id, { ...stretch(i, sx, sy), z: zz(i.z) }); continue; }
  if (i.type === 'block' && i.h === 320) set(i.id, { x: r8(bx(i.x)), y: r8(byy(i.y)), h: 672 });
}
for (const id of [182, 205, 228, 251, 274]) set(id, { x: r8(bx(by[id].x)), y: r8(byy(by[id].y)), z: by[id].z + F2, radius: 600 });

// ---- stairs inside: the same slope, over the double height
set(26, { x: 1608 + 484, y: 1464, w: 968, d: 192, h: UP }); set(173, { x: 1604 + 474, y: 1362, w: 948, z: UP }); set(174, { x: 1602, y: 1464, w: 192, z: UP }); set(593, { x: 1608 + 332, y: 1360 });
set(297, { x: 2896 + 528, y: 2040, w: 1056, d: 192, h: UP, z: UP }); set(331, { x: 3524, y: 2040, w: 1312, d: 224, z: TOP }); set(332, { x: 4072, y: 1936, z: TOP }); set(296, { x: 4088, y: byy(1568) + 8, z: UP }); set(295, { x: bx(3700), y: byy(1184), w: 420, z: UP });

// ---- fire escapes: landing in front of the corridor door, two flights of double length, rails repeated along them
const DOOR = byy(976), MID = DOOR - 96 - 528, SHIFT = MID - 616;                       // middle of the flights
for (const [first, E, s] of [[354, X0, -1], [380, X1, 1]]) {
  const o = E - (s < 0 ? 0 : X), g = k => by[first + k], mv = (k, y, z) => set(first + k, { x: g(k).x + o, y, z });
  set(first, { x: g(0).x + o, y: MID, w: 1056, h: UP }); set(first + 1, { x: g(1).x + o, y: MID, w: 1056, h: UP, z: UP });
  mv(2, DOOR, UP); mv(3, MID - 528 - 84, TOP); mv(4, DOOR + 88, 0); mv(5, DOOR - 88, 0); g(4).h = g(5).h = UP - 16; mv(6, MID - 528 - 160, 0); mv(7, MID - 528 - 8, 0); g(6).h = g(7).h = TOP - 16;
  mv(8, DOOR + 86, UP); mv(9, DOOR, UP); mv(10, MID - 528 - 158, TOP); mv(11, MID - 528 - 62, TOP);
  // [rail, its three posts]: the first runs up towards +Y from the ground, the others towards -Y from the landing
  for (const [ids, dir, base] of [[[12, 13, 14, 15], 1, 0], [[16, 17, 18, 19], -1, UP], [[20, 21, 22, 23], -1, UP]]) for (const k of ids) { const i = g(k), at = { ...i }, z = i.z - (dir > 0 ? 0 : F2), along = (i.y - 616) * 1; for (const half of [0, 1]) { const p = { x: at.x + o, y: MID + along + dir * (half ? 264 : -264), z: base + z + half * F2 }; half ? add({ ...at, ...p }) : set(first + k, p); } }
  mv(24, DOOR, UP + 260); mv(25, r8(MID - 216), 260);
}
set(590, { x: X0 - 8, y: 256 + 112 - 352 }); set(579, { x: X0 - 128, y: r8(DOOR - 16), z: UP });
set(758, { x: X1 + 32, y: 32, z: TOP }); set(759, { x: X1 + 272, y: r8(DOOR + 8), z: UP }); set(760, { x: X1 + 100, y: 40, z: 0 }); set(761, { x: X1 - 64, y: 32, z: TOP });
// roof edge, open where the escapes arrive
const gap0 = MID - 528 - 168, gap1 = MID - 528; for (const [a, b, E] of [[337, 338, X0 + 8], [339, 340, X1 - 8]]) { const end = E < 0 ? 1560 : 3480; set(a, { x: E, y: (Y0 + 16 + gap0 + 16) / 2, w: gap0 - Y0, z: TOP }); set(b, { x: E, y: (gap1 - 8 + end) / 2, w: end - gap1 + 8, z: TOP }); }

// ---- ground: the outline stays, the hole for the building is larger
const slab = (id, x0, y0, x1, y1) => set(id, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0 });
slab(406, -5696, -5696, 1072, Y0); slab(407, 1072, -5696, 6888, Y0); slab(408, -5696, Y0, X0, 5408); slab(409, X1, Y0, 6888, 3496); slab(410, 1072, byy(1440), 2704, 3496); slab(411, 1072, 3496, 6888, 5408); slab(567, X0, 1576, 1072, 5408);
set(418, { x: (X0 + X1) / 2, y: Y0 - 100, w: X1 - X0 });

// ---- outer walls
for (const i of it) if ((i.type === 'wall' || i.id === 791) && !done.has(i.id)) {
  const turn = i.yaw % 180 !== 0, half = i.w / 2, inX = v => i.x > 2000 && i.x < 2100 && turn ? bx(2048) + v - 2048 : ox(v), Y = v => oy(turn && i.x > 2000 ? 3000 : i.x < 2048 && i.y > 1184 ? 0 : 3000, v);
  if (i.id === 791) { const a = ox(i.x - half), b = ox(i.x + half), c = oyR(i.y - i.d / 2), d = oyR(i.y + i.d / 2); set(i.id, { x: r8((a + b) / 2), y: r8((c + d) / 2), w: r8(b - a), d: r8(d - c) }); continue; }
  if (turn) { const a = i.id === 417 ? 1960 : i.id === 413 ? -3192 : i.id === 414 ? 1580 : i.id === 415 ? -3208 : Y(i.y - half), b = i.id === 413 ? 1580 : i.id === 414 ? 2552 : i.id === 415 || i.id === 417 ? 4142 : Y(i.y + half); set(i.id, { x: Math.round(inX(i.x)), y: (a + b) / 2, w: b - a }); }
  else { const e = v => Math.abs(v - 2056) < 12 ? 1080 : Math.round(ox(v)), a = e(i.x - half), b = e(i.x + half); set(i.id, { x: (a + b) / 2, y: Math.round(Y(i.y)), w: b - a }); }
}
set(571, { x: 1080, y: 2212, w: 148 }); set(416, { y: 4150 });
{ const a = by[585], b = by[431], m = Math.round(ox(1640)); const l = Math.round(ox(-200)), r = Math.round(ox(3328)); set(585, { x: (l + m) / 2, w: m - l }); set(431, { x: (m + r) / 2, w: r - m }); }

// ---- everything else: furniture in groups, each group keeps its shape. What stands at a wall stays at that wall.
const hull = i => { const m = lib[i.model]; let w = 40, d = 40; if (m) { w = (m.hi[0] - m.lo[0]) * i.sx; d = (m.hi[1] - m.lo[1]) * i.sy; } else if (i.type === 'goal') [w, d] = G.GOALS[i.kind].size; else if (i.w) [w, d] = [i.w, i.d]; const a = (i.yaw || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [i.x - (w * c + d * s) / 2, i.y - (w * s + d * c) / 2, i.x + (w * c + d * s) / 2, i.y + (w * s + d * c) / 2]; };
const lvl = i => i.z >= 2 * F2 - 1 ? 2 : i.z >= F2 - 1 ? 1 : 0;
const cells = [[[0, 0, 2304, 1184], [2304, 0, 2720, 416], [2720, 0, 3136, 416], [2304, 416, 3136, 1184], [3136, 0, X, 1184], [3144, 2088, 3536, 2464], [3136, 1184, X, 2464], [2048, 1184, 3136, 1440]],
  [...[0, 1, 2, 3, 4].flatMap(n => [[832 * n, 416, 832 * n + 368, 768], [832 * n, 0, 832 * n + 832, 768]]), [0, 768, X, 1184], [3136, 1184, X, 1568], [3136, 1568, X, 2464]], [[0, 0, X, 1184], [3136, 1184, X, 2464]]];
const loose = it.filter(i => !done.has(i.id) && within(i)), spots = i => ['enemy', 'point', 'flag', 'light', 'opening', 'door', 'player'].includes(i.type) || i.type === 'prop' && /WindowFrame|Conference_Glass|Curtains/.test(i.model);
for (const i of loose.filter(spots)) set(i.id, { x: Math.round(sx(i.x)), y: Math.round(sy(i.y)), z: zz(i.z) });
const things = loose.filter(i => !spots(i)), group = new Map(things.map(i => [i, i])), find = i => group.get(i) === i ? i : find(group.get(i));
const cellOf = i => cells[lvl(i)].find(c => i.x >= c[0] && i.x <= c[2] && i.y >= c[1] && i.y <= c[3]) || cells[lvl(i)][0];
things.forEach((a, k) => { for (const b of things.slice(0, k)) if (lvl(a) === lvl(b) && cellOf(a) === cellOf(b)) { const p = hull(a), q = hull(b), t = /Lobby/.test(a.model || '') && /Lobby/.test(b.model || '') ? 90 : 4; if (p[0] < q[2] + t && q[0] < p[2] + t && p[1] < q[3] + t && q[1] < p[3] + t) group.set(find(a), find(b)); } });
const sets = new Map(); for (const i of things) { const g = find(i); sets.has(g) ? sets.get(g).push(i) : sets.set(g, [i]); }
for (const l of sets.values()) {
  const h = l.map(hull), b = [0, 1].map(k => Math.min(...h.map(v => v[k]))).concat([2, 3].map(k => Math.max(...h.map(v => v[k])))), c = cellOf(l[0]), f = [bx, byy];
  const move = [0, 1].map(k => { const lo = b[k] - c[k], hi = c[k + 2] - b[k + 2], near = lvl(l[0]) === 2 ? 0 : 75, mid = (b[k] + b[k + 2]) / 2; return Math.round(lo < near && lo <= hi ? f[k](c[k]) - c[k] : hi < near ? f[k](c[k + 2]) - c[k + 2] : f[k](mid) - mid); });
  for (const i of l) set(i.id, { x: i.x + move[0], y: i.y + move[1], z: zz(i.z) });
}
// outside: a tree stays in its planter
const out = it.filter(i => !done.has(i.id)), planters = out.filter(i => /MainFloorPlanter/.test(i.model || '')).map(i => ({ ...i }));
for (const i of out) { const p = planters.find(p => Math.hypot(p.x - i.x, p.y - i.y) < (/Tree|Plant|Bambo/.test(i.model || '') ? 150 : 1)) || { x: i.x, y: i.y }; set(i.id, { x: Math.round(i.x + ox(p.x) - p.x), y: Math.round(i.y + oy(p.x, p.y) - p.y) }); }
{ const d = by[797].x - old[797].x; set(802, { x: old[802].x + d, y: by[797].y }); }

// ---- by hand
set(798, { x: -1707, y: -1560 }); set(508, { x: 3682, y: 1121 });
set(134, { y: 1312 }); set(487, { x: 736 }); set(488, { x: 864 }); set(491, { x: 1400 }); set(489, { x: 1720 });          // couch at the stairs; starts that no guard sees through the slots in the wall
// the corner bench at its wall, the guard at the desk
for (const i of it) for (const k of ['x', 'y', 'w', 'd', 'h']) if (k in i && Math.abs(i[k] - (old[i.id]?.[k] ?? 1e9)) > .01) i[k] = Math.round(i[k] * 2) / 2;
if (process.argv.includes('save')) fs.writeFileSync(new URL('mapmaker/maps/Hotel_Temp.json', root), JSON.stringify(map, null, 1));
fs.writeFileSync(new URL('work/Hotel_Temp-new.json', root), JSON.stringify(map, null, 1));
