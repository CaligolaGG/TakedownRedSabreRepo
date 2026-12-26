// Second test for the objectives. solo: few objectives, extraction, enemies must die. coop: the server next to the players, extraction around them.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const coop=process.argv.includes('coop'); let id=1; const it=[]; const add=o=>(it.push({id:id++,yaw:0,z:0,...o}),it.at(-1));
const room=(x,y,w,d)=>add({type:'room',x,y,w,d,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
room(0,0,1600,800); room(1600,0,1600,800); add({type:'enemy',x:2200,y:250,yaw:0}); const goal=(kind,x,y,yaw,o={})=>add({type:'goal',kind,x,y,yaw,...o});
if(coop){ goal('Server',-100,-340,90,{time:3}); goal('Hostage',200,-250,90); goal('Extract',-100,-200,0,{r:170}); for(let i=0;i<4;i++) add({type:'player',x:[-100,200,-300,400][i],y:200,yaw:270}); }
else { goal('Bomb',-600,-250,90); goal('Panel',-300,-340,90); goal('Server',0,-340,90); goal('Disk',300,-250,90); goal('Hostage',600,-250,90); goal('Extract',500,200,0,{r:150}); for(let i=0;i<4;i++) add({type:'player',x:-600+i*90,y:200,yaw:270}); }
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it,time:7}; if(coop) map.win='objectives';
console.log(G.problems(map)); fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...G.compile(map),counts:{light:1,medium:0,heavy:0,n:1},nolight:coop?1:0}));
