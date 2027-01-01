// The walk-around test: first person, with the game's own sizes and speeds (from its TDPawn defaults and settings).
import * as THREE from 'three';
import { MeshBVH } from './vendor/three-mesh-bvh.js';
import * as G from './geometry.js';
import * as S from './scene.js';

const P = { radius: 34, stand: 180, crouch: 144, eyeStand: 150, eyeCrouch: 129.6, step: 30, run: 400, walk: .5, sprint: 1.5, crouchPct: .375, strafe: .5, back: .4, accel: 2048, gravity: 750, floorZ: .7, fov: 80, jump: 420, lean: 15 };
const $ = id => document.getElementById(id), V = S.V;

function tris(list) {                                 // {pos, idx, matrix} pieces -> one collision mesh
  const pos = [], idx = [], v = new THREE.Vector3();
  for (const { pos: p, idx: ix, matrix } of list) {
    const b = pos.length / 3;
    for (let i = 0; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(matrix); pos.push(v.x, v.y, v.z); }
    for (const k of ix) idx.push(k + b);
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return new MeshBVH(g);
}

export async function buildWorld(map) {
  const scene = new THREE.Scene(), pieces = [], doors = [], enemies = [], goals = []; scene.background = G.SKIES[map.sky] ? S.sky(map.sky) : new THREE.Color(0x05070a);
  for (const b of G.solids(map.items)) {
    const m = S.solidMesh(b); m.updateMatrixWorld(); m.matrixAutoUpdate = false; if (b.mat !== 'Invisible') scene.add(m);
    pieces.push({ pos: m.geometry.attributes.position.array, idx: m.geometry.index.array, matrix: m.matrixWorld });
  }
  for (const it of G.climbs(map.items)) if (G.ramp(it)) {       // what feet touch on stairs, as in the game
    const side = G.ramp(it).map(([x, z]) => [-1, 1].map(k => { const [px, py] = G.rot(x, k * it.d / 2, it.yaw || 0); return [it.x + px, it.z + z, it.y + py]; })).flat();
    const e = side.length - 2, t = e - 2;                 // the slope and the flat end
    pieces.push({ pos: side.flat(), idx: [0, 1, e + 1, 0, e + 1, e, e, e + 1, t + 1, e, t + 1, t], matrix: new THREE.Matrix4() });
  }
  const breaks = [], here = new Set(G.draw(map));       // the objectives of this round
  // Equal objects are drawn in one go, which keeps the big maps of the game fluent. Mirrored ones need a group of their own.
  const sets = new Map(), flip = new THREE.Matrix4().makeScale(-1, 1, 1);
  await Promise.all([...new Set(map.items.filter(i => i.type === 'prop').map(i => i.model))].map(S.model));
  for (const it of map.items) if (it.type === 'prop') {
    const m = await S.model(it.model); if (!m) continue;
    if (G.breakable(it) && m.solid) {              // on its own, so that it can go
      const o = new THREE.Mesh(m.g, S.matsOf(it, m).map(x => x.clone())); o.matrixAutoUpdate = false; o.matrix.copy(S.matrix(it)); o.userData.shared = true; scene.add(o);
      breaks.push({ it, mesh: o, solid: tris([{ ...m.solid, matrix: o.matrix }]), left: G.toughness(it) / 70, all: G.toughness(it) / 70, keep: !!G.BREAKS[it.model]?.keep }); continue;
    } const at = S.matrix(it), mirror = at.determinant() < 0, k = it.model + mirror + JSON.stringify(it.mats || 0);
    if (!sets.has(k)) sets.set(k, { m, it, mirror, list: [] }); sets.get(k).list.push(at); if (m.solid && !it.thru) pieces.push({ ...m.solid, matrix: at });
  }
  for (const { m, it, mirror, list } of sets.values()) {
    const o = new THREE.InstancedMesh(m.g, S.matsOf(it, m), list.length); list.forEach((q, i) => o.setMatrixAt(i, mirror ? flip.clone().multiply(q) : q)); if (mirror) { o.matrixAutoUpdate = false; o.matrix.copy(flip); } o.userData.shared = true; scene.add(o);
  }
  for (const it of map.items) {
    if (it.type === 'goal' && G.GOALS[it.kind] && here.has(it)) {
      const k = G.GOALS[it.kind], g = await S.goal(it); g.position.copy(V(it.x, it.y, it.z)); g.rotation.y = -(it.yaw || 0) * Math.PI / 180; if (it.kind === 'Extract') { g.scale.set(it.r || 200, 60, it.r || 200); g.visible = false; }
      scene.add(g); g.updateMatrixWorld(true); for (const q of g.userData.parts) if (q.solid) pieces.push({ ...q.solid, matrix: q.mesh.matrixWorld });
      goals.push({ it, k, g, parts: g.userData.parts, at: k.at && G.goalSpot(it), need: G.goalTime(it), t: 0, done: false });
    } else if (it.type === 'enemy') {
      const f = S.figure('enemy'); f.position.copy(V(it.x, it.y, it.z)); f.rotation.y = -it.yaw * Math.PI / 180; scene.add(f);
      const r = G.route(map.items, it), stops = r ? r.stops : [it];
      if (r && !r.loop) stops.push(...stops.slice(1, -1).reverse());       // there and back
      enemies.push({ x: it.x, y: it.y, z: it.z, f, stops, next: 0, wait: it.wait ?? 3, left: it.wait ?? 3 });
    } else if (it.type === 'door') {
      const g = new THREE.Group(), leaf = await S.doorLeaf(it.kind, G.doorDrop(map, it)); g.add(leaf); g.position.copy(V(it.x, it.y, it.z)); g.rotation.y = -it.yaw * Math.PI / 180; scene.add(g); g.updateMatrixWorld(true);
      const u = leaf.userData, d = { it, g, leaf, t: 0, open: false, solid: null, slide: u.slide };
      if (d.slide) {                                // opens by itself: its frame is part of the building, only the leaf moves
        for (const f of u.fixed) pieces.push({ ...f.solid, matrix: f.mesh.matrixWorld });
        d.refresh = () => { u.leaf.position.x = -d.t * d.slide; g.updateMatrixWorld(true); d.solid = tris(u.moving.map(m => ({ ...m.solid, matrix: m.mesh.matrixWorld }))); };
        d.refresh(); doors.push(d); continue;
      }
      d.refresh = () => { leaf.rotation.y = d.t * 92.8 * Math.PI / 180; g.updateMatrixWorld(true); d.solid = tris([{ ...leaf.userData.solid, matrix: leaf.userData.mesh.matrixWorld }]); };
      d.refresh(); doors.push(d);
    }
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a857c, 1.15));
  const lamps = G.lights(map.items).map(l => ({ ...l, p: V(l.x, l.y, l.z) }));
  return { scene, world: tris(pieces), doors, enemies, goals, breaks, win: map.win, lamps, fixed: pieces.length };
}

// Sliding doors open for whoever comes near and close when nobody is left, as in the game. me: the player's body, if there is one.
export function sense(w, me) {
  const near = (d, x, y, z) => Math.hypot(d.it.x - x, d.it.y - y) < G.SENSOR + P.radius && z < d.it.z + 256 && z + P.stand > d.it.z;
  for (const d of w.doors) if (d.slide) d.open = !!me && near(d, me.pos.x, me.pos.z, me.pos.y) || w.enemies.some(e => near(d, e.x, e.y, e.z));
}
// Objectives: the one within reach, working on it, and what is left to do.
const reach = (q, me) => q.at && !q.done && Math.hypot(q.at.x - me.pos.x, q.at.y - me.pos.z) < q.at.r + P.radius && me.pos.y < q.at.z + 60 && me.pos.y + P.stand > q.at.z - 60;
export const nearGoal = (w, me) => w.goals.find(q => reach(q, me));
function finish(q) { q.done = true; for (const p of q.parts) if (p.when) p.mesh.visible = p.when === 'off'; }
export function work(w, me, dt, using) {
  const now = using && nearGoal(w, me); for (const q of w.goals) if (q !== now) q.t = 0;
  if (now && (now.t += dt) >= now.need) finish(now);
  const zones = w.goals.filter(q => q.it.kind === 'Extract'), rest = w.goals.filter(q => !zones.includes(q) && !q.done).length; if (rest || zones.some(z => z.done)) return;
  for (const zone of zones) { zone.g.visible = true; if (Math.hypot(zone.it.x - me.pos.x, zone.it.y - me.pos.z) < (zone.it.r || 200) + P.radius && Math.abs(zone.it.z - me.pos.y) < 200) zone.done = true; }
}
export function shoot(w, me) {                      // hard drives: the nearest one in the line of sight
  const cos = Math.cos(me.pitch), dir = new THREE.Vector3(-Math.sin(me.yaw) * cos, Math.sin(me.pitch), -Math.cos(me.yaw) * cos), from = me.pos.clone(); from.y += me.eye;
  const ray = new THREE.Raycaster(from, dir), hitAt = me.cast(from, dir, 1e5), wall = hitAt?.distance ?? Infinity;
  const b = w.breaks.find(q => q.solid && q.solid === hitAt?.of);       // a bullet does about 70 damage
  if (b && --b.left <= b.all / 2) { for (const m of b.mesh.material) m.color.multiplyScalar(b.left <= 0 && b.keep ? .15 : .75); if (b.left <= 0 && !b.keep) { b.mesh.visible = false; b.solid = null; } }
  const hit = w.goals.filter(q => q.k.shoot && !q.done).map(q => ({ q, d: ray.intersectObjects(q.parts.filter(p => p.when === 'on').map(p => p.mesh))[0]?.distance ?? Infinity })).sort((a, b) => a.d - b.d)[0];
  if (hit && hit.d < Infinity && hit.d < wall + 5) finish(hit.q);
}
export function todo(w) {
  if (!w.goals.length) return ''; const zones = w.goals.filter(q => q.it.kind === 'Extract'), l = w.goals.filter(q => !zones.includes(q)), done = l.filter(q => q.done).length;
  if (done < l.length) return `Objectives ${done} of ${l.length}. Next: ${l.find(q => !q.done).k.verb.toLowerCase()}`;
  return zones.length && !zones.some(z => z.done) ? `All objectives done. Go to ${zones.length > 1 ? 'one of the green zones' : 'the green zone'}` : w.win === 'objectives' || !w.enemies.length ? 'Mission complete' : 'All done. In the game, all enemies must be dead too';
}
const SPEED = d => d.slide ? 1.3 : 1;                  // the game's own

// Enemies with a route walk it, in straight lines and through doors: only a rough picture of the game, where they find their own way.
export function patrol(w, dt, me) {
  const down = new THREE.Vector3(0, -1, 0);
  for (const e of w.enemies) {
    if (e.stops.length < 2 || !w.world || me && Math.abs(me.pos.y - e.z) < 170 && Math.hypot(me.pos.x - e.x, me.pos.z - e.y) < 90) continue;      // it waits when the player is in the way
    if (e.left > 0) { e.left -= dt; continue; }
    const q = e.stops[e.next], dx = q.x - e.x, dy = q.y - e.y, far = Math.hypot(dx, dy), go = P.run * P.walk * dt;
    if (far <= go) { Object.assign(e, { x: q.x, y: q.y, z: q.z, next: (e.next + 1) % e.stops.length, left: e.wait }); }
    else {
      e.x += dx / far * go; e.y += dy / far * go; e.f.rotation.y = -Math.atan2(dy, dx);
      const hit = w.world.raycastFirst(new THREE.Ray(V(e.x, e.y, e.z + 60), down), THREE.DoubleSide); if (hit && hit.distance < 130) e.z = hit.point.y;      // up and down the stairs
    }
    e.f.position.copy(V(e.x, e.y, e.z));
  }
}

export class Walker {                                 // the player's body; no drawing here, so it can be checked on its own
  constructor(w, spawn) { this.w = w; this.pos = V(spawn.x, spawn.y, spawn.z + 2); this.vel = new THREE.Vector3(); this.yaw = -spawn.yaw * Math.PI / 180 - Math.PI / 2; this.pitch = 0; this.height = P.stand; this.eye = P.eyeStand; this.ground = false; this.lean = 0; }
  bvhs() { return [this.w.world, ...this.w.breaks.map(b => b.solid), ...this.w.doors.filter(d => d.t === 0 || d.t === 1).map(d => d.solid)].filter(Boolean); }
  cast(o, dir, far) { const r = new THREE.Ray(o, dir); let best = null; for (const b of this.bvhs()) { const h = b.raycastFirst(r, THREE.DoubleSide); if (h && h.distance <= far && (!best || h.distance < best.distance)) { best = h; best.of = b; } } return best; }
  floor(reach) {                                      // highest walkable ground under the feet
    let y = -Infinity; const down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI / 4, r = i === 8 ? 0 : P.radius * .7; o.set(this.pos.x + Math.cos(a) * r, this.pos.y + P.step + 1, this.pos.z + Math.sin(a) * r);
      const h = this.cast(o, down, P.step + 1 + reach); if (h && Math.abs(h.face.normal.y) >= P.floorZ) y = Math.max(y, h.point.y);
    }
    return y;
  }
  headroom(height) { const up = new THREE.Vector3(0, 1, 0), o = new THREE.Vector3(); for (let i = 0; i < 5; i++) { const a = i * Math.PI / 2, r = i === 4 ? 0 : P.radius * .7; o.set(this.pos.x + Math.cos(a) * r, this.pos.y + P.step, this.pos.z + Math.sin(a) * r); if (this.cast(o, up, height - P.step)) return false; } return true; }
  push() {                                            // moves the body out of walls; anything up to step height is stepped on
    const seg = new THREE.Line3(), box = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (let k = 0; k < 4; k++) {
      let moved = false; const r = P.radius;
      seg.start.set(this.pos.x, this.pos.y + P.step + r, this.pos.z); seg.end.set(this.pos.x, this.pos.y + Math.max(this.height - r, P.step + r + 1), this.pos.z);
      box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end).expandByScalar(r);
      for (const bvh of this.bvhs()) bvh.shapecast({
        intersectsBounds: q => q.intersectsBox(box),
        intersectsTriangle: t => {
          const dist = t.closestPointToSegment(seg, a, b); if (dist >= r) return;
          d.copy(b).sub(a); if (d.lengthSq() < 1e-8) return; d.normalize(); const depth = r - dist;
          if (d.y < -.7) { if (this.vel.y > 0) this.vel.y = 0; if (!this.ground) { this.pos.y -= depth; seg.start.y -= depth; seg.end.y -= depth; } return; }
          const f = Math.hypot(d.x, d.z); if (f < .05) return;
          const x = d.x / f * depth, z = d.z / f * depth; this.pos.x += x; this.pos.z += z; seg.start.x += x; seg.end.x += x; seg.start.z += z; seg.end.z += z; moved = true;
        },
      });
      for (const e of this.w.enemies) { const dx = this.pos.x - e.x, dz = this.pos.z - e.y, q = Math.hypot(dx, dz); if (q < 2 * r && q > .01 && Math.abs(e.z - this.pos.y) < 170) { this.pos.x = e.x + dx / q * 2 * r; this.pos.z = e.y + dz / q * 2 * r; } }
      if (!moved) break;
    }
  }
  tick(dt, k) {                                       // k: {f, r, run, sprint, crouch, jump, lean}
    if (k.crouch) this.height = P.crouch; else if (this.height < P.stand && this.headroom(P.stand)) this.height = P.stand;
    const crouched = this.height < P.stand;
    const want = new THREE.Vector3(Math.cos(this.yaw) * k.r - Math.sin(this.yaw) * k.f, 0, -Math.sin(this.yaw) * k.r - Math.cos(this.yaw) * k.f), len = want.length();
    let speed = 0;
    if (len) { want.divideScalar(len); const ahead = k.f / Math.hypot(k.f, k.r); speed = P.run * (ahead > .5 ? 1 : ahead > -.5 ? P.strafe : P.back) * (crouched ? P.crouchPct : k.run ? k.sprint ? P.sprint : 1 : P.walk); }
    const flat = new THREE.Vector3(this.vel.x, 0, this.vel.z), diff = want.multiplyScalar(speed).sub(flat), max = P.accel * dt * (this.ground ? 1 : .05);
    if (diff.length() > max) diff.setLength(max); flat.add(diff); this.vel.x = flat.x; this.vel.z = flat.z;
    if (this.ground && k.jump) { this.vel.y = P.jump; this.ground = false; }
    if (!this.ground) this.vel.y = Math.max(this.vel.y - P.gravity * dt, -4000);
    const n = Math.max(1, Math.ceil(Math.max(flat.length(), Math.abs(this.vel.y)) * dt / 12));
    for (let i = 0; i < n; i++) {
      this.pos.addScaledVector(this.vel, dt / n); this.push();
      if (this.vel.y <= 0) {
        const y = this.floor(this.ground ? P.step : 2);
        if (y > -Infinity && (this.ground || y >= this.pos.y - 2)) { this.pos.y = y; this.vel.y = 0; this.ground = true; } else this.ground = false;
      }
    }
    this.eye += ((crouched ? P.eyeCrouch : P.eyeStand) - this.eye) * Math.min(1, dt * 10);
    this.lean += ((k.lean || 0) - this.lean) * Math.min(1, dt * 9);
  }
  door() {                                            // the door within reach that the player looks at
    let best = null, bd = 190; const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    for (const d of this.w.doors) { if (d.slide) continue; const x = d.it.x - this.pos.x, z = d.it.y - this.pos.z, q = Math.hypot(x, z); if (q < bd && Math.abs(d.it.z - this.pos.y) < 120 && (q < 70 || (x * fx + z * fz) / q > .4)) { best = d; bd = q; } }
    return best;
  }
}

export async function playTest(map, renderer, store) {
  const w = await buildWorld(map), start = map.items.find(i => i.type === 'debug') || map.items.find(i => i.type === 'player'), me = new Walker(w, start);      // the editor's debug spawn goes first
  const cam = new THREE.PerspectiveCamera(P.fov, 1, 3, 30000), box = $('play'), canvas = renderer.domElement, keys = new Set(), ac = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ac.signal });
  cam.rotation.order = 'YXZ';
  const lamps = Array.from({ length: Math.min(6, w.lamps.length) }, () => { const l = new THREE.PointLight(0xffffff, 1, 1000, 0); w.scene.add(l); return l; });
  box.hidden = false; box.prepend(canvas); $('start').hidden = false;
  const fit = () => { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.fov = 2 * Math.atan(Math.tan(P.fov * Math.PI / 360) / cam.aspect) * 180 / Math.PI; cam.updateProjectionMatrix(); }; fit(); on(window, 'resize', fit);
  $('p-run').checked = store.get('run', false); $('p-jump').checked = store.get('jump', false);
  $('p-run').onchange = e => store.set('run', e.target.checked); $('p-jump').onchange = e => store.set('jump', e.target.checked);
  const bottom = Math.min(0, ...map.items.map(i => i.z || 0)) - 3000;      // below this one has fallen out of the map
  let live = false, free = false, done; const finished = new Promise(r => { done = r; });
  // The mouse has to be locked, or turning ends at the edge of the screen. After Esc the browser refuses that for more than a second, so it is asked again
  // until it works. Raw movement where there is any: the ordinary way sometimes jumps back. free: no lock at all (some embedded browsers), hold a button to look.
  const wait = ms => new Promise(r => setTimeout(r, ms)), locked = () => document.pointerLockElement === canvas; let asking = false;
  const ask = async () => { try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch (e) { if (e.name !== 'NotSupportedError') return; try { await canvas.requestPointerLock(); } catch { } } };
  const lock = async () => {
    if (asking || locked()) return; asking = true;
    for (let i = 0; i < 6 && live && !locked(); i++) { if (i) await wait(350); await ask(); if (!locked()) await wait(50); }
    asking = false; free = live && !locked(); if (locked() && !live) document.exitPointerLock();
  };
  const go = () => { keys.clear(); live = true; $('start').hidden = true; lock(); };
  const pause = () => { live = false; keys.clear(); $('start').hidden = false; $('p-go').textContent = 'Continue'; };
  $('p-go').textContent = 'Start'; $('p-go').onclick = go; $('p-exit').onclick = () => done(); $('p-go').focus();
  on(document, 'pointerlockchange', () => { if (locked()) free = false; else if (live && !asking) pause(); });
  on(document, 'mousemove', e => { if (live && (locked() || free && e.buttons) && Math.abs(e.movementX) < innerWidth / 2) { me.yaw -= e.movementX * .0022; me.pitch = Math.max(-1.5, Math.min(1.5, me.pitch - e.movementY * .0022)); } });
  on(document, 'mousedown', e => { if (!live) return; if (!locked()) lock(); if (e.button === 0) shoot(w, me); });
  on(window, 'keydown', e => { if (!live) { if (e.code === 'Escape') done(); return; } e.preventDefault(); if (e.code === 'Escape') return pause(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') { const d = me.door(); if (d && (d.t === 0 || d.t === 1)) d.open = !d.open; } });
  on(window, 'keyup', e => keys.delete(e.code)); on(window, 'blur', () => keys.clear());
  let last = performance.now(), raf = 0, tab = 0;
  const frame = now => {
    raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; const K = c => keys.has(c);
    if (live) sense(w, me);
    for (const d of w.doors) if (d.t !== +d.open) { const s = dt * SPEED(d); d.t = d.open ? Math.min(1, d.t + s) : Math.max(0, d.t - s); d.refresh(); }
    if (live) patrol(w, dt, me);
    if (live) work(w, me, dt, K('Space'));
    if (live) me.tick(dt, { f: K('KeyW') - K('KeyS'), r: K('KeyD') - K('KeyA'), run: $('p-run').checked !== (K('ShiftLeft') || K('ShiftRight')), sprint: K('ControlLeft'), crouch: K('KeyC'), jump: K('KeyJ') && $('p-jump').checked, lean: K('KeyE') - K('KeyQ') });
    if (me.pos.y < bottom) { const s = start; me.pos.copy(V(s.x, s.y, s.z + 2)); me.vel.set(0, 0, 0); }
    const sx = Math.cos(me.yaw), sz = -Math.sin(me.yaw); cam.position.set(me.pos.x + sx * me.lean * 32, me.pos.y + me.eye - Math.abs(me.lean) * 5, me.pos.z + sz * me.lean * 32); cam.rotation.set(me.pitch, me.yaw, -me.lean * P.lean * Math.PI / 180);
    if (now - tab > 200) {
      tab = now; const near = w.lamps.sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position));
      lamps.forEach((l, i) => { const q = near[i]; l.position.copy(q.p); l.distance = q.radius * 1.3; l.intensity = q.bright * 4; l.color.set(q.color); });
      const d = live && me.door(); const q = live && nearGoal(w, me); $('todo').textContent = todo(w); $('use').textContent = live && !locked() ? 'Click to hold the mouse' : q ? q.t ? `${q.k.verb}: ${Math.min(99, Math.round(q.t / q.need * 100))}%` : `Hold Space: ${q.k.verb.toLowerCase()}` : d ? `Space: ${d.open ? 'close' : 'open'} door` : ''; $('stats').textContent = `${Math.round(Math.hypot(me.vel.x, me.vel.z))} units/s   Esc: pause`;
    }
    renderer.render(w.scene, cam);
  };
  raf = requestAnimationFrame(frame); window.tdxTest = { me, w, go, done, keys };
  await finished;
  cancelAnimationFrame(raf); ac.abort(); if (document.pointerLockElement) document.exitPointerLock(); box.hidden = true; delete window.tdxTest;
  w.scene.traverse(o => { if (o.userData.role) o.geometry.dispose(); });
}
