// Checks the walk-around test's movement. In the browser console: (await import('./selftest.js')).run()
import * as G from './geometry.js';
import { buildWorld, Walker } from './play.js';
const key = o => ({ f: 0, r: 0, run: true, sprint: false, crouch: false, jump: false, lean: 0, ...o });
const go = (me, k, s) => { let top = 0; for (let i = 0; i < s * 60; i++) { me.tick(1 / 60, key(k)); top = Math.max(top, Math.hypot(me.vel.x, me.vel.z)); } return top; };
export async function run() {
  const room = (id, x, y, z = 0, w = 1280, d = 640) => ({ id, type: 'room', x, y, z, yaw: 0, w, d, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor: 'Concrete', wall: 'Concrete', ceil: 'Concrete' });
  const items = [room(1, 0, 0), room(2, 1280, 0), room(3, 0, 0, G.STOREY), { id: 4, type: 'door', x: 640, y: 0, z: 0, yaw: 90 }, { id: 5, type: 'stairs', x: 0, y: -200, z: 0, yaw: 0, w: 528, d: 144, h: G.STOREY, mat: 'Concrete', cut: true },
    { id: 6, type: 'block', x: 0, y: 200, z: 0, yaw: 0, w: 100, d: 100, h: 28, mat: 'Concrete' }, { id: 7, type: 'block', x: 300, y: 200, z: 0, yaw: 0, w: 100, d: 100, h: 60, mat: 'Concrete' }, { id: 8, type: 'block', x: 1280, y: 0, z: 150, yaw: 0, w: 60, d: 600, h: 40, mat: 'Concrete' }];
  const w = await buildWorld({ items }), out = [], ok = (name, pass, info) => out.push(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${info}`), at = (x, y, z = 0, yaw = 0) => new Walker(w, { x, y, z, yaw });
  const near = (a, b, t) => Math.abs(a - b) <= t;
  let m = at(-500, 0); go(m, {}, .5); ok('stands on the floor', near(m.pos.y, 0, .5) && m.ground, m.pos.y.toFixed(2));
  let v = go(at(-500, 0), { f: 1 }, 1); ok('run 400', near(v, 400, 2), v.toFixed(0));
  v = go(at(-500, 0), { f: 1, run: false }, 1); ok('walk 200', near(v, 200, 2), v.toFixed(0)); v = go(at(-500, 0), { f: 1, sprint: true }, 1); ok('sprint 600', near(v, 600, 2), v.toFixed(0));
  v = go(at(-500, 0), { f: 1, crouch: true }, 1); ok('crouch 150', near(v, 150, 2), v.toFixed(0)); v = go(at(0, 0), { f: -1 }, 1); ok('backwards 160', near(v, 160, 2), v.toFixed(0)); v = go(at(0, 0, 0, 0), { r: 1 }, .5); ok('sideways 200', near(v, 200, 2), v.toFixed(0));
  m = at(0, 0); go(m, { r: 1 }, .3); ok('D goes right (+Y when facing +X)', m.pos.z > 10, m.pos.z.toFixed(0));
  m = at(500, 0); go(m, { f: 1 }, 2); ok('closed door blocks', m.pos.x < 632, m.pos.x.toFixed(0));
  const d = w.doors[0]; d.t = 1; d.open = true; d.refresh(); m = at(500, 0); go(m, { f: 1 }, 1); ok('open door lets through', m.pos.x > 700, m.pos.x.toFixed(0));
  m = at(500, 120); go(m, { f: 1 }, 2); ok('wall blocks beside the door', m.pos.x < 624 && m.pos.x > 560, m.pos.x.toFixed(0));
  m = at(-500, -200); go(m, { f: 1 }, 2.4); ok('climbs stairs to the next storey', near(m.pos.y, G.STOREY, 1), `${m.pos.x.toFixed(0)}, height ${m.pos.y.toFixed(0)}`);
  m = at(-380, -200); let jerk = 0; for (let i = 0; i < 60; i++) { const y = m.pos.y; m.tick(1 / 60, key({ f: 1, run: false })); jerk = Math.max(jerk, m.pos.y - y); } ok('stairs feel like a ramp', jerk < 3 && m.pos.y > 60, `at most ${jerk.toFixed(1)} up per picture, height ${m.pos.y.toFixed(0)}`);
  const o = await buildWorld({ items: [room(1, 0, 0), { id: 2, type: 'stairs', x: 0, y: 0, z: 0, yaw: 0, w: 528, d: 144, h: G.STOREY, mat: 'Concrete', open: true }] }), u = new Walker(o, { x: 180, y: -250, z: 0, yaw: 90 }); go(u, { f: 1 }, 1.2); ok('walks through under open stairs', u.pos.z > 150 && u.pos.y < 1, u.pos.z.toFixed(0));
  const c = new Walker(o, { x: -400, y: 0, z: 0, yaw: 0 }); go(c, { f: 1 }, 1.5); ok('climbs open stairs', c.pos.y > 250, c.pos.y.toFixed(0));
  m = at(-150, 200); go(m, { f: 1 }, .4); ok('steps onto 28 high', near(m.pos.y, 28, .5), m.pos.y.toFixed(1)); m = at(150, 200); go(m, { f: 1 }, 2); ok('60 high blocks', m.pos.y < 1 && m.pos.x < 250, `${m.pos.x.toFixed(0)}`);
  m = at(1100, 0); go(m, { f: 1 }, 2); ok('low beam blocks standing', m.pos.x < 1250, m.pos.x.toFixed(0)); m = at(1100, 0); go(m, { f: 1, crouch: true }, 1.2); go(m, { f: 0 }, .3); ok('crouch fits under 150, cannot stand up there', m.pos.x > 1250 && m.height < 180, `${m.pos.x.toFixed(0)}, tall ${m.height}`);
  m = at(-500, 0); go(m, {}, .2); let top = 0; m.tick(1 / 60, key({ jump: true })); for (let i = 0; i < 120; i++) { m.tick(1 / 60, key({})); top = Math.max(top, m.pos.y); } ok('jump (optional) lands again', top > 90 && m.ground && near(m.pos.y, 0, .5), top.toFixed(0));
  let worst = 0; for (let n = 0; n < 40; n++) { m = at(-500 + n * 20, -40 + n * 5, 0, n * 47); go(m, { f: 1, sprint: true }, 1.5); if (Math.abs(m.pos.x) > 1920 || Math.abs(m.pos.z) > 320 || m.pos.y < -5) worst++; } ok('never leaves the building in 40 sprints', worst === 0, `${worst} escapes`);
  return out.join('\n');
}
