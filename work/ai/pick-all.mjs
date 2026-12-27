// Every kind of objective three times, one of each in a match. Checks draw(), then writes the test map (options as in goals.mjs).
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>it.push({id:id++,yaw:0,z:0,...o});
add({type:'room',x:0,y:0,w:6000,d:1200,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
Object.keys(G.GOALS).forEach((kind,k)=>{ for(let j=0;j<3;j++) add({type:'goal',kind,x:-2700+k*580+j*180,y:-440,yaw:90,...(kind==='Extract'?{r:80}:{})}); });
for(let i=0;i<4;i++) add({type:'player',x:-2700+i*90,y:400,yaw:270}); add({type:'enemy',x:2700,y:400});
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it,appear:Object.fromEntries(Object.keys(G.GOALS).map(k=>[k,1])),win:'objectives'};
const seen={}; for(let i=0;i<600;i++){ const d=G.draw(map); if(d.length!==Object.keys(G.GOALS).length) throw 'wrong number'; for(const g of d) seen[g.id]=(seen[g.id]||0)+1; }
console.log('kinds',Object.keys(G.GOALS).length,'spots used',Object.keys(seen).length,'of',it.filter(i=>i.type==='goal').length,'least',Math.min(...Object.values(seen)),'most',Math.max(...Object.values(seen)));
const c=G.compile(map); console.log(G.problems(map).map(p=>p.text),JSON.stringify(c.mission.picks.map(p=>[p.count,p.zone,p.of])));
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...c,counts:{light:1,medium:0,heavy:0,n:1},nolight:1}));
