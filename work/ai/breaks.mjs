// Test room: things that break, all three sliding doors, stairs, and more objectives than take part. Options: light, tango (nothing changes, only how it is started)
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>(it.push({id:id++,yaw:0,z:0,...o}),it.at(-1));
const room=(x,y,w,d,z=0)=>add({type:'room',x,y,z,w,d,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
room(0,0,3600,800); const lib=new Map(JSON.parse(fs.readFileSync(new URL('../../mapmaker/web/assets/assets.json',import.meta.url))).models.map(m=>[m.id,m]));
const prop=(model,x,y,yaw,o={})=>{if(!lib.has(model))throw model; add({type:'prop',model,x,y,yaw,pitch:0,roll:0,sx:1,sy:1,sz:1,breaks:true,...o});};
const A='TD-4_Arch_Glass.Mesh.TD04_',L='PT_Props_Lobby_P.',S='TD-3_DoorsWindows_P.glass.TD_3_SM_';
[[A+'Walkway_Glass01'],[A+'Conference_Glass02'],[A+'Atrium_Entrance02Glass03'],[L+'glass.PT_SM_LobRailing1Glass'],[S+'SSWindowGlass'],['TD-1_Glass_P.Mesh.TD_1_WindowFrameGlass'],[L+'glass.PT_SM_LobWinPane',{sz:.3,sx:.5,sy:.5}],[L+'Mesh.PT_Props_Arch_SM_VidMonitorSingle'],['TD_Common_Props_P.Mesh.TD_SM_Laptop'],...JSON.parse(process.env.EXTRA||'[]').map(m=>[m])]
 .forEach(([m,o],k)=>{const i=lib.get(m),w=i.hi[0]-i.lo[0],d=i.hi[1]-i.lo[1]; prop(m,-1600+k*270,-200,w>=d?0:90,{z:w*d<9000&&i.hi[2]-i.lo[2]<130?70:0,...o});});
room(-1200,656,520,512); add({type:'door',kind:'AirLock',x:-1200,y:392,yaw:0}); room(-600,656,520,512); add({type:'door',kind:'SlideGlass',x:-600,y:392,yaw:0});
room(700,912,1600,1024); room(700,912,1600,1024,352); add({type:'opening',x:200,y:400,yaw:0,w:200,d:96,h:250}); add({type:'stairs',x:700,y:1000,yaw:0,w:528,d:144,h:352,mat:'OldConcrete',cut:true});
add({type:'enemy',x:1300,y:600,z:352,yaw:180}); for(let i=0;i<4;i++) add({type:'player',x:-1700+i*90,y:200,yaw:270});
const goal=(kind,x,y,yaw,o={})=>add({type:'goal',kind,x,y,yaw,...o});
for(let k=0;k<4;k++) goal('Bomb',300+k*130,300,270); for(let k=0;k<3;k++) goal('Server',900+k*150,340,270); for(let k=0;k<2;k++) goal('Hostage',1400+k*130,300,270);
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it,appear:{Bomb:2,Server:1,Hostage:1},win:'objectives'}; console.log(G.problems(map)); const c=G.compile(map); console.log(JSON.stringify(c.mission.picks),c.breaks.length,c.climbs);
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...c,counts:{light:1,medium:0,heavy:0,n:1},nolight:process.argv.includes('light')?0:1}));
if(process.argv.includes('save')) fs.writeFileSync(new URL('../../mapmaker/maps/AITest.json',import.meta.url),JSON.stringify(map));
