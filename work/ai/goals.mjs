// Test room for the mission objectives: every kind in one hall, one enemy behind walls. Options: light, objectives (enemies may live), noextract, time=<minutes>
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const has=k=>process.argv.includes(k); let id=1; const it=[]; const add=o=>(it.push({id:id++,yaw:0,z:0,...o}),it.at(-1));
const room=(x,y,w,d)=>add({type:'room',x,y,w,d,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
room(0,0,2400,800); room(2000,0,1600-0,800); add({type:'opening',x:1200,y:0,yaw:90,w:200,d:96,h:250});
const goal=(kind,x,y,yaw,o={})=>add({type:'goal',kind,x,y,yaw,...o});
goal('Server',-1000,-340,90); goal('Panel',-700,-340,90); goal('Satellite',-400,-340,90); goal('Bomb',-100,-250,90); goal('Case',150,-250,90); goal('Papers',400,-250,90);
goal('Hostage',700,-250,90); goal('Hostage',900,-250,90,{who:'Shipworker_2'}); goal('Hostage',1080,-250,90); goal('Disk',-100,300,270); goal('Disk',200,300,270);
if(!has('noextract')) goal('Extract',700,250,0);
for(let i=0;i<4;i++) add({type:'player',x:-1000+i*90,y:200,yaw:270}); add({type:'enemy',x:2500,y:250,yaw:0});
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it,win:has('objectives')?'objectives':'all'}; const t=process.argv.find(a=>a.startsWith('time=')); if(t) map.time=+t.slice(5);
console.log(G.problems(map)); fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...G.compile(map),counts:{light:1,medium:0,heavy:0,n:1},nolight:has('light')?0:1}));
