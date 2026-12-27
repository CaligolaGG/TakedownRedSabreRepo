// Gives the example maps the newest features: breakable glass and screens, more bomb spots than bombs in Demo. Writes the maps and what the build needs. (27 December 2026)
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const lib=new Map(JSON.parse(fs.readFileSync(new URL('../../mapmaker/web/assets/assets.json',import.meta.url))).models.map(m=>[m.id,m]));
for(const n of ['Demo','Office_AI','Depot_AI']){
  const f=new URL(`../../mapmaker/maps/${n}.json`,import.meta.url), m=JSON.parse(fs.readFileSync(f)); let id=Math.max(...m.items.map(i=>i.id))+1, k=0;
  for(const it of m.items) if(it.type==='prop'&&G.BREAKS[it.model]&&!it.breaks){it.breaks=true;k++;}
  if(n==='Demo'&&G.placed(m,'Bomb')===1){
    const rooms=m.items.filter(i=>i.type==='room'), b=m.items.find(i=>i.type==='goal'&&i.kind==='Bomb'), base=G.problems(m).length; let add=0;
    for(const r of rooms){ if(add===2) break; if(Math.abs(r.x-b.x)<r.w/2&&Math.abs(r.y-b.y)<r.d/2&&Math.abs(r.z-b.z)<50) continue; if(m.items.some(i=>i.type==='player'&&Math.abs(r.x-i.x)<r.w/2&&Math.abs(r.y-i.y)<r.d/2&&Math.abs(r.z-i.z)<50)) continue;
      spot: for(const [sx,sy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){ const x=r.x+sx*(r.w/2-90),y=r.y+sy*(r.d/2-90);
        if(m.items.some(i=>i.type!=='room'&&i.type!=='floor'&&Math.abs(i.z-r.z)<200&&Math.hypot(i.x-x,i.y-y)<(i.type==='stairs'?i.w/2+90:170))) continue;
        m.items.push({id:id++,type:'goal',kind:'Bomb',x,y,z:r.z,yaw:sy>0?270:90}); if(G.problems(m).length>base){m.items.pop();continue;} add++; break spot; } }
    m.appear={Bomb:1};
  }
  const e=m.enemies,c=m.items.filter(i=>i.type==='enemy').length,h=Math.floor(c/6),d=Math.floor(c/4),counts=e.auto?{light:c-h-d,medium:d,heavy:h,n:c}:{light:e.light,medium:e.medium,heavy:e.heavy,n:c};
  fs.writeFileSync(f,JSON.stringify(m,null,1)); const old=JSON.parse(fs.readFileSync(new URL(`../TDX_${n}.json`,import.meta.url)));
  console.log(n,'breakable',k,'bombs',G.placed(m,'Bomb'),'counts',JSON.stringify(counts),JSON.stringify(old.counts),G.problems(m).map(p=>p.text));
  fs.writeFileSync(new URL(`../TDX_${n}.json`,import.meta.url),JSON.stringify({...G.compile(m),counts}));
}
