// Test map with every sky as a small dome over its own open room (one build shows them all). Prints the camera steps.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const R=new URL('../../',import.meta.url).pathname.slice(1), it=[]; let id=1; const add=o=>it.push({id:id++,yaw:0,z:0,...o}), keys=Object.keys(G.SKIES).filter(k=>!process.argv[2]||process.argv[2].split(',').includes(k)), test=[], steps=['0 God | Invisible true | show SkeletalMeshes | show HUD | togglehud | fov 121.28','0.6 shot'];
keys.forEach((k,i)=>{ const x=(i%3-1)*2600, y=(Math.floor(i/3)-1)*2600, s=G.SKIES[k]; add({type:'room',x,y,w:500,d:500,h:120,hasFloor:true,hasCeil:false,lamps:1,floor:'Concrete',wall:'Concrete',ceil:'Concrete'}); test.push([{dome:s.dome,material:s.material},x,y]);
  // five sides of a cube for tools/skies.py --panorama: every 90 degrees, then up
  for (const [yaw,pitch] of [[0,0],[16384,0],[32768,0],[-16384,0],[0,16384]]) steps.push(`0.25 BugItGo ${x} ${y} 180 ${pitch} ${yaw} 0`,'0.45 shot'); });
add({type:'room',x:0,y:-6500,w:800,d:500,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'Concrete',wall:'Concrete',ceil:'Concrete'}); for(let i=0;i<4;i++) add({type:'player',x:-300+i*100,y:-6500}); add({type:'enemy',x:300,y:-6600});
const map={version:1,name:'AITest',enemies:{auto:false,light:1,medium:0,heavy:0},items:it};
fs.writeFileSync(R+'work/TDX_AITest.json',JSON.stringify({...G.compile(map),skyTest:test,counts:{light:1,medium:0,heavy:0,n:1},nolight:1})); fs.writeFileSync(R+'work/ai/steps.txt',steps.join('\n')); console.log(keys.join(' '));
