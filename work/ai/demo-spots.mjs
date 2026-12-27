// Demo: a second place for the server and the hard drive, one of each in a match. (27 December 2026)
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const f=new URL('../../mapmaker/maps/Demo.json',import.meta.url), m=JSON.parse(fs.readFileSync(f)); let id=Math.max(...m.items.map(i=>i.id))+1;
const has=(r,i)=>Math.abs(r.x-i.x)<r.w/2&&Math.abs(r.y-i.y)<r.d/2&&Math.abs(r.z-i.z)<150;
for(const [kind,off] of [['Server',44],['Disk',40]]){ if(G.placed(m,kind)>1) continue; const base=G.problems(m).length; let done=false;
  for(const r of m.items.filter(i=>i.type==='room')){ if(done||m.items.some(i=>(i.type==='player'||i.type==='goal'&&i.kind===kind)&&has(r,i))) continue;
    for(const s of [1,-1]) for(const t of [.25,-.25,.38,-.38]){ if(done) break; const x=r.x+t*r.w,y=r.y+s*(r.d/2-off);
      if(m.items.some(i=>i.type!=='room'&&i.type!=='floor'&&Math.abs(i.z-r.z)<200&&Math.hypot(i.x-x,i.y-y)<(i.type==='stairs'?i.w/2+90:i.type==='wall'?i.w/2+60:150))) continue;
      m.items.push({id:id++,type:'goal',kind,x,y,z:r.z,yaw:s>0?270:90}); if(G.problems(m).length>base) m.items.pop(); else done=true; } }
  if(done) m.appear={...m.appear,[kind]:1}; }
console.log(m.items.filter(i=>i.type==='goal').map(g=>`${g.kind} ${g.x},${g.y},${g.z}`),m.appear,G.problems(m).map(p=>p.text));
fs.writeFileSync(f,JSON.stringify(m,null,1)); const old=JSON.parse(fs.readFileSync(new URL('../TDX_Demo.json',import.meta.url))); fs.writeFileSync(new URL('../TDX_Demo.json',import.meta.url),JSON.stringify({...G.compile(m),counts:old.counts}));
