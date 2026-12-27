// Writes the steps for ai-test.ps1 that play a whole mission: goes to every objective, uses it from the spot where a player can stand, shows the pause menu,
// removes the enemies and walks into the extraction zones. node play-goals.mjs <map>  >  work\ai\steps-play-<map>.txt
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs'; import { sizeOf } from './reach.mjs';
const map = JSON.parse(fs.readFileSync(new URL(`../../mapmaker/maps/${process.argv[2]}.json`, import.meta.url))), out = ['1 God | Invisible true', '0.5 key Escape', '1.5 shot', '0.4 key Escape'], goals = map.items.filter(i => i.type === 'goal');
const EYE = 160, unr = a => Math.round(a * 65536 / 2 / Math.PI) & 65535;
goals.filter(g => g.kind !== 'Extract').forEach((g, n) => {
  const k = G.GOALS[g.kind], q = k.at ? G.goalSpot(g) : { x: g.x, y: g.y, z: g.z + 15 }, s = G.standing(map.items, k.at ? g : { ...g, kind: 'Extract', r: 400 }, sizeOf); if (!s) throw Error('no spot: ' + g.kind);
  const d = Math.hypot(q.x - s.x, q.y - s.y), pitch = Math.round(Math.atan2(q.z - s.z - EYE, d) * 65536 / 2 / Math.PI);
  out.push(`0.3 BugItGo ${Math.round(s.x)} ${Math.round(s.y)} ${Math.round(s.z) + 95} ${pitch} ${unr(Math.atan2(q.y - s.y, q.x - s.x))} 0 | Walk`);
  if (k.shoot) out.push('0.8 StartFire', '0.4 StopFire'); else out.push('0.7 StartUse', `${G.goalTime(g) + .8} EndUse`);
  if (n % 4 === 1) out.push('0.1 shot');
});
out.push('0.5 key Escape', '1.2 shot', '0.4 key Escape', '0.5 KillAll TDEnemyPawn_Light | KillAll TDEnemyPawn_Medium | KillAll TDEnemyPawn_Heavy', '4 key Escape', '1.2 shot', '0.4 key Escape');
for (const g of goals.filter(g => g.kind === 'Extract')) out.push(`0.4 BugItGo ${g.x} ${g.y} ${g.z + 95} 0 0 0 | Walk`, '3 shot');
out.push('4 shot'); console.log(out.join('\n'));
