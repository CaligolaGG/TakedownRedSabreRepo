// The rules that turn placed items into plain boxes. The editor, the walk-around test and the game export all use
// this one file, so they always agree. Units and axes are Unreal's: X and Y on the floor, Z up, yaw in degrees.
export const T = 16;            // wall, floor and ceiling thickness
export const HEIGHT = 320;      // default room height
export const STOREY = HEIGHT + 2 * T;
export const DOOR = { w: 141, h: 243, depth: 96 };       // a little smaller than every leaf, so nobody can look or shoot past a closed door
const AIRLOCK = 'PT_Props_Doors_P.';
// The leaves a door can have. All work the same in the game: hinged at the edge, 143 to 146 wide. `turn` lays the model along the
// opening, away from the hinge. `drop` lowers it until it touches the floor. The exporter gets this table with every build.
export const DOORS = {
  Plywood: { name: 'Plywood (Killhouse)', model: 'TD05_Props_M.Mesh.TD05_Props_SM_woodlDoorClosed', turn: 0, drop: 3, scale: [1, 1.12, 1] },
  Wood: { name: 'Wood', model: 'PT_Props_Doors_P.Animated.PT_Props_SM_DoorsWoodFlip', turn: 0, drop: 5, scale: [1, 1, 1] },
  WoodWindow: { name: 'Wood with window', model: 'PT_Props_Doors_P.Animated.PT_Props_SM_DoorsWoodWinFlip', turn: 0, drop: 5, scale: [1, 1, 1] },
  Office: { name: 'HQ office', model: 'TD-4_Doors.Mesh.TD04_Door_Interior_Flip', turn: 270, drop: 3, scale: [1, 1, 1] },
  Glass: { name: 'HQ glass', model: 'TD-4_Arch_Glass.Mesh.TD04_Conference_Glass01_Door', turn: 180, drop: 7, h: 234, scale: [1, 1, 1] },
  Exterior: { name: 'HQ exterior', model: 'TD-4_Doors.Mesh.TD04_DoorExterior', turn: 270, drop: 3, scale: [1, .98, 1] },
  Metal: { name: 'Metal', model: 'PT_Props_Doors_P.Animated.PT_Props_SM_DoorsMetalFlip', turn: 0, drop: 5, scale: [1, 1, 1] },
  Basement: { name: 'Metal, basement', model: 'PT_Props_Doors_P.Animated.PT_Props_SM_DoorsBasement', turn: 0, drop: 5, scale: [1, 1, 1] },
  Blue: { name: 'Metal, blue', model: 'TD-1_Doors_P.Mesh.TD-1_SM_DoorsMetalBlue', turn: 180, drop: 5, scale: [1, 1, 1] },
  Steel: { name: 'Steel', model: 'TD-2_Doors.Mesh.TD02_MetalDoorRotate', turn: 0, drop: 3, scale: [1, 1, 1] },
  AirLock: { name: 'Air lock (Biolab)', model: AIRLOCK + 'Animated.PT_Props_SM_AirLockDoor', slide: 154, w: 168, h: 258,
    leaf: [[AIRLOCK + 'Animated.PT_Props_SM_AirLockDoor', -90.2, -23.8, 0, 90, [.7, 1.02, 1]], [AIRLOCK + 'Mesh.PT_Props_SM_AirLockHandle', -22.7, -5.6, 92.8, 90, [-.7, 1, 1]], [AIRLOCK + 'Mesh.PT_Props_SM_AirLockHandle', -22.7, 5.6, 92.8, 90, [.7, 1, 1]]],
    frame: [[AIRLOCK + 'Mesh.PT_Props_SM_AirLockDoorFrame', -86.5, -23.8, 0, 90, [.7, 1, 1]]] },
  SlideGlass: { name: 'HQ glass', model: 'TD-4_Arch_Glass.Mesh.TD04_Conference_Glass01_Door', slide: 145, w: 143, h: 240,
    leaf: [['TD-4_Arch_Glass.Mesh.TD04_Conference_Glass01_Door', 72.1, 1.2, -4.3, 0, [1, .5, 1.02]]], frame: [] },
  SlideSteel: { name: 'Steel', model: 'TD-2_Doors.Mesh.TD02_MetalDoorRotate', slide: 143, w: 142, h: 244,
    leaf: [['TD-2_Doors.Mesh.TD02_MetalDoorRotate', -72, 1.8, 0, 0, [1, .45, 1]]], frame: [] },
};
// Doors with `slide` open by themselves for whoever comes within SENSOR, and move that far into the wall, to the left as seen from their front.
// `leaf` are the moving parts, `frame` the fixed ones: [model, position of its origin in the opening, turn, scale]. The leaf is thinner than a wall.
export const SENSOR = 190;
export const slides = it => it.type === 'door' && !!DOORS[it.kind]?.slide;
export const doorSize = it => ({ w: DOORS[it.kind]?.w || DOOR.w, h: DOORS[it.kind]?.h || DOOR.h });
// How far a hinged leaf is lowered to the floor. Not in the doorways of the game's own maps: those fit the leaf as it is.
export const doorDrop = (map, it) => map.stock && !snapToWall(map.items, it.x, it.y, it.z, 40) ? 0 : (DOORS[it.kind] || DOORS.Plywood).drop || 0;
// Is there enough wall beside the door for the leaf to disappear in?
export function slideRoom(boxes, it) {
  const k = DOORS[it.kind], end = k.slide + k.w / 2;
  for (let a = k.w / 2 + 6; a <= end + 6; a += 8) for (const z of [20, 125, k.h - 10]) {
    const [x, y] = rot(-a, 0, it.yaw || 0);
    if (!boxes.some(b => b.role === 'wall' && inside(b, it.x + x, it.y + y, 1) && Math.abs(b.c[2] - it.z - z) < b.h[2])) return false;
  }
  return true;
}
// Everything the exporter needs to know about them, in the map's own coordinates.
export const slideDoors = items => items.filter(slides).map(it => {
  const k = DOORS[it.kind], put = ([model, x, y, z, turn, s]) => { const [px, py] = rot(x, y, it.yaw || 0); return { model, x: it.x + px, y: it.y + py, z: it.z + z, yaw: (it.yaw || 0) + turn, s }; };
  return { x: it.x, y: it.y, z: it.z, reach: SENSOR, leaf: k.leaf.map(put), frame: it.bare ? [] : k.frame.map(put), move: k.leaf.map(l => { const [x, y] = rot(-k.slide, 0, -l[4]); return [x, y, 0]; }) };       // move: as seen by each part
});
// Objects that break in the game's own maps, with what the game uses for it: a cracked surface after some damage, then a burst of pieces and what is
// left of the model. `keep`: the thing stays and only its surface changes (screens). Every other object can break too: tools/breaks.py then picks an effect.
const LOB = 'PT_Props_Lobby_P.', SHIP = 'TD-3_DoorsWindows_P.glass.', HQ = 'TD-4_Arch_Glass.', BIO = 'FX_BioLab.';
export const BREAKS = Object.fromEntries([
  ...['Entrance01Glass01', 'Entrance01Glass02', 'Entrance01Glass03', 'Entrance02Glass01', 'Entrance02Glass02', 'Entrance02Glass03', 'Entrance03Glass01', 'Entrance03Glass02', 'Frame01Glass01', 'Frame01Glass02', 'Frame01Glass03',
    'Frame02Glass01', 'Frame04Glass01', 'Frame04Glass02', 'Frame05Glass01', 'Frame05Glass02', 'Frame06Glass01', 'Frame06Glass02', 'Frame07Glass01', 'Frame07Glass02'].map(n => ['Atrium', n]),
  ...['Glass01', 'Glass02', 'Glass03', 'Glass01_Door'].map(n => ['Conference', n]), ...['Glass01', 'Glass02', 'Glass03', 'Glass04'].map(n => ['Walkway', n]),
].map(([a, n]) => { const fx = `FX_04${a}${n.replace('_', '')}`; return [`${HQ}${/Frame0[56]/.test(n) ? '' : 'Mesh.'}TD04_${a}_${n}`, { crack: 'FX_Glass.Materials.FX_M_Glass_Cracks_Mesh_Mat', effect: `FX_Glass.Particles.${fx}_Par`, rest: n.endsWith('Door') ? null : `FX_Glass.Meshes.${fx}` }]; }).concat([
  ...[['LobRailing1Glass', 'LobbyHandrailGlass1'], ['LobStairGlass', 'LobbyStairGlass']].map(([m, e]) => [`${LOB}glass.PT_SM_${m}`, { crack: `${LOB}glass.TD00_M_GlassCracksRailing_INST`, effect: `${LOB}glass.PT_PAR_${e}`, rest: `${LOB}glass.PT_SM_${m}Broken` }]),
  ...[['SSWindowGlass', 'WindowGlassSmall'], ['BridgeWinGlass', 'BridgeGlassMain'], ['BridgeWinGlassEnd', 'BridgeGlassMain'], ['BridgeGlassSide1', 'WindowGlassSmall'], ['BridgeGlassSide2', 'BridgeGlassMain']]
    .map(([m, e]) => [`${SHIP}TD_3_SM_${m}`, { crack: `${SHIP}TD-3_M_GlassCracksWindow_INST`, effect: `${SHIP}TD-3_PAR_${e}`, rest: `${SHIP}TD_3_SM_${m}Broken` }]),
  ['TD-1_Glass_P.Mesh.TD_1_WindowFrameGlass', { crack: `${LOB}glass.TD00_M_GlassCracksRailing_INST`, effect: 'TD-1_Glass_P.FX.TD-1_PAR_ControlRmGlass', rest: 'TD-1_Glass_P.Mesh.TD_1_WindowFrameGlassBroken' }],
  ...['PT_Props_Arch_SM_VidMonSingle', 'PT_SM_VidMonitorLob1', 'PT_Props_Arch_SM_VidMonitorSingle'].map(m => [`${LOB}Mesh.${m}`, { crack: `${BIO}Materials.FX_Props_M_VirusMonitors_Broken`, effect: `${BIO}Particles.FX_MonitorBreak_Y7_Par`, keep: true }]),
  ['TD_Common_Props_P.Mesh.TD_SM_Laptop', { effect: `${BIO}Particles.FX_MonitorBreak_Y7_Par`, rest: 'TD_Common_Props_P.Mesh.TD_SM_LaptopBroken' }],
]));
// How much an object takes, compared with the game's glass: that cracks at 100 damage and breaks at 200. A rifle bullet does 40 to 100, one of a pistol less.
export const TOUGH = { weak: ['Weak: one or two shots', .3], normal: ['Normal: like the game\u2019s glass', 1], strong: ['Strong: about a magazine', 6], hard: ['Very strong', 20] };
export const breakable = it => it.type === 'prop' && !!it.breaks && !it.thru;
export const toughness = it => 200 * (TOUGH[it.tough] || TOUGH.normal)[1];
// What an enemy can carry: name, group, game class, and what goes on it (sight, silencer). No `weapon` on an enemy means random: the game's own mix.
export const WEAPONS = {
  AK47: ['AKM', 'Assault rifles'], AK74: ['AK-74', 'Assault rifles'], AKTactical: ['SA-47T (modern AK)', 'Assault rifles'], M4: ['M4 Carbine', 'Assault rifles'], M4PDW: ['M4 PDW (short)', 'Assault rifles'],
  M468: ['CQBR 6.8', 'Assault rifles'], M4300BLK: ['CQBR .300', 'Assault rifles'], M4SOCOM: ['CQBR .458', 'Assault rifles'], AUG: ['AUG', 'Assault rifles'],
  Mp5: ['M5 (MP5)', 'Submachine guns'], MP5SD: ['M5SD, silenced', 'Submachine guns'], MP5KPDW: ['M5K PDW (short)', 'Submachine guns'], M49mm: ['CQBP 9 mm', 'Submachine guns'], M440SW: ['CQBP .40', 'Submachine guns'], AUGP: ['AUG 9 mm', 'Submachine guns'],
  SAIGA: ['SA-12 shotgun', 'Shotgun', 'BUCKSHOT'],
  Psg1: ['LRC-308 (scope)', 'Sniper rifles', 'FMJ', 'OpticsScope'], SASS: ['SASS (scope)', 'Sniper rifles', 'FMJ', 'OpticsScope'], AUGDMR: ['AUG DMR (scope)', 'Sniper rifles', 'FMJ', 'OpticsScope'],
  '92FS': ['M92', 'Pistols'], '96FS': ['M96', 'Pistols'], 1911: ['M1911', 'Pistols'], '1911Elite': ['M1911 Elite', 'Pistols'],
};
// The game's own notation: weapon and ammunition, add-ons, spare pistol, two grenades.
export const loadout = k => { const [, group, ammo = 'FMJ', sight = 'None'] = WEAPONS[k]; return `w${k}_${ammo}|a${k}_${sight}_None|${group === 'Pistols' ? 'none_none' : 'w1911_FMJ'}|wGrenade|wGrenade`; };
// The skies of the game's own maps. `dome`: its model (tools/skies.py knows them). `material`: a stock one, or settings for a stock master.
// `sun`: direction it shines to [yaw, pitch], color, strength, softness of the shadows in degrees, and the light from the whole sky.
const CLOUDS = 'TD-2_Sky.Materials.TD-2_Sky_M_Clouds', SPHERE = 'MapTemplates.Sky.M_Procedural_Sky_MASTER02';
export const SKIES = {
  Day: { name: 'Day, blue sky', from: 'Killhouse', dome: 'sphere', sun: [-36, -47, '#fff3dc', 1.3, 1, .35],
    material: { parent: SPHERE, num: { Speed: .2, CloudBrightness: 1, CloudDarkness: .2 }, vec: { HorizonColor: [.06235, .17134, .27071, 1], Sun: [10, 6, 2, 1], ZenithColor: [0, .06245, .16574, 1], RimColor: [1, .73753, .32656, 5] } } },
  Cloudy: { name: 'Day, big clouds', from: 'HQ', dome: 'dome2', sun: [-34, -51, '#fff1d6', 1.1, 2, .35], material: CLOUDS },
  Harbor: { name: 'Day, grey clouds', from: 'Cargo Ship, day', dome: 'dome2', sun: [-65, -60, '#fff6e6', 1.1, 2, .35],
    material: { parent: CLOUDS, num: { CloudMoveSpeed: 0, CloudMoveSpeed2: 0, ColorMapContrast: 1, MovingCloudBrightness: .3, MovingCloudContrast: 3, MovingCloudSize: 5, MovingCloudSize2: 12, RotateSpeed: 0, SunDiskSize: .001, SunGlowSize: .02 },
      vec: { MovingCloudColor: [1, 1, 1, 1], StaticSkyColor: [.2568, .2568, .3596, 1], SunDiskColor: [.7079, .6921, .6084, 1], SunGlowColor: [.3652, .3493, .2462, 1] } } },
  Storm: { name: 'Storm clouds', from: 'Radar Base', dome: 'dome2', sun: [-17, -35, '#dfe8ff', .55, 15, .35], material: 'TD-2_Sky.Materials.TD-2_Sky_M_Clouds_INST' },
  Morning: { name: 'Morning', from: null, dome: 'sphere', sun: [-36, -47, '#ffc9a3', .7, 2, .2],
    material: { parent: SPHERE, num: { Speed: .2, RimBrightness: 5, CloudBrightness: .2, CloudDarkness: .054, SkyBrightness: 1 }, vec: { HorizonColor: [.03181, .08742, .13812, 1], Sun: [1, .3498, .18437, 10], ZenithColor: [.02905, .05978, .16574, 1], RimColor: [1, .25948, .18551, 4] } } },
  Evening: { name: 'Evening', from: null, dome: 'sphere', sun: [-36, -47, '#ffb06a', .8, 2, .2],
    material: { parent: SPHERE, num: { Speed: .2, RimBrightness: 5, CloudBrightness: .2, CloudDarkness: .054, SkyBrightness: 1 }, vec: { HorizonColor: [.13812, .0461, .03049, 1], Sun: [1, .3671, 0, 10], ZenithColor: [.11771, .13233, .16574, 1], RimColor: [1, .53484, .19171, 4] } } },
  Moon: { name: 'Night, moon', from: 'Biolab', dome: 'sphere', sun: [-36, -47, '#a9bfe8', .15, 2, .06],
    material: { parent: SPHERE, num: { CloudBrightness: .01, CloudDarkness: .01, CloudOpacity: 1, RimBrightness: 2, SkyBrightness: 1, Speed: .1 }, vec: { HorizonColor: [0, 0, 0, 1], Sun: [44, 44, 55, 2], ZenithColor: [0, 0, 0, 1], RimColor: [.27676, .3039, .44382, 1] } } },
  NightClouds: { name: 'Night, blue clouds', from: 'Radar Base, night', dome: 'dome2', sun: [-9, -38, '#a9bfe8', .15, 4, .06],
    material: { parent: CLOUDS, num: { CloudMoveSpeed: .01, CloudMoveSpeed2: .01, ColorMapContrast: 1, MovingCloudBrightness: .5, MovingCloudContrast: 3, MovingCloudSize: 3, MovingCloudSize2: 1.5, RotateSpeed: -.05, SunDiskSize: 0, SunGlowSize: .02 },
      vec: { MovingCloudColor: [.1657, .1866, .2831, 1], StaticSkyColor: [.01, .01, .02, 1], SunDiskColor: [.1, .1, .1, 1], SunGlowColor: [.1, .1, .1, 1] } } },
  Dark: { name: 'Night, very dark', from: 'Cargo Ship and HQ, night', dome: 'dome3', sun: [-17, -45, '#a9bfe8', .08, 4, .04], material: 'TD-3_Sky.Materials.TD-3_Sky_M_CloudsNight_INST' },
};
// The mission objectives, built like those of the game's own missions. `verb`: what the player does. `use`: the text the game shows, `msg`: the
// number of its message afterwards. `time`: seconds of holding the use key. `at`: middle and radius of the area where that works. The game only
// offers it while the player looks towards that middle, so it is at the front of the thing itself, never where the player stands.
// `parts`: [model, position of its origin, {yaw, pitch, when, mats, solid}]; `when` on: until it is done, off: afterwards. The front is towards +X.
const OP = 'TD_Common_Objective_Props.', OB = 'PT_Props_Objectives_P.', RACK = 'PT_Props_ServerRoom_P.Mesh.PT_Props_SM_Server';
const drawer = { yaw: 0, when: 'on' }, flap = (x, y) => [[OP + 'Mesh.TD01_SM_BreakerFlap', x, y, 96.4, { pitch: 270, when: 'on' }], [OP + 'Mesh.TD01_SM_BreakerFlap', x, y, 96.4, { when: 'off' }]];
export const GOALS = {
  Bomb: { name: 'Bomb', verb: 'Disarm the bomb', use: 'BombDisarm', msg: 5, time: 5, size: [83, 50, 49], at: [0, 0, 26, 100], parts: [[OB + 'Mesh.PT_Props_SM_BombArmed', 0, 0, 0, { when: 'on' }], [OB + 'Mesh.PT_Props_SM_BombDisArmed', 0, 0, 0, { when: 'off' }]] },
  Server: { name: 'Server', verb: 'Hack the server', use: 'HackServer', msg: 15, time: 6, size: [49, 96, 276], at: [25, 0, 90, 75], floor: true, solid: true, sound: 'PROP_terminal_drawer_close_001', parts: [
    [RACK, 24.5, 47.3, 0, {}], [RACK + 'Component', .5, .3, 14, {}], [RACK + 'Component', .5, .3, 129, {}], [RACK + 'Component', .5, .3, 187, {}],
    [OB + 'Mesh.PT_Props_SM_ServerMonitor', 24.5, 47.3, 0, { when: 'on' }], [OB + 'Mesh.PT_Props_SM_ServerKeyboard', 56.5, 47.3, 0, drawer],
    [OB + 'Mesh.PT_Props_SM_ServerMonitor', 24.5, 47.3, 0, { when: 'off', mats: { 1: OB + 'Materials.PT_Props_M_MainFrameHACKED_INST' } }], [OB + 'Mesh.PT_Props_SM_ServerKeyboard', 24.5, 47.3, 0, { when: 'off', mats: { 2: OB + 'Materials.PT_Props_M_KeyBoardHACKED_INST' } }]] },
  Disk: { name: 'Hard drive', verb: 'Shoot the hard drive', shoot: true, msg: 10, size: [34, 12, 30], parts: [[OP + 'Mesh.TD_OP_PortableHD', 0, 1, 0, { when: 'on', solid: true }], [OP + 'Mesh.TD_OP_PortableHD_damaged', 0, 1, 0, { when: 'off' }]] },
  Panel: { name: 'Control panel', verb: 'Disable the control panel', use: 'DisablePanel', msg: 0, time: 4, size: [68, 102, 312], at: [30, 0, 90, 78], floor: true, solid: true, sound: 'PROP_terminal_drawer_close_001', scale: .9, parts: [
    [OP + 'Mesh.TD01_SM_BreakerObjective', -37.6, .8, 0, { when: 'on', solid: true }], [OP + 'Mesh.TD01_SM_BreakerObjective', -37.6, .8, 0, { when: 'off', mats: { 5: OP + 'Materials.TD_M_BreakerObjectiveScreen1_INST' } }],
    [OP + 'Mesh.TD01_SM_KeyBoard', -2.6, .8, 0, drawer], [OP + 'Mesh.TD01_SM_KeyBoard', -37.6, .8, 0, { when: 'off' }], ...flap(26.4, .8)] },
  Satellite: { name: 'Satellite terminal', verb: 'Take the satellite offline', use: 'DisableSatellite', msg: 14, time: 4, size: [54, 142, 205], at: [22, 15, 90, 72], floor: true, solid: true, sound: 'PROP_terminal_drawer_close_001', parts: [
    [OP + 'Mesh.TD02_SM_SatObjective', -26.5, 14.8, 0, { when: 'on', solid: true }], [OP + 'Mesh.TD02_SM_SatObjective', -26.5, 14.8, 0, { when: 'off', mats: { 3: OP + 'Materials.TD_M_ShuttingDown_INST' } }],
    [OP + 'Mesh.TD01_SM_KeyBoard', -3.5, 14.8, 0, drawer], [OP + 'Mesh.TD01_SM_KeyBoard', -38.5, 14.8, 0, { when: 'off' }], ...flap(24.5, 14.8)] },
  Case: { name: 'Briefcase', verb: 'Take the briefcase', use: 'GenericPickUp', msg: 13, time: 1, size: [18, 64, 44], at: [0, 0, 26, 85], sound: 'briefcase_collect', parts: [[OP + 'Mesh.TD_OP_BriefCase', 1.2, 0, 0, { when: 'on' }]] },
  Papers: { name: 'Documents', verb: 'Take the documents', use: 'GenericPickUp', msg: 13, time: 1, size: [42, 29, 2], at: [0, 0, 26, 85], parts: [[OP + 'Mesh.TD_OP_ManillaFolder', 0, 0, 0, { when: 'on' }]] },
  Hostage: { name: 'Hostage', verb: 'Free the hostage', use: 'SecureHostage', msg: 1, time: 2, size: [68, 68, 180], at: [0, 0, 60, 90], floor: true, arrow: 200, parts: [] },
  Extract: { name: 'Extraction zone', verb: 'Go to the extraction zone', size: [28, 28, 28], floor: true, arrow: 130, parts: [] },
};
export const HOSTAGES = { Shipworker_1: 'Man 1', Shipworker_2: 'Man 2' };
export const goalTime = it => it.time ?? GOALS[it.kind].time;
// The parts of an objective in the map's own coordinates.
export const goalParts = it => { const k = GOALS[it.kind], s = k.scale || 1; return k.parts.map(([model, x, y, z, o]) => { const [px, py] = rot(x * s, y * s, it.yaw || 0); return { model, x: it.x + px, y: it.y + py, z: it.z + z * s, s, yaw: (it.yaw || 0) + (o.yaw || 0), pitch: o.pitch || 0, when: o.when, mats: o.mats, solid: !!o.solid }; }); };
export const goalSpot = it => { const [x, y, z, r] = GOALS[it.kind].at, [px, py] = rot(x, y, it.yaw || 0); return { x: it.x + px, y: it.y + py, z: it.z + z, r }; };
// The game's yellow arrow: above small things, in front of big ones.
const arrowAt = (it, k) => { const [dx, dy] = k.solid ? rot(k.size[0] / 2 + 30, k.at[1], it.yaw || 0) : [0, 0], p = { x: it.x + dx, y: it.y + dy }; return { x: p.x, y: p.y, z: it.z + (k.arrow || (k.solid ? 215 : k.size[2] + 75)) }; };
// What the exporter needs. `win`: what else it takes to win, `all`: every enemy must be dead too.
export function mission(map) {
  const l = map.items.filter(i => i.type === 'goal' && GOALS[i.kind]); if (!l.length) return null;
  const goals = l.map((it, n) => { const k = GOALS[it.kind]; return { n, kind: it.kind, id: it.id, use: k.use, msg: k.msg, time: goalTime(it), shoot: !!k.shoot, sound: k.sound, parts: goalParts(it), at: k.at && goalSpot(it), x: it.x, y: it.y, z: it.z, yaw: it.yaw || 0,
    who: it.kind === 'Hostage' ? it.who || 'Shipworker_1' : undefined, r: it.kind === 'Extract' ? it.r || 200 : undefined, arrow: it.arrow === false ? null : arrowAt(it, k) }; });
  const picks = Object.keys(GOALS).map(k => ({ count: appear(map, k), zone: k === 'Extract', of: goals.filter(g => g.kind === k).map(g => g.n) })).filter(p => p.count < p.of.length);
  return { win: map.win === 'objectives' ? 'objectives' : 'all', picks, goals: goals.filter(g => g.kind !== 'Extract'), zones: goals.filter(g => g.kind === 'Extract') };
}
// How many objectives of a kind take part: map.appear = {Bomb: 2} means 2 of all placed bombs, drawn anew for every match. Otherwise all of them.
// Of several extraction zones it is one, unless the map asks for more: then everyone may choose where to go.
export const placed = (map, kind) => map.items.filter(i => i.type === 'goal' && i.kind === kind).length;
export const appear = (map, kind) => { const n = placed(map, kind), k = map.appear?.[kind]; return k > 0 ? Math.min(k, n) : kind === 'Extract' ? Math.min(1, n) : n; };
// One such draw: the objectives that are in the match.
export function draw(map) {
  return Object.keys(GOALS).flatMap(kind => { const l = map.items.filter(i => i.type === 'goal' && i.kind === kind); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, appear(map, kind)); });
}
// How the game is started: its class and options. Objectives need the bomb mode, where killing everybody is not the end by itself.
export const gameUrl = map => (map.items.some(i => i.type === 'goal') ? 'TDBombDisarmGame?BombsDifficulty=99' : 'TDTangoHuntGame') + (map.time ? `?TimeLimit=${map.time}` : '');
export const LIMITS = { doors: 75, named: 50, brushes: 3000 };      // named: beyond this many doors the map's name has to be short
// Maps that began as one of the game's own (map.stock) consist of models, not of rooms. Their storeys are at any height: map.levels.
// 0 is the ground floor, -1 the one below. There is no limit; beyond the game map's own floors it goes on in steps of one storey.
export const levelBase = (map, n) => { const l = map.levels || [0], end = l.length - 1; return n < 0 ? l[0] + n * STOREY : n > end ? l[end] + (n - end) * STOREY : l[n]; };
export const levelOf = (map, z, near = .3) => {
  if (!map.levels) return Math.round(z / STOREY - near) || 0;
  const l = map.levels, end = l.length - 1, over = Math.floor((z + 60 - l[end]) / STOREY); if (over > 0) return end + over;
  return z < l[0] - 60 ? Math.floor((z + 60 - l[0]) / STOREY) : l.findLastIndex(v => z >= v - 60);
};

const rad = Math.PI / 180;
export const rot = (x, y, yaw) => { const c = Math.cos(yaw * rad), s = Math.sin(yaw * rad); return [x * c - y * s, x * s + y * c]; };

// The directions of a thing's own X, Y and Z after turning, tilting and rolling it, in Unreal's order. The same as axes() in make_maker_map.py.
export function axes(it) {
  const [y, p, r] = [it.yaw, it.pitch, it.roll].map(v => (v || 0) * rad), [cy, sy, cp, sp, cr, sr] = [Math.cos(y), Math.sin(y), Math.cos(p), Math.sin(p), Math.cos(r), Math.sin(r)];
  return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
}
export const tilted = it => !!(it.pitch || it.roll);
const box = (it, role, mat, lx, ly, lz, w, d, h) => {   // centre and size in the item's own frame
  const [x, y] = rot(lx, ly, it.yaw || 0);
  return { id: it.id, role, mat, c: [it.x + x, it.y + y, it.z + lz], h: [w / 2, d / 2, h / 2], yaw: it.yaw || 0 };
};

export function stairSteps(it) { return it.n || Math.max(2, Math.ceil(it.h / 16)); }
// Objects can work like something from the Build tab: it.as = 'floor' or 'stairs'. Stairs bring their flights along (it.flights, found by tools/flights.py:
// foot and head from the object's origin, width, number of steps). Here they become the same as drawn stairs: {x, y, z, w, d, h, yaw, n}.
export function climbs(items) {
  return items.flatMap(it => it.type === 'stairs' ? [it] : it.type !== 'prop' || it.as !== 'stairs' || it.pitch || it.roll ? [] : (it.flights || []).map(([a, b, c, d, e, f, wide, n]) => {
    const [x0, y0] = rot(a * it.sx, b * it.sy, it.yaw || 0), [x1, y1] = rot(d * it.sx, e * it.sy, it.yaw || 0), w = Math.hypot(x1 - x0, y1 - y0), k = .5 + 1 / n;       // the last step reaches one step further
    return { id: it.id, prop: true, x: it.x + x0 + (x1 - x0) * k, y: it.y + y0 + (y1 - y0) * k, z: it.z + c * it.sz, w, d: wide * Math.abs(Math.abs(d - a) > Math.abs(e - b) ? it.sy : it.sx), h: (f - c) * it.sz, n, yaw: Math.round(Math.atan2(y1 - y0, x1 - x0) / rad * 10) / 10 };
  }));
}
// Steps are only for the eyes: people walk on an invisible ramp that touches the edge of every step. Without it each step lifts the view with a jerk.
// The ramp's outline from the side, in the stairs' own frame: [along, height]. Null if it would be too steep to walk on (over 45 degrees).
// Under open stairs and under objects that work as stairs it is only as thick as the steps, so people can go below. First point: the foot; last two: the head.
export const hollow = it => !!(it.open || it.prop);
export function ramp(it) { const n = stairSteps(it), run = it.w / n, rise = it.h / n, a = it.w / 2; return rise > run ? null : [[-a - run, 0], ...(hollow(it) ? [[-a + 8 * run / rise, 0], [a, it.h - 8]] : [[a, 0]]), [a, it.h], [a - run, it.h]]; }

function rawBoxes(it) {
  const { w, d, h } = it, out = [];
  switch (it.type) {
    case 'room':
      if (it.hasFloor) out.push(box(it, 'floor', it.floor, 0, 0, -T / 2, w, d, T));
      if (it.hasCeil) out.push(box(it, 'ceil', it.ceil, 0, 0, h + T / 2, w, d, T));
      // Walls lie inside the rectangle, so rooms drawn side by side touch without overlapping.
      for (const s of [-1, 1]) {
        out.push(box(it, 'wall', it.wall, 0, s * (d - T) / 2, h / 2, w, T, h));
        out.push(box(it, 'wall', it.wall, s * (w - T) / 2, 0, h / 2, T, d - 2 * T, h));
      }
      break;
    case 'wall': out.push(box(it, 'wall', it.mat, 0, 0, h / 2, w, d, h)); break;
    case 'floor': out.push(box(it, 'floor', it.mat, 0, 0, -T / 2, w, d, T)); break;
    case 'ceil': out.push(box(it, 'ceil', it.mat, 0, 0, it.h + T / 2, w, d, T)); break;      // z is the floor it hangs over, h how high its underside is
    case 'block': {
      const b = box(it, 'block', it.mat, 0, 0, h / 2, w, d, h); out.push(b);
      if (tilted(it)) { const up = axes(it)[2]; b.c = [it.x + up[0] * h / 2, it.y + up[1] * h / 2, it.z + up[2] * h / 2]; b.pitch = it.pitch || 0; b.roll = it.roll || 0; }       // around the middle of its underside, like an object
      break;
    }
    case 'stairs': {
      const n = stairSteps(it), run = w / n;
      // `open`: treads with nothing below them, like a fire escape.
      for (let i = 0; i < n; i++) { const top = h * (i + 1) / n, thick = it.open ? Math.min(top, h / n + 8) : top; out.push(box(it, 'stairs', it.mat, -w / 2 + run * (i + .5), 0, top - thick / 2, run, d, thick)); }
    }
  }
  return out;
}

export function cutters(items) {
  const out = [];
  for (const it of items) {
    if (it.type === 'door') { const s = doorSize(it); out.push({ roles: ['wall'], x: it.x, y: it.y, yaw: it.yaw, h: [s.w / 2, DOOR.depth / 2], z: [it.z - 1, it.z + s.h] }); }
    if (it.type === 'opening') out.push({ roles: ['wall', 'floor', 'ceil'], x: it.x, y: it.y, yaw: it.yaw, h: [it.w / 2, it.d / 2], z: [it.z, it.z + it.h] });
    // Stairs open the ceiling and floor above them. The lowest steps have enough headroom anyway.
    if (it.type === 'prop' && it.as === 'stairs' && it.cut && it.flights?.length && !it.pitch && !it.roll) {      // over all flights and what lies between them
      const xs = [], ys = [], zs = []; for (const [a, b, c, d, e, f, wide] of it.flights) { const h = wide / 2, along = Math.abs(d - a) > Math.abs(e - b); for (const s of [-1, 1]) { xs.push(a + (along ? 0 : s * h), d + (along ? 0 : s * h)); ys.push(b + (along ? s * h : 0), e + (along ? s * h : 0)); } zs.push(c, f); }
      const lo = [xs, ys, zs].map(l => Math.min(...l)), hi = [xs, ys, zs].map(l => Math.max(...l)), [x, y] = rot((lo[0] + hi[0]) / 2 * it.sx, (lo[1] + hi[1]) / 2 * it.sy, it.yaw || 0);
      out.push({ roles: ['floor', 'ceil'], x: it.x + x, y: it.y + y, yaw: it.yaw || 0, h: [(hi[0] - lo[0]) / 2 * it.sx, (hi[1] - lo[1]) / 2 * it.sy], z: [it.z + (lo[2] + (hi[2] - lo[2]) * .4) * it.sz, it.z + hi[2] * it.sz + 1] });
    }
    if (it.type === 'stairs' && it.cut) out.push({ roles: ['floor', 'ceil'], x: it.x, y: it.y, yaw: it.yaw, h: [it.w / 2, it.d / 2], z: [it.z + it.h * .4, it.z + it.h + 1] });
  }
  return out;
}

export function subtract(b, cut) {
  if (!cut.roles.includes(b.role)) return [b];
  const rel = ((cut.yaw - b.yaw) % 90 + 90) % 90;
  if (Math.min(rel, 90 - rel) > 1) return [b];           // only square cuts
  const quarter = Math.round((cut.yaw - b.yaw) / 90) & 1;
  const [lx, ly] = rot(cut.x - b.c[0], cut.y - b.c[1], -b.yaw);
  const ch = quarter ? [cut.h[1], cut.h[0]] : cut.h;
  const lo = [lx - ch[0], ly - ch[1], cut.z[0] - b.c[2]], hi = [lx + ch[0], ly + ch[1], cut.z[1] - b.c[2]];
  const a = b.h.map(v => -v), z = [...b.h], eps = .05;
  for (let i = 0; i < 3; i++) {
    if (hi[i] <= a[i] + eps || lo[i] >= z[i] - eps) return [b];
  }
  const out = [];
  const add = (p, q) => {
    if (p.some((v, i) => q[i] - v < .5)) return;
    const [x, y] = rot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, b.yaw);
    out.push({ ...b, c: [b.c[0] + x, b.c[1] + y, b.c[2] + (p[2] + q[2]) / 2], h: q.map((v, i) => (v - p[i]) / 2) });
  };
  for (let i = 0; i < 3; i++) {
    if (lo[i] > a[i]) { const q = [...z]; q[i] = lo[i]; add(a, q); a[i] = lo[i]; }
    if (hi[i] < z[i]) { const p = [...a]; p[i] = hi[i]; add(p, z); z[i] = hi[i]; }
  }
  return out;
}

export function solids(items) {
  const cuts = cutters(items), out = [];
  for (const it of items) {
    let list = rawBoxes(it);
    if (it.type !== 'stairs' && it.type !== 'block') for (const c of cuts) list = list.flatMap(b => subtract(b, c));
    out.push(...list);
  }
  return out;
}

// The same boxes for questions about standing and walking, which only know upright ones: a tilted block becomes a bundle of upright columns.
const bundles = new WeakMap();
export function upright(boxes) {
  if (!boxes.some(tilted)) return boxes; if (bundles.has(boxes)) return bundles.get(boxes);
  const out = boxes.flatMap(b => {
    if (!tilted(b)) return [b]; const A = axes(b), reach = [0, 1].map(k => A.reduce((s, a, j) => s + Math.abs(a[k]) * b.h[j], 0)), n = reach.map(r => Math.min(24, Math.max(1, Math.ceil(r * 2 / 24)))), cell = reach.map((r, k) => r / n[k]), l = [];
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) {
      const x = (2 * i + 1) * cell[0] - reach[0], y = (2 * j + 1) * cell[1] - reach[1]; let lo = -Infinity, hi = Infinity;       // where a plumb line enters and leaves the block
      A.forEach((a, k) => { const at = a[0] * x + a[1] * y; if (Math.abs(a[2]) < 1e-6) { if (Math.abs(at) > b.h[k]) hi = -Infinity; return; } const [p, q] = [(-b.h[k] - at) / a[2], (b.h[k] - at) / a[2]]; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); });
      if (hi - lo > .5) l.push({ id: b.id, role: b.role, mat: b.mat, part: true, c: [b.c[0] + x, b.c[1] + y, b.c[2] + (lo + hi) / 2], h: [cell[0], cell[1], (hi - lo) / 2], yaw: 0 });
    }
    return l;
  });
  bundles.set(boxes, out); bundles.set(out, out); return out;
}

// Lights that come with a room: one per about 700 units, so big rooms are lit evenly.
export function lights(items) {
  const out = [];
  for (const it of items) {
    if (it.type === 'light') out.push({ id: it.id, x: it.x, y: it.y, z: it.z, radius: it.radius, bright: it.bright, color: it.color, falloff: it.falloff, ...(it.spot ? { spot: it.spot, inner: it.inner || 0, yaw: it.yaw || 0, pitch: it.pitch || 0 } : {}) });
    if (it.type === 'room' && it.lamps) {
      const nx = Math.max(1, Math.round(it.w / 800)), ny = Math.max(1, Math.round(it.d / 800));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const [x, y] = rot(((i + .5) / nx - .5) * it.w, ((j + .5) / ny - .5) * it.d, it.yaw || 0);
        out.push({ id: it.id, x: it.x + x, y: it.y + y, z: it.z + it.h - 50, radius: 900, bright: .4 * it.lamps, color: '#fff4e5' });
      }
    }
  }
  return out;
}

// Nearest wall to a point: where a door or window should sit, and its direction.
export function snapToWall(items, x, y, z, reach = 90, skip = null) {
  let best = null;
  for (const it of items) {
    if (it.id === skip || (it.type !== 'room' && it.type !== 'wall') || Math.abs(it.z - z) > 60) continue;
    for (const b of rawBoxes(it)) {
      if (b.role !== 'wall') continue;
      const along = b.h[0] >= b.h[1], half = along ? b.h[0] : b.h[1];
      const [lx, ly] = rot(x - b.c[0], y - b.c[1], -b.yaw);
      const a = along ? lx : ly, off = along ? ly : lx;
      if (Math.abs(a) > half || Math.abs(off) > reach || best && Math.abs(off) >= best.off) continue;
      const room = Math.max(0, half - DOOR.w / 2 - T);
      const k = Math.min(room, Math.max(-room, Math.round(a / 8) * 8));
      const [wx, wy] = rot(along ? k : 0, along ? 0 : k, b.yaw);
      best = { off: Math.abs(off), x: b.c[0] + wx, y: b.c[1] + wy, yaw: (b.yaw + (along ? 0 : 90)) % 360 };
    }
  }
  return best;
}

const inside = (b, x, y, m = 0) => { const [lx, ly] = rot(x - b.c[0], y - b.c[1], -b.yaw); return Math.abs(lx) < b.h[0] + m && Math.abs(ly) < b.h[1] + m; };

// The rectangle that an enemy never leaves: enemy.area = {x, y, w, d}, its middle counted from the enemy, so it goes where the enemy goes. It has no height:
// an enemy may take stairs inside it. Without one the enemy goes anywhere.
export const areaOf = e => e.area ? { x: e.x + e.area.x, y: e.y + e.area.y, w: e.area.w, d: e.area.d } : null;
export const inArea = (e, q) => { const a = areaOf(e); return !a || Math.abs(q.x - a.x) <= a.w / 2 && Math.abs(q.y - a.y) <= a.d / 2; };
export const areas = items => items.filter(i => i.type === 'enemy').map((e, n) => ({ n, ...areaOf(e) })).filter(a => a.w);
// Where the players start: up to two rectangles on a floor, {type: 'entrance', tag: 'A' or 'B', x, y, z, yaw, w, d}. As soon as there is one, player spawns belong
// inside. In the game everybody chooses between A and B (F2). Without any, spawns can be anywhere and they all count as one entrance.
export const TAGS = ['A', 'B'];
export const entrances = items => items.filter(i => i.type === 'entrance').sort((a, b) => a.tag < b.tag ? -1 : 1);
export const inEntrance = (e, q) => { const [x, y] = rot(q.x - e.x, q.y - e.y, -(e.yaw || 0)); return Math.abs(x) <= e.w / 2 + .01 && Math.abs(y) <= e.d / 2 + .01 && q.z > e.z - 60 && q.z < e.z + 200; };
export const entranceOf = (items, q) => entrances(items).find(e => inEntrance(e, q)) || null;
// The free place nearest to q inside one of the entrances, a body's width from the edge and from other spawns. Null if they are full.
export function intoEntrance(items, q) {
  const others = items.filter(i => i.type === 'player' && i.id !== q.id); let best = null;
  for (const e of entrances(items)) {
    const [lx, ly] = rot(q.x - e.x, q.y - e.y, -(e.yaw || 0)), hx = Math.max(0, e.w / 2 - 34), hy = Math.max(0, e.d / 2 - 34), cx = Math.min(hx, Math.max(-hx, lx)), cy = Math.min(hy, Math.max(-hy, ly)), try1 = (x, y) => {
      const [u, v] = rot(x, y, e.yaw || 0), p = { x: Math.round((e.x + u) * 100) / 100, y: Math.round((e.y + v) * 100) / 100, z: Math.abs(q.z - e.z) < 200 && q.z > e.z - 60 ? q.z : e.z }, far = Math.hypot(p.x - q.x, p.y - q.y) + Math.abs(p.z - q.z);
      if ((!best || far < best.far) && !others.some(o => Math.abs(o.z - p.z) < 180 && Math.hypot(o.x - p.x, o.y - p.y) < 70)) best = { ...p, far }; };
    try1(cx, cy); for (let x = -hx; x <= hx; x += 16) for (let y = -hy; y <= hy; y += 16) try1(x, y);
  }
  return best && { x: best.x, y: best.y, z: best.z };
}
// Which entrance each player spawn belongs to, for the exporter: only if there really are two to choose from.
export const startTags = items => { const t = new Map(items.filter(i => i.type === 'player').map(p => [p.id, entranceOf(items, p)?.tag])), used = new Set([...t.values()].filter(Boolean)); return used.size > 1 ? t : new Map(); };
// What enemies notice on this map, in units: map.notice = {see, shots, steps, calls}. Nothing: no limit, as in the game itself. The menu in the game (F2) can overrule it.
export const NOTICE = { see: 'They see', shots: 'They hear shots', steps: 'Footsteps', calls: 'Call comrades' };

// Where an enemy with a route walks: its spawn, then its points inside its area. Between storeys the foot and the head of the best stairs are added:
// the game takes the straight line to a point overhead, so without them the enemy stands below it and gives up.
export function route(items, enemy, boxes = solids(items)) {
  const points = items.filter(i => i.type === 'point' && i.of === enemy.id && inArea(enemy, i)); if (!points.length) return null; boxes = upright(boxes);
  const free = (x, y, z) => boxes.some(b => b.role !== 'wall' && b.role !== 'ceil' && inside(b, x, y) && Math.abs(b.c[2] + b.h[2] - z) < 8) && !boxes.some(b => inside(b, x, y, 34) && b.c[2] + b.h[2] > z + 30 && b.c[2] - b.h[2] < z + 175);
  const ends = climbs(items).map(s => [-1, 1].map(k => {
    const z = k < 0 ? s.z : s.z + s.h, at = d => { const [x, y] = rot(k * (s.w / 2 + d), 0, s.yaw || 0); return { x: s.x + x, y: s.y + y, z, stairs: s.id }; };
    return [70, 50, 40, 20].map(at).find(p => free(p.x, p.y, p.z)) || at(40);
  }));
  const same = (a, b) => Math.abs(a - b) < 60, far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), stops = [{ x: enemy.x, y: enemy.y, z: enemy.z }]; let lost = null;
  const via = (from, to, used = []) => {                 // the shortest way over the stairs, or null
    if (same(from.z, to.z)) return { way: [], cost: far(from, to) };
    let best = null;
    ends.forEach((e, i) => { if (!used.includes(i)) for (const [a, b] of [e, [e[1], e[0]]]) if (same(a.z, from.z) && Math.abs(to.z - b.z) < Math.abs(to.z - from.z)) {
      const rest = via(b, to, [...used, i]), cost = rest && far(from, a) + far(a, b) + rest.cost; if (rest && (!best || cost < best.cost)) best = { way: [a, b, ...rest.way], cost }; } });
    return best;
  };
  const go = (to, last) => { const from = stops.at(-1), v = via(from, to); if (v) stops.push(...v.way); else lost ??= to.id ?? points.at(-1).id; if (!last) stops.push({ x: to.x, y: to.y, z: to.z }); };
  for (const p of points) go(p);
  const loop = !!enemy.loop && points.length > 1; if (loop) go(stops[0], true);       // the closing leg may need stairs too
  return { stops, loop, wait: enemy.wait ?? 3, lost };
}
export const routes = items => { const b = solids(items); return items.filter(i => i.type === 'enemy').map((e, n) => ({ n, ...route(items, e, b) })).filter(r => r.stops); };

// Can a player stand close enough to use this objective? The game asks for a body that touches the area `at` (its radius plus 34 for the player),
// so there has to be a free spot on a floor a little nearer than that, without a wall in between. Returns such a spot, or null.
export const USE_REACH = 14;
export function standing(items, g, sizeOf = () => null, boxes = solids(items), ground = () => null) {
  const k = GOALS[g.kind]; if (!k.at && g.kind !== 'Extract') return g; boxes = upright(boxes);
  const at = k.at ? goalSpot(g) : { x: g.x, y: g.y, z: g.z + 60, r: g.r || 200 }, far = k.at ? at.r + USE_REACH : at.r * .6;
  const near = boxes.filter(b => Math.hypot(b.c[0] - at.x, b.c[1] - at.y) < Math.hypot(b.h[0], b.h[1]) + far + 60), walls = near.filter(b => b.role === 'wall');
  const solid = o => o.type === 'goal' ? GOALS[o.kind]?.solid ? GOALS[o.kind].size : null : o.type === 'prop' && !o.pitch && !o.roll && o.as !== 'stairs' ? sizeOf(o) : null;
  const things = items.filter(o => o.z < at.z + 150 && Math.abs(o.x - at.x) < 1500 && Math.abs(o.y - at.y) < 1500).map(o => ({ o, size: solid(o) })).filter(t => t.size);
  for (let d = far; d > 0; d -= 12) for (let a = 0; a < 360; a += 10) {
    const [dx, dy] = rot(d, 0, (g.yaw || 0) + a), x = at.x + dx, y = at.y + dy;
    const floors = near.filter(b => b.role !== 'wall' && b.role !== 'ceil' && inside(b, x, y)).map(b => b.c[2] + b.h[2]), under = ground({ x, y, z: g.z }); if (typeof under === 'number') floors.push(under);
    for (const z of floors) {
      if (z > at.z + 45 || z + 165 < at.z) continue;
      if (near.some(b => inside(b, x, y, 34) && b.c[2] + b.h[2] > z + 32 && b.c[2] - b.h[2] < z + 175)) continue;
      if (things.some(({ o, size }) => { if (o.z > z + 170 || o.z + size[2] < z + 32) return false; const [lx, ly] = rot(x - o.x, y - o.y, -(o.yaw || 0)); return Math.abs(lx) < size[0] / 2 + 34 && Math.abs(ly) < size[1] / 2 + 34; })) continue;
      if ([.2, .4, .6, .8].some(t => walls.some(b => inside(b, x + (at.x - x) * t, y + (at.y - y) * t) && Math.abs(b.c[2] - at.z) < b.h[2]))) continue;
      return { x, y, z };
    }
  }
  return null;
}

// Things that would make the game version fail or play badly. `stop` ones block the build.
// `sizeOf` tells the size of a solid object (or nothing for one you can walk through).
// `ground` finds the floor of a model under a spot (undefined: not known yet), for places where there is no drawn floor.
export function problems(map, sizeOf = () => null, ground = () => null) {
  const { items } = map, out = [], pieces = solids(items), boxes = upright(pieces);
  const players = items.filter(i => i.type === 'player'), enemies = items.filter(i => i.type === 'enemy');
  const onFloor = q => boxes.some(b => b.role !== 'wall' && b.role !== 'ceil' && inside(b, q.x, q.y) && Math.abs(b.c[2] + b.h[2] - q.z) < 40) || ground(q) !== null;
  const say = (text, id, stop = true) => out.push({ text, id, stop });
  if (!players.length) say('Add at least one player spawn.');
  if (!enemies.length) say('Add at least one enemy spawn.');
  const ways = entrances(items);
  if (!ways.length && players.length && players.length < 4) say(`Only ${players.length} player spawn${players.length > 1 ? 's' : ''}: a 4-player team needs 4.`, null, false);
  for (const e of ways) {
    const n = players.filter(p => entranceOf(items, p) === e).length;
    if (!n) say(`Entrance ${e.tag} has no player spawn, so nobody can start there.`, e.id, false);
    else if (n < 4) say(`Entrance ${e.tag} has only ${n} player spawn${n > 1 ? 's' : ''}: a 4-player team needs 4.`, e.id, false);
  }
  if (ways.length) for (const p of players) if (!entranceOf(items, p)) say('A player spawn is outside the entrances. Move it into one, or delete it.', p.id);
  if (players.some(p => ways.filter(e => inEntrance(e, p)).length > 1)) say('The two entrances overlap. Spawns in both count for entrance A.', ways[1].id, false);
  const doors = items.filter(i => i.type === 'door');
  const hinged = doors.filter(d => !slides(d));
  if (hinged.length > LIMITS.doors) say(`${hinged.length} hinged doors: the game version supports ${LIMITS.doors}. Sliding doors don't count.`);
  if (hinged.length > LIMITS.named && (map.name || '').length > 9) say(`A map with more than ${LIMITS.named} hinged doors needs a short name: up to 9 letters.`);
  if (!map.stock) for (const d of doors) if (slides(d) && !slideRoom(boxes, d)) say('A sliding door has too little wall beside it and will stick out when open. Press R to let it slide the other way, or move it along the wall.', d.id, false);
  if (pieces.length > LIMITS.brushes) say(`Too many pieces (${pieces.length} of ${LIMITS.brushes}). Use fewer stairs or openings.`);
  for (const s of [...players, ...enemies]) {
    const who = s.type === 'player' ? 'A player spawn' : 'An enemy spawn';
    if (!onFloor(s)) say(`${who} is not standing on a floor.`, s.id);
    else if (boxes.some(b => inside(b, s.x, s.y, 30) && b.c[2] + b.h[2] > s.z + 30 && b.c[2] - b.h[2] < s.z + 175)) say(`${who} is stuck in a wall or block.`, s.id);
  }
  const bulk = o => o.type === 'goal' ? GOALS[o.kind]?.solid ? GOALS[o.kind].size : null : o.type === 'prop' && !o.pitch && !o.roll && !o.as ? sizeOf(o) : null;
  if (!map.stock) for (const s of [...players, ...enemies]) for (const o of items) {
    const size = bulk(o); if (!size || size[2] < 30 || o.z > s.z + 170 || o.z + size[2] < s.z + 30) continue;
    const [x, y] = rot(s.x - o.x, s.y - o.y, -(o.yaw || 0));
    if (Math.abs(x) < size[0] / 2 + 34 && Math.abs(y) < size[1] / 2 + 34) say(`${s.type === 'player' ? 'A player' : 'An enemy'} spawn touches an object and may end up standing on it. Move it a little.`, s.id, false);
  }
  for (const e of enemies) if (e.area) {
    if (!inArea(e, e)) say('An enemy starts outside its movement area. It can walk in, but not anywhere else.', e.id, false);
    if (items.some(q => q.type === 'point' && q.of === e.id && !inArea(e, q))) say('A route leaves the movement area of its enemy: the points outside are left out.', e.id, false);
    else if (route(items, e, boxes)?.stops.some(q => !inArea(e, q))) say('The stairs on a route are outside the movement area of its enemy. The enemy will stop. Make the area bigger.', e.id, false);
  }
  for (const r of routes(items)) if (r.lost) say('A route changes storey without stairs that lead there. The enemy will stop. Stairs from the Objects list only count when they are set to work as stairs (Works as).', r.lost, false);
  for (const q of items.filter(i => i.type === 'point')) {
    if (!onFloor(q)) say('A route point is not on a floor.', q.id);
    else if (boxes.some(b => inside(b, q.x, q.y, 34) && b.c[2] + b.h[2] > q.z + 30 && b.c[2] - b.h[2] < q.z + 175)
      || items.some(o => { const s = bulk(o); if (!s || s[2] < 30 || o.z > q.z + 170 || o.z + s[2] < q.z + 30) return false; const [x, y] = rot(q.x - o.x, q.y - o.y, -(o.yaw || 0)); return Math.abs(x) < s[0] / 2 + 20 && Math.abs(y) < s[1] / 2 + 20; }))
      say('A route point is too close to a wall or object. The enemy may not reach it.', q.id, false);
  }
  for (let i = 0; i < enemies.length; i++) {
    if (players.some(p => Math.abs(p.z - enemies[i].z) < 200 && Math.hypot(p.x - enemies[i].x, p.y - enemies[i].y) < 900)) say('An enemy starts very close to the players and may shoot at once.', enemies[i].id, false);
    for (const o of [...players, ...enemies.slice(0, i)]) if (Math.abs(o.z - enemies[i].z) < 180 && Math.hypot(o.x - enemies[i].x, o.y - enemies[i].y) < 70) say('Two spawns are too close together: only one can be used.', enemies[i].id);
  }
  for (const d of items.filter(i => i.type === 'door' || i.type === 'opening')) {
    const wall = snapToWall(items, d.x, d.y, d.z, 40), what = d.type === 'door' ? 'A door' : 'An opening';
    if (!wall) { if (d.type === 'door' && !map.stock) say('A door is not in a wall.', d.id, false); continue; }
    const off = Math.abs(((d.yaw - wall.yaw) % 180 + 180) % 180);
    if (Math.min(off, 180 - off) > 45 && (d.type === 'door' || d.w > d.d)) say(`${what} is turned the wrong way for its wall. Rotate it by 90 degrees, or enemies get stuck there.`, d.id, d.type === 'door');
  }
  doors.forEach((d, i) => { if (doors.slice(0, i).some(o => Math.abs(o.z - d.z) < 40 && Math.hypot(o.x - d.x, o.y - d.y) < 100)) say('Two doors are in the same place: delete one.', d.id); });
  const close = players.find(s => hinged.some(d => Math.abs(d.z - s.z) < 60 && Math.hypot(d.x - s.x, d.y - s.y) < 230));
  if (close) say('A player spawn is right next to a door. That player must step back once before the door reacts.', close.id, false);
  const goals = items.filter(i => i.type === 'goal' && GOALS[i.kind]);
  for (const g of goals) {
    const k = GOALS[g.kind], what = k.name.toLowerCase(), front = [5, 25, 45].map(d => rot(k.size[0] / 2 + d, 0, g.yaw || 0));
    if (k.floor && !onFloor(g)) say(`An objective is not standing on a floor (${what}).`, g.id);
    else if (g.kind === 'Hostage' && boxes.some(b => inside(b, g.x, g.y, 30) && b.c[2] + b.h[2] > g.z + 30 && b.c[2] - b.h[2] < g.z + 175)) say('A hostage is stuck in a wall or block.', g.id);
    else if (k.solid && boxes.some(b => b.role === 'wall' && front.some(([x, y]) => inside(b, g.x + x, g.y + y, 5)) && b.c[2] + b.h[2] > g.z + 30 && b.c[2] - b.h[2] < g.z + 175)) say(`An objective has its front against a wall (${what}). Turn it with R.`, g.id);
    else if (!map.stock && !standing(items, g, sizeOf, boxes, ground)) say(`Players cannot get close enough to an objective (${what}). Put it nearer to the edge of the table, or make room around it.`, g.id, false);
  }
  const xs = boxes.flatMap(b => [Math.abs(b.c[0]), Math.abs(b.c[1])]);
  if (Math.max(0, ...xs) > 8000) say('The map reaches too far from the centre (limit: 8000 units).');
  if (Math.max(0, ...boxes.map(b => Math.abs(b.c[2]))) > 8000) say('The map is too high or too deep (limit: 22 storeys up and 22 down).');
  if (boxes.length && !lights(items).length) say('There are no lights: the map will be black.', null, false);
  return out;
}

// Everything the exporter needs, already worked out.
export function compile(map) {
  const starts = startTags(map.items), k = SKIES[map.sky], pieces = solids(map.items), columns = upright(pieces);       // columns: only sent when a block is tilted
  return { ...map, items: map.items.map(i => i.type === 'door' && !slides(i) ? { ...i, drop: doorDrop(map, i) } : starts.get(i.id) ? { ...i, entrance: starts.get(i.id) } : i), entrances: starts.size ? 2 : 1, mission: mission(map), game: gameUrl(map), sky: k ? { key: map.sky, dome: k.dome, material: k.material, light: k.sun.slice(0, 2), sun: map.sun === false ? null : k.sun } : null, doorTypes: Object.fromEntries(Object.entries(DOORS).filter(([, d]) => !d.slide)), slideDoors: slideDoors(map.items), areas: areas(map.items), routes: routes(map.items), climbs: climbs(map.items).map(({ x, y, z, w, d, h, yaw, n, prop, open }) => ({ x, y, z, w, d, h, yaw: yaw || 0, n: stairSteps({ h, n }), prop: !!prop, open: hollow({ open, prop }), ramp: !!ramp({ w, h, n }) })), breaks: map.items.filter(i => i.type === 'prop').map((it, n) => breakable(it) ? { n, kit: BREAKS[it.model] || null, damage: toughness(it) } : null).filter(Boolean), breakKits: BREAKS, weapons: map.items.filter(i => i.type === 'enemy').map((e, n) => ({ n, loadout: WEAPONS[e.weapon] && loadout(e.weapon) })).filter(w => w.loadout), solids: pieces, ...(columns === pieces ? {} : { columns }), lights: lights(map.items) };
}
