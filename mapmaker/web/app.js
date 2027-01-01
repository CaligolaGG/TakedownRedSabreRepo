import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { TransformControls } from './vendor/TransformControls.js';
import * as G from './geometry.js';
import * as S from './scene.js';
import { playTest } from './play.js';
import { sight, hidden, apart, distances } from './sight.js';

const $ = id => document.getElementById(id), { V, lib } = S;
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null)); return e;
};
const store = { get: (k, d) => { try { return JSON.parse(localStorage['tdx.' + k]) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage['tdx.' + k] = JSON.stringify(v); } catch { } } };

// ---------- the map ----------
let map, selected = null, nextId = 1, dirty = false;
const past = [], future = [];
const ui = { view: '2d', level: 0, tab: 'build', gizmo: 'move', tool: null, ceil: false, walls: true, upper: true, snap: 32, text: '', group: '', from: '', carry: store.get('carry', true), door: 'Plywood', weapon: '', around: store.get('around', 'view'), measure: false, asOne: store.get('asOne', true), spread: store.get('spread', false), near: store.get('near', [500, 1000]), open: { enemies: true, distances: true, check: true, ...store.get('open', {}) } };      // open: which parts of the Map tab are unfolded
const base = () => G.levelBase(map, ui.level), cutAt = () => base() + 190, flags = () => map.items.filter(i => i.type === 'flag');      // cutAt: how high the top view of one of the game's maps looks into it
const item = id => map.items.find(i => i.id === id);
const sel = () => item(selected);
// The debug spawn: where Test map starts. It is an item like any other while editing, but only this browser remembers it (by map name): never in a saved or built map.
const isDebug = i => i.type === 'debug', clean = m => ({ ...m, items: m.items.filter(i => !isDebug(i)) });
const bare = s => s.includes('"type":"debug"') ? JSON.stringify(JSON.parse(s).filter(i => !isDebug(i))) : s;      // the items as text, without it: tells whether the map itself changed
function keepDebug() { const all = store.get('debug', {}), d = map.items.find(isDebug); if (!d && !all[map.name]) return; if (d) all[map.name] = { x: d.x, y: d.y, z: d.z, yaw: d.yaw }; else delete all[map.name]; store.set('debug', all); }

// ---------- several things at once ----------
let extra = new Set();                        // other selected things besides `selected`
const picks = () => [sel(), ...[...extra].map(item)].filter(Boolean);
const isPicked = id => id === selected || extra.has(id);
const BIG = ['room', 'floor', 'ceil', 'entrance'], lift = it => it.type === 'ceil' ? it.h : 0;       // lift: a ceiling belongs to the floor below it but is seen and grabbed up there
// What stands in a room: everything whose middle is inside it, and the doors and openings in its walls.
function contents(room) {
  return map.items.filter(i => {
    if (i.id === room.id || i.type === 'room' || i.z < room.z - 60 || i.z >= room.z + room.h) return false;
    const [x, y] = G.rot(i.x - room.x, i.y - room.y, -(room.yaw || 0)), m = i.type === 'door' || i.type === 'opening' ? 24 : 0;
    return Math.abs(x) <= room.w / 2 + m && Math.abs(y) <= room.d / 2 + m;
  });
}
// The selection, plus what its rooms take along, and the player spawns in its entrances (`spawns`: when they are moved, not when they are deleted or copied).
function together(spawns = true, of = picks()) {
  const list = [...of], ids = new Set(list.map(i => i.id)), all = map.items;
  if (spawns) for (const e of of) if (e.type === 'entrance') for (const c of all) if (c.type === 'player' && !ids.has(c.id) && G.entranceOf(all, c) === e) { ids.add(c.id); list.push(c); }
  if (ui.carry) for (const it of of) if (it.type === 'room') for (const c of contents(it)) if (!ids.has(c.id)) { ids.add(c.id); list.push(c); }
  return list;
}
const tidy = v => Math.round(v * 100) / 100;
function turn(list, a, c) {
  for (const it of list) { const [x, y] = G.rot(it.x - c.x, it.y - c.y, a); it.x = tidy(c.x + x); it.y = tidy(c.y + y); if (it.area && list.length > 1 && a % 90 === 0) { const q = it.area, [u, v] = G.rot(q.x, q.y, a), flip = a % 180 !== 0; it.area = { x: tidy(u), y: tidy(v), w: flip ? q.d : q.w, d: flip ? q.w : q.d }; } if ('yaw' in it) it.yaw = tidy(((it.yaw + a) % 360 + 360) % 360); }
}
function pivot() {                             // a room turns round its own middle, a group round the middle of the group
  const l = picks(); if (l.length === 1) return { x: l[0].x, y: l[0].y };
  const mid = k => { const v = l.map(i => i[k]); return Math.round((Math.min(...v) + Math.max(...v)) / 2 / 8) * 8; }; return { x: mid('x'), y: mid('y') };
}
// Turning several things in any direction: as one piece around the middle of the group, or (ui.asOne off) each around itself. Only objects and cover blocks can tilt;
// in a tilted group everything else stays upright and goes along with its place.
const tilts = it => it.type === 'prop' || it.type === 'block', asOne = () => ui.asOne || !extra.size, own = it => new THREE.Quaternion().setFromRotationMatrix(S.matrix(it, [1, 1, 1]));
const center = exact => { const m = middle(); return exact && m ? { x: m.x, y: m.z, z: m.y } : { ...pivot(), z: m?.y ?? 0 }; },      // flat turns use a middle on the grid; exact: for tilting, so that four quarters end where they began
   yawOf = q => Math.hypot(q.y, q.w) < 1e-6 ? 0 : -2 * Math.atan2(q.y, q.w) * 180 / Math.PI;
function spin(list, q, c) {                    // q: a turn in the world
  const a = tidy(yawOf(q)); if (Math.hypot(q.x, q.z) < 1e-6) return turn(list, a, c); const m = V(c.x, c.y, c.z);
  for (const it of list) {
    const up = lift(it), p = V(it.x, it.y, it.z + up).sub(m).applyQuaternion(q).add(m), o = tilts(it) && q.clone().multiply(own(it)); it.x = tidy(p.x); it.y = tidy(p.z); it.z = tidy(p.y - up);
    if (o) Object.assign(it, S.angles(o, 100)); else if ('yaw' in it) it.yaw = tidy(((it.yaw + a) % 360 + 360) % 360);
  }
}
function eachAlone(fn) { const done = new Set(); for (const p of picks()) { const l = together(true, [p]).filter(i => i === p || !isPicked(i.id) && !done.has(i.id)); l.forEach(i => done.add(i.id)); fn(p, l, { x: p.x, y: p.y }); } }      // l: with what a room or an entrance takes along
// d: the turn as the handle (or each thing) sees it, from: how the handle stood before.
function rotateAll(d, c, from = new THREE.Quaternion()) {
  const world = from.clone().multiply(d).multiply(from.clone().invert()); if (asOne()) return spin(together(), world, c);
  eachAlone((p, l, at) => { if (tilts(p)) Object.assign(p, S.angles(own(p).multiply(d), 100)); else turn(l, tidy(yawOf(world)), at); });
}
function choose(ids) { const l = [...new Set(ids)].map(item).filter(Boolean).sort((a, b) => BIG.includes(b.type) - BIG.includes(a.type)).map(i => i.id); selected = l[0] ?? null; extra = new Set(l.slice(1)); mark(); renderPanel(); }
function toggle(id) { const l = picks().map(i => i.id); choose(l.includes(id) ? l.filter(i => i !== id) : [...l, id]); }

function starter() {
  const room = (id, x, y) => ({ ...KINDS.room.make(), id, x, y, z: 0, w: 640, d: 640 });
  return {
    version: 1, name: 'MyMap', enemies: { auto: true, light: 5, medium: 2, heavy: 1 }, items: [
      room(1, 0, 0), room(2, 640, 0), { id: 3, type: 'door', x: 320, y: 0, z: 0, yaw: 90 },
      { id: 4, type: 'player', x: -200, y: -200, z: 0, yaw: 45 }, { id: 5, type: 'player', x: -80, y: -200, z: 0, yaw: 45 },
      { id: 6, type: 'player', x: -200, y: -80, z: 0, yaw: 45 }, { id: 7, type: 'player', x: -80, y: -80, z: 0, yaw: 45 }, { id: 8, type: 'enemy', x: 840, y: 160, z: 0, yaw: 180 }],
  };
}

const flagName = () => { const used = new Set(flags().map(f => f.name)); let n = 1; while (used.has('Flag ' + n)) n++; return 'Flag ' + n; };
const GOAL_HELP = { Bomb: 'Hold Space next to it', Server: 'Hold Space at the keyboard', Disk: 'Shoot it, one hit is enough', Panel: 'Hold Space at the keyboard', Satellite: 'Hold Space at the keyboard', Case: 'Pick it up', Papers: 'Pick them up', Hostage: 'Free them. If they die, the mission fails', Extract: 'Everyone goes here at the end' };
const KINDS = {
  room: { label: 'Room', help: 'Drag a rectangle', draw: 'rect', make: () => ({ type: 'room', yaw: 0, w: 640, d: 640, h: G.HEIGHT, hasFloor: true, hasCeil: true, lamps: 1, floor: 'FloorTile', wall: 'SmoothConcrete', ceil: 'CeilingPanel' }) },
  wall: { label: 'Wall', help: 'Drag a line', draw: 'line', make: () => ({ type: 'wall', yaw: 0, w: 320, d: 16, h: G.HEIGHT, mat: 'SmoothConcrete' }) },
  floor: { label: 'Floor or platform', help: 'Drag a rectangle', draw: 'rect', make: () => ({ type: 'floor', yaw: 0, w: 320, d: 320, h: 16, mat: 'FloorTile' }) },
  ceil: { label: 'Ceiling', help: 'Drag a rectangle', draw: 'rect', make: () => ({ type: 'ceil', yaw: 0, w: 320, d: 320, h: G.HEIGHT, mat: 'CeilingPanel' }) },
  door: { label: 'Door', help: 'Click on a wall. Hinged or sliding', make: () => ({ type: 'door', yaw: 0, ...(ui.door === 'Plywood' ? {} : { kind: ui.door }) }) },
  opening: { label: 'Opening', help: 'Doorway, window or floor hole', make: () => ({ type: 'opening', yaw: 0, w: 148, d: 96, h: 250 }) },
  stairs: { label: 'Stairs', help: 'One storey up, cuts the floor above', make: () => ({ type: 'stairs', yaw: 0, w: 528, d: 144, h: G.STOREY, mat: 'OldConcrete', cut: true }) },
  block: { label: 'Cover block', help: 'Click, then resize it', make: () => ({ type: 'block', yaw: 0, w: 128, d: 128, h: 100, mat: 'Plywood' }) },
  light: { label: 'Light', help: 'Rooms already come with their own', make: () => ({ type: 'light', dz: 260, radius: 700, bright: .4, color: '#fff4e5' }) },
  flag: { label: 'Editor flag', help: 'Marks a place for you. Not in the game', make: () => ({ type: 'flag', name: flagName(), note: '' }) },
  player: { label: 'Player spawn', help: 'Up to 6 players. The arrow shows where they look', make: () => ({ type: 'player', yaw: 0 }) },
  debug: { label: 'Debug spawn', help: 'Test map starts here. Only in the editor', make: () => ({ type: 'debug', yaw: 0 }) },
  entrance: { label: 'Entrance', help: 'Drag a rectangle. Up to two, A and B', draw: 'rect', make: () => ({ type: 'entrance', tag: freeTag() || 'B', yaw: 0, w: 384, d: 256 }) },
  point: { label: 'Route point' },            // of: the enemy that walks there; the order in the map's list is the order of walking
  enemy: { label: 'Enemy spawn', help: 'One enemy each. Can walk a route you draw', make: () => ({ type: 'enemy', yaw: 180, ...(ui.weapon ? { weapon: ui.weapon } : {}) }) },
};
for (const [k, g] of Object.entries(G.GOALS)) KINDS['goal:' + k] = { label: g.name, help: GOAL_HELP[k], make: () => ({ type: 'goal', kind: k, yaw: k === 'Extract' ? 0 : 90, ...(k === 'Extract' ? { r: 200 } : {}) }) };
const freeTag = () => G.TAGS.find(t => !map.items.some(i => i.type === 'entrance' && i.tag === t));
const ICONS = {
  debug: 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M5 21c0-10 14-10 14 0M10 14l5 3-5 3z',
  entrance: 'M3 5h18v14H3zM12 8l-3.500 8M12 8l3.500 8M10 13.500h4',
  'goal:Bomb': 'M4 9h16v10H4zM8 9V6h8v3M7 13h5M15 13v3M18 13v3', 'goal:Server': 'M6 2h12v20H6zM6 8h12M6 14h12M9 5h3M9 11h3M9 17h3', 'goal:Disk': 'M4 7h16v11H4zM4 14h16M16 16h1M9 3l2 4M15 3l-2 4', 'goal:Panel': 'M5 3h14v18H5zM8 6h8v5H8zM8 15h2M12 15h2M8 18h2M12 18h2',
  'goal:Satellite': 'M4 4c0 9 7 16 16 16zM12 12l5-5M17 3a4 4 0 0 1 4 4', 'goal:Case': 'M3 8h18v12H3zM9 8V5h6v3M3 13h18', 'goal:Papers': 'M3 6h7l2 2h9v11H3zM7 12h10M7 15h7', 'goal:Hostage': 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M6 21c0-10 12-10 12 0M8 16h8', 'goal:Extract': 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 7v9M8 12l4 4 4-4',
  eye: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6', eyeOff: 'M2 12c5-8 15-8 20 0-5 8-15 8-20 0M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6M4 20L20 4',
  room: 'M3 5h18v14H3zM10 19v-5h4v5', wall: 'M3 9h18v6H3zM9 9v6M15 9v6', floor: 'M2 12l10-6 10 6-10 6z', ceil: 'M2 8l10-5 10 5-10 5zM2 8v13M22 8v13M12 13v5', door: 'M6 21V3h12v18M15 12h1', opening: 'M3 21V4h18v17M9 21v-9h6v9',
  flag: 'M6 22V3M6 4l13 3-4 3.500 4 3.500-13 3', stairs: 'M3 20h5v-4h5v-4h5V8h3', block: 'M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9', light: 'M12 3a6 6 0 0 1 3 11v3H9v-3a6 6 0 0 1 3-11M10 20h4', player: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6M5 21c0-9 14-9 14 0', enemy: 'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6M5 21c0-9 14-9 14 0M9 21l3-4 3 4',
};
const icon = (k, color = 'currentColor') => { const s = h('span'); s.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="${ICONS[k]}"/></svg>`; return s.firstChild; };
const route = e => map.items.filter(i => i.type === 'point' && i.of === e.id);
const drawRoute = e => { setTool({ key: 'route', of: e.id, make: () => ({ type: 'point', of: e.id }) }); hint('Click where the enemy should walk next. For stairs, switch the storey and go on clicking. Esc when done.'); };
// The rectangle that these enemies never leave. The same for all of them, each keeps it as counted from itself.
const drawArea = l => { const ids = l.map(e => e.id); setTool({ key: 'area', of: ids[0], all: ids, draw: 'rect', help: 'Drag a rectangle that the enemy will not leave,', make: () => ({ type: 'area', yaw: 0, h: 8 }),
  done: r => { for (const e of ids.map(item)) if (e) e.area = { x: tidy(r.x - e.x), y: tidy(r.y - e.y), w: r.w, d: r.d }; } }); };
function areaFields(l) {
  const n = l.filter(e => e.area).length, one = l.length === 1 && l[0], size = (label, k) => field(label, h('input', { type: 'number', step: 8, min: 64, value: Math.round(one.area[k]), onchange: e => { const v = parseFloat(e.target.value); v > 0 ? edit(() => { one.area = { ...one.area, [k]: clamp(v, 64, 16000) }; }) : renderPanel(); } }));
  return [h('h4', { textContent: 'Movement area' }), h('p', { className: 'dim', textContent: !n ? 'No limit: goes wherever it sees or hears someone.' : one ? 'Never leaves the blue rectangle, on any storey: it can take stairs inside it. It still shoots at what is outside.' : `${n} of ${l.length} have one.` }),
    ...(one?.area ? [size('Width', 'w'), size('Depth', 'd')] : []),
    h('div', { className: 'row' }, h('button', { textContent: n ? 'Draw it again' : 'Draw an area', onclick: () => drawArea(l) }), ...(n ? [h('button', { textContent: 'Remove area', onclick: () => edit(() => { for (const e of l) delete e.area; }) })] : []))];
}
const titleOf = it => it.type === 'entrance' ? 'Entrance ' + it.tag : it.type === 'prop' ? lib.models.get(it.model)?.name || 'Missing object' : it.type === 'goal' ? G.GOALS[it.kind]?.name || 'Objective' : it.type === 'flag' ? it.name : KINDS[it.type].label;

const setLevelBox = () => { ui.level = 0; $('level').value = 1; };
function setMap(m, known = true) {             // known: false for a new map, which may have the name of an old one
  map = clean(m); setLevelBox(); map.enemies ??= { auto: true, light: 5, medium: 2, heavy: 1 }; nextId = Math.max(0, ...map.items.map(i => i.id)) + 1;
  const d = known && store.get('debug', {})[map.name]; if (d) map.items.push({ id: nextId++, type: 'debug', ...d });
  selected = null; extra.clear(); points = []; past.length = future.length = 0; $('name').value = map.name; setDirty(false); rebuild(); renderPanel(); renderMenu(); fit();
}
function setDirty(v) { dirty = v; $('saved').textContent = v ? 'Not saved' : 'Saved'; if (map) store.set('draft', v ? clean(map) : null); }
let before = null;
const begin = () => { before ??= JSON.stringify(map.items); };
// After every change: at most two entrances, called A and B, and player spawns that were placed or moved stay inside them. One that is only left behind,
// because its entrance was moved away or drawn elsewhere, stays where it is and shows up in the checks.
function settle(was) {
  let l = map.items.filter(i => i.type === 'entrance'); if (!l.length) return;
  if (l.length > G.TAGS.length) { const drop = new Set(l.slice(G.TAGS.length)); map.items = map.items.filter(i => !drop.has(i)); if (drop.has(sel()) || !sel()) selected = null; for (const i of drop) extra.delete(i.id); l = l.slice(0, G.TAGS.length); toast('A map has at most two entrances.'); }
  if (l.length > 1 && l[0].tag === l[1].tag) l[1].tag = G.TAGS.find(t => t !== l[0].tag);
  const old = new Map(was.map(i => [i.id, i])); let moved = 0, full = 0;
  for (const p of map.items.filter(i => i.type === 'player' && !G.entranceOf(map.items, i))) {
    const o = old.get(p.id); if (o && o.x === p.x && o.y === p.y && o.z === p.z) continue;
    const at = G.intoEntrance(map.items, p); if (at) { Object.assign(p, at); moved++; } else full++;
  }
  if (moved || full) toast(full ? 'There is no room left in the entrances for this player spawn.' : 'Player spawns stay inside the entrances.');
}
function commit() {
  if (before === null) return;
  for (const i of map.items.filter(isDebug).slice(0, -1)) { map.items.splice(map.items.indexOf(i), 1); extra.delete(i.id); if (selected === i.id) selected = null; }      // only one: the newest
  settle(JSON.parse(before));
  const now = JSON.stringify(map.items);
  if (now !== before) { past.push(before); if (past.length > 100) past.shift(); future.length = 0; keepDebug(); if (bare(now) !== bare(before)) setDirty(true); }
  before = null; rebuild(); renderPanel(); buttons(); if (ui.tab === 'map') renderMenu();
}
function edit(fn) { begin(); fn(); commit(); }
function step(from, to) { if (!from.length) return; const was = JSON.stringify(map.items), now = from.pop(); to.push(was); map.items = JSON.parse(now); keepDebug(); const left = picks().map(i => i.id); selected = left[0] ?? null; extra = new Set(left.slice(1)); if (bare(now) !== bare(was)) setDirty(true); rebuild(); renderPanel(); buttons(); if (ui.tab === 'map') renderMenu(); }
function buttons() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; }
function select(id) { if (selected === id && !extra.size) return; selected = id; extra.clear(); mark(); renderPanel(); }

// ---------- 3D view ----------
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const canvas = renderer.domElement; $('view3d').append(canvas); canvas.tabIndex = 0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x17191c);
scene.add(new THREE.HemisphereLight(0xffffff, 0x777066, 2.1)); const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(400, 900, 250); scene.add(sun);
const top = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 40000), persp = new THREE.PerspectiveCamera(55, 1, 5, 60000);
const RIGHT = THREE.MOUSE.PAN, orbit = (cam, turn) => { const c = new OrbitControls(cam, canvas); c.enableRotate = turn; c.zoomToCursor = true; c.mouseButtons = { LEFT: null, MIDDLE: RIGHT, RIGHT: turn ? THREE.MOUSE.ROTATE : RIGHT }; c.addEventListener('change', draw); return c; };
top.position.set(0, 20000, 0); persp.position.set(-900, 1100, 1300);
const oTop = orbit(top, false), oPersp = orbit(persp, true); oPersp.maxPolarAngle = 1.55; oPersp.minDistance = 60; oPersp.maxDistance = 15000;
let cam = top;
// Turning around the selection: OrbitControls turns the camera around its own target; then both are carried around the selection by the same turn. So the picture never jumps.
const facing = new THREE.Quaternion(), aimed = () => { persp.lookAt(oPersp.target); facing.copy(persp.quaternion); };      // aimed(): after placing the camera by hand
function middle() {                           // of the selected things
  const l = picks(), b = new THREE.Box3(); if (!l.length) return null;
  for (const i of l) { const g = groups.get(i.id); if (g) { g.updateMatrixWorld(true); b.expandByObject(g); } }
  return b.isEmpty() ? V(l[0].x, l[0].y, l[0].z) : b.getCenter(new THREE.Vector3());
}
oPersp.addEventListener('change', () => {
  const by = persp.quaternion.clone().multiply(facing.clone().invert()); facing.copy(persp.quaternion);
  const c = ui.around === 'selection' && Math.abs(by.w) < 1 - 1e-12 && middle(); if (!c) return;
  const d = oPersp.target.clone().sub(c).applyQuaternion(by).add(c).sub(oPersp.target); oPersp.target.add(d); persp.position.add(d); persp.updateMatrixWorld();
});
const grid = new THREE.Group(); scene.add(grid);
{ const a = new THREE.GridHelper(12800, 200, 0x2a2e33, 0x2a2e33), b = new THREE.GridHelper(12800, 40, 0x6d5a35, 0x3a4047); b.position.y = .5; grid.add(a, b); }
const content = new THREE.Group(), ghost = new THREE.Group(), outlines = new THREE.Group(), routeLines = new THREE.Group(), areaMarks = new THREE.Group(), sightLine = new THREE.Group(); scene.add(content, ghost, outlines, routeLines, areaMarks, sightLine);
const gizmo = new TransformControls(top, canvas), handle = new THREE.Object3D(); scene.add(handle, gizmo.getHelper()); gizmo.setSize(.8);
// One more handle for resizing in 3D: a white cube off the corner that changes all sizes at once. The control's own one sits in the middle, between all the others, and is hard to hit.
{ const g = gizmo.getHelper().children.find(c => c.gizmo?.scale && c.picker?.scale), at = .42;
  const add = (to, size, material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size).translate(at, at, at), material); m.name = 'XYZ'; m.renderOrder = Infinity; to.add(m); };
  if (g) { add(g.gizmo.scale, .13, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true })); add(g.picker.scale, .22, new THREE.MeshBasicMaterial({ visible: false })); } }

let queued = false;
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (playing) return; renderer.render(scene, cam);
  if (map?.stock && cam === top) {           // walls that are cut open show their inside: filled with one color they read like a floor plan
    const hide = scene.children.filter(o => o !== content && o.visible); hide.forEach(o => { o.visible = false; }); const back = scene.background; scene.background = null; scene.overrideMaterial = cutM; renderer.autoClear = false;
    renderer.render(scene, cam); scene.overrideMaterial = null; renderer.autoClear = true; scene.background = back; hide.forEach(o => { o.visible = true; });
  } }); } }
const cutM = new THREE.MeshBasicMaterial({ color: 0xd9c08a, side: THREE.BackSide });
function resize() {
  const w = $('stage').clientWidth, hh = $('stage').clientHeight; if (!w || !hh || playing) return;
  renderer.setSize(w, hh); persp.aspect = w / hh; persp.updateProjectionMatrix();
  Object.assign(top, { left: -w / 2, right: w / 2, top: hh / 2, bottom: -hh / 2 }); top.updateProjectionMatrix(); draw();
}
new ResizeObserver(resize).observe($('stage'));

let soon = 0; const later = () => { if (!soon) soon = setTimeout(() => { soon = 0; if (map.stock) visibility(); mark(); draw(); }, 60); };      // models arrive one by one
const groups = new Map(), props = new Map();
function rebuild() {
  const boxes = G.solids(map.items);
  for (const g of groups.values()) { content.remove(g); g.traverse(o => { if (o.userData.role) o.geometry.dispose(); }); }
  groups.clear(); routeLines.children.forEach(l => l.geometry.dispose()); routeLines.clear();
  for (const it of map.items) { const g = new THREE.Group(); g.userData.id = it.id; groups.set(it.id, g); content.add(g); }
  for (const b of boxes) groups.get(b.id).add(S.solidMesh(b));
  const seen = new Set();
  for (const it of map.items) {
    const g = groups.get(it.id);
    if (it.type === 'prop') {
      seen.add(it.id); let p = props.get(it.id);
      if (!p || p.userData.model !== it.model) {
        p = new THREE.Group(); p.userData.model = it.model; p.matrixAutoUpdate = false; props.set(it.id, p);
        const own = it.mats && { mats: it.mats }; S.model(it.model).then(m => { if (m) p.add(new THREE.Mesh(m.g, own ? S.matsOf(own, m) : m.mats)); later(); });
      }
      p.matrix.copy(S.matrix(it)); p.matrixWorldNeedsUpdate = true; g.add(p);
    } else if (it.type === 'door' || it.type === 'player' || it.type === 'enemy' || isDebug(it)) {
      const o = it.type === 'door' ? doorObject(it.kind) : S.figure(it.type);
      o.position.copy(V(it.x, it.y, it.z)); o.rotation.y = -it.yaw * Math.PI / 180; g.add(o);
      if (it.type === 'enemy' && route(it).length) {        // its route, drawn on the floor
        const r = G.route(map.items, it, boxes), l = r.stops; if (r.loop) l.push(l[0]);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(l.map(q => V(q.x, q.y, q.z + 12))), routeM); line.computeLineDistances(); line.renderOrder = 5; line.userData = { id: it.id }; routeLines.add(line);
      }
    } else if (it.type === 'entrance') {
      const o = S.entrance(it); o.position.copy(V(it.x, it.y, it.z)); o.rotation.y = -(it.yaw || 0) * Math.PI / 180; g.add(o);
    } else if (it.type === 'flag') {
      const o = S.flag(it.name); o.position.copy(V(it.x, it.y, it.z)); g.add(o);
    } else if (it.type === 'goal') {
      const o = goalObject(it); o.position.copy(V(it.x, it.y, it.z)); o.rotation.y = -it.yaw * Math.PI / 180; g.add(o);
    } else if (it.type === 'point') {
      const m = new THREE.Mesh(pointG, pointM); m.position.copy(V(it.x, it.y, it.z + 6)); g.add(m);
      const next = map.items.slice(map.items.indexOf(it) + 1).find(q => q.type === 'point' && q.of === it.of) || item(it.of)?.loop && item(it.of);
      if (next && Math.hypot(next.x - it.x, next.y - it.y) > 1) { const a = new THREE.Mesh(arrowG, pointM); a.position.copy(m.position); a.rotation.y = -Math.atan2(next.y - it.y, next.x - it.x); a.translateX(34); g.add(a); }
    } else if (it.type === 'light') {
      const m = new THREE.Mesh(bulbG, bulbM); m.position.copy(V(it.x, it.y, it.z)); g.add(m);
    } else if (it.type === 'stairs') {        // outline, steps and an arrow pointing up
      const n = G.stairSteps(it), p = [], [a, b, y] = [it.w / 2, it.d / 2, it.h + 2], add = (x1, z1, x2, z2) => p.push(x1, y, z1, x2, y, z2);
      add(-a, -b, a, -b); add(-a, b, a, b); for (let i = 0; i <= n; i++) add(-a + it.w * i / n, -b, -a + it.w * i / n, b);
      add(-a * .7, 0, a * .7, 0); add(a * .7, 0, a * .7 - 40, -30); add(a * .7, 0, a * .7 - 40, 30);
      const m = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), edgeM);
      m.position.copy(V(it.x, it.y, it.z)); m.rotation.y = -it.yaw * Math.PI / 180; m.userData.role = 'mark'; g.add(m);
    } else if (it.type === 'ceil') {          // while ceilings are hidden: its outline, and a cross in the middle to grab it by
      const [a, b] = [it.w / 2, it.d / 2], s = Math.min(28, a, b), p = [[-a, -b, a, -b], [a, -b, a, b], [a, b, -a, b], [-a, b, -a, -b], [-s, -s, s, s], [-s, s, s, -s], [-s, -s, s, -s], [s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s]].flatMap(([x, y, u, v]) => [x, 0, y, u, 0, v]);
      const m = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), edgeM), pick = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 4, s * 2), hiddenM);
      for (const o of [m, pick]) { o.position.copy(V(it.x, it.y, it.z + it.h)); o.rotation.y = -it.yaw * Math.PI / 180; o.userData.role = 'mark'; o.userData.instead = true; g.add(o); }
    } else if (it.type === 'opening') {
      const m = new THREE.LineSegments(edgeG, edgeM); m.scale.set(it.w, it.h, it.d); m.position.copy(V(it.x, it.y, it.z + it.h / 2)); m.rotation.y = -it.yaw * Math.PI / 180; g.add(m);
      const pick = new THREE.Mesh(cubeG, hiddenM); pick.scale.copy(m.scale); pick.position.copy(m.position); pick.rotation.copy(m.rotation); g.add(pick);
    }
  }
  for (const k of props.keys()) if (!seen.has(k)) props.delete(k);
  visibility(); mark(); flagList();
}
const routeM = new THREE.LineDashedMaterial({ color: 0xff9a7d, dashSize: 24, gapSize: 12, depthTest: false, transparent: true }), pointM = new THREE.MeshBasicMaterial({ color: 0xff9a7d }), pointG = new THREE.CylinderGeometry(20, 20, 10, 20), arrowG = new THREE.ConeGeometry(11, 22, 3).rotateZ(-Math.PI / 2);
const bulbG = new THREE.SphereGeometry(14, 14, 10), bulbM = new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), cubeG = new THREE.BoxGeometry(), edgeG = new THREE.EdgesGeometry(cubeG), edgeM = new THREE.LineBasicMaterial({ color: 0x63c5da }), hiddenM = new THREE.MeshBasicMaterial({ transparent: true, opacity: .08, color: 0x63c5da, depthWrite: false });
const areaM = new THREE.LineBasicMaterial({ color: 0x5aa9ff, depthTest: false, depthWrite: false, transparent: true }), areaF = new THREE.MeshBasicMaterial({ color: 0x5aa9ff, depthTest: false, depthWrite: false, transparent: true, opacity: .12 });
const slideM = new THREE.LineBasicMaterial({ color: 0x63c5da, depthTest: false, transparent: true });
const leaves = new Map();                    // one copy per kind of door, loaded when first needed
async function loadLeaf(kind) { const l = await S.doorLeaf(kind); l.userData = {}; leaves.set(kind, l); }
function doorObject(kind = 'Plywood') {
  const g = new THREE.Group();
  if (leaves.get(kind)) g.add(leaves.get(kind).clone());
  else if (!leaves.has(kind)) { leaves.set(kind, null); loadLeaf(kind).then(() => { ghostKey = ''; rebuild(); followMouse(); }); }
  if (!doorObject.arc) {                     // the swing, drawn on the floor for the top view
    const p = []; for (let i = 0; i <= 16; i++) { const a = -i / 16 * 1.62; p.push(new THREE.Vector3(S.HINGE[0] + Math.cos(a) * 143, 3, S.HINGE[1] + Math.sin(a) * 143)); }
    p.push(new THREE.Vector3(S.HINGE[0], 3, S.HINGE[1]));
    doorObject.arc = new THREE.BufferGeometry().setFromPoints(p);
  }
  const k = G.DOORS[kind];                   // a sliding one: the place in the wall where it goes, with an arrow
  if (k?.slide) {
    const a = -k.w / 2, b = a - k.slide, l = [[a, -12], [b, -12], [b, 12], [a, 12], [a, -12], null, [a - 30, 0], [b + 24, 0], null, [b + 44, -9], [b + 24, 0], [b + 44, 9]], p = [];
    for (let i = 1; i < l.length; i++) if (l[i - 1] && l[i]) p.push(new THREE.Vector3(l[i - 1][0], 3, l[i - 1][1]), new THREE.Vector3(l[i][0], 3, l[i][1]));
    const o = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), slideM); o.renderOrder = 5; o.userData.role = 'mark'; g.add(o); return g;
  }
  g.add(new THREE.Line(doorObject.arc, edgeM)); return g;
}
const goalShapes = new Map();                // one copy per kind of objective, loaded when first needed
function goalObject(it) {
  const g = new THREE.Group(), s = goalShapes.get(it.kind);
  if (s) { const c = s.clone(); if (it.kind === 'Extract') c.scale.set(it.r || 200, 60, it.r || 200); g.add(c); }
  else if (!goalShapes.has(it.kind)) { goalShapes.set(it.kind, null); S.goal(it).then(o => { o.userData = {}; goalShapes.set(it.kind, o); ghostKey = ''; rebuild(); followMouse(); }); }
  return g;
}
const plainBack = new THREE.Color(0x17191c);
function background() { scene.background = ui.view !== '2d' && G.SKIES[map?.sky] ? S.sky(map.sky, draw) : plainBack; grid.visible = scene.background === plainBack; draw(); }
function setSky(k) { if (k) map.sky = k; else delete map.sky; setDirty(true); background(); renderMenu(); }
function ceilings() {                        // drawn ones also show while they are selected
  for (const it of map.items) if (it.type === 'ceil') { const on = ui.view !== '2d' && (ui.ceil || isPicked(it.id)); for (const c of groups.get(it.id)?.children || []) c.visible = c.userData.instead ? !on : on; }
}
function visibility() {                      // the top view shows one storey, without ceilings
  const flat = ui.view === '2d', lo = base() - 200, hi = map.stock ? cutAt() : base() + G.STOREY - 40;
  // The game's maps have no separate ceilings: the top view is cut open at breast height, and so is the 3D view without the upper storeys.
  top.near = map.stock ? top.position.y - cutAt() : -1; top.far = map.stock ? top.position.y - lo + 100 : 40000; top.updateProjectionMatrix();
  renderer.clippingPlanes = map.stock && !flat && !ui.upper ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), cutAt() + 60)] : [];
  const shown = z => z < hi && z > lo || !flat && (ui.upper || z <= lo);
  for (const it of map.items) {
    const g = groups.get(it.id); g.visible = map.stock && it.type === 'prop' ? (([a, b]) => a < hi + (flat ? 0 : 60) && (b > lo + 150 || !flat) || !flat && ui.upper)(tall(it)) : shown(it.z);
    if (it.type === 'wall' && !ui.walls) g.visible = false;
    for (const c of g.children) {
      if (c.userData.role === 'ceil' && it.type === 'room') c.visible = !flat && ui.ceil;
      if (c.userData.role === 'wall') c.visible = ui.walls && (!flat || c.position.y - c.geometry.boundingBox.max.y < base() + 150);    // no lintels from above, so doorways show
    }
  }
  ceilings(); background();
  for (const l of routeLines.children) { const e = item(l.userData.id); l.visible = !flat ? groups.get(e.id).visible : [e, ...route(e)].some(q => shown(q.z)); }
  grid.position.y = base() - (flat ? G.T + 1 : .5); draw();
}
const box8 = new THREE.Box3(), talls = new WeakMap();
function tall(it) {                            // from what height to what height an object reaches
  const k = [it.x, it.y, it.z, it.yaw, it.pitch, it.roll, it.sx, it.sy, it.sz].join(), was = talls.get(it); if (was?.k === k) return was;
  const m = lib.models.get(it.model); if (!m) return [it.z, it.z]; const [w, d, hh] = S.dims(m); box8.set(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, hh, d / 2)).applyMatrix4(S.matrix(it));
  const r = Object.assign([box8.min.y, box8.max.y], { k, box: box8.clone() }); talls.set(it, r); return r;
}
// The floor that models make under a spot: its height, null if there is none, undefined while the models are still loading.
const solidsOf = new Map(), downRay = new THREE.Raycaster();
function groundOf(q) {
  if (!map.stock && !map.items.some(i => i.type === 'prop')) return null; let wait = false, best = null; const p = V(q.x, q.y, q.z + 50);
  for (const it of map.items) {
    if (it.type !== 'prop' || it.thru) continue; const { box } = tall(it); if (!box || p.x < box.min.x || p.x > box.max.x || p.z < box.min.z || p.z > box.max.z || box.min.y > p.y || box.max.y < q.z - 40) continue;
    if (!solidsOf.has(it.model)) { solidsOf.set(it.model, undefined); S.model(it.model).then(m => { let o = null; if (m?.solid) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.solid.pos, 3)); g.setIndex(new THREE.BufferAttribute(m.solid.idx, 1)); o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.matrixAutoUpdate = false; } solidsOf.set(it.model, o); }); }
    const o = solidsOf.get(it.model); if (o === undefined) { wait = true; continue; } if (!o) continue;
    o.matrixWorld.copy(S.matrix(it)); downRay.set(p, new THREE.Vector3(0, -1, 0)); downRay.far = 90; const hit = downRay.intersectObject(o, false)[0]; if (hit) best = Math.max(best ?? -1e9, hit.point.y);
  }
  return best ?? (wait ? undefined : null);
}
function mark() {
  const it = sel(); outlines.children.forEach(o => { o.geometry.dispose(); o.material.dispose(); }); outlines.clear();
  areaMarks.clear(); ceilings();
  for (const e of tool?.all ? tool.all.map(item) : picks()) {             // where the selected enemies may go, seen through everything
    const a = e?.type === 'enemy' && G.areaOf(e); if (!a) continue;
    for (const [G3, m, n] of [[cubeG, areaF, 7], [edgeG, areaM, 8]]) { const o = G3 === cubeG ? new THREE.Mesh(G3, m) : new THREE.LineSegments(G3, m); o.scale.set(a.w, 2, a.d); o.position.copy(V(a.x, a.y, (ui.view === '2d' ? base() : e.z) + 6)); o.renderOrder = n; areaMarks.add(o); }
  }
  if (it) for (const i of together()) {
    const g = groups.get(i.id); if (!g || !g.visible) continue; g.updateMatrixWorld(true);
    const o = new THREE.Box3Helper(new THREE.Box3().setFromObject(g).expandByScalar(3), isPicked(i.id) ? 0xe0a13a : 0x7d8ea0); o.updateMatrixWorld(true); outlines.add(o);
  }
  if (it && !ui.tool && !dragging) {
    handle.position.copy(V(it.x, it.y, it.z + lift(it))); handle.scale.set(1, 1, 1);
    const m = new THREE.Matrix4(); S.matrix(it, [1, 1, 1]).decompose(new THREE.Vector3(), handle.quaternion, new THREE.Vector3()); m.identity();
    let mode = ui.gizmo; const several = extra.size > 0, round = !several || asOne() ? it : picks().find(tilts) || picks().find(i => 'yaw' in i);
    if (mode === 'scale' && !picks().some(resizable) || mode === 'rotate' && !(several && asOne()) && !(round && 'yaw' in round)) mode = 'move';
    if (mode === 'rotate' && several) { if (asOne()) { const c = center(); handle.position.copy(V(c.x, c.y, c.z)); handle.quaternion.identity(); } else { handle.position.copy(V(round.x, round.y, round.z + lift(round))); handle.quaternion.copy(own(round)); } }
    gizmo.setMode({ move: 'translate', rotate: 'rotate', scale: 'scale' }[mode]); gizmo.setSpace(mode === 'move' ? 'world' : 'local');
    const free = picks().some(tilts), flat = ui.view === '2d';
    gizmo.showX = gizmo.showZ = mode !== 'rotate' || free && !flat; gizmo.showY = mode === 'rotate' || !flat; gizmo.attach(handle);
  } else if (!dragging) gizmo.detach();
  draw();
}
const resizable = it => ['room', 'wall', 'floor', 'ceil', 'block', 'stairs', 'opening', 'prop', 'entrance'].includes(it.type), thin = it => ['floor', 'ceil', 'entrance'].includes(it.type);      // thin: always as thick as a floor
const snapV = v => Math.round(v / ui.snap) * ui.snap, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const shift = (list, dx, dy, dz = 0) => { dx = snapV(dx); dy = snapV(dy); dz = Math.round(dz / 8) * 8; for (const i of list) { i.x = tidy(i.x + dx); i.y = tidy(i.y + dy); i.z += dz; } };
let dragging = null;                          // {kind, ...} while the mouse changes something
gizmo.addEventListener('dragging-changed', e => {
  const it = sel(); if (!it) return;
  if (e.value) { begin(); dragging = { kind: 'gizmo', start: { ...it }, list: together().map(i => ({ ...i })), c: gizmo.mode === 'rotate' ? center(gizmo.axis !== 'Y') : pivot(), from: handle.quaternion.clone() }; oTop.enabled = oPersp.enabled = false; }
  else { dragging = null; oTop.enabled = ui.view === '2d'; oPersp.enabled = ui.view === '3d'; commit(); }
});
// The sizes of a thing in units, and how to change one of them (0 width, 1 depth, 2 height). A floor or ceiling has no height of its own.
const real = it => { const m = it.type === 'prop' && lib.models.get(it.model); return m ? S.dims(m) : null; }, SIDES = [['w', 'sx'], ['d', 'sy'], ['h', 'sz']];
const sizeOf = (it, k) => { if (!resizable(it) || k === 2 && thin(it)) return null; if (it.type !== 'prop') return it[SIDES[k][0]]; const d = real(it); return d && d[k] >= 1 ? d[k] * (it[SIDES[k][1]] ?? 1) : null; };
function setSize(it, k, v) { if (sizeOf(it, k) === null) return; if (it.type === 'prop') it[SIDES[k][1]] = Math.round(clamp(v / real(it)[k], .1, 10) * 1e4) / 1e4; else it[SIDES[k][0]] = Math.max(8, tidy(v)); }
// `it` is `s` with its sizes multiplied by k. What is not pulled stays exactly as it was.
function scaled(it, s, k, fine) {
  if (it.type === 'prop') { const r = v => clamp(Math.round(v * fine) / fine, .1, 10); SIDES.forEach(([, n], i) => { if (Math.abs(k[i] - 1) > 1e-6) it[n] = r((s[n] ?? 1) * k[i]); }); }
  else if (resizable(it)) SIDES.forEach(([n], i) => { if (Math.abs(k[i] - 1) > 1e-6 && !(i === 2 && thin(it))) it[n] = Math.max(8, Math.round(s[n] * k[i] / 8) * 8); });
}
// Several things at once: each around its own middle, or (Spread) the group as a whole, with the distances between them.
function scaleGroup(list, c, k, fine) {
  k = k.map(v => Math.max(.05, v)); const low = Math.min(...list.map(i => i.z)), yaw = item(selected)?.yaw || 0;
  for (const s of list) {
    const it = Object.assign(item(s.id), s); if (!ui.spread) { if (isPicked(it.id)) scaled(it, s, k, fine); continue; }
    const cross = Math.round(((s.yaw || 0) - yaw) / 90) & 1; if (isPicked(it.id)) scaled(it, s, cross ? [k[1], k[0], k[2]] : k, fine);       // one that stands across is pulled by its other side
    const [x, y] = G.rot(s.x - c.x, s.y - c.y, -yaw), [u, v] = G.rot(x * k[0], y * k[1], yaw); it.x = tidy(c.x + u); it.y = tidy(c.y + v); it.z = tidy(low + (s.z - low) * k[2]); if (it.type === 'ceil') it.h = Math.max(8, Math.round(s.h * k[2] / 8) * 8);
  }
}
// With Ctrl only the side that was grabbed moves: it follows the mouse and stops at the grid, the opposite side stays where it is.
function oneSide(it, s) {
  const prop = it.type === 'prop', info = prop && lib.models.get(it.model); if (prop && !info) return;
  const real = prop ? S.dims(info) : null, size = prop ? [s.sx ?? 1, s.sy ?? 1, s.sz ?? 1].map((k, i) => k * real[i]) : [s.w, s.d, s.h], back = handle.quaternion.clone().invert(), own = new THREE.Quaternion().setFromRotationMatrix(S.matrix(s, [1, 1, 1]));      // own: of several, each moves the same side of itself
  const from = gizmo.pointStart.clone().applyQuaternion(back), to = gizmo.pointEnd.clone().applyQuaternion(back), at = V(s.x, s.y, s.z); Object.assign(it, s);
  for (const [name, k] of [['x', 0], ['z', 1], ['y', 2]]) {                 // the handle's axes, and which size they stand for
    if (!gizmo.axis?.includes(name.toUpperCase()) || k === 2 && thin(it) || real && real[k] < 1) continue;
    const side = from[name] < 0 ? -1 : 1, dir = new THREE.Vector3(+(name === 'x'), +(name === 'y'), +(name === 'z')).applyQuaternion(own), up = k === 2;
    const main = ['x', 'y', 'z'].find(a => Math.abs(dir[a]) > .999), grid = up ? 8 : ui.snap, reach = up ? (side > 0 ? size[k] : 0) : size[k] / 2;       // from the origin to that side
    let grow = (to[name] - from[name]) * side;
    if (main) { const way = Math.sign(dir[main]) * side, edge = V(s.x, s.y, s.z)[main] + way * reach; grow = (Math.round((edge + way * grow) / grid) * grid - edge) * way; }       // the side itself lands on the grid
    else grow = Math.round(grow / 8) * 8;
    let now = size[k] + grow; if (real) now = clamp(now, real[k] * .1, real[k] * 10); else now = Math.max(8, now); now = tidy(now); grow = now - size[k];
    if (real) it[['sx', 'sy', 'sz'][k]] = Math.round(now / real[k] * 1e4) / 1e4; else it[['w', 'd', 'h'][k]] = now;
    at.addScaledVector(dir, up ? (side < 0 ? -grow : 0) : side * grow / 2);
  }
  it.x = tidy(at.x); it.y = tidy(at.z); it.z = tidy(at.y);
}
let ctrl = false; for (const t of ['pointerdown', 'pointermove', 'keydown', 'keyup']) addEventListener(t, e => {       // pressing or letting go in the middle of a drag counts at once
  const was = ctrl; ctrl = e.ctrlKey || e.metaKey; if (was !== ctrl && dragging?.kind === 'gizmo' && gizmo.mode === 'scale' && e.type.startsWith('key')) gizmo.dispatchEvent({ type: 'objectChange' }); }, true);
gizmo.addEventListener('objectChange', () => {
  const it = sel(), s = dragging?.start; if (!it || !s) return;
  if (dragging.list.length > 1 && gizmo.mode !== 'scale') {        // a group moves and turns as one piece
    const was = dragging.list.map(i => { const it = item(i.id); for (const k of ['pitch', 'roll']) if (!(k in i)) delete it[k]; return Object.assign(it, i); });
    if (gizmo.mode === 'translate') shift(was, handle.position.x - s.x, handle.position.z - s.y, ui.view === '2d' ? 0 : handle.position.y - s.z - lift(s));
    else {
      const d = dragging.from.clone().invert().multiply(handle.quaternion), step = (ui.snap > 1 ? 15 : 1) * Math.PI / 180; if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const axis = new THREE.Vector3(d.x, d.y, d.z), a = Math.round(2 * Math.atan2(axis.length(), d.w) / step) * step; rotateAll(a ? d.setFromAxisAngle(axis.normalize(), a) : d.identity(), dragging.c, dragging.from);
    }
  } else if (gizmo.mode === 'translate') {
    it.x = snapV(handle.position.x); it.y = snapV(handle.position.z); const up = Math.round(handle.position.y / 8) * 8; if (ui.view !== '2d') { if (it.type === 'ceil') it.h = Math.max(8, up - s.z); else it.z = up; } else it.z = s.z;
    if (it.type === 'door') { Object.assign(it, wallSpot(it.x, it.y, it.z, it.id) || {}); roomy(it); }
  } else if (gizmo.mode === 'rotate') {
    const a = S.angles(handle.quaternion), q = v => ui.snap > 1 ? Math.round(v / 15) * 15 % 360 : v;
    it.yaw = q(a.yaw); if (it.type === 'prop' || it.type === 'block') { it.pitch = q(a.pitch); it.roll = q(a.roll); }
  } else if (ctrl && gizmo.axis !== 'XYZ') { for (const i of dragging.list) if (isPicked(i.id) && resizable(i)) oneSide(item(i.id), i); }
  else if (extra.size) scaleGroup(dragging.list, dragging.c, [handle.scale.x, handle.scale.z, handle.scale.y], gizmo.axis === 'XYZ' ? 100 : 20);
  else {
    Object.assign(it, { x: s.x, y: s.y, z: s.z }); scaled(it, s, [handle.scale.x, handle.scale.z, handle.scale.y], gizmo.axis === 'XYZ' ? 100 : 20);
  }
  rebuild(); renderPanel();
});

// ---------- mouse ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
function aim(e) { const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mouse, cam); ray.near = map.stock && cam === top ? top.near : 0; }
function ground(z) { const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -z), new THREE.Vector3()); return p && { x: p.x, y: p.z }; }
function pick() {
  content.updateMatrixWorld(); const hits = ray.intersectObjects(content.children, true);
  for (const hit of hits) { let o = hit.object, ok = true; for (let p = o; p; p = p.parent) { if (!p.visible) ok = false; if (p.userData.id) o = p; } if (!ok || !o.userData.id || renderer.clippingPlanes.length && hit.point.y > cutAt() + 60) continue;
    let id = o.userData.id;
    if (['room', 'floor'].includes(item(id)?.type)) {       // a click in the gap of a hollow object still means that object
      let best = Infinity; const b = new THREE.Box3(), p = hit.point;
      for (const it of map.items) if (it.type === 'prop' && groups.get(it.id)?.visible && it.z < p.y + 60 && it.z > p.y - 20) {
        b.setFromObject(groups.get(it.id)); const area = (b.max.x - b.min.x) * (b.max.z - b.min.z);
        if (p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && area < best && area < 200000) { best = area; id = it.id; }
      }
      for (const it of map.items) if ((it.type === 'door' || it.type === 'opening') && groups.get(it.id)?.visible && Math.abs(it.z - p.y) < 20) {   // and one in a doorway means the door
        const [x, y] = G.rot(p.x - it.x, p.z - it.y, -(it.yaw || 0));
        if (Math.abs(x) < (it.w || G.DOOR.w) / 2 && Math.abs(y) < Math.min((it.d || 48) / 2, 24)) id = it.id;
      }
    }
    return { id, point: hit.point };
  }
}
// Lets a sliding door go into the side where there is wall enough for it.
function roomy(it) {
  if (!G.slides(it)) return it;
  const boxes = G.solids(map.items.includes(it) ? map.items : [...map.items, it]), other = { ...it, yaw: (it.yaw + 180) % 360 };
  if (!G.slideRoom(boxes, it) && G.slideRoom(boxes, other)) it.yaw = other.yaw; return it;
}
function wallSpot(x, y, z, skip) { const s = G.snapToWall(map.items, x, y, z, 90, skip); return s && { x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, yaw: s.yaw }; }
function restZ(p, it) {                      // things land on what is under the cursor; in the top view spawns and pieces on the storey
  const small = it.type === 'goal' && !G.GOALS[it.kind].floor;      // bombs, papers and so on also go on tables
  if (it.type !== 'prop' && !small) return p.z;
  const m = lib.models.get(it.model);
  if (m && (m.group === 'Lights' || /ceil|clg|sprinkler/i.test(m.id)) && S.dims(m)[2] < 130) return p.z + G.HEIGHT - Math.round(S.dims(m)[2]);
  if (ui.view !== '2d') return p.z; const hit = pick(); return hit && hit.point.y >= base() - 1 && hit.point.y < base() + 200 ? Math.round(hit.point.y) : base();
}
const solidSize = it => { const m = lib.models.get(it.model); if (m && map.stock && Math.max(...S.dims(m).slice(0, 2)) > 200) return null; return m && m.solid !== 'none' ? S.dims(m).map((v, k) => v * it['s' + 'xyz'[k]]) : null; };
let placeYaw = 0, tool = null;               // tool: {make, draw}
function setTool(t) {
  if (!t && tool?.of && item(tool.of)) selected = tool.of;      // done with a route: back to its enemy
  tool = t; ui.tool = t?.key || null; placeYaw = 0; showGhost(null); if (t) { selected = null; extra.clear(); renderPanel(); }
  document.querySelectorAll('[data-key]').forEach(b => b.classList.toggle('on', b.dataset.key === ui.tool)); mark(); hint(); renderPanel();
}
function hint(t) {
  $('hint').textContent = t || (tool ? tool.group ? `Click to place the copy (${tool.group.length} things). R turns it. Shift-click places more than one. Esc to stop.` : tool.draw ? `${tool.help || KINDS[tool.key].help} on the grid. Esc to stop.` : `Click to place. R turns it, Shift+R by 15°. ${tool.key === 'paste' ? 'Shift-click places more than one. ' : ''}Esc to stop.`
    : ui.view === '2d' ? 'Click selects, drag moves. Drag a rectangle or Shift-click for several. Right mouse pans, wheel zooms.' : 'Click to select, drag to move. Right mouse turns the view, middle pans, wheel zooms.');
}
// The first solid surface under the mouse (or along another ray): the thing, the point, which way it faces, and what part of a room it is.
const SOLID = ['room', 'wall', 'floor', 'ceil', 'block', 'stairs', 'prop'];
function surface(leave, by = ray, all = false) {                 // all: also doors, objectives and what one can walk through
  if (by === ray) content.updateMatrixWorld();
  for (const hit of by.intersectObjects(content.children, true)) {
    let o = hit.object, ok = !!hit.face && o.userData.role !== 'mark'; for (let p = o; p; p = p.parent) { if (!p.visible) ok = false; if (p.userData.id) o = p; }
    const it = ok && item(o.userData.id); if (!it || !(SOLID.includes(it.type) || all && ['door', 'goal'].includes(it.type)) || !all && (it.thru || it.type === 'prop' && lib.models.get(it.model)?.solid === 'none') || leave(it) || renderer.clippingPlanes.length && hit.point.y > cutAt() + 60) continue;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.dot(by.ray.direction) > 0) n.negate();
    return { it, p: hit.point, n, role: hit.object.userData.role };
  }
}
// Where a new thing goes, after aim(). In 3D that is what the mouse points at: on top of it, or on the floor in front of it. The top view keeps to the chosen storey
// and the objects that work as a floor. People and stairs don't go on furniture. -> {x, y, z, hit}
const NOT_ON_THINGS = ['entrance', 'player', 'debug', 'enemy', 'point', 'stairs', 'room', 'ceil', 'wall', 'opening', 'door'], downward = new THREE.Raycaster();
function spot(type) {
  if (type === 'ceil' && ui.view !== '2d') {     // pointing at a wall means its upper edge
    const w = surface(i => i.type === 'prop' || i.type === 'ceil'); if (w?.role === 'wall') { const { z, h } = w.it, top = w.n.y > .6, g = top ? { x: w.p.x, y: w.p.z } : ground(z + h) || { x: w.p.x, y: w.p.z }; return { ...g, z, h, hit: w }; }
  }
  const flat = ui.view === '2d', leave = i => i.type === 'prop' && !i.as && (flat || NOT_ON_THINGS.includes(type)), hit = surface(leave), g = ground(base());
  const level = z => { const l = G.levelBase(map, G.levelOf(map, z)); return Math.abs(z - l) < 8 ? l : Math.round(z); };       // thin layers on a floor don't lift a new room
  if (flat) return g && { ...g, z: hit?.it.as && hit.n.y > .6 && hit.p.y > base() - 60 && hit.p.y < base() + G.STOREY - 40 ? Math.round(hit.p.y) : base() };
  if (!hit) return g && { ...g, z: base() };
  if (hit.n.y > .6) return { x: hit.p.x, y: hit.p.z, z: level(hit.p.y), hit };
  const q = hit.p.clone().addScaledVector(hit.n, 10); downward.set(q, new THREE.Vector3(0, -1, 0)); const under = surface(leave, downward);
  return { x: q.x, y: q.z, z: under && under.n.y > .6 ? level(under.p.y) : base(), hit };
}
// A door or an opening in the wall that the mouse points at. An opening follows the mouse up the wall; near the floor it becomes a doorway.
function inWall(it, at) {
  const { it: w, p, role } = at.hit || {}; if (ui.view === '2d' || role !== 'wall') return false;
  const s = wallSpot(p.x, p.z, w.z); if (!s) return false; Object.assign(it, s, { z: w.z });
  if (it.type === 'opening') { const step = Math.min(ui.snap, 16), z = clamp(Math.round((p.y - w.z - it.h / 2) / step) * step, 0, Math.max(0, w.h - it.h)); it.z = w.z + (z < 40 ? 0 : z); }
  return true;
}
function candidate(e) {
  if (!tool) return null; aim(e); const it = { ...tool.make(), z: 0 }, p = spot(it.type); if (!p) return null; it.x = snapV(p.x); it.y = snapV(p.y);
  if (it.type === 'prop' || it.type === 'goal' && !G.GOALS[it.kind].floor) { const s = Math.min(ui.snap, 16); it.x = Math.round(p.x / s) * s; it.y = Math.round(p.y / s) * s; }
  if (it.type === 'prop' && p.hit && Math.abs(p.hit.n.y) < .4 && lib.models.has(it.model)) {       // flat things hang where the mouse points at a wall
    const d = S.dims(lib.models.get(it.model)), thin = Math.min(d[0], d[1]); if (thin < 30 && d[2] < 200) { it.x = tidy(p.hit.p.x + p.hit.n.x * (thin / 2 + 1)); it.y = tidy(p.hit.p.z + p.hit.n.z * (thin / 2 + 1)); p.hang = Math.round(p.hit.p.y); }
  }
  it.z = (p.hang ?? restZ(p, it)) + (it.dz || 0); delete it.dz; if ('yaw' in it) it.yaw = (it.yaw + placeYaw) % 360;
  if ((it.type === 'door' || it.type === 'opening') && inWall(it, p)) roomy(it);
  else if (it.type === 'door' || it.type === 'opening') { const w = wallSpot(p.x, p.y, it.z); if (w) roomy(Object.assign(it, w)); else if (it.type === 'door' && !map.stock) return null; }
  if (it.type === 'player' && G.entrances(map.items).length && !G.entranceOf(map.items, it)) { tool.off = true; hint('Player spawns go inside an entrance: point at a green rectangle.'); return null; }
  if (tool.off) { tool.off = false; hint(); }
  return it;
}
function groupAt(e) {                         // where the copied group would land
  aim(e); const p = spot('block'); if (!p) return null; const at = { x: snapV(p.x), y: snapV(p.y) }, l = tool.group.map(i => ({ ...i }));
  turn(l, placeYaw, { x: 0, y: 0 }); for (const i of l) { i.x = tidy(i.x + at.x); i.y = tidy(i.y + at.y); i.z += p.z; } return l;
}
// Copies that would put a second door or opening on top of an existing one are left out, for example in a shared wall.
const fresh = l => l.filter(i => !(i.type === 'door' || i.type === 'opening') || !map.items.some(o => o.type === i.type && Math.abs(o.z - i.z) < 40 && Math.hypot(o.x - i.x, o.y - i.y) < 40));
function addCopies(l) {                       // `was` is the number of the original: route points follow the copy of their enemy
  const ids = new Map(), n = fresh(l).map(({ was, on, ...i }) => { const c = { ...i, id: nextId++ }; ids.set(was, c.id); return c; });
  for (const c of n) if (c.type === 'point') c.of = ids.get(c.of);
  map.items.push(...n); return n;
}
function shape(a, b, z) {                    // the piece drawn between two points
  const it = tool.make(); it.z = z;
  if (tool.draw === 'line') {
    const dx = b.x - a.x, dy = b.y - a.y; it.w = Math.hypot(dx, dy); it.yaw = (Math.round(Math.atan2(dy, dx) * 180 / Math.PI * 10) / 10 + 360) % 360; if (it.w < 16) return null;
  } else { it.w = Math.abs(b.x - a.x); it.d = Math.abs(b.y - a.y); if (it.w < 32 || it.d < 32) return null; }
  it.x = (a.x + b.x) / 2; it.y = (a.y + b.y) / 2; if (it.type === 'ceil') it.h = dragging?.h || wallTop(it) || it.h; return it;
}
// How high a ceiling hangs: on the tallest wall in or around its rectangle, or on top of a room that has none.
function wallTop(it) {
  const near = i => Math.abs(i.z - it.z) < 60 && Math.abs(i.x - it.x) < it.w / 2 + 40 && Math.abs(i.y - it.y) < it.d / 2 + 40;
  return Math.max(0, ...map.items.filter(i => i.type === 'wall' && i.h > 180 && near(i) || i.type === 'room' && !i.hasCeil && Math.abs(i.z - it.z) < 60 && Math.abs(i.x - it.x) < i.w / 2 && Math.abs(i.y - it.y) < i.d / 2).map(i => i.z + i.h - it.z));
}
let ghostKey = '';
function showGhost(it) {
  const k = JSON.stringify(it); if (k === ghostKey) return; ghostKey = k; ghost.clear(); draw(); if (!it) return;
  for (const i of Array.isArray(it) ? it : [it]) ghostOf(i, k);
}
function ghostOf(it, k) {
  if (it.type === 'prop') { S.model(it.model).then(m => { if (!m || ghostKey !== k) return; const o = new THREE.Mesh(m.g, m.mats); o.matrixAutoUpdate = false; o.matrix.copy(S.matrix(it)); ghost.add(o); draw(); }); return; }
  if (['player', 'debug', 'enemy', 'door', 'goal', 'flag'].includes(it.type)) { const o = it.type === 'flag' ? S.flag() : it.type === 'goal' ? goalObject(it) : it.type === 'door' ? doorObject(it.kind) : S.figure(it.type); o.position.copy(V(it.x, it.y, it.z)); o.rotation.y = -(it.yaw || 0) * Math.PI / 180; ghost.add(o); return; }
  const box = (c, h, yaw, fill = true) => { for (const [G3, m, n] of fill ? [[cubeG, ghostF, 10], [edgeG, ghostM, 11]] : [[edgeG, ghostM, 11]]) {
    const o = G3 === cubeG ? new THREE.Mesh(G3, m) : new THREE.LineSegments(G3, m); o.scale.set(h[0] * 2, h[2] * 2, h[1] * 2); o.position.copy(V(...c)); if (yaw?.c) o.quaternion.copy(S.turned(yaw)); else o.rotation.y = -(yaw || 0) * Math.PI / 180; o.renderOrder = n; ghost.add(o); } };
  if (it.type === 'block') { const [b] = G.solids([it]); return box(b.c, b.h, b); }
  const hh = thin(it) ? 16 : it.h || 28, up = it.type === 'ceil' ? it.h + 8 : it.type === 'floor' ? -8 : it.type === 'light' ? 0 : hh / 2;
  if (it.type !== 'stairs') return box([it.x, it.y, it.z + up], [(it.w || 28) / 2, (it.d || 28) / 2, hh / 2], it.yaw, it.type !== 'room');
  for (const b of G.solids([it])) box(b.c, b.h, b.yaw);                   // step by step, with an arrow that points up
  const a = it.w * .35, p = [[-a, 0], [a, 0], [a, 0], [a - 40, -30], [a, 0], [a - 40, 30]].flatMap(([x, y]) => { const [i, j] = G.rot(x, y, it.yaw || 0); return V(it.x + i, it.y + j, it.z + it.h + 2).toArray(); });
  const arrow = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), ghostM); arrow.renderOrder = 12; ghost.add(arrow);
}
// Drawn last and over everything: without `transparent` the floors and walls would be painted on top of the preview.
const ghostM = new THREE.LineBasicMaterial({ color: 0xffc46b, depthTest: false, depthWrite: false, transparent: true }), ghostF = new THREE.MeshBasicMaterial({ color: 0xffc46b, depthTest: false, depthWrite: false, transparent: true, opacity: .16 });

canvas.addEventListener('pointerdown', e => {
  canvas.focus(); if (e.button !== 0 || gizmo.axis && gizmo.object) return;
  aim(e);
  if (tool) {
    if (tool.group) {
      const l = groupAt(e); let n = []; if (l) edit(() => { const src = fresh(l), some = src.some(i => i.on); n = addCopies(src).filter((c, k) => !some || src[k].on).map(c => c.id); });
      if (n.length && !e.shiftKey) { setTool(null); choose(n); }
    }
    else if (tool.draw) { const p = spot(tool.key); if (p) dragging = { kind: 'draw', z: p.z, h: p.h, a: { x: snapV(p.x), y: snapV(p.y) } }; }
    else { const it = candidate(e); if (it) { edit(() => { it.id = nextId++; map.items.push(it); }); selected = null; mark(); if (isDebug(it) || tool.key === 'paste' && !e.shiftKey) { setTool(null); select(it.id); } } else if (tool.key === 'door') hint('A door needs a wall: point at one.'); }
    canvas.setPointerCapture(e.pointerId); return;
  }
  const id = pick()?.id ?? null, add = e.shiftKey || e.ctrlKey || e.metaKey, flat = ui.view === '2d', big = !id || BIG.includes(item(id).type), had = isPicked(id);
  canvas.setPointerCapture(e.pointerId);
  if (big && flat && (add || !had)) {          // a click selects, dragging from here draws a rectangle that selects what is inside
    if (!add) select(id);
    dragging = { kind: 'band', a: ground(base()), add, id, x: e.clientX, y: e.clientY, moved: false }; return;
  }
  if (add) { if (id) toggle(id); return; }
  if (!had) select(id);
  const it = item(id); if (!it || big && !had) return;       // big pieces move only once selected
  const p = ground(it.z + lift(it)); if (!p) return;
  begin(); dragging = { kind: 'move', id, p, list: together().map(i => ({ ...i })), dx: it.x - p.x, dy: it.y - p.y, x: e.clientX, y: e.clientY, moved: false };
});
canvas.addEventListener('pointermove', e => {
  if (dragging?.kind === 'gizmo') return;
  if (dragging?.kind === 'draw') {
    aim(e); const p = ground(dragging.z + (dragging.h || 0)); if (!p) return; const b = { x: snapV(p.x), y: snapV(p.y) };
    if (tool.draw === 'line' && !e.shiftKey) Math.abs(b.x - dragging.a.x) > Math.abs(b.y - dragging.a.y) ? b.y = dragging.a.y : b.x = dragging.a.x;
    dragging.it = shape(dragging.a, b, dragging.z); showGhost(dragging.it); if (dragging.it) hint(tool.draw === 'line' ? `${Math.round(dragging.it.w)} long. Hold Shift for a slanted wall.` : `${dragging.it.w} × ${dragging.it.d}`); return;
  }
  if (dragging?.kind === 'band') {
    if (!dragging.moved && Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) < 5) return;
    dragging.moved = true; aim(e); dragging.b = ground(base()); const o = $('stage').getBoundingClientRect(), b = $('band'); b.hidden = false;
    Object.assign(b.style, { left: Math.min(e.clientX, dragging.x) - o.left + 'px', top: Math.min(e.clientY, dragging.y) - o.top + 'px', width: Math.abs(e.clientX - dragging.x) + 'px', height: Math.abs(e.clientY - dragging.y) + 'px' }); return;
  }
  if (dragging?.kind === 'move') {
    if (!dragging.moved && Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) < 4) return;
    dragging.moved = true; aim(e); const it = item(dragging.id), p = ground(it.z + lift(it)); if (!p) return;
    if (dragging.list.length > 1) { shift(dragging.list.map(i => Object.assign(item(i.id), i)), p.x - dragging.p.x, p.y - dragging.p.y); rebuild(); renderPanel(); return; }
    const s = it.type === 'prop' ? Math.min(ui.snap, 16) : ui.snap, x = Math.round((p.x + dragging.dx) / s) * s, y = Math.round((p.y + dragging.dy) / s) * s;
    const w = (it.type === 'door' || it.type === 'opening') && wallSpot(p.x, p.y, it.z);
    if (it.type === 'door' && !w && !map.stock) return;
    roomy(Object.assign(it, w || { x, y })); rebuild(); renderPanel(); return;
  }
  lastMove = e; followMouse();
});
let lastMove = null;
function followMouse() { if (!lastMove || !tool) return; if (tool.group) showGhost(groupAt(lastMove)); else if (!tool.draw) showGhost(candidate(lastMove)); }
canvas.addEventListener('pointerup', () => {
  if (!dragging || dragging.kind === 'gizmo') return;
  const d = dragging; dragging = null;
  if (d.kind === 'band') {
    $('band').hidden = true;
    if (d.moved && d.a && d.b) choose([...(d.add ? picks().map(i => i.id) : []), ...inside(d.a, d.b)]); else if (d.add && d.id) toggle(d.id);
    return;
  }
  if (d.kind === 'move' && !d.moved && extra.size) select(d.id);       // a plain click on one of several selects just that one
  if (d.kind === 'draw' && tool?.done) { showGhost(null); if (d.it) { const all = tool.all; edit(() => tool.done(d.it)); setTool(null); choose(all); } }
  else if (d.kind === 'draw') { showGhost(null); if (d.it) edit(() => { d.it.id = nextId++; map.items.push(d.it); }); if (d.it?.type === 'entrance' && !freeTag()) { setTool(null); select(d.it.id); } hint(); } else commit();
  mark();
});
function inside(a, b) {                       // visible things in a rectangle; rooms and floors only when completely inside
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)], [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)], hit = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  return map.items.filter(i => groups.get(i.id)?.visible && (!BIG.includes(i.type) ? hit(i.x, i.y)
    : [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([u, v]) => { const [x, y] = G.rot(u * i.w / 2, v * i.d / 2, i.yaw || 0); return hit(i.x + x, i.y + y); }))).map(i => i.id);
}
canvas.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (playing || $('dlg').open) return;
  const typing = e.target.matches?.('input:not([type=checkbox]),select,textarea');
  const k = e.key.toLowerCase(), it = sel();
  if (e.ctrlKey && k === 's') { e.preventDefault(); return save(); }
  if (typing) return;
  if (e.ctrlKey && k === 'z') { e.preventDefault(); e.shiftKey ? step(future, past) : step(past, future); }
  else if (e.ctrlKey && k === 'y') { e.preventDefault(); step(future, past); }
  else if (e.ctrlKey && k === 'd') { e.preventDefault(); duplicate(); }
  else if (e.ctrlKey && k === 'c') { if (it && !getSelection().toString()) { e.preventDefault(); copy(); } }
  else if (e.ctrlKey && k === 'x') { if (it) { e.preventDefault(); copy(); remove(); } }
  else if (e.ctrlKey && k === 'v') { e.preventDefault(); paste(); }
  else if (e.ctrlKey && k === 'a') { e.preventDefault(); setTool(null); choose(map.items.filter(i => G.levelOf(map, i.z) === ui.level).map(i => i.id)); }
  else if (e.ctrlKey) return;
  else if (k === 'escape') { if (!tool && points.length) { points = []; if (selected === null) { renderPanel(); draw(); } } tool ? setTool(null) : select(null); }
  else if (k === 'delete' || k === 'backspace') remove();
  else if (k === 'r') { const a = e.shiftKey ? 15 : 90; if (tool) { placeYaw = (placeYaw + a) % 360; ghostKey = ''; hint(`Turned to ${placeYaw}°.`); followMouse(); } else if (it && together().length > 1) turnBy(a); else if (it && 'yaw' in it) edit(() => { it.yaw = (it.yaw + (it.type === 'door' ? 180 : a)) % 360; }); }
  else if (k === 'g' || k === 't' || k === 'b') setGizmo({ g: 'move', t: 'rotate', b: 'scale' }[k]);
  else if (k === 'f') fit(...picks());
  else if (k === 'h') toSpawn();
  else if (k === 'p' && ui.view === '3d') setAround(ui.around === 'view' ? 'selection' : 'view');
  else if (k.startsWith('arrow') && it && (it.type !== 'door' || together().length > 1)) { e.preventDefault(); const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k], s = e.shiftKey ? 1 : Math.min(ui.snap, 16); edit(() => { for (const i of together()) { i.x += d[0] * s; i.y += d[1] * s; } }); }
});
// W A S D move the camera over the map, at its own height. In 3D, Q and E turn it on the spot, Space with W raises it, Space with S lowers it. Keys go by their place on the keyboard.
const fly = { keys: new Set(), last: 0, on: false };
const FLY = { KeyW: [0, 1, 0], KeyS: [0, -1, 0], KeyD: [1, 0, 0], KeyA: [-1, 0, 0], KeyQ: [0, 0, 1], KeyE: [0, 0, -1] };
addEventListener('keydown', e => {
  fly.fast = e.shiftKey;                      // also when Shift comes after the letter
  if (!FLY[e.code] && e.code !== 'Space' || playing || $('dlg').open || e.ctrlKey || e.altKey || e.metaKey || e.target.matches?.('input:not([type=checkbox]),select,textarea')) return;
  if (e.code === 'Space') { fly.lift = true; return e.preventDefault(); }      // or it would press the button that was clicked last
  fly.keys.add(e.code); if (!fly.on) { fly.on = true; fly.last = performance.now(); requestAnimationFrame(flying); }
});
addEventListener('keyup', e => { fly.fast = e.shiftKey; fly.keys.delete(e.code); if (e.code === 'Space') { if (fly.lift) e.preventDefault(); fly.lift = false; } }); addEventListener('blur', () => { fly.keys.clear(); fly.lift = false; });
function flying(now) {
  if (playing || $('dlg').open) fly.keys.clear();
  if (!fly.keys.size) { fly.on = false; return; }
  const dt = clamp((now - fly.last) / 1000, 0, .1); fly.last = now; flyBy(dt); requestAnimationFrame(flying);
}
function flyBy(dt) {
  let [x, y, turn] = [...fly.keys].reduce((a, k) => a.map((v, i) => v + (FLY[k][i] || 0)), [0, 0, 0]), up = 0; const o = ui.view === '2d' ? oTop : oPersp; if (dragging) return;
  if (fly.lift && ui.view === '3d') [up, y] = [y, 0];
  if (turn && ui.view === '3d') { oPersp.target.sub(persp.position).applyAxisAngle(persp.up, turn * dt * (fly.fast ? 2.8 : 1.4)).add(persp.position); aimed(); }      // 80 degrees a second
  const ahead = ui.view === '2d' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 0, -1).applyQuaternion(persp.quaternion).setY(0).normalize(), side = new THREE.Vector3(-ahead.z, 0, ahead.x);
  const d = ahead.multiplyScalar(y).add(side.multiplyScalar(x)); if (d.lengthSq() > 1) d.normalize(); if (ui.view === '3d') d.y = up;
  d.multiplyScalar(dt * (fly.fast ? 3 : 1) * (ui.view === '2d' ? 800 / top.zoom : clamp(persp.position.distanceTo(oPersp.target) * .7, 400, 2200)));      // further away: faster
  o.target.add(d); o.object.position.add(d); o.update(); if (tool) followMouse(); draw();
}
const turnBy = (a, flip = true) => edit(() => { if (asOne()) turn(together(), a, pivot()); else eachAlone((p, l, at) => turn(l, flip && p.type === 'door' ? 180 : a, at)); });      // flip: a door on its own turns round in its wall
function remove() {
  const l = together(false), ids = new Set(l.map(i => i.id)); if (!l.length) return; const along = l.length - picks().length;
  edit(() => { map.items = map.items.filter(i => !ids.has(i.id) && !(i.type === 'point' && ids.has(i.of))); selected = null; extra.clear(); });
  if (along) toast(`Deleted, with ${along} thing${along > 1 ? 's' : ''} inside. Ctrl+Z brings everything back.`);
}
// What a copy contains. Player spawns that merely stand in a copied room stay out: a map needs only one set.
// Route points go with their enemy, wherever they are, and never without it.
const copyable = () => { const l = together(false).filter(i => i.type !== 'point' && (!['player', 'entrance', 'debug'].includes(i.type) || isPicked(i.id))); return [...l, ...l.filter(i => i.type === 'enemy').flatMap(route)]; };
const noCopy = () => toast('Route points are copied together with their enemy.');
function duplicate() {
  if (!sel()) return; const l = copyable(), it = l[0]; if (!it) return noCopy();
  if (l.length === 1) return edit(() => { const c = { ...it, id: nextId++ }; c.x += BIG.includes(it.type) ? span([it]) : 64; if (c.type === 'door') Object.assign(c, wallSpot(it.x + 160, it.y, it.z) || wallSpot(it.x, it.y + 160, it.z) || {}); map.items.push(c); roomy(c); selected = c.id; });
  const big = l.filter(i => BIG.includes(i.type)), dx = big.length ? span(big) : 64, chosen = new Set(picks().map(i => i.id));
  edit(() => { const src = fresh(l.map(i => ({ ...i, was: i.id, x: i.x + dx }))), keep = addCopies(src).filter((c, k) => chosen.has(src[k].was)).map(c => c.id); selected = keep[0] ?? null; extra = new Set(keep.slice(1)); });
}
function span(l) { const v = l.flatMap(i => { const [a, b] = G.rot(i.w / 2, i.d / 2, i.yaw || 0), [c, d] = G.rot(i.w / 2, -i.d / 2, i.yaw || 0), r = Math.max(Math.abs(a), Math.abs(c)); return [i.x - r, i.x + r]; }); return Math.round(Math.max(...v) - Math.min(...v)); }
function copy() {                              // kept in the browser, so it also works from one map to another
  const l = copyable(), it = sel(); if (!it) return; if (!l.length) return noCopy(); const c = { x: snapV(it.x), y: snapV(it.y), z: G.levelBase(map, G.levelOf(map, it.z)) };
  store.set('clip', l.map(({ id, ...i }) => ({ ...i, was: id, on: isPicked(id), x: tidy(i.x - c.x), y: tidy(i.y - c.y), z: i.z - c.z }))); toast(`Copied ${l.length > 1 ? l.length + ' things' : titleOf(it).toLowerCase()}. Ctrl+V places the copy.`);
}
function paste() {
  const l = store.get('clip'); if (!l?.length) return toast('Nothing copied yet. Select something and press Ctrl+C.');
  if (l.length > 1) return setTool({ key: 'paste', group: l });
  const { x, y, z, was, on, ...one } = l[0]; setTool({ key: 'paste', make: () => ({ ...one, dz: one.type === 'prop' ? 0 : z }) });
}
function setGizmo(g) { ui.gizmo = g; document.querySelectorAll('[data-g]').forEach(b => b.classList.toggle('on', b.dataset.g === g)); mark(); }
function setView(v) {
  if (v !== ui.view) { const a = ui.view === '2d' ? oTop : oPersp, b = v === '2d' ? oTop : oPersp, d = a.target.clone().sub(b.target); d.y = v === '3d' ? base() - b.target.y : d.y; b.target.add(d); b.object.position.add(d); }
  ui.view = v; cam = v === '2d' ? top : persp; oTop.enabled = v === '2d'; oPersp.enabled = v === '3d'; document.querySelectorAll('[data-o]').forEach(b => { b.disabled = v === '2d'; }); gizmo.camera = cam; oTop.update(); oPersp.update();
  document.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v)); visibility(); mark(); hint();
}
function fit(...list) {
  const b = new THREE.Box3(); content.updateMatrixWorld(true);
  if (list[0]) list.forEach(i => b.expandByObject(groups.get(i.id))); else content.children.forEach(c => c.visible && b.expandByObject(c));
  if (b.isEmpty()) b.set(new THREE.Vector3(-600, 0, -600), new THREE.Vector3(600, 0, 600));
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), w = $('stage').clientWidth || 900, hh = $('stage').clientHeight || 700;
  top.position.set(c.x, 20000, c.z); oTop.target.set(c.x, 0, c.z); top.zoom = clamp(Math.min(w / (s.x + 200), hh / (s.z + 200)), .02, 3); top.updateProjectionMatrix();
  const r = Math.max(300, s.length() * .75); oPersp.target.copy(c); persp.position.set(c.x - r * .45, c.y + r * .8, c.z + r * .75); aimed(); oTop.update(); oPersp.update(); draw();
}
function toSpawn() {                           // a second press, with the camera still there, goes to the next spawn
  const l = map.items.filter(i => i.type === 'player'); if (!l.length) { ui.tab = 'spawns'; renderMenu(); return toast('There is no player spawn yet. Place one first.'); }
  const at = (ui.view === '2d' ? oTop : oPersp).target, it = l[(l.findIndex(i => i.id === selected && Math.hypot(i.x - at.x, i.y - at.z) < 1) + 1) % l.length];
  setLevel(G.levelOf(map, it.z, 0)); select(it.id); flyTo(it, it.yaw * Math.PI / 180);
}
function flyTo(it, yaw) {                      // camera to a spot, from behind and above
  top.position.set(it.x, 20000, it.y); oTop.target.set(it.x, 0, it.y); top.zoom = clamp(top.zoom, .6, 3); top.updateProjectionMatrix();
  // From behind and above, looking where the player looks; steeper if a wall is in between, closer if everything is blocked.
  const c = V(it.x, it.y, it.z + 90), feet = V(it.x, it.y, it.z + 15), far = 650; let best = null; content.updateMatrixWorld(true);
  for (const deg of [40, 55, 70, 85]) {
    const e = deg * Math.PI / 180, dir = V(-Math.cos(yaw) * Math.cos(e), -Math.sin(yaw) * Math.cos(e), Math.sin(e));
    const hit = new THREE.Raycaster(feet, dir, 1, far).intersectObjects(content.children, true).find(x => { for (let p = x.object; p; p = p.parent) if (!p.visible || p.userData.id === it.id) return false; return x.object.isMesh; });
    const free = hit ? Math.max(60, hit.distance - 15) : far; if (!best || free > best.free) best = { free, dir }; if (!hit) break;
  }
  oPersp.target.copy(c); persp.position.copy(c).addScaledVector(best.dir, best.free); aimed(); oTop.update(); oPersp.update(); draw();
}
function setAround(o, quiet) {
  ui.around = o; store.set('around', o); document.querySelectorAll('[data-o]').forEach(b => b.classList.toggle('on', b.dataset.o === o)); if (quiet || o === 'view') return;
  const c = middle(); if (!c) return toast('Select something: the camera then turns around it.');
  const p = c.clone().project(persp); if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1) { const d = c.sub(oPersp.target); oPersp.target.add(d); persp.position.add(d); oPersp.update(); draw(); }      // out of sight: bring it into view
}

// ---------- left menu ----------
const spread = m => { const [a, b, c] = S.dims(m); return `${Math.round(a)} × ${Math.round(b)} × ${Math.round(c)}`; };
function toolButton(k) {
  const d = KINDS[k]; return h('button', { className: 'item' + (ui.tool === k ? ' on' : ''), 'data-key': k, onclick: () => { if (k === 'entrance' && !freeTag()) return toast('This map already has two entrances. Select one to move or resize it.'); setTool(ui.tool === k ? null : { key: k, make: d.make, draw: d.draw }); } },
    icon(k, k === 'entrance' ? '#7ee08f' : k === 'player' ? '#6aa8ee' : k === 'enemy' ? '#ea7466' : k === 'debug' ? '#d58cf0' : undefined), h('span', {}, d.label, h('small', { textContent: d.help })));
}
const field = (label, input) => h('label', { className: 'f' }, h('span', { textContent: label, className: 'dim' }), input);
function renderMenu() {
  document.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === ui.tab));
  const m = $('menu'), at = m.dataset.tab === ui.tab ? m.scrollTop : 0; m.replaceChildren(); m.dataset.tab = ui.tab;
  if (ui.tab === 'build') m.append(...['room', 'wall', 'floor', 'ceil', 'door', 'opening', 'stairs', 'block', 'light', 'flag'].map(toolButton), h('p', { className: 'dim', textContent: 'Real stairs, railings, walls and windows from the game are under Objects.' }));
  if (ui.tab === 'spawns') m.append(toolButton('entrance'), toolButton('player'), toolButton('enemy'), toolButton('debug'), h('p', { className: 'dim', textContent: 'Entrances are where the players start. With two, everybody chooses A or B in the game (F2). Once there is one, player spawns only go inside. Without any, they go anywhere.' }), h('p', { className: 'dim', textContent: 'Keep enemies at least one room away from the players, or they shoot at once.' }));
  if (ui.tab === 'goals') renderGoals(m);
  if (ui.tab === 'map') renderMapTab(m);
  if (ui.tab === 'objects') {
    const names = [...new Set(lib.list.filter(x => x.maps.length).map(x => x.group))].sort((a, b) => (a === 'Other') - (b === 'Other') || a.localeCompare(b));
    const g = h('div', { className: 'grid' }), n = h('div', { className: 'dim' });
    const fill = () => {
      const t = ui.text.toLowerCase().split(/\s+/).filter(Boolean);
      const list = lib.list.filter(x => x.maps.length && (!ui.group || x.group === ui.group) && (!ui.from || x.maps.includes(ui.from)) && t.every(w => (x.name + ' ' + x.id + ' ' + x.group).toLowerCase().includes(w)));
      n.textContent = list.length ? `${list.length} objects` : 'Nothing matches. Clear the search or pick another group.';
      g.replaceChildren(...list.map(x => { const b = h('button', { className: 'thumb' + (ui.tool === x.id ? ' on' : ''), 'data-key': x.id, title: `${x.name}\n${spread(x)}\n${x.maps.join(', ')}\n${x.id}`, onclick: () => setTool(ui.tool === x.id ? null : { key: x.id, make: () => ({ type: 'prop', model: x.id, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, ...(G.BREAKS[x.id] ? { breaks: true } : {}) }) }) }, h('div', { className: 'ph' }), h('span', { textContent: x.name })); b.model = x; watch.observe(b); return b; }));
    };
    m.append(h('div', { className: 'filters' },
      h('input', { type: 'search', placeholder: 'Search: desk, chair, crate…', value: ui.text, oninput: e => { ui.text = e.target.value; fill(); } }),
      h('select', { onchange: e => { ui.group = e.target.value; fill(); }, 'aria-label': 'Group' }, h('option', { value: '', textContent: 'All groups' }), ...names.map(x => h('option', { value: x, textContent: x, selected: x === ui.group }))),
      h('select', { onchange: e => { ui.from = e.target.value; fill(); }, 'aria-label': 'Source map' }, h('option', { value: '', textContent: 'From all maps' }), ...[...new Set(lib.list.flatMap(x => x.maps))].sort().map(x => h('option', { value: x, textContent: x, selected: x === ui.from }))), n), g);
    fill();
  }
  m.scrollTop = at;                          // a change in the map doesn't scroll the menu away
}
// Pictures of the objects, made when they scroll into view.
let shotR; const shots = new Map(), queue = []; let shooting = false;
const watch = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { watch.unobserve(e.target); queue.push(e.target); } shoot(); }, { root: $('menu'), rootMargin: '200px' });
async function shoot() {
  if (shooting) return; shooting = true;
  if (!shotR) { shotR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); shotR.setSize(160, 128); }
  while (queue.length) {
    const b = queue.shift(); if (!b.isConnected) continue; const x = b.model;
    if (!shots.has(x.id)) {
      const m = await S.model(x.id); if (!m) continue;
      await Promise.all(m.mats.map(k => k.map && !k.map.image?.width ? new Promise(r => { let n = 0; const t = setInterval(() => { if (k.map.image?.width || ++n > 40) { clearInterval(t); r(); } }, 25); }) : 0));
      const s = new THREE.Scene(), o = new THREE.Mesh(m.g, m.mats), box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
      s.add(o, new THREE.HemisphereLight(0xffffff, 0x888888, 2.4)); const l = new THREE.DirectionalLight(0xffffff, 1.6); l.position.set(-1, 2, 1.5); s.add(l);
      const k = new THREE.PerspectiveCamera(30, 1.25, r / 50, r * 20); k.position.set(-1, .8, 1.25).normalize().multiplyScalar(r * 3.9).add(c); k.lookAt(c); shotR.render(s, k);
      const cv = document.createElement('canvas'); cv.width = 160; cv.height = 128; cv.getContext('2d').drawImage(shotR.domElement, 0, 0, 160, 128); shots.set(x.id, cv);
    }
    const src = shots.get(x.id), cv = document.createElement('canvas'); cv.width = 160; cv.height = 128; cv.getContext('2d').drawImage(src, 0, 0); b.querySelector('.ph')?.replaceWith(cv);
  }
  shooting = false;
}
function enemyCounts() {
  const n = map.items.filter(i => i.type === 'enemy').length, e = map.enemies;
  if (!e.auto) return { light: e.light, medium: e.medium, heavy: e.heavy, n };
  const heavy = Math.floor(n / 6), medium = Math.floor(n / 4); return { light: n - heavy - medium, medium, heavy, n };
}
// Checks the user does not want to see. The type is the text without its numbers, so "5 doors" and "6 doors" are the same one. Kept in the browser, for all maps.
const checkType = p => p.text.replace(/\d+/g, '#').replace(/# player spawns?/, '# player spawn');
const hiddenChecks = new Set(store.get('hiddenChecks', []));
function checkRow(p) {
  const type = checkType(p), off = hiddenChecks.has(type), label = off ? 'Show all checks of this type again' : 'Hide all checks of this type';
  const eye = h('button', { className: 'eye', title: label, 'aria-label': label, onclick: () => { if (off) hiddenChecks.delete(type); else hiddenChecks.add(type); store.set('hiddenChecks', [...hiddenChecks]); renderMenu(); } }); eye.append(icon(off ? 'eyeOff' : 'eye'));
  return h('div', { className: 'check' }, h('button', { className: 'issue' + (p.stop ? ' stop' : ''), textContent: p.text, onclick: () => { if (p.id) { const it = item(p.id); setLevel(G.levelOf(map, it.z, 0)); select(p.id); fit(it); } } }), eye);
}
function checkList(list) {
  const off = list.filter(p => hiddenChecks.has(checkType(p))), on = list.filter(p => !off.includes(p)), stops = off.filter(p => p.stop).length;
  const out = [...(on.length ? on.map(checkRow) : [h('p', { textContent: stops ? 'Not ready to build: a hidden check is red.' : 'Ready to build.' })])];
  if (off.length) { const d = h('details', { className: 'hiddenchecks', open: !!ui.hiddenOpen, ontoggle: () => { ui.hiddenOpen = d.open; } }, h('summary', { textContent: `Hidden checks (${off.length})` }), ...off.map(checkRow)); out.push(d); }
  return out;
}
function renderGoals(m) {
  const l = map.items.filter(i => i.type === 'goal'), first = l.filter(i => i.kind !== 'Extract'), zone = l.length > first.length;
  const choice = (v, text) => h('label', { className: 'choice' }, h('input', { type: 'radio', name: 'win', checked: (map.win === 'objectives' ? 'objectives' : 'all') === v, disabled: !l.length, onchange: () => { if (v === 'objectives') map.win = v; else delete map.win; setDirty(true); renderMenu(); } }), h('span', { textContent: text }));
  const kinds = Object.keys(G.GOALS).filter(k => G.placed(map, k));
  m.append(...Object.keys(G.GOALS).map(k => toolButton('goal:' + k)), h('h4', { textContent: 'How many appear' }), ...kinds.map(k => appearField(k, `${G.GOALS[k].name} (${G.placed(map, k)} placed)`)),
    h('p', { className: 'dim', textContent: 'Works for every kind: place more than you need and enter a number. Each match picks that many at random, the others are not there. Empty: all. Of several extraction zones, each match uses one, unless you enter more: then every one of them will do.' }), h('h4', { textContent: 'The mission is won when' }),
    choice('all', 'all objectives are done and all enemies are dead'), choice('objectives', 'all objectives are done, enemies may live'),
    h('p', { className: 'dim', textContent: !l.length ? 'No objectives yet: the mission is won when all enemies are dead.' : `${first.length} objective${first.length === 1 ? '' : 's'} placed.${zone ? ' After that, everyone goes to the extraction zone.' : ''}` }),
    h('h4', { textContent: 'Time limit' }), field('Minutes', h('input', { type: 'number', min: 1, max: 120, step: 1, placeholder: '60', value: map.time ?? '', onchange: e => { const v = Math.round(parseFloat(e.target.value)); if (v > 0) map.time = clamp(v, 1, 120); else delete map.time; setDirty(true); renderMenu(); } })),
    h('p', { className: 'dim', textContent: 'When the time is up, the mission fails. Empty: 60 minutes, as the game has it.' }));
}
// A part of the Map tab that folds. What is in it is made when it is opened. `info`: a few words that also show while it is folded.
function part(key, title, info, make) {
  const d = h('details', { className: 'part', 'data-part': key, open: !!ui.open[key], ontoggle: () => { if (d.open && !d.made) fill(); if (!!ui.open[key] !== d.open) { ui.open[key] = d.open; store.set('open', ui.open); } } }, h('summary', {}, h('span', { textContent: title }), info && h('small', typeof info === 'string' ? { textContent: info } : info)));
  const fill = () => { d.made = true; const b = h('div'); d.append(b); b.append(...make()); }; if (d.open) fill(); return d;
}
function renderMapTab(m) {
  const c = enemyCounts(), e = map.enemies, num = k => h('input', { type: 'number', min: 0, max: 60, value: c[k], disabled: e.auto, onchange: x => { e[k] = clamp(+x.target.value | 0, 0, 60); setDirty(true); renderMenu(); } });
  const list = G.problems(map, solidSize, groundOf); if (!e.auto && c.light + c.medium + c.heavy > c.n) list.push({ text: `${c.light + c.medium + c.heavy} enemies but only ${c.n} enemy spawns.`, stop: true }); if (!e.auto && c.light + c.medium + c.heavy < 1) list.push({ text: 'Set at least one enemy.', stop: true });
  if (!e.auto && c.light + c.medium + c.heavy < c.n && map.items.some(i => i.type === 'point')) list.push({ text: 'Fewer enemies than spawns: the game picks the spawns by chance, so some routes may stay empty.' });
  const stops = list.filter(p => p.stop).length, notes = list.filter(p => !hiddenChecks.has(checkType(p))).length, noticed = Object.keys(map.notice || {}).length, count = c.light + c.medium + c.heavy;
  m.append(part('enemies', 'Enemies', `${count} on ${c.n} spawn${c.n === 1 ? '' : 's'}`, () => [h('p', { className: 'dim', textContent: `${c.n} enemy spawn${c.n === 1 ? '' : 's'} placed.` }),
    h('label', { className: 'f' }, h('span', { textContent: 'Use all', className: 'dim' }), h('input', { type: 'checkbox', checked: e.auto, onchange: x => { if (!x.target.checked) Object.assign(e, { light: c.light, medium: c.medium, heavy: c.heavy }); e.auto = x.target.checked; setDirty(true); renderMenu(); } })),
    field('Light', num('light')), field('Medium', num('medium')), field('Heavy', num('heavy'))]),
    part('notice', 'Enemies notice', noticed ? `${noticed} limit${noticed > 1 ? 's' : ''}` : 'no limits', () => [...Object.entries(G.NOTICE).map(([k, t]) => field(t, h('input', { type: 'number', min: 0, step: 1, placeholder: 'no limit', value: map.notice?.[k] ?? '', onchange: x => {
      const v = Math.round(parseFloat(x.target.value)); map.notice = { ...map.notice }; if (v >= 0) map.notice[k] = Math.min(v, 999999999); else delete map.notice[k]; if (!Object.keys(map.notice).length) delete map.notice; setDirty(true); renderMenu(); } }))),
    h('p', { className: 'dim', textContent: 'How far, in units, on this map. A person is about 180 tall. Call: how near comrades must be to hear about you. Empty: no limit, 0: not at all. A number in the game\u2019s own menu (F2) counts instead.' })]),
    part('distances', 'Enemy distances', null, () => [distanceBox()]),
    part('check', 'Check', stops ? { className: 'bad', textContent: `${stops} to fix` } : notes ? `${notes} note${notes > 1 ? 's' : ''}` : 'ready to build', () => checkList(list)),
    part('light', 'Light in the game', map.fastLight ? 'fast' : 'fine', () => [h('label', { className: 'f' }, h('span', { textContent: 'Fast lighting', className: 'dim' }), h('input', { type: 'checkbox', checked: !!map.fastLight, onchange: x => { if (x.target.checked) map.fastLight = true; else delete map.fastLight; setDirty(true); renderMenu(); } })),
    h('p', { className: 'dim', textContent: map.stock ? 'Shadows are rougher, but the build is many times faster. Without it, a map as big as this one can take hours.' : 'Shadows are rougher, but the build is faster. Good for trying things out.' })]),
    part('sky', 'Sky', (G.SKIES[map.sky] || { name: 'none' }).name, () => [h('p', { className: 'dim', textContent: 'Seen through windows and openings, and in rooms without a ceiling. Switch to 3D to see it here.' }),
    h('label', { className: 'f' }, h('span', { textContent: 'Sunlight', className: 'dim' }), h('input', { type: 'checkbox', checked: !!map.sky && map.sun !== false, disabled: !map.sky, title: 'Sun or moon shining into the map, to match the sky', onchange: x => { if (x.target.checked) delete map.sun; else map.sun = false; setDirty(true); } })),
    h('div', { className: 'grid' }, ...[[null, { name: 'None (black)' }], ...Object.entries(G.SKIES)].map(([k, s]) => h('button', { className: 'thumb' + ((map.sky || null) === k ? ' on' : ''), title: s.from ? `${s.name}. In the game: ${s.from}` : s.name + (k ? ". Not used in the game's own maps" : ''), onclick: () => setSky(k) },
      k ? h('img', { src: `skies/${k}-s.webp`, alt: '', draggable: false }) : h('div', { className: 'nosky' }), h('span', { textContent: s.name }))))]));
  return list;
}

// ---------- distances and sight ----------
const units = v => v === null ? '\u2013' : Math.round(v).toLocaleString('en-US'), isSpawn = i => i?.type === 'player' || i?.type === 'enemy';
const stat = (label, value) => h('div', { className: 'stat' }, h('span', {}, ...[label].flat()), typeof value === 'object' ? value : h('span', { textContent: value }));
let measuring = 0, points = [];               // points: placed with the right mouse button, {point, x, y, z, on}
function measurePoint(e) {
  aim(e); const hit = surface(i => i.type === 'prop' && lib.models.get(i.model)?.group === 'Plants', ray, true), g = hit ? null : ground(base()); if (!hit && !g) return;
  const n = hit ? hit.n : V(0, 0, 1), at = hit ? hit.p : V(g.x, g.y, base()), part = { floor: 'floor', ceil: 'ceiling', wall: 'wall' }[hit?.role];
  const q = { point: true, x: tidy(at.x), y: tidy(at.z), z: tidy(at.y), off: [n.x, n.z, n.y], on: hit ? `Point on ${(part || titleOf(hit.it)).toLowerCase()}` : 'Point' }, spawns = picks().filter(isSpawn).length;
  if (spawns > 1) choose([]);
  points = spawns || points.length > 1 ? [q] : [...points, q]; renderPanel(); draw();
}
{ let down = null;                            // a click, not a drag: that turns or moves the view
  canvas.addEventListener('pointerdown', e => { down = e.button === 2 ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener('pointerup', e => { if (e.button === 2 && down && ui.measure && !playing && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) measurePoint(e); if (e.button === 2) down = null; });
}
function showMeasure(p) {                     // Measure is on: the two selected spawns, at the top of the right side and as a line in the map
  const s = picks().filter(isSpawn), l = picks().length === 2 && s.length === 2 ? s : s.length === 1 ? [...s, ...points.slice(-1)] : points, turn = ++measuring; sightLine.children.forEach(o => { o.geometry.dispose(); o.material.dispose(); }); sightLine.clear(); if (!ui.measure) return;
  const box = h('div', { id: 'measured' }, h('h3', { textContent: 'Measure' })); p.append(box);
  const dots = l.filter(q => q.point);
  if (dots.length) { const o = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots.map(q => V(q.x, q.y, q.z))), new THREE.PointsMaterial({ color: 0xffc46b, size: 9, sizeAttenuation: false, depthTest: false, transparent: true })); o.renderOrder = 13; sightLine.add(o); draw(); }
  const clear = () => points.length ? h('div', { className: 'row' }, h('button', { textContent: 'Clear points', title: 'Esc', onclick: () => { points = []; renderPanel(); draw(); } })) : null, name = q => q.point ? q.on : KINDS[q.type].label;
  if (l.length < 2) return box.append(h('p', { className: 'dim', textContent: !l.length ? 'Right-click two points in the map. Or select two spawns: click one, then Shift-click the other.' : l[0].point ? 'Now right-click a second point, or click a spawn.' : 'Now right-click a point, or Shift-click a second spawn.' }), ...[clear()].filter(Boolean));
  const [a, b] = l, high = Math.abs(a.z - b.z), up = high < .5 ? 0 : high, view = h('b', { textContent: '\u2026' }), why = h('p', { className: 'dim' });
  box.append(h('p', { className: 'dim', textContent: `${name(a)} to ${name(b).toLowerCase()}` }), stat('Distance', h('b', { textContent: units(apart(a, b)) })), ...(up ? [stat('On the map', units(Math.hypot(a.x - b.x, a.y - b.y))), stat('Height difference', units(up))] : []), stat('Along X, Y', `${units(Math.abs(a.x - b.x))}, ${units(Math.abs(a.y - b.y))}`), stat('Line of sight', view), why, ...(dots.length ? [clear()] : []));
  sight(map).then(between => {
    if (turn !== measuring) return; let by = hidden(between, a, b); if (by !== null && hidden(between, b, a) === null) by = null;      // it is enough if one of them can see the other
    const free = by === null; view.textContent = free ? 'Yes' : 'No'; view.className = free ? 'yes' : 'no'; why.textContent = free ? 'Nothing solid is between them.' : `In the way: ${titleOf(item(by)).toLowerCase()}.`;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b].map(q => V(q.x, q.y, q.z + (q.point ? 0 : 150)))), new THREE.LineBasicMaterial({ color: free ? 0x7ed08a : 0xff8a75, depthTest: false, transparent: true })); line.renderOrder = 12; sightLine.add(line); draw();
  }).catch(e => { console.error(e); if (turn === measuring) view.textContent = 'could not be worked out'; });
}
function setMeasure(on) { ui.measure = $('measure').checked = on; if (!on) points = []; renderPanel(); draw(); }
let figures = null, figuring = 0;             // the last numbers, shown until the new ones are ready
function distanceBox() {
  const box = h('div', { id: 'distances' }), again = () => { const turn = ++figuring; box.classList.add('old'); setTimeout(async () => {
    if (turn !== figuring || !box.isConnected) return;
    try { const f = await distances(map, ...ui.near); if (turn !== figuring) return; figures = { map, f }; fill(); } catch (e) { console.error(e); box.replaceChildren(h('p', { className: 'dim', textContent: 'The distances could not be worked out.' })); }
  }, 200); };
  const both = (e, p) => { const g = item(e); if (!g || !item(p)) return; setTool(null); ui.measure = $('measure').checked = true; setLevel(G.levelOf(map, g.z, 0)); choose([e, p]); flyTo(g, (g.yaw || 0) * Math.PI / 180); };
  const reach = (n, name) => [`Comrades within ${name}`, h('input', { type: 'number', min: 1, step: 50, value: ui.near[n], title: 'In units', 'aria-label': `${name} in units`, onchange: e => { const v = Math.round(parseFloat(e.target.value)); if (v > 0) { ui.near[n] = v; store.set('near', ui.near); } else e.target.value = ui.near[n]; again(); } })];
  const f1 = v => v === null ? '\u2013' : v.toFixed(1);
  function fill() {
    const f = figures.f, used = enemyCounts(), n = used.light + used.medium + used.heavy; box.classList.remove('old');
    box.replaceChildren(
      stat('Your start to the nearest enemy', f.nearest ? h('button', { textContent: units(f.nearest.d), title: 'Show the two', onclick: () => both(f.nearest.e, f.nearest.p) }) : '\u2013'),
      stat('Nearest comrade, on average', units(f.comrade)), stat(reach(0, 'short distance'), f1(f.short)), stat(reach(1, 'medium distance'), f1(f.medium)),
      stat('Guards with nobody within', h('span', { textContent: f.enemies ? `short: ${f.alone[0]}, medium: ${f.alone[1]}, of ${f.enemies}` : '\u2013' })),
      stat('Guards that see a start', h('b', { className: f.seen.length ? 'no' : 'yes', textContent: f.players && f.enemies ? String(f.seen.length) : '\u2013' })),
      ...f.seen.map(s => { const e = item(s.id); return e && h('button', { className: 'seer', title: 'Show this guard and the nearest start it sees', onclick: () => both(s.id, s.starts[0].id) }, `Guard at ${Math.round(e.x)}, ${Math.round(e.y)}, storey ${G.levelOf(map, e.z, 0) + 1}`,
        h('small', { textContent: `${s.starts.length === 1 ? '1 start' : s.starts.length + ' starts'}, from ${units(s.starts[0].d)}${s.route ? ', on its route' : ''}` })); }),
      h('p', { className: 'dim', textContent: `In units, in a straight line.${n < f.enemies ? ` Counts all ${f.enemies} enemy spawns; a match uses ${n} of them.` : ''}` }));
  }
  if (figures?.map === map) fill(); else box.append(h('p', { className: 'dim', textContent: 'Working it out\u2026' })); again(); return box;
}

// ---------- right panel ----------
const setWeapons = (l, k) => edit(() => { for (const e of l) if (k) e.weapon = k; else delete e.weapon; });
function weaponPicker(now, pick) {            // now: what the chosen enemies carry, '' for random
  const kinds = new Set(now), one = kinds.size === 1 ? now[0] : null, groups = { 'Assault rifles': [], 'Submachine guns': [], Shotgun: [], 'Sniper rifles': [], Pistols: [] }; for (const [k, [name, group]] of Object.entries(G.WEAPONS)) groups[group].push([k, name]);
  const opt = (value, textContent) => h('option', { value, textContent, selected: value === one });
  return h('div', {}, h('select', { className: 'wide', 'aria-label': 'Weapon', onchange: e => pick(e.target.value) }, ...(one === null ? [h('option', { textContent: 'Different weapons', selected: true, disabled: true })] : []), opt('', 'Random'),
    ...Object.entries(groups).map(([g, l]) => h('optgroup', { label: g }, ...l.map(([k, n]) => opt(k, n))))),
    h('p', { className: 'dim', textContent: one === '' ? 'The game picks: mostly AKM, M5 and AK-74, sometimes a shotgun or only a pistol.' : one === null ? 'Pick one to give it to all of them.' : 'Always this weapon' + (G.WEAPONS[one]?.[1] === 'Pistols' ? '.' : ', with a pistol as a spare.') }));
}
function turnFields(l) {                       // for several things: how far to turn them from where they are now
  const by = (label, title, fn) => field(label, h('input', { type: 'number', step: 15, value: 0, title, onchange: e => { const v = parseFloat(e.target.value); if (v) fn(v); else renderPanel(); } })), n = l.filter(tilts).length;
  const tilt = k => v => { const c = center(true); edit(() => rotateAll(S.turned({ yaw: 0, pitch: 0, roll: 0, [k]: v }), c)); };
  return [h('h4', { textContent: 'Rotate by' }), h('label', { className: 'choice', title: 'Off: each one turns around itself and stays in its place' }, h('input', { type: 'checkbox', checked: ui.asOne, onchange: e => { ui.asOne = e.target.checked; store.set('asOne', ui.asOne); mark(); renderPanel(); } }), h('span', { textContent: 'Rotate as one group' })),
    by('Turn', 'Degrees, from how they are now', v => turnBy(v, false)), ...(n ? [by('Tilt', 'Degrees, from how they are now', tilt('pitch')), by('Roll', 'Degrees, from how they are now', tilt('roll'))] : []),
    h('p', { className: 'dim', textContent: (ui.asOne ? 'Around the middle of the group.' : 'Each one around itself, in its place.') + (n && n < l.length ? ` ${l.length - n} of them can't tilt and stay upright.` : '') }), h('div', { className: 'row' }, h('button', { textContent: 'Turn 90°', title: 'R', onclick: () => turnBy(90) }))];
}
function sizeFields(l) {                       // for several things: one number for all of them, or a percentage
  const some = l.filter(resizable); if (!some.length) return [];
  const num = (label, k) => {
    const v = some.map(i => sizeOf(i, k)).filter(x => x !== null).map(x => Math.round(x * 10) / 10); if (!v.length) return null; const same = v.every(x => x === v[0]);
    return field(label, h('input', { type: 'number', min: 1, step: 8, value: same ? v[0] : '', placeholder: 'different', title: same ? '' : `From ${Math.min(...v)} to ${Math.max(...v)}`, onchange: e => { const n = parseFloat(e.target.value); if (n > 0) edit(() => { for (const i of some) setSize(i, k, clamp(n, 1, 16000)); }); else renderPanel(); } }));
  };
  const all = h('input', { type: 'number', min: 10, max: 1000, step: 10, value: 100, title: 'All sizes, in percent of what they are now', onchange: e => { const n = parseFloat(e.target.value); if (n > 0 && n !== 100) edit(() => { const f = clamp(n, 10, 1000) / 100; scaleGroup(together().map(i => ({ ...i })), pivot(), [f, f, f], 1e4); }); else renderPanel(); } });
  return [h('h4', { textContent: some.length === l.length ? 'Size of all' : `Size of ${some.length} of them` }), num('Width', 0), num('Depth', 1), num('Tall', 2), field('Percent', all),
    h('label', { className: 'choice', title: 'Also changes the distances between them, as if they were one thing' }, h('input', { type: 'checkbox', checked: ui.spread, onchange: e => { ui.spread = e.target.checked; store.set('spread', ui.spread); } }), h('span', { textContent: 'Resize as one group: distances too' }))].filter(Boolean);
}
function renderPanel() {
  const p = $('panel'), it = sel();
  if (p.contains(document.activeElement) && dragging == null && document.activeElement.type === 'number') document.activeElement.blur?.();
  p.replaceChildren(); showMeasure(p);
  if (!it && tool?.key === 'door') { p.append(h('h3', { textContent: 'New doors' }), doorPicker(ui.door, k => { ui.door = k; ghostKey = ''; followMouse(); renderPanel(); })); return; }
  if (!it && tool?.key === 'enemy') { p.append(h('h3', { textContent: 'New enemies' }), weaponPicker([ui.weapon], k => { ui.weapon = k; ghostKey = ''; followMouse(); renderPanel(); })); return; }
  if (!it && tool?.key === 'route') {
    const e = item(tool.of), n = route(e).length; p.append(h('h3', { textContent: 'Patrol route' }), h('p', { className: 'dim', textContent: `${n} point${n === 1 ? '' : 's'} so far. Click in the map to add the next one.` }),
      h('div', { className: 'row' }, h('button', { textContent: 'Undo last', disabled: !n, onclick: () => edit(() => { map.items.splice(map.items.indexOf(route(e).pop()), 1); }) }), h('button', { textContent: 'Done', onclick: () => setTool(null) }))); return;
  }
  if (!it && tool?.key === 'area') { p.append(h('h3', { textContent: 'Movement area' }), h('p', { className: 'dim', textContent: 'Drag a rectangle in the map. The enemy will not leave it, but it can take stairs inside it.' }), h('div', { className: 'row' }, h('button', { textContent: 'Cancel', onclick: () => setTool(null) }))); return; }
  if (!it) {
    const n = t => map.items.filter(i => i.type === t).length;
    p.append(h('h3', { textContent: 'Nothing selected' }), h('p', { className: 'dim', textContent: 'Click something in the map to change its position, rotation and size.' }), h('p', { className: 'dim', textContent: `${n('room')} rooms, ${n('door')} doors, ${n('prop')} objects, ${n('player')} player and ${n('enemy')} enemy spawns${n('goal') ? `, ${n('goal')} objectives` : ''}.` }),
      h('h4', { textContent: 'Keys' }), h('p', { className: 'dim' }, 'Shift+click select several', h('br'), 'Drag a rectangle to select', h('br'), 'Ctrl+A everything on this storey', h('br'), 'R turn', h('br'), 'Ctrl+D duplicate', h('br'), 'Ctrl+C, X, V copy, cut, paste', h('br'), 'Delete remove', h('br'), 'Arrows nudge', h('br'), 'W A S D move the camera, Shift faster', h('br'), 'Q, E turn the camera (3D)', h('br'), 'Space+W, Space+S raise, lower it (3D)', h('br'), 'F zoom to selection', h('br'), 'H go to player spawn', h('br'), 'P turn camera around selection', h('br'), 'G, T, B move, rotate, resize', h('br'), 'Ctrl while resizing: only that side', h('br'), 'White cube (3D): all sizes at once')); return;
  }
  const acts = () => h('div', { className: 'row' }, h('button', { textContent: 'Duplicate', title: 'Ctrl+D', onclick: duplicate }), h('button', { textContent: 'Copy', title: 'Ctrl+C, then Ctrl+V to place it', onclick: () => { copy(); paste(); } }), h('button', { textContent: 'Delete', title: 'Delete', onclick: remove }));
  if (extra.size) {
    const l = picks(), kinds = {}; for (const i of l) { const t = i.type === 'prop' ? 'Objects' : i.type === 'goal' ? 'Objectives' : KINDS[i.type].label; kinds[t] = (kinds[t] || 0) + 1; }
    const along = together().length - l.length;
    p.append(h('h3', { textContent: `${l.length} things selected` }), h('p', { className: 'dim', textContent: Object.entries(kinds).map(([k, n]) => `${k}: ${n}`).join(', ') + (along ? `. With ${along} more inside.` : '.') }),
      h('p', { className: 'dim', textContent: 'Drag any of them to move all. Shift-click takes one out.' }), ...(l.some(i => i.type === 'room') ? [carry()] : []),
      acts(), ...turnFields(l), ...sizeFields(l));
    const doors = l.filter(i => i.type === 'door'); if (doors.length) p.append(h('h4', { textContent: `Look of the ${doors.length > 1 ? doors.length + ' doors' : 'door'}` }), doorPicker(null, k => setDoors(doors, k)));
    const armed = l.filter(i => i.type === 'enemy'); if (armed.length) p.append(h('h4', { textContent: `Weapon of the ${armed.length > 1 ? armed.length + ' enemies' : 'enemy'}` }), weaponPicker(armed.map(i => i.weapon || ''), k => setWeapons(armed, k)), ...areaFields(armed));
    const things = l.filter(i => i.type === 'prop' && !i.thru && (lib.models.get(i.model)?.solid ?? 'none') !== 'none'); if (things.length) p.append(h('h4', { textContent: things.length > 1 ? `Destructible: ${things.length} objects` : 'Destructible: 1 object' }), ...breakFields(things)); worksAs(p, things); return;
  }
  const num = (label, k, o = {}) => field(label, h('input', { type: 'number', step: o.step || 8, value: Math.round((it[k] ?? 0) * 100) / 100, onchange: e => { const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return renderPanel(); edit(() => { const now = clamp(v, o.min ?? -9000, o.max ?? 9000), l = together(); if (l.length > 1 && 'xyz'.includes(k)) { const d = now - it[k]; for (const i of l) i[k] = tidy(i[k] + d); } else if (l.length > 1 && k === 'yaw') turn(l, now - it.yaw, it); else it[k] = now; }); } }));
  const check = (label, k) => field(label, h('input', { type: 'checkbox', checked: !!it[k], onchange: e => edit(() => { it[k] = e.target.checked; }) }));
  const mats = (label, k) => [h('h4', { textContent: `${label}: ${nice(it[k])}` }), h('div', { className: 'swatches' }, ...Object.entries(lib.surfaces).filter(([key]) => key !== 'Invisible' || it.type === 'block').map(([key, s]) => { const b = h('button', { title: nice(key), className: it[k] === key ? 'on' : '', onclick: () => edit(() => { it[k] = key; }) }); b.setAttribute('aria-label', nice(key)); if (s.tex) b.style.backgroundImage = `url(assets/t/${s.tex})`; else b.textContent = 'none'; if (s.grey) b.style.filter = `grayscale(${s.grey})`; return b; }))];
  p.append(h('h3', { textContent: titleOf(it) }), h('h4', { textContent: 'Position' }), num('X', 'x'), num('Y', 'y'), num(it.type === 'ceil' ? 'Floor height' : 'Height', 'z'));
  if (!['light', 'point', 'flag'].includes(it.type)) { p.append(h('h4', { textContent: 'Rotation' }), num(it.type === 'prop' || it.type === 'block' ? 'Turn' : 'Degrees', 'yaw', { step: 15 })); if (it.type === 'prop' || it.type === 'block') p.append(num('Tilt', 'pitch', { step: 15 }), num('Roll', 'roll', { step: 15 })); }
  if (it.type === 'prop') {
    const m = lib.models.get(it.model); p.append(h('h4', { textContent: 'Size' }));
    if (m) {
      const d = S.dims(m);
      for (const [l, k, i] of [['Width', 'sx', 0], ['Depth', 'sy', 1], ['Height', 'sz', 2]]) p.append(field(l, h('input', { type: 'number', step: 4, min: 1, value: Math.round(d[i] * it[k]), onchange: e => { const v = parseFloat(e.target.value) / Math.max(d[i], .1); if (v > 0) edit(() => { it[k] = clamp(v, .05, 20); }); else renderPanel(); } })));
      p.append(field('Overall', h('input', { type: 'number', step: .1, min: .1, value: Math.round(it.sx * 100) / 100, onchange: e => { const v = parseFloat(e.target.value); if (v > 0) edit(() => { it.sx = it.sy = it.sz = clamp(v, .05, 20); }); else renderPanel(); } })), h('p', { className: 'dim', textContent: `From ${m.maps.join(', ')}. ${m.solid === 'none' ? 'You can walk through it.' : ''}` }));
      if (m.solid !== 'none' && !it.thru) { worksAs(p, [it]); if (!it.as) p.append(h('h4', { textContent: 'Destructible' }), ...breakFields([it])); }
    } else p.append(h('p', { textContent: 'This object is not in the library any more. Delete it before building.' }));
  }
  if (it.type === 'goal') {
    const k = G.GOALS[it.kind]; p.append(h('h4', { textContent: 'Objective' }), h('p', { className: 'dim', textContent: k.verb + (it.kind === 'Extract' ? ' when everything else is done. Everyone who is alive has to be in it.' : k.shoot ? '. One hit is enough, by anybody.' : `: hold Space for ${G.goalTime(it)} seconds.`) }));
    if (k.time) p.append(field('Seconds', h('input', { type: 'number', min: 1, max: 120, step: 1, value: G.goalTime(it), onchange: e => { const v = parseFloat(e.target.value); if (v > 0) edit(() => { it.time = clamp(v, .5, 120); if (it.time === k.time) delete it.time; }); else renderPanel(); } })));
    if (it.kind === 'Hostage') p.append(field('Person', h('select', { onchange: e => edit(() => { it.who = e.target.value; }) }, ...Object.entries(G.HOSTAGES).map(([v, n]) => h('option', { value: v, textContent: n, selected: (it.who || 'Shipworker_1') === v }))) ));
    if (G.placed(map, it.kind) > 1) p.append(appearField(it.kind, `In a match, of ${G.placed(map, it.kind)}`));
    if (it.kind === 'Extract') p.append(num('Radius', 'r', { step: 16, min: 80, max: 1000 }));
    p.append(field('Show an arrow', h('input', { type: 'checkbox', checked: it.arrow !== false, title: 'The game shows an arrow above it until it is done', onchange: e => edit(() => { if (e.target.checked) delete it.arrow; else it.arrow = false; }) })));
  }
  if (it.type === 'light') p.append(h('h4', { textContent: 'Light' }), num('Radius', 'radius', { step: 50, min: 50, max: 4000 }), num('Strength', 'bright', { step: .1, min: .05, max: 50 }), ...(it.spot ? [num('Cone', 'spot', { step: 5, min: 5, max: 89 }), num('Direction', 'yaw', { step: 15 }), num('Tilt', 'pitch', { step: 15 })] : []), field('Color', h('input', { type: 'color', value: it.color, onchange: e => edit(() => { it.color = e.target.value; }) })));
  if (resizable(it) && it.type !== 'prop') { p.append(h('h4', { textContent: 'Size' }), num(it.type === 'stairs' || it.type === 'wall' ? 'Length' : 'Width', 'w', { min: 8 }), num(it.type === 'wall' ? 'Thickness' : it.type === 'stairs' ? 'Width' : 'Depth', 'd', { min: 8 })); if (!thin(it)) p.append(num('Tall', 'h', { min: 8, max: 3000 }));
    if (it.type === 'ceil') p.append(num('Above floor', 'h', { min: 8, max: 3000 }), h('p', { className: 'dim', textContent: 'Above floor: how high its underside hangs. Turn on Ceilings at the top to see it all the time.' })); }
  if (it.type === 'enemy') {
    p.append(h('h4', { textContent: 'Weapon' }), weaponPicker([it.weapon || ''], k => setWeapons([it], k)));
    const n = route(it).length; p.append(h('h4', { textContent: 'Patrol' }));
    if (n) p.append(h('p', { className: 'dim', textContent: `Walks a route with ${n} point${n > 1 ? 's' : ''}, ${it.loop && n > 1 ? 'then straight back here and again' : 'there and back'}. Stops when it sees or hears someone.` }), ...(n > 1 ? [check('In a loop', 'loop')] : []),
      field('Wait (seconds)', h('input', { type: 'number', step: 1, min: 0, max: 60, value: it.wait ?? 3, onchange: e => { const v = parseFloat(e.target.value); Number.isFinite(v) ? edit(() => { it.wait = clamp(v, 0, 60); }) : renderPanel(); } })));
    else p.append(h('p', { className: 'dim', textContent: 'Stands still until it sees or hears someone.' }));
    p.append(h('div', { className: 'row' }, h('button', { textContent: n ? 'Add points' : 'Draw a route', onclick: () => drawRoute(it) }), ...(n ? [h('button', { textContent: 'Remove route', onclick: () => edit(() => { map.items = map.items.filter(i => !(i.type === 'point' && i.of === it.id)); }) })] : [])), ...areaFields([it]));
  }
  if (it.type === 'point' && item(it.of)) { const l = route(item(it.of)); p.append(h('p', { className: 'dim', textContent: `Point ${l.indexOf(it) + 1} of ${l.length} on this enemy's route. Drag it, or delete it.` }), h('div', { className: 'row' }, h('button', { textContent: 'Select the enemy', onclick: () => select(it.of) }))); }
  if (it.type === 'flag') p.append(h('h4', { textContent: 'Flag' }), field('Name', h('input', { value: it.name, maxLength: 40, onchange: e => { const v = e.target.value.trim(); v ? edit(() => { it.name = v; }) : renderPanel(); } })), h('h4', { textContent: 'Description' }), h('textarea', { value: it.note || '', placeholder: 'Notes for yourself', 'aria-label': 'Description', onchange: e => edit(() => { it.note = e.target.value; }) }),
    h('p', { className: 'dim', textContent: 'Only for the editor: it is not in the game. The Flags list at the top jumps to it.' }));
  if (isDebug(it)) p.append(h('p', { className: 'dim', textContent: 'Test map starts here instead of at a player spawn, looking along the arrow. It is not saved in the map file and never in the game. Delete it to start at the player spawn again.' }));
  if (it.type === 'entrance') { const n = map.items.filter(i => i.type === 'player' && G.entranceOf(map.items, i) === it).length, two = G.entrances(map.items).length > 1;
    p.append(h('p', { className: 'dim', textContent: `${n} player spawn${n === 1 ? '' : 's'} inside, moved and turned together with it. ${two ? 'In the game, everybody chooses A or B in the F2 menu.' : 'The only entrance: all players start here. Draw a second one to have a choice.'}` }),
      ...(two ? [h('div', { className: 'row' }, h('button', { textContent: `Make it ${it.tag === 'A' ? 'B' : 'A'}`, title: 'Swaps the letters of the two entrances', onclick: () => edit(() => { for (const e of G.entrances(map.items)) e.tag = e.tag === 'A' ? 'B' : 'A'; }) }))] : [])); }
  if (it.type === 'opening') p.append(h('p', { className: 'dim', textContent: 'For a window, raise its height position and make it less tall. For a hole in the floor, place it below the floor and make it wide.' }));
  if (it.type === 'stairs') { p.append(check('Cut above', 'cut'), check('Open underneath', 'open')); const n = G.stairSteps(it); if (it.w / n < it.h / n) p.append(h('p', { className: 'dim', textContent: 'Very steep. Make it longer.' })); }
  if (it.type === 'room') { const n = contents(it).length; p.append(h('h4', { textContent: 'Contents' }), carry(), h('p', { className: 'dim', textContent: !n ? 'Nothing in this room yet.' : ui.carry ? `${n} thing${n > 1 ? 's' : ''} inside: moved, turned, copied and deleted together with the room.` : `${n} thing${n > 1 ? 's' : ''} inside will stay where ${n > 1 ? 'they are' : 'it is'}.` }), h('h4', { textContent: 'Room' })); }
  if (it.type === 'room') p.append(check('Floor', 'hasFloor'), check('Ceiling', 'hasCeil'), num('Light', 'lamps', { step: .25, min: 0, max: 5 }), ...mats('Floor', 'floor'), ...mats('Walls', 'wall'), ...mats('Ceiling', 'ceil'));
  if ('mat' in it) p.append(...mats('Surface', 'mat'));
  if (it.type === 'door') p.append(h('p', { className: 'dim', textContent: G.slides(it) ? 'Opens by itself when a player or an enemy comes near. Drag it along a wall. R lets it slide the other way.' : 'Drag it along a wall. R flips the side it opens to.' }), h('h4', { textContent: 'Look' }), doorPicker(it.kind || 'Plywood', k => setDoors([it], k)));
  p.append(acts());
}
// Can these objects be shot to pieces, and how much do they take?
function breakFields(l) {
  const n = l.filter(i => i.breaks).length, known = l.every(i => G.BREAKS[i.model]), out = [field('Can be destroyed', h('input', { type: 'checkbox', checked: n === l.length, indeterminate: n > 0 && n < l.length, onchange: e => edit(() => { for (const i of l) if (e.target.checked) i.breaks = true; else { delete i.breaks; delete i.tough; } }) }))];
  if (n) out.push(field('Strength', h('select', { onchange: e => edit(() => { for (const i of l) if (i.breaks) { if (e.target.value === 'normal') delete i.tough; else i.tough = e.target.value; } }) }, ...Object.entries(G.TOUGH).map(([k, [t]]) => h('option', { value: k, textContent: t, selected: (l.find(i => i.breaks).tough || 'normal') === k })))),
    h('p', { className: 'dim', textContent: known ? 'Breaks with the effect it has in the game\u2019s own maps.' : 'The game has no effect of its own for this, so the closest one is used.' }));
  return out;
}
// An object can work like a floor or like stairs from the Build tab: it.as.
function worksAs(p, l) {
  l = l.filter(i => !i.breaks); if (!l.length) return; const steps = l.filter(i => lib.models.get(i.model)?.flights), now = l.every(i => (i.as || '') === (l[0].as || '')) ? l[0].as || '' : '?';
  const choose = v => edit(() => { for (const i of v === 'stairs' ? steps : l) { delete i.as; delete i.flights; delete i.cut; if (v) i.as = v; if (v === 'stairs') { i.flights = lib.models.get(i.model).flights; i.cut = true; } } });
  p.append(h('h4', { textContent: 'Works as' }), field('In the map', h('select', { onchange: e => choose(e.target.value) }, ...(now === '?' ? [h('option', { value: '?', textContent: 'different', selected: true, disabled: true })] : []),
    ...[['', 'Object'], ['floor', 'Floor'], ['stairs', 'Stairs']].map(([v, t]) => h('option', { value: v, textContent: t, selected: v === now, disabled: v === 'stairs' && !steps.length })))));
  const up = l.filter(i => i.as === 'stairs'), tilt = up.some(i => i.pitch || i.roll);
  if (up.length) p.append(field('Cut above', h('input', { type: 'checkbox', checked: up.every(i => i.cut), onchange: e => edit(() => { for (const i of up) i.cut = e.target.checked; }) })));
  p.append(h('p', { className: 'dim', textContent: tilt ? 'Tilted objects do not work as stairs. Set Tilt and Roll to 0.' : now === 'stairs' ? 'You walk on it smoothly, enemies and their routes use it, and it cuts the floor above.' : now === 'floor' ? 'Spawns, route points and other things can stand on it.'
    : steps.length ? 'Choose Stairs, so that enemies and their routes use it.' : 'No steps were found in this model, so it can only be a floor.' }));
}
// How many of the placed objectives of one kind are in a match. Empty: all.
function appearField(kind, label) {
  const n = G.placed(map, kind), usual = kind === 'Extract' ? 1 : n;       // so many without a number
  if (n < 2) return field(label, h('input', { type: 'number', value: 1, disabled: true, title: 'Place more of them to choose how many appear' }));
  return field(label, h('input', { type: 'number', min: 1, max: n, step: 1, placeholder: kind === 'Extract' ? '1' : `all ${n}`, value: map.appear?.[kind] ?? '', title: `So many appear in a match, at random. Empty: ${kind === 'Extract' ? 'one' : 'all'}`, onchange: e => {
    const v = Math.round(parseFloat(e.target.value)); map.appear = { ...map.appear }; if (v > 0 && Math.min(v, n) !== usual) map.appear[kind] = Math.min(v, n); else delete map.appear[kind]; if (!Object.keys(map.appear).length) delete map.appear; setDirty(true); renderMenu(); renderPanel(); } }));
}
const carry = () => field('Take along', h('input', { type: 'checkbox', checked: ui.carry, onchange: e => { ui.carry = e.target.checked; store.set('carry', ui.carry); mark(); renderPanel(); } }));
const setDoors = (l, k) => { ui.door = k; edit(() => { for (const d of l) { if (k === 'Plywood') delete d.kind; else d.kind = k; roomy(d); } }); };
function doorPicker(now, choose) {
  const list = slide => h('div', { className: 'grid' }, ...Object.entries(G.DOORS).filter(([, d]) => !!d.slide === slide).map(([k, d]) => {
    const b = h('button', { className: 'thumb' + (k === now ? ' on' : ''), title: d.name, onclick: () => choose(k) }, h('div', { className: 'ph' }), h('span', { textContent: d.name })); b.model = lib.models.get(d.model); queue.push(b); setTimeout(shoot); return b;
  }));
  return h('div', {}, h('h5', { textContent: 'Hinged: opens with Space' }), list(false), h('h5', { textContent: 'Sliding: opens by itself' }), list(true));
}
const nice = k => (k || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, c => c.toUpperCase());

// ---------- files, building, testing ----------
let toastT; function toast(t) { $('toast').textContent = t; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 3500); }
async function api(path, body) {
  let r; try { r = await fetch('/api/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); } catch { throw new Error('The map maker window was closed. Start map-maker.bat again; your work is kept here.'); }
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d;
}
const validName = n => /^[A-Za-z][A-Za-z0-9_]{0,13}$/.test(n);
let savedAs = null;
async function save() {
  const n = $('name').value.trim(); if (!validName(n)) { toast('Use letters, digits and _ for the name, starting with a letter.'); $('name').focus(); return false; }
  try {
    if (n !== savedAs && (await api('maps')).some(x => x.toLowerCase() === n.toLowerCase()) && !await ask(`Replace the saved map "${n}"?`, 'Replace')) return false;
    map.name = n; await api('maps/' + n, clean(map)); keepDebug(); savedAs = n; setDirty(false); store.set('last', n); toast(`Saved "${n}"`); return true;
  } catch (e) { toast(e.message); return false; }
}
function dialog(...kids) { const d = $('dlg'); d.replaceChildren(...kids); if (!d.open) d.showModal(); return d; }
const ask = (text, yes) => new Promise(done => { const d = dialog(h('p', { textContent: text }), h('div', { className: 'row' }, h('button', { className: 'go', textContent: yes, onclick: () => { d.close(); done(true); } }), h('button', { textContent: 'Cancel', onclick: () => { d.close(); done(false); } }))); d.oncancel = () => done(false); });
const leave = async () => !dirty || await ask('You have changes that are not saved. Continue without saving them?', 'Discard changes');
async function load(n) { setMap(await api('maps/' + n)); savedAs = n; store.set('last', n); }

$('save').onclick = save;
$('new').onclick = async () => { if (await leave()) { savedAs = null; setMap(starter(), false); setTool(null); } };
$('open').onclick = async () => {
  if (!await leave()) return;
  try {
    const l = await api('maps'), own = await fetch('stock/index.json').then(r => r.ok ? r.json() : []).catch(() => []);
    const d = dialog(h('h3', { textContent: 'Open a map' }), h('h4', { textContent: 'Your maps' }), l.length ? h('div', { className: 'files' }, ...l.map(n => h('button', { textContent: n, onclick: () => { d.close(); load(n).catch(e => toast(e.message)); } }))) : h('p', { textContent: 'No saved maps yet.' }),
      ...(own.length ? [h('h4', { textContent: "The game's maps, to change" }), h('div', { className: 'files' }, ...own.map(s => h('button', { textContent: s.title, title: `${s.prop} objects, ${s.door} doors, ${s.enemy} enemy spawns`, onclick: () => { d.close(); stock(s).catch(e => toast(e.message)); } }))), h('p', { className: 'dim', textContent: 'You get your own copy. The map in the game stays as it is.' })] : []),
      h('div', { className: 'row' }, h('button', { textContent: 'Cancel', onclick: () => d.close() })));
  } catch (e) { toast(e.message); }
};
async function stock(s) {                     // a copy of one of the game's own maps, under a new name
  toast(`Loading ${s.title}\u2026`); const m = await fetch(`stock/${s.name}.json`).then(r => { if (!r.ok) throw new Error('This map is missing. Start map-maker.bat again.'); return r.json(); }), taken = (await api('maps')).map(x => x.toLowerCase());
  let n = 'My' + s.name; for (let i = 2; taken.includes(n.toLowerCase()); i++) n = 'My' + s.name + i;
  savedAs = null; ui.level = 0; setTool(null); setMap({ ...m, name: n }); setDirty(true); toast('Loading the objects\u2026'); await Promise.all([...new Set(m.items.filter(i => i.type === 'prop').map(i => i.model))].map(S.model)); await new Promise(r => setTimeout(r, 150)); fit(); toast(`${s.title}: ${s.prop} objects. Save keeps it as your map "${n}".`);
}
$('undo').onclick = () => step(past, future); $('redo').onclick = () => step(future, past);
$('name').oninput = () => setDirty(true); $('snap').value = ui.snap; $('snap').onchange = e => { ui.snap = +e.target.value; }; $('walls').checked = ui.walls; $('walls').onchange = e => { ui.walls = e.target.checked; visibility(); mark(); }; $('upper').checked = ui.upper; $('upper').onchange = e => { ui.upper = e.target.checked; visibility(); }; $('ceil').onchange = e => { ui.ceil = e.target.checked; visibility(); }; $('measure').checked = false; $('measure').onchange = e => setMeasure(e.target.checked);
function setLevel(n) { ui.level = n; $('level').value = n + 1; visibility(); hint(); }      // shown from 1: the ground floor
$('level').oninput = e => { const v = e.target.valueAsNumber; if (Number.isInteger(v)) { ui.level = v - 1; visibility(); hint(); } }; $('level').onchange = e => { const v = e.target.valueAsNumber; setLevel(Number.isFinite(v) ? Math.round(v) - 1 : ui.level); };
// The list of flags at the top. Choosing one brings the camera there and shows its description.
function flagList() {
  const l = flags().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), k = l.map(f => f.id + f.name).join('|'), s = $('flags'); if (s.dataset.k === k) return; s.dataset.k = k;
  s.replaceChildren(h('option', { value: '', textContent: l.length ? `Go to (${l.length})` : 'none yet' }), ...l.map(f => h('option', { value: f.id, textContent: f.name }))); s.value = ''; s.disabled = !l.length;
}
$('flags').onchange = e => { const f = item(+e.target.value); e.target.value = ''; e.target.blur(); if (f) { setTool(null); setLevel(G.levelOf(map, f.z, 0)); select(f.id); flyTo(f, -Math.PI / 4); } };
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => setView(b.dataset.v));
document.querySelectorAll('[data-g]').forEach(b => b.onclick = () => setGizmo(b.dataset.g));
$('spawn').onclick = toSpawn; document.querySelectorAll('[data-o]').forEach(b => b.onclick = () => setAround(b.dataset.o));
// The edge of the left menu can be dragged. The width is remembered.
{
  const nav = document.querySelector('nav'), edge = $('edge'), usual = 282; let from = null, wide = usual;
  const width = v => { nav.style.width = clamp(v, 220, Math.max(220, Math.min(900, innerWidth - 252 - 300))) + 'px'; }, keep = v => { wide = v; width(v); store.set('menu', v); };
  width(wide = store.get('menu', usual)); addEventListener('resize', () => width(wide));      // a small window only narrows it for as long as it is small
  edge.onpointerdown = e => { if (e.button) return; from = { x: e.clientX, w: nav.offsetWidth }; edge.setPointerCapture(e.pointerId); edge.classList.add('on'); };
  edge.onpointermove = e => { if (from) width(from.w + e.clientX - from.x); };
  edge.onpointerup = edge.onpointercancel = () => { if (!from) return; const moved = nav.offsetWidth !== from.w; from = null; edge.classList.remove('on'); if (moved) keep(nav.offsetWidth); };
  edge.ondblclick = () => keep(usual);
  edge.onkeydown = e => { const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); width(nav.offsetWidth + d); keep(nav.offsetWidth); } };
}
document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { ui.tab = b.dataset.t; setTool(null); renderMenu(); });

$('build').onclick = async () => {
  const issues = renderMapTab(document.createElement('div')).filter(i => i.stop);
  if (issues.length) { ui.tab = 'map'; ui.open.check = true; ui.hiddenOpen ||= issues.some(p => hiddenChecks.has(checkType(p))); renderMenu(); document.querySelector('[data-part=check]')?.scrollIntoView(); return toast('Fix the red items in the list first.'); }
  if (!await save()) return;
  const log = h('pre'), title = h('h3', { textContent: `Building "${map.name}"` }), info = h('p', { className: 'dim', textContent: 'This takes 2 to 3 minutes, much longer for a copy of a game map. An Unreal Editor window opens and closes by itself: leave it alone. You can keep editing meanwhile.' }), row = h('div', { className: 'row' }), n = map.name;
  const d = dialog(title, info, log, row); row.append(h('button', { textContent: 'Hide', onclick: () => d.close() }));
  try { await api('build/' + n, { ...G.compile(clean(map)), counts: enemyCounts() }); } catch (e) { info.textContent = e.message; }
  $('build').disabled = true;
  const tick = async () => {
    let b; try { b = await api('build'); } catch (e) { info.textContent = e.message; $('build').disabled = false; return; }
    log.textContent = b.log.map(friendly).filter(Boolean).join('\n'); log.scrollTop = 1e6; if (b.running) return setTimeout(tick, 1000);
    $('build').disabled = false; title.textContent = b.ok ? `"${b.map}" is ready` : 'The build failed';
    info.textContent = b.ok ? 'Play it now, or later with play.bat, alone or with friends. Friends need the new file share\\TDX_Maps.zip after every build.' : 'Your map is safe. The last lines below say what went wrong.';
    row.replaceChildren(...(b.ok ? [h('button', { className: 'go', textContent: 'Play in the game', onclick: () => api('play/' + b.map, {}).then(() => toast('Starting the game…'), e => toast(e.message)) })] : []), h('button', { textContent: 'Close', onclick: () => d.close() }));
    if (!d.open) toast(title.textContent);
  };
  tick();
};
const STEPS = [[/^sent: MAP IMPORTADD.*-part[1-9]/, ''], [/^sent: MAP IMPORTADD/, 'Placed everything in the Unreal editor'], [/^sent: MAP REBUILD/, 'Built walls and floors'], [/^sent: BUILDPATHS/, 'Worked out where enemies can walk'], [/^sent: BUILDLIGHTING/, 'Calculating light and shadows. This is the longest step.'], [/^sent: still/, null], [/^sent: @SAVEAS/, 'Saved'], [/^(sent: @CLICK|sent: @MENU|SAVED|checked:|closed drops:)/, ''], [/^walkways:/, null, 'Checked the walkways: '], [/^patrols:/, null, 'Enemies with a route: '], [/^weapons:/, null, 'Enemies with a chosen weapon: '], [/^cooked for PCServer/, 'Packed the server version'], [/^cooked for PC$/, 'Packed the game version'], [/^installed .*_(Doors|Spawn)/, ''], [/^installed/, 'Copied into the game'], [/^READY/, 'Done']];
const friendly = l => { const s = STEPS.find(([r]) => r.test(l)); return !s ? l : s[2] ? s[2] + l.slice(l.indexOf(' ') + 1) : s[1] ?? l.slice(6).replace(/^./, c => c.toUpperCase()); };
let playing = false;
$('test').onclick = async () => {
  if (!map.items.some(i => i.type === 'player' || isDebug(i))) { ui.tab = 'spawns'; renderMenu(); return toast('Place a player spawn first.'); }
  setTool(null); playing = true;
  try { await playTest(map, renderer, store); } catch (e) { console.error(e); toast('The test stopped: ' + e.message); $('play').hidden = true; }
  $('view3d').append(canvas); playing = false; resize(); draw();
};
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

// ---------- start ----------
try {
  await S.loadLibrary(draw); await loadLeaf('Plywood');
  const draft = store.get('draft'), last = store.get('last'); resize();
  if (draft?.items) { setMap(draft); setDirty(true); toast('Your unsaved work is back.'); }
  else try { if (!last) throw 0; await load(last); } catch { setMap(starter()); }
  setView('2d'); setGizmo('move'); setAround(ui.around, true); buttons(); fit();
  window.tdx = { map: () => map, picks, together, choose, cancel: () => setTool(null), screen: (x, y, z = 0) => { const v = V(x, y, z).project(cam), r = canvas.getBoundingClientRect(); return [Math.round(r.left + (v.x + 1) / 2 * r.width), Math.round(r.top + (1 - v.y) / 2 * r.height)]; }, setMap, select, setView, setTool, draw, fly, flyBy, edit, gizmo, G, S, scene, get cam() { return cam; }, get orbit() { return ui.view === '2d' ? oTop : oPersp; }, middle, setLevel };      // for automated checks
} catch (e) { console.error(e); dialog(h('h3', { textContent: 'The map maker could not start' }), h('p', { textContent: e.message })); }
