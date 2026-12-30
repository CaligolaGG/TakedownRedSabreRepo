// Who can see whom, and how far enemies are from the start and from each other. Counts what blocks a look in the game (TDXMenu.ClearView): walls, floors,
// solid objects with their collision shape and closed doors. Glass, plants, invisible blocks and objects you can walk through don't.
import * as THREE from 'three';
import { MeshBVH } from './vendor/three-mesh-bvh.js';
import * as G from './geometry.js';
import * as S from './scene.js';

const V = S.V, EYES = 150, BODY = [150, 114];      // above the feet: where one looks from, and the two spots the game looks for
const glass = id => { const m = S.lib.models.get(id); return /glass/i.test(id.split('.').pop()) || !!m?.mats?.length && m.mats.every(x => x.blend === 'Translucent'); };
const opaque = it => { const m = S.lib.models.get(it.model); return m && !it.thru && m.solid !== 'none' && !glass(it.model) && (m.group !== 'Plants' || /planter/i.test(it.model)); };

let last = { key: null };
// All that blocks, as one mesh. Moving people about doesn't change it, so it is kept. -> (a, b): the id of the first thing between two points, or null
export function sight(map) {
  const things = map.items.filter(i => ['room', 'wall', 'floor', 'ceil', 'block', 'stairs', 'opening', 'door', 'prop'].includes(i.type)), key = JSON.stringify(things) + !!map.stock;
  if (last.key !== key) last = { key, job: build(map, things) };
  return last.job;
}
async function build(map, things) {
  const pos = [], idx = [], owners = [], v = new THREE.Vector3();
  const add = (id, { pos: p, idx: ix }, matrix) => {
    const b = pos.length / 3; owners.push([b, id]);
    for (let i = 0; i < p.length; i += 3) { v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(matrix); pos.push(v.x, v.y, v.z); }
    for (const k of ix) idx.push(k + b);
  };
  const cube = new THREE.BoxGeometry(), shape = { pos: cube.attributes.position.array, idx: cube.index.array };
  for (const b of G.solids(things)) if (b.mat !== 'Invisible') add(b.id, shape, new THREE.Matrix4().compose(V(...b.c), S.turned(b), new THREE.Vector3(b.h[0] * 2, b.h[2] * 2, b.h[1] * 2)));
  await Promise.all([...new Set(things.filter(i => i.type === 'prop' && opaque(i)).map(i => i.model))].map(S.model));
  for (const it of things) {
    if (it.type === 'prop' && opaque(it)) { const m = await S.model(it.model); if (m?.solid) add(it.id, m.solid, S.matrix(it)); }
    if (it.type === 'door' && !glass((G.DOORS[it.kind] || G.DOORS.Plywood).model)) {
      const g = new THREE.Group(), leaf = await S.doorLeaf(it.kind, G.doorDrop(map, it)), u = leaf.userData; g.add(leaf); g.position.copy(V(it.x, it.y, it.z)); g.rotation.y = -it.yaw * Math.PI / 180; g.updateMatrixWorld(true);
      for (const p of u.slide ? [...u.moving, ...u.fixed] : [u]) if (p.solid) add(it.id, p.solid, p.mesh.matrixWorld);
    }
  }
  if (!idx.length) return () => null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const bvh = new MeshBVH(geo), ray = new THREE.Ray();
  return (a, b) => {
    const from = V(...a), to = V(...b), far = from.distanceTo(to); if (far < 1) return null;
    ray.origin.copy(from); ray.direction.copy(to).sub(from).normalize(); const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); if (!hit) return null;
    let lo = 0, hi = owners.length - 1; while (lo < hi) { const m = lo + hi + 1 >> 1; owners[m][0] <= hit.face.a ? lo = m : hi = m - 1; } return owners[lo][1];
  };
}
// Does somebody at a see somebody at b? Either can also be a bare point: {point: true, x, y, z, off}, on a surface; `off` lifts the look a hair off it. -> null if so, otherwise the id of what is in the way at eye level
export const hidden = (between, a, b) => { const [head, chest] = (b.point ? [0, 0] : BODY).map(z => between(spot(a, EYES), spot(b, z))); return head === null || chest === null ? null : head; };
const spot = (q, z) => q.point ? [q.x + q.off[0], q.y + q.off[1], q.z + q.off[2]] : [q.x, q.y, q.z + z];
export const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// The numbers of the Map tab. `short` and `medium`: distances in units.
export async function distances(map, short, medium) {
  const E = map.items.filter(i => i.type === 'enemy'), P = map.items.filter(i => i.type === 'player'), between = await sight(map), mean = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  let nearest = null; for (const e of E) for (const p of P) { const d = apart(e, p); if (!nearest || d < nearest.d) nearest = { d, e: e.id, p: p.id }; }
  const others = E.map(e => E.filter(o => o !== e).map(o => apart(e, o))), within = r => E.length > 1 ? mean(others.map(l => l.filter(d => d <= r).length)) : null, alone = r => others.filter(l => !l.some(d => d <= r)).length;
  // A guard with a route may see the start from one of its points.
  const seen = E.map(e => {
    const at = [e, ...map.items.filter(i => i.type === 'point' && i.of === e.id && G.inArea(e, i))], from = (q, p) => hidden(between, q, p) === null;
    const starts = P.map(p => { const l = at.filter(q => from(q, p)); return l.length && { id: p.id, d: Math.min(...l.map(q => apart(q, p))), post: l.includes(e) }; }).filter(Boolean).sort((a, b) => a.d - b.d);
    return starts.length && { id: e.id, starts, route: !starts.some(s => s.post) };
  }).filter(Boolean).sort((a, b) => a.starts[0].d - b.starts[0].d);
  return { enemies: E.length, players: P.length, nearest, comrade: E.length > 1 ? mean(others.map(l => Math.min(...l))) : null, short: within(short), medium: within(medium), alone: [alone(short), alone(medium)], seen };
}
