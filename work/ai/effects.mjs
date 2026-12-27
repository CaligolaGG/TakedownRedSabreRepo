// Which of the game's effects suits a thing that breaks? A row of crates, each with another one. Needs no light.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const list=['FX_BioLab.Particles.FX_ArchBreak_Par','FX_BioLab.Particles.FX_ArchBreakShort_Par','FX_Common.Particles.FX_ServerBreakTall_Par','FX_Common.Particles.FX_FallingDirt_Par','FX_Common.Particles.FX_Impact_Wood_Par','FX_Common.Particles.FX_Impact_Concrete_Par','FX_Common.Particles.FX_ElectricalExplode_SmOmni_Par','FX_Common.Particles.FX_SparkShower_Par'];
let id=1; const it=[]; const add=o=>it.push({id:id++,yaw:0,z:0,...o});
add({type:'room',x:0,y:0,w:3600,d:800,h:320,hasFloor:true,hasCeil:true,lamps:1,floor:'FloorTile',wall:'PanelConcrete',ceil:'CeilingPanel'});
list.forEach((e,k)=>add({type:'prop',model:'TD05_Props_M.Mesh.TD_5_Prop_WoodPallet_Boxes',x:-1500+k*400,y:-200,pitch:0,roll:0,sx:1,sy:1,sz:1,breaks:true,tough:'weak'}));
add({type:'enemy',x:1600,y:300}); add({type:'player',x:-1700,y:200,yaw:270});
const map={version:1,name:'AIFx',enemies:{auto:false,light:1,medium:0,heavy:0},items:it}; const c=G.compile(map); c.breaks.forEach((b,k)=>{b.kit={effect:list[k]};b.damage=40;});
fs.writeFileSync(new URL('../TDX_AIFx.json',import.meta.url),JSON.stringify({...c,counts:{light:1,medium:0,heavy:0,n:1},nolight:1}));
let s='0 God | Invisible true | viewmode unlit\n'; list.forEach((e,k)=>{s+=`0.2 BugItGo ${-1500+k*400} 30 92 -3200 49152 0 | Walk\n0.8 StartFire\n0.05 StopFire\n0.12 shot\n0.5 shot\n`;}); fs.writeFileSync(new URL('steps-fx.txt',import.meta.url),s);
