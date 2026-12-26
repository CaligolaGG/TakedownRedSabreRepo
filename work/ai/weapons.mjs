// a test room with every weapon (or the ones named on the command line), three random ones, and one armed enemy that also patrols
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>{ it.push({id:id++,yaw:0,z:0,...o}); return id-1; };
const room=(x,y,w,d)=>add({type:'room',x,y,w,d,h:320,hasFloor:true,hasCeil:true,lamps:2,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
room(0,0,2400,1400); room(-1500,0,600,600); add({type:'opening',x:-1200,y:0,yaw:90,w:160,d:96,h:250});
const only=process.argv.slice(2), ks=only.length?only:[...Object.keys(G.WEAPONS),null,null,null]; ks.forEach((k,i)=>{ const e=add({type:'enemy',x:-990+(i%9)*240,y:-440+Math.floor(i/9)*300,yaw:90,...(k?{weapon:k}:{})}); });
const p=add({type:'enemy',x:1130,y:-600,yaw:90,weapon:'M4',wait:1}); add({type:'point',of:p,x:1130,y:600});
for(let i=0;i<4;i++) add({type:'player',x:-1700+i*90,y:0});
const n=it.filter(i=>i.type==='enemy').length, map={version:1,name:'AITest',enemies:{auto:false,light:n,medium:0,heavy:0},items:it};
console.log(n,G.problems(map).map(q=>q.text)); const c=G.compile(map); console.log(c.weapons.map(w=>w.loadout).join('\n'));
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...c,counts:{light:n,medium:0,heavy:0,n},nolight:0}));
