// Test room for sliding doors: a hall, one side room for each kind and direction, an enemy behind each door who walks through it.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
let id=1; const it=[]; const add=o=>(it.push({id:id++,yaw:0,z:0,...o}),it.at(-1));
const room=(x,y,w,d)=>add({type:'room',x,y,w,d,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
room(0,0,3600,400);
const enemy=(x,y,yaw,pts)=>{const e=add({type:'enemy',x,y,yaw,wait:3}); for(const [px,py] of pts) add({type:'point',of:e.id,x:px,y:py});};
[['AirLock',0],['SlideGlass',0],['SlideSteel',180],['AirLock',180]].forEach(([kind,yaw],k)=>{const x=-1500+k*560; room(x,456,520,512); add({type:'door',kind,x,y:192,yaw}); if(k!==1) enemy(x+(k%2?100:-100),560,270,[[x,120]]);});
room(2056,0,512,400); add({type:'door',kind:'AirLock',x:1792,y:0,yaw:90}); enemy(2160,0,180,[[1650,0]]);                 // wall in the other direction, across the hall's end
room(1000,456,520,512); add({type:'door',x:1000,y:200,yaw:0});                                                            // an ordinary door as well
room(-940,968,520,512); add({type:'door',kind:'SlideGlass',x:-940,y:704,yaw:0});                                              // for the server test: the players only need to walk forward
const coop=process.argv.includes('coop'); for(let i=0;i<4;i++) add({type:'player',...(coop?{x:-940+[0,100,-100,-170][i],y:445,yaw:90}:{x:870+i*90,y:600,yaw:270})});
const map={version:1,name:'AITest',enemies:{auto:false,light:4,medium:0,heavy:0},items:it}; console.log(G.problems(map));
const c=G.compile(map); console.log(JSON.stringify(c.slideDoors[0]));
fs.writeFileSync(new URL('../TDX_AITest.json',import.meta.url),JSON.stringify({...c,counts:{light:4,medium:0,heavy:0,n:4},nolight:process.argv.includes('light')?0:1}));
