// Test: do enemies see and hear through walls and window glass? Two small rooms in the middle, lines of enemies outside:
// north of the first a glass window, east one wall, west two walls; south of the second an empty window. The players start in a closed box far away.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>(it.push({id:id++,yaw:0,z:0,...o}),it.at(-1)), wall='PanelConcrete', floor='FloorTile';
const room=(x,y)=>add({type:'room',x,y,w:400,d:400,h:320,hasFloor:true,hasCeil:true,lamps:1,floor,wall,ceil:'CeilingPanel'});
const flat=(x,y,w,d)=>add({type:'floor',x,y,w,d,mat:floor}), glass='TD-4_Arch_Glass.Mesh.TD04_Conference_Glass02', frame='TD-1_StorageCavern_P.Mesh.TD_1_Storage_WindowFrame';
room(0,300); room(0,-300); room(2600,-2600);
flat(0,1950,400,2900); flat(0,-1950,400,2900); flat(1650,300,2900,400); flat(-1650,300,2900,400);
add({type:'wall',x:-400,y:300,yaw:90,w:400,d:16,h:320,mat:wall});
add({type:'opening',x:0,y:492,z:110,w:300,d:96,h:130}); add({type:'opening',x:0,y:-492,z:110,w:300,d:96,h:130});
add({type:'prop',model:glass,x:0,y:492,z:110,pitch:0,roll:0,sx:2.0833,sy:1,sz:1.1659,breaks:true});
const R=[700,1000,1300,1600,1900,2200,2500,2750]; for(const r of R){add({type:'enemy',x:0,y:300+r,yaw:270}); add({type:'enemy',x:0,y:-300-r,yaw:90}); add({type:'enemy',x:r,y:300,yaw:180}); add({type:'enemy',x:-r,y:300,yaw:0});}
for(let i=0;i<4;i++) add({type:'player',x:2480+i*80,y:-2600,yaw:90});
const n=R.length*4, map={version:1,name:'AITest',enemies:{auto:false,light:n,medium:0,heavy:0},items:it}; console.log(G.problems(map)); const c=G.compile(map); console.log(c.breaks.length,c.solids.filter(s=>s.role=='wall').length);
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...c,counts:{light:n,medium:0,heavy:0,n},nolight:1}));
