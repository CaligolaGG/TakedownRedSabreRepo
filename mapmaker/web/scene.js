// Turns the map's items into three.js objects. Unreal (x, y, z-up) becomes three.js (x, z-up as y, y as z).
import * as THREE from 'three';
import { rot, axes, DOORS, GOALS, goalParts } from './geometry.js';

const rad = Math.PI / 180;
export const V = (x, y, z) => new THREE.Vector3(x, z, y);
export const lib = { models: new Map(), surfaces: {}, list: [] };
const textures = new Map(), loader = new THREE.TextureLoader(), geoms = new Map();
let onLoad = () => {};

export async function loadLibrary(changed) {
  onLoad = changed;
  const a = await (await fetch('assets/assets.json')).json();
  lib.list = a.models; lib.surfaces = { ...a.surfaces, Invisible: { tex: null, size: 128 } }; lib.materials = a.materials || {};
  for (const m of a.models) lib.models.set(m.id, m);
}

// `down`: models count the height in a picture from its top, as Unreal does. The surfaces of rooms (solidMesh) count from the floor.
function texture(file, grey = 0, down = false) {
  const k = file + grey + down;
  if (!textures.has(k)) {
    const t = loader.load('assets/t/' + file, () => {
      if (grey) {                          // same fading as the game version's Desaturation setting
        const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = t.image.width; c.height = t.image.height;
        g.filter = `grayscale(${grey})`; g.drawImage(t.image, 0, 0); t.image = c; t.needsUpdate = true;
      }
      onLoad();
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = !down;
    textures.set(k, t);
  }
  return textures.get(k);
}

// Wire glass: the picture is one mesh of the wire, repeated many times over the pane. Wires are solid, the glass between them is not.
function wireGlass(m) {
  const k = 'wire' + m.wire + m.tex;
  if (!textures.has(k)) {
    const t = new THREE.CanvasTexture(document.createElement('canvas')); t.image.width = t.image.height = 64; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...m.wire); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; textures.set(k, t);
    const i = new Image(); i.onload = () => {
      const g = t.image.getContext('2d'); g.drawImage(i, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64), c = [96, 112, 118];
      for (let q = 0; q < d.data.length; q += 4) { const w = d.data[q] / 255; for (let j = 0; j < 3; j++) d.data[q + j] = c[j] + (150 - c[j]) * w; d.data[q + 3] = 255 * (.38 + .62 * w); }
      g.putImageData(d, 0, 0); t.needsUpdate = true; onLoad();
    }; i.src = 'assets/t/' + m.tex;
  }
  return new THREE.MeshLambertMaterial({ map: textures.get(k), transparent: true, depthWrite: false, side: THREE.DoubleSide });
}

const surfaceMats = new Map();
export function surface(key) {
  if (!surfaceMats.has(key)) {
    const s = lib.surfaces[key];
    surfaceMats.set(key, key === 'Invisible' ? new THREE.MeshBasicMaterial({ color: 0x9a6bd0, transparent: true, opacity: .18, depthWrite: false }) : new THREE.MeshLambertMaterial(s?.tex ? { map: texture(s.tex, s.grey) } : { color: 0x999999 }));
  }
  return surfaceMats.get(key);
}

export const turned = b => new THREE.Quaternion().setFromRotationMatrix(matrix({ x: 0, y: 0, z: 0, yaw: b.yaw, pitch: b.pitch, roll: b.roll }, [1, 1, 1]));
// A box with its texture lined up to the world, like the exported one.
const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
export function solidMesh(b, mat = surface(b.mat)) {
  const size = lib.surfaces[b.mat]?.size || 128, pos = [], nor = [], uv = [], idx = [];
  const [ox, oy, oz] = axes(b).map(a => a[0] * b.c[0] + a[1] * b.c[1] + a[2] * b.c[2]);       // the world's origin as the box sees it
  for (const [ax, sg] of FACES) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, base = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0]; p[ax] = sg * b.h[ax]; p[u] = i * b.h[u]; p[v] = j * b.h[v];
      pos.push(p[0], p[2], p[1]);
      const n = [0, 0, 0]; n[ax] = sg; nor.push(n[0], n[2], n[1]);
      const w = [p[0] + ox, p[1] + oy, p[2] + oz];
      uv.push((ax === 0 ? w[1] : w[0]) / size, (ax === 2 ? -w[1] : w[2]) / size);
    }
    idx.push(...(sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).map(k => k + base));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingBox();
  const m = new THREE.Mesh(g, mat); m.position.copy(V(...b.c)); m.quaternion.copy(turned(b)); m.userData.role = b.role;
  return m;
}

// Stock models. Their origin is moved to the middle of the underside; the exporter does the same.
export const pivot = m => [(m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, m.lo[2]];
export const dims = m => m.hi.map((v, i) => v - m.lo[i]);

const look = m => {
  if (m.wire && m.tex) return wireGlass(m);
  const see = ['Translucent', 'Additive', 'Modulate'].includes(m.blend);
  return new THREE.MeshLambertMaterial({
    map: m.tex ? texture(m.tex, 0, true) : null, color: m.color && !m.tex ? new THREE.Color(...m.color) : m.tex ? 0xffffff : see ? 0x9fb9c4 : 0x8d9297,
    transparent: see, opacity: see ? .4 : 1, depthWrite: !see, alphaTest: m.blend === 'Masked' ? .4 : 0, side: m.two || see ? THREE.DoubleSide : THREE.FrontSide,
  });
};
// Objects of the game's own maps can have other surfaces than their model: it.mats = {surface number: material}.
const ownMats = new Map();
export function matsOf(it, m) {
  if (!it.mats) return m.mats;
  return m.mats.map((d, i) => { const n = it.mats[i], q = n && lib.materials[n]; if (!q) return d; if (!ownMats.has(n)) ownMats.set(n, look(q)); return ownMats.get(n); });
}

export function model(id) {
  if (geoms.has(id)) return geoms.get(id);
  const info = lib.models.get(id);
  const job = info ? fetch(`assets/m/${info.file}.bin`).then(r => r.arrayBuffer()).then(buf => {
    const [nv, ni, nc, nt] = new Uint32Array(buf, 0, 4), c = pivot(info);
    let o = 16;
    const f = n => { const a = new Float32Array(buf, o, n); o += 4 * n; return a; };
    const swap = a => { const r = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { r[i] = a[i]; r[i + 1] = a[i + 2]; r[i + 2] = a[i + 1]; } return r; };
    const move = a => { for (let i = 0; i < a.length; i += 3) { a[i] -= c[0]; a[i + 1] -= c[2]; a[i + 2] -= c[1]; } return a; };
    const pos = move(swap(f(nv * 3))), uv = f(nv * 2), nor = swap(f(nv * 3)), cv = move(swap(f(nc * 3)));
    const ci = new Uint32Array(buf, o, nt); o += 4 * nt;
    const idx = new Uint16Array(buf.slice(o, o + 2 * ni));
    // Make every triangle face the way its normals point.
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(); let agree = 0;
    for (let i = 0; i < ni; i += 3) {
      const [p, q, r] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      a.fromArray(pos, p); b.fromArray(pos, q).sub(a); d.fromArray(pos, r).sub(a); b.cross(d);
      agree += Math.sign(b.x * nor[p] + b.y * nor[p + 1] + b.z * nor[p + 2]);
    }
    if (agree < 0) for (let i = 0; i < ni; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    info.mats.forEach((m, i) => g.addGroup(m.first, m.count, i));
    const mats = info.mats.map(look);
    const solid = info.solid === 'none' ? null : info.solid === 'exact' ? { pos, idx: Uint32Array.from(ci) } : { pos: cv, idx: Uint32Array.from(ci) };
    return { g, mats, solid };
  }) : Promise.resolve(null);
  geoms.set(id, job);
  return job;
}

// Unreal's rotation order, as a three.js matrix that includes scale.
export function matrix(it, scale = [it.sx ?? 1, it.sy ?? 1, it.sz ?? 1]) {
  const [y, p, r] = [(it.yaw || 0) * rad, (it.pitch || 0) * rad, (it.roll || 0) * rad];
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(y), Math.sin(y), Math.cos(p), Math.sin(p), Math.cos(r), Math.sin(r)];
  const X = [cp * cy, cp * sy, sp], Y = [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], Z = [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp];
  const [a, b, c] = scale;
  return new THREE.Matrix4().set(
    X[0] * a, Z[0] * c, Y[0] * b, it.x,
    X[2] * a, Z[2] * c, Y[2] * b, it.z,
    X[1] * a, Z[1] * c, Y[1] * b, it.y, 0, 0, 0, 1);
}

export function angles(quaternion, fine = 10) { // the reverse, in degrees; fine: steps per degree
  const m = new THREE.Matrix4().makeRotationFromQuaternion(quaternion).elements;
  const X = [m[0], m[2], m[1]], Z = [m[4], m[6], m[5]], Y = [m[8], m[10], m[9]];
  const n = v => { const d = Math.round(v / rad * fine) / fine; return (d % 360 + 360) % 360; };
  if (Math.abs(X[2]) > 1 - 1e-6) return { yaw: n(Math.atan2(-Y[0], Y[1])), pitch: n(Math.sign(X[2]) * Math.PI / 2), roll: 0 };      // straight up or down: turn and roll are the same there
  return { yaw: n(Math.atan2(X[1], X[0])), pitch: n(Math.asin(Math.max(-1, Math.min(1, X[2])))), roll: n(Math.atan2(-Y[2], Z[2])) };
}

// Where players start: a rectangle on the floor with its letter. The whole rectangle can be clicked.
export function entrance(it) {
  const g = new THREE.Group(), E = entrance.parts ??= { plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), edge: new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), fill: new THREE.MeshBasicMaterial({ color: 0x57c46a, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }), line: new THREE.LineBasicMaterial({ color: 0x7ee08f }), letters: {} };
  const plane = new THREE.Mesh(E.plane, E.fill), edge = new THREE.LineSegments(E.edge, E.line); for (const o of [plane, edge]) { o.scale.set(it.w, 1, it.d); o.position.y = 4; g.add(o); }
  if (!it.tag) return g;
  E.letters[it.tag] ??= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 128; x.font = '700 104px "Segoe UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c9f7d0'; x.fillText(it.tag, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); })();
  const s = Math.min(160, it.w * .8, it.d * .8), l = new THREE.Mesh(E.plane, E.letters[it.tag]); l.scale.set(s, 1, s); l.position.y = 5; l.renderOrder = 1; l.raycast = () => {}; g.add(l); return g;
}

// The mark of the editor's own flags: a pole with a cloth, and its name above. Only for the editor, never in the game.
const names = new Map();
export function flag(name) {
  const g = new THREE.Group(), F = flag.parts ??= { pole: new THREE.CylinderGeometry(3, 3, 200, 10).translate(0, 100, 0), foot: new THREE.CylinderGeometry(22, 26, 8, 20).translate(0, 4, 0), tip: new THREE.SphereGeometry(6, 12, 8).translate(0, 202, 0),
    cloth: new THREE.ExtrudeGeometry(new THREE.Shape([[3, 196], [98, 176], [78, 158], [98, 140], [3, 120]].map(p => new THREE.Vector2(...p))), { depth: 3, bevelEnabled: false }).translate(0, 0, -1.5),
    grey: new THREE.MeshLambertMaterial({ color: 0xc9ced4 }), red: new THREE.MeshLambertMaterial({ color: 0xe0a13a, side: THREE.DoubleSide }) };
  g.add(new THREE.Mesh(F.pole, F.grey), new THREE.Mesh(F.foot, F.grey), new THREE.Mesh(F.tip, F.grey), new THREE.Mesh(F.cloth, F.red));
  if (name) {
    if (!names.has(name)) {
      const c = document.createElement('canvas'), x = c.getContext('2d'), font = '600 40px "Segoe UI",sans-serif'; x.font = font; const w = Math.ceil(x.measureText(name).width) + 36; c.width = w; c.height = 64;
      x.fillStyle = '#17191ce0'; x.beginPath(); x.roundRect(0, 0, w, 64, 12); x.fill(); x.font = font; x.fillStyle = '#ffe2ac'; x.textBaseline = 'middle'; x.fillText(name, 18, 34);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; names.set(name, { m: new THREE.SpriteMaterial({ map: t, depthTest: false }), w });
    }
    const n = names.get(name), s = new THREE.Sprite(n.m); s.scale.set(n.w * .75, 48, 1); s.position.set(0, 250, 0); s.renderOrder = 6; s.raycast = () => {}; g.add(s);
  }
  return g;
}

const cache = {};
export function figure(kind) {                 // a player or enemy marker: 180 tall, 68 wide, like the game's
  const col = { enemy: 0xd14b3d, hostage: 0xe3c04a, debug: 0xb44fd8 }[kind] || 0x3f86d6;
  cache[kind] ??= new THREE.MeshLambertMaterial({ color: col }); cache.skin ??= new THREE.MeshLambertMaterial({ color: 0x30343a });
  const g = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const F = cache.F ??= { leg: new THREE.CapsuleGeometry(9, 62, 3, 8), body: new THREE.CapsuleGeometry(19, 34, 4, 12), arm: new THREE.CapsuleGeometry(6, 40, 3, 8), head: new THREE.SphereGeometry(12, 14, 10), gun: new THREE.BoxGeometry(52, 6, 5), ring: new THREE.RingGeometry(30, 34, 32).rotateX(-Math.PI / 2), arrow: new THREE.ConeGeometry(11, 24, 3).rotateZ(-Math.PI / 2) };
  add(F.leg, cache.skin, 0, 41, -10); add(F.leg, cache.skin, 0, 41, 10); add(F.body, cache[kind], 0, 112, 0); add(F.head, cache.skin, 2, 165, 0);
  add(F.arm, cache[kind], 14, 122, -20).rotation.z = 1.1; add(F.arm, cache[kind], 14, 122, 20).rotation.z = 1.1; add(F.gun, cache.skin, 38, 128, 10);
  add(F.ring, cache[kind], 0, 1.5, 0); add(F.arrow, cache[kind], 50, 3, 0).scale.y = .15;
  return g;
}

// A mission objective in its own frame, on the floor at 0. userData.parts: {mesh, solid, when}, for the walk-around test.
export async function goal(it) {
  const g = new THREE.Group(), k = GOALS[it.kind]; g.userData.parts = [];
  if (it.kind === 'Hostage') g.add(figure('hostage'));
  if (it.kind === 'Extract') g.add(new THREE.Mesh(cache.zone ??= new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, .5, 0), cache.zoneM ??= new THREE.MeshBasicMaterial({ color: 0x57c46a, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false })), new THREE.Mesh(cache.disc ??= new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).translate(0, .03, 0), cache.zoneM));
  const list = goalParts({ kind: it.kind, x: 0, y: 0, z: 0 });
  await Promise.all(list.map(async q => {
    const m = await model(q.model); if (!m) return; const c = pivot(lib.models.get(q.model)), mesh = new THREE.Mesh(m.g, m.mats);
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix(q, [q.s, q.s, q.s])).multiply(new THREE.Matrix4().makeTranslation(c[0], c[2], c[1]));
    mesh.visible = q.when !== 'off'; g.add(mesh); g.userData.parts.push({ mesh, solid: (q.solid || !q.when) && k.solid || q.solid ? m.solid : null, when: q.when });
  }));
  return g;
}

// The view of a sky all around, photographed in the game (tools/skies.py). Usable as the background of a scene.
const skies = new Map();
export function sky(key, loaded = () => {}) {
  if (!skies.has(key)) { const t = new THREE.TextureLoader().load(`skies/${key}.webp`, () => { t.ready = true; loaded(); }); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; skies.set(key, t); }
  return skies.get(key);
}

export const HINGE = [-71.7, 2.6, 2];           // hinge position inside the opening; the exporter uses the same
// A door leaf that turns around its hinge (rotation.y of the returned group).
export async function doorLeaf(kind, drop = (DOORS[kind] || DOORS.Plywood).drop || 0) {
  const k = DOORS[kind] || DOORS.Plywood, p = pivot(lib.models.get(k.model));
  if (k.slide) return slidingLeaf(k);
  const m = await model(k.model), mesh = new THREE.Mesh(m.g, m.mats), leaf = new THREE.Group();
  mesh.scale.set(k.scale[0], k.scale[2], k.scale[1]); mesh.rotation.y = -k.turn * Math.PI / 180;
  mesh.position.set(p[0], p[2], p[1]).multiply(mesh.scale).applyEuler(mesh.rotation);       // back to its own origin, the hinge
  leaf.add(mesh); leaf.position.set(HINGE[0], HINGE[2] - drop, HINGE[1]); leaf.userData = { solid: m.solid, mesh };
  return leaf;
}
// A sliding door: the returned group stays in place, its `leaf` moves to x = -slide. `fixed` and `solids`: the parts one bumps into.
async function slidingLeaf(k) {
  const g = new THREE.Group(), leaf = new THREE.Group(), make = async ([id, x, y, z, turn, s]) => {
    const info = lib.models.get(id), m = await model(id), c = pivot(info), mesh = new THREE.Mesh(m.g, m.mats);
    const [ox, oy] = rot(c[0] * s[0], c[1] * s[1], turn);
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix({ x: x + ox, y: y + oy, z: z + c[2] * s[2], yaw: turn }, s)); return { mesh, solid: m.solid };
  };
  const moving = await Promise.all(k.leaf.map(make)), fixed = await Promise.all(k.frame.map(make));
  for (const p of moving) leaf.add(p.mesh); for (const p of fixed) g.add(p.mesh);
  g.add(leaf); g.userData = { slide: k.slide, leaf, moving: moving.filter(p => p.solid), fixed: fixed.filter(p => p.solid) }; return g;
}
