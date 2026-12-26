// A small map without objectives, to check that ordinary maps still work after changes. Result: work/TDX_AITest.json, no lighting
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const room=(id,x)=>({id,type:'room',x,y:0,z:0,yaw:0,w:1600,d:800,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:[room(1,0),room(2,1600),{id:3,type:'door',x:800,y:0,z:0,yaw:90},{id:4,type:'player',x:-300,y:0,z:0,yaw:0},{id:5,type:'enemy',x:2200,y:0,z:0,yaw:0,weapon:'M4'}]};
console.log(G.gameUrl(map),G.mission(map)); fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...G.compile(map),counts:{light:1,medium:0,heavy:0,n:1},nolight:1}));
