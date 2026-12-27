// Test map: two storeys below the ground joined by stairs, a skylight, a wire window, an editor flag. An enemy has to walk up from the cellar.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>it.push({id:id++,yaw:0,...o}); const low=G.levelBase({},-2);
const room=(z,o={})=>add({type:'room',x:0,y:0,z,w:1600,d:900,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel',...o});
room(low); room(low+G.STOREY); add({type:'stairs',x:0,y:300,z:low,w:528,d:144,h:G.STOREY,mat:'OldConcrete',cut:true});
const prop=(model,x,y,z)=>add({type:'prop',model,x,y,z,pitch:0,roll:0,sx:1,sy:1,sz:1}); prop('PT_Props_Arch_P.Mesh.PT_Props_Arch_SM_HallSkylight',0,-150,low+G.STOREY+180); prop('PT_Props_Doors_P.Mesh.PT_Props_Arch_SM_LobWin2',500,0,low+G.STOREY);
add({type:'flag',name:'Cellar',note:'test',x:0,y:0,z:low}); for(let i=0;i<4;i++) add({type:'player',x:-700+i*90,y:-350,z:low+G.STOREY,yaw:90}); add({type:'enemy',x:700,y:-300,z:low,yaw:180});
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it}; console.log(G.problems(map).map(p=>p.text));
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...G.compile(map),counts:{light:1,medium:0,heavy:0,n:1},nolight:1}));
