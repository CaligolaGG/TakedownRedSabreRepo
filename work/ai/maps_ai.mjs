// Makes the two example maps Office_AI and Depot_AI for the map maker: node maps_ai.mjs [save]      Without "save" it only checks them.
// The maps are normal ones afterwards: change them in the map maker. Saving again would undo such changes.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
const F2 = 352, P = { desk: 'TD-4_Props_Furn.Mesh.TD04_Furn_SM_Desk1', table: 'TD-4_Props_Furn.Mesh.TD04_Furn_Table01', conf: 'TD_Common_Props_P.Mesh.TD_ConfTable', chair: 'PT_Props_Furn_P.Mesh.PT_Props_SM_ExecChair', stool: 'TD_Common_Props_P.Mesh.TD_Stackable_Chair',
  shelf: 'PT_Props_Furn_P.Mesh.PT_Props_Furn_SM_Shelves', locker: 'TD-2_Props_Misc.Mesh.TD04_Prop_Locker', drum: 'TD-2_Props_Misc.Mesh.TD02_Props_Drum01', cooler: 'TD-2_Props_Misc.Mesh.TD02_Props_Watercooler', box: 'TD-2_Props_Misc.Mesh.TD_2_Prop_CardboardBox01',
  pallet: 'TD05_Props_M.Mesh.TD_5_Prop_WoodPallet_Boxes', couch: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_CouchLobby', low: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_TableLobby', plant: 'TD-4_Foliage.Mesh.TD04_Plant01', rack: 'TD-4_OuterBuilding_Arch.Mesh.TD-4_Props_SM_Server',
  cubicle: 'TD-4_Props_Furn.Mesh.TD04_Furn_Cubicle_Wall01', screen: 'TD_Common_Props_P.Mesh.TD_LCD_monitor', vending: 'TD_Common_Props_P.Mesh.TD_Vending01', metal: 'TD-2_Props_Misc.Mesh.TD02_Props_Desk', cabinet: 'TD05_Props_M.Mesh.TD05_Plywood_Cabinet01', bench: 'TD05_Props_M.Mesh.TD05_Plywood_Desk',
  cafe: 'TD_Common_Props_P.Mesh.TD_Cafe_Table', sink: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_CabSink', pingpong: 'TD-2_Props_Misc.Mesh.TD02_Props_PinPong_Table', bamboo: 'TD-4_Foliage.Mesh.TD04_Tree_Bambo01', bush: 'TD-4_Foliage.Mesh.TD04_MidBush01', planter: 'TD-4_Atrium_Arch.Mesh.TD_4_Atrium_MainFloorPlanter',
  seat: 'TD-4_Exterior_Arch.Mesh.TD_4_Exterior_Bench01', board: 'TD-1_Props_Misc.Mesh.TD-1_SM_WhiteBoard', armchair: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_ChairLobby', forklift: 'TD-1_Props_Equip_P.Mesh.TD_1_SM_Forklift', lab: 'PT_Props_Lab_P.Mesh.PT_Props_Lab_SM_CabSink',
  ship: 'TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainer', shipBlue: 'TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainerBlu', shipGreen: 'TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainerGrn', shipOrange: 'TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainerOrange',
  blue: 'TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleBlue2', green: 'TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleGreen', yellow: 'TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleYellow', chest: 'TD-2_Props_Misc.Mesh.TD02_Prop_ContainerSm01' };
function maker() {
  let id = 1; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: 0, ...o }), it.at(-1));
  return { it, add,
    room: (x0, y0, x1, y1, z, floor, wall, o = {}) => add({ type: 'room', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor, wall, ceil: 'CeilingPanel', ...o }),
    slab: (x0, y0, x1, y1, z, mat) => add({ type: 'floor', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, mat }),
    door: (x, y, yaw, kind, z = 0) => add({ type: 'door', x, y, yaw, z, kind }), gap: (x, y, yaw, w = 160, z = 0, h = 250) => add({ type: 'opening', x, y, yaw, z, w, d: 96, h }), window: (x, y, yaw, w = 200, z = 0) => add({ type: 'opening', x, y, yaw, z: z + 110, w, d: 96, h: 120 }),
    stairs: (x, y, yaw, z = 0, cut = true, mat = 'OldConcrete') => add({ type: 'stairs', x, y, yaw, z, w: 528, d: 144, h: 352, mat, cut }), block: (x, y, w, d, h, mat, z = 0, yaw = 0) => add({ type: 'block', x, y, z, w, d, h, mat, yaw }), wall: (x, y, w, h, yaw, mat, z = 0) => add({ type: 'wall', x, y, z, w, d: 16, h, yaw, mat }),
    lamp: (x, y, z, radius = 700, bright = .4, color = '#fff4e5') => add({ type: 'light', x, y, z, radius, bright, color }),
    prop: (k, x, y, yaw = 0, z = 0) => add({ type: 'prop', model: P[k], x, y, z, yaw, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, ...(G.BREAKS[P[k]] ? { breaks: true } : {}) }), goal: (kind, x, y, z = 0, yaw = 0, o = {}) => add({ type: 'goal', kind, x, y, z, yaw, ...o }),
    player: (x, y, yaw = 0) => add({ type: 'player', x, y, yaw }),
    enemy: (x, y, z, yaw, route, o = {}) => { const e = add({ type: 'enemy', x, y, z, yaw, ...o }); for (const [px, py, pz = z] of route || []) add({ type: 'point', of: e.id, x: px, y: py, z: pz }); return e; } };
}

function office() {
  const m = maker(), { room, door, gap, window: win, stairs, prop, goal, enemy } = m;
  // ground floor
  room(0, 0, 1024, 1024, 0, 'FloorTile', 'SmoothConcrete'); room(0, 1024, 1024, 1408, 0, 'FloorTile', 'OldConcrete');
  room(1024, 384, 3072, 704, 0, 'CarpetBlue', 'SmoothConcrete');
  room(1024, 0, 1792, 384, 0, 'CarpetBlue', 'PanelConcrete'); room(1792, 0, 2560, 384, 0, 'WoodPlanks', 'SmoothConcrete'); room(2560, 0, 3072, 384, 0, 'DarkTile', 'GreyMetal');
  room(1024, 704, 2304, 1408, 0, 'CarpetBlue', 'SmoothConcrete'); room(2304, 704, 3072, 1408, 0, 'FloorTile', 'OldConcrete'); room(3072, 0, 3584, 1408, 0, 'FloorTile', 'OldConcrete');
  // upper floor, with a roof terrace over the lobby
  room(0, 0, 1024, 384, F2, 'FloorTile', 'OldConcrete', { hasCeil: false, h: 112, lamps: 0 }); room(0, 384, 1024, 1408, F2, 'WoodPlanks', 'SmoothConcrete');
  room(1024, 384, 3072, 704, F2, 'CarpetBlue', 'SmoothConcrete'); room(1024, 0, 1920, 384, F2, 'WoodPlanks', 'PanelConcrete'); room(1920, 0, 3072, 384, F2, 'DarkTile', 'OldConcrete');
  room(1024, 704, 2048, 1408, F2, 'CarpetBlue', 'SmoothConcrete'); room(2048, 704, 3072, 1408, F2, 'FloorTile', 'SmoothConcrete'); room(3072, 0, 3584, 1408, F2, 'FloorTile', 'OldConcrete');
  stairs(3488, 520, 90); stairs(500, 1312, 0);
  door(1016, 544, 90, 'SlideGlass'); door(1016, 192, 90, 'Office'); gap(280, 1024, 0, 200); door(1016, 1160, 90, 'Office');
  door(1400, 376, 0, 'Office'); door(2176, 376, 0, 'Glass'); door(2816, 376, 0, 'Metal'); door(1784, 192, 90, 'Wood'); gap(1500, 704, 0, 240); door(2100, 696, 0, 'WoodWindow'); door(2700, 696, 0, 'Metal'); door(2296, 1060, 90, 'Metal');
  door(3064, 544, 90, 'SlideSteel'); door(3064, 1060, 90, 'Basement');
  door(3064, 544, 90, 'Office', F2); door(3064, 1060, 90, 'Metal', F2); door(1400, 376, 0, 'Wood', F2); door(2500, 376, 0, 'Metal', F2); door(1500, 696, 0, 'Glass', F2); gap(2560, 704, 0, 240, F2); door(2040, 1060, 90, 'WoodWindow', F2);
  door(1016, 544, 270, 'SlideGlass', F2); gap(1024, 1216, 90, 200, F2); door(512, 376, 0, 'Exterior', F2);
  win(512, 8, 0, 300); win(8, 640, 90, 300); win(1400, 8, 0); win(2176, 8, 0, 300); win(1900, 1400, 0, 260); win(1300, 8, 0, 300, F2); win(2500, 8, 0, 300, F2); win(1536, 1400, 0, 300, F2); win(2350, 1400, 0, 300, F2); win(8, 900, 90, 300, F2); win(3576, 1100, 90, 200, F2);
  // furniture
  prop('couch', 90, 640, 0); prop('couch', 90, 860, 0); prop('low', 230, 750); prop('plant', 90, 80); prop('plant', 930, 930); prop('metal', 720, 800, 0); prop('stool', 650, 800, 180); prop('cooler', 960, 700, 180);
  prop('desk', 1300, 170, 0); prop('chair', 1180, 180, 40); prop('shelf', 1600, 50); prop('locker', 1080, 330);
  Object.assign(prop('conf', 2176, 130), { sx: .75, sy: .8 });
  prop('rack', 2600, 90); prop('rack', 2600, 190); prop('rack', 3030, 90); prop('rack', 3030, 190);
  for (const [x, y] of [[1250, 1000], [1250, 1280], [1800, 1000], [1800, 1280]]) { prop('table', x, y); prop('screen', x, y - 8, 90, 76); prop('chair', x, y + 65, 90); prop('cubicle', x, y - 52, 0); }
  prop('vending', 1070, 900, 0); prop('shelf', 2150, 1370);
  prop('pallet', 2480, 860); prop('pallet', 2480, 1260); prop('pallet', 2860, 1290); prop('drum', 2660, 1340); prop('drum', 2720, 1340); prop('box', 2950, 860, 20); prop('box', 2950, 860, 70, 35); prop('shelf', 2700, 1000); m.block(2860, 1000, 96, 96, 110, 'Plywood', 0, 15);
  prop('couch', 90, 640, 0, F2); prop('low', 230, 640, 0, F2); prop('table', 640, 700, 0, F2); prop('stool', 640, 630, 90, F2); prop('stool', 640, 770, 270, F2); prop('vending', 60, 460, 0, F2); prop('plant', 950, 1040, 0, F2); prop('plant', 100, 90, 0, F2); prop('plant', 900, 90, 0, F2);
  prop('desk', 1700, 170, 180, F2); prop('chair', 1830, 190, 200, F2); prop('couch', 1100, 200, 0, F2); prop('shelf', 1500, 50, 0, F2);
  for (const x of [2060, 2280, 2720, 2940]) prop('shelf', x, 50, 0, F2); prop('shelf', 2200, 210, 0, F2); prop('shelf', 2760, 210, 0, F2);
  for (const [x, y] of [[1280, 900], [1280, 1160], [1720, 900], [1720, 1160]]) { prop('table', x, y, 0, F2); prop('screen', x, y - 8, 90, F2 + 76); prop('chair', x, y + 65, 90, F2); prop('cubicle', x, y - 52, 0, F2); }
  prop('conf', 2560, 1090, 0, F2); prop('stool', 2400, 1250, 270, F2); prop('stool', 2720, 1250, 270, F2); prop('cooler', 2990, 1360, 0, F2); prop('locker', 3110, 40); prop('locker', 3160, 40);
  // objectives
  goal('Server', 2816, 52, 0, 90); goal('Disk', 1690, 170, F2 + 76, 180); goal('Papers', 2440, 992, F2 + 80); goal('Extract', 300, 300, 0, 0, { r: 220 }); officeNorth(m);
  for (const [x, y] of [[180, 200], [180, 320], [310, 200], [310, 320]]) m.player(x, y, 45);
  // 47 places for 24 enemies, 23 of them in the north wing
  enemy(1500, 300, 0, 180); enemy(2300, 335, 0, 180); enemy(2500, 330, 0, 180); enemy(2700, 250, 0, 90);
  enemy(2900, 600, 0, 180, [[1700, 560]], { wait: 4 }); enemy(1950, 470, 0, 180); enemy(1500, 1100, 0, 225); enemy(2050, 1150, 0, 180, [[2050, 850], [1500, 850], [1500, 1180]], { loop: true }); enemy(1090, 1300, 0, 0);
  enemy(2620, 860, 0, 270); enemy(2900, 1150, 0, 180); enemy(3180, 900, 0, 180, [[3180, 500], [3250, 1000, F2]], { wait: 3 }); enemy(3250, 1300, 0, 270);
  enemy(3200, 300, F2, 90); enemy(2900, 540, F2, 180, [[1200, 540]]); enemy(1800, 470, F2, 180); enemy(1250, 300, F2, 0); enemy(1500, 320, F2, 90); enemy(2400, 300, F2, 90); enemy(2950, 320, F2, 180);
  enemy(1500, 1300, F2, 270); enemy(1900, 800, F2, 180, [[1900, 1040], [2250, 900], [2250, 1330]]); enemy(2900, 850, F2, 225); enemy(800, 900, F2, 90, [[400, 900], [400, 520]], { wait: 5, weapon: 'SAIGA' });
  return { version: 1, name: 'Office_AI', enemies: { auto: false, light: 15, medium: 7, heavy: 2 }, sky: 'Day', win: 'all', time: 45, appear: { Server: 2, Disk: 2, Papers: 2 }, items: m.it };
}

// The north wing: as big as the first building again, round an open courtyard.
function officeNorth(m) {
  const { room, door, gap, window: win, stairs, prop, goal, enemy, lamp } = m;
  room(0, 1408, 1024, 2304, 0, 'FloorTile', 'SmoothConcrete'); room(1024, 1408, 2560, 2304, 0, 'StoneTile', 'StainedConcrete', { hasCeil: false, lamps: 0 }); room(2560, 1408, 3584, 2304, 0, 'OldConcrete', 'OldConcrete');
  room(0, 2304, 3584, 2560, 0, 'CarpetGrey', 'SmoothConcrete');
  room(0, 2560, 896, 3200, 0, 'FloorTile', 'OldConcrete'); room(896, 2560, 1792, 3200, 0, 'WoodPlanks', 'SmoothConcrete'); room(1792, 2560, 2688, 3200, 0, 'DarkTile', 'GreyMetal'); room(2688, 2560, 3584, 3200, 0, 'OldConcrete', 'OldConcrete');
  room(0, 1408, 1024, 2304, F2, 'WoodPlanks', 'SmoothConcrete'); room(2560, 1408, 3584, 2304, F2, 'FloorTile', 'SmoothConcrete'); room(0, 2304, 3584, 2560, F2, 'CarpetGrey', 'SmoothConcrete');
  room(0, 2560, 896, 3200, F2, 'FloorTile', 'OldConcrete'); room(896, 2560, 2688, 3200, F2, 'CarpetBlue', 'PanelConcrete'); room(2688, 2560, 3584, 3200, F2, 'WoodPlanks', 'SmoothConcrete');
  stairs(500, 3104, 0); stairs(3488, 1850, 90);
  door(900, 1400, 0, 'Wood'); door(1520, 1400, 0, 'Glass'); door(3328, 1400, 0, 'Metal'); door(1016, 1850, 90, 'Glass'); door(2552, 1700, 90, 'Steel'); gap(500, 2304, 0, 200); door(1792, 2296, 0, 'SlideGlass'); door(3000, 2296, 0, 'Metal');
  door(700, 2552, 0, 'Office'); door(1150, 2552, 0, 'Wood'); door(2240, 2552, 0, 'SlideSteel'); door(3150, 2552, 0, 'Basement'); door(888, 2800, 90, 'Metal'); door(1784, 2760, 90, 'Metal'); door(2680, 2850, 90, 'Blue');
  door(900, 1400, 0, 'Office', F2); door(3328, 1400, 0, 'Metal', F2); door(500, 2296, 0, 'Wood', F2); door(3000, 2296, 0, 'WoodWindow', F2); door(700, 2552, 0, 'Metal', F2); gap(1400, 2560, 0, 240, F2); door(2300, 2552, 0, 'Glass', F2); door(3150, 2552, 0, 'Wood', F2); door(888, 2800, 90, 'Office', F2); door(2680, 2850, 90, 'AirLock', F2);
  win(8, 1850, 90, 300); win(1300, 2312, 0, 300); win(2250, 2312, 0, 300); win(8, 1850, 90, 300, F2); win(1016, 1850, 90, 300, F2); win(2568, 1850, 90, 300, F2); win(1400, 2312, 0, 300, F2); win(2150, 2312, 0, 300, F2); win(1300, 3192, 0, 300, F2); win(2200, 3192, 0, 300, F2); win(3150, 3192, 0, 300, F2); win(3576, 2900, 90, 200, F2);
  lamp(1792, 1850, 420, 1300, .3, '#dfe9ff');
  // canteen, courtyard, delivery
  for (const [x, y] of [[330, 1640], [330, 1980], [700, 1640], [700, 1980]]) { prop('cafe', x, y); prop('stool', x - 115, y, 0); prop('stool', x, y + 115, 270); }
  prop('sink', 66, 1650); prop('vending', 60, 2090); prop('vending', 60, 2215); prop('cooler', 980, 2270, 180);
  prop('bamboo', 1190, 2125); prop('bamboo', 2300, 1620); prop('bush', 2320, 2080); prop('planter', 1130, 1620); prop('planter', 1700, 1640, 90); prop('planter', 2000, 1960, 90); prop('seat', 1530, 1900);
  prop('pallet', 2680, 1500); prop('pallet', 2680, 2050); prop('pallet', 2860, 2060, 10); prop('pallet', 3060, 1780); prop('shelf', 3000, 1450); prop('shelf', 2680, 2260); prop('box', 2850, 1500, 20); prop('box', 2850, 1500, 65, 35); prop('chest', 3060, 1960); m.block(2830, 1780, 112, 112, 110, 'Plywood', 0, 12);
  // lockers and stairs, archive, server hall, workshop
  for (const x of [60, 112, 164, 216]) prop('locker', x, 2600, 90); prop('metal', 130, 2820); prop('stool', 220, 2820, 180);
  for (const y of [2760, 2900, 3040]) { prop('shelf', 1380, y); prop('shelf', 1572, y); } prop('table', 1060, 3110); prop('stool', 1060, 3040, 90); prop('shelf', 1500, 3160);
  for (const x of [1960, 2060, 2420, 2520]) for (const y of [2760, 2860]) prop('rack', x, y); prop('metal', 2620, 3060); prop('rack', 1838, 3120); prop('rack', 1838, 3020);
  prop('metal', 3100, 3130, 90); prop('chest', 3480, 2660); prop('drum', 2740, 3150); prop('drum', 2810, 3150); prop('pallet', 3460, 3080); prop('locker', 3540, 2840, 180); prop('locker', 3540, 2900, 180); m.block(2960, 2840, 112, 112, 110, 'Chipboard', 0, 20);
  // upstairs: break room, laboratory, stairs, operations, director
  prop('pingpong', 560, 1900, 0, F2); prop('couch', 90, 1560, 0, F2); prop('low', 230, 1560, 0, F2); prop('couch', 90, 2150, 0, F2); prop('vending', 970, 1560, 180, F2); prop('plant', 950, 2230, 0, F2);
  prop('lab', 2625, 1615, 0, F2); prop('lab', 2625, 2094, 0, F2); prop('metal', 2960, 1600, 0, F2); prop('metal', 2960, 1980, 0, F2); prop('screen', 2960, 1980, 0, F2 + 93); prop('stool', 3050, 1600, 180, F2); prop('locker', 3120, 1452, 90, F2);
  prop('locker', 60, 2600, 90, F2); prop('locker', 112, 2600, 90, F2); prop('plant', 100, 3120, 0, F2);
  for (const x of [1150, 1650, 2150]) for (const y of [2800, 3020]) { prop('table', x, y, 0, F2); prop('screen', x, y - 8, 90, F2 + 76); prop('chair', x, y + 65, 90, F2); } prop('board', 924, 3020, 0, F2); prop('rack', 2650, 3130, 180, F2); prop('rack', 2650, 3030, 180, F2); prop('plant', 980, 2640, 0, F2);
  prop('desk', 3300, 3000, 180, F2); prop('chair', 3430, 3020, 200, F2); prop('couch', 2760, 3080, 0, F2); prop('low', 2890, 3080, 0, F2); prop('shelf', 2850, 2600, 0, F2); prop('plant', 3500, 2640, 0, F2); prop('armchair', 3080, 3110, 270, F2);
  // more places for the objectives: which ones are in the match changes every time
  goal('Server', 2240, 3148, 0, 270); goal('Server', 1700, 3148, F2, 270); goal('Disk', 2620, 3010, 93, 90); goal('Disk', 2960, 1560, F2 + 93, 0); goal('Papers', 1000, 3110, 76); goal('Papers', 330, 1590, 81); goal('Papers', 3200, 2925, F2 + 76); goal('Extract', 1960, 1720, 0, 0, { r: 220 });
  enemy(850, 1850, 0, 180); enemy(520, 2180, 0, 270); enemy(1250, 1800, 0, 270, [[1430, 2200], [2150, 2230], [2150, 1800]], { loop: true }); enemy(2450, 1850, 0, 180); enemy(2780, 1640, 0, 180); enemy(3250, 2150, 0, 270); enemy(200, 2430, 0, 0, [[3350, 2430]], { wait: 4 }); enemy(1900, 2440, 0, 270);
  enemy(400, 2700, 0, 0); enemy(1200, 2920, 0, 90); enemy(1680, 2640, 0, 180); enemy(2240, 2950, 0, 270); enemy(3300, 2750, 0, 180);
  enemy(300, 1740, F2, 0); enemy(850, 2050, F2, 180); enemy(3200, 1700, F2, 180, [[3200, 2200], [2780, 2200], [2780, 1800]], { wait: 3 }); enemy(3400, 2430, F2, 180, [[250, 2430]], { wait: 4 }); enemy(1800, 2430, F2, 90); enemy(850, 2700, F2, 180);
  enemy(1400, 2700, F2, 270); enemy(1900, 2910, F2, 180, [[1400, 2910], [1400, 3130], [1900, 3130]], { loop: true, weapon: 'SAIGA' }); enemy(2500, 2700, F2, 180); enemy(3450, 2800, F2, 180);
}

function depot() {
  const m = maker(), { room, slab, door, gap, window: win, stairs, prop, goal, enemy, block, wall, lamp } = m;
  // hall over both storeys with a gallery, loading dock and yard in the west
  room(0, 0, 2048, 1536, 0, 'OldConcrete', 'PanelConcrete', { h: 672, lamps: 2, ceil: 'GreyMetal' }); room(-1024, 384, 0, 1152, 0, 'OldConcrete', 'PanelConcrete', { ceil: 'GreyMetal' }); room(-1024, 1152, 0, 1536, 0, 'RubberBlack', 'OldConcrete'); room(-1024, 0, 0, 384, 0, 'OldConcrete', 'OldConcrete', { hasCeil: false, lamps: 0 });
  slab(16, 1216, 2032, 1520, F2, 'GreyMetal'); slab(1728, 16, 2032, 1216, F2, 'GreyMetal');
  wall(1068, 1224, 1352, 96, 0, 'GreyMetal', F2); wall(120, 1224, 208, 96, 0, 'GreyMetal', F2); wall(1736, 616, 1200, 96, 90, 'GreyMetal', F2);
  stairs(304, 952, 90, 0, false, 'GreyMetal');
  // offices in the east, two storeys
  for (const z of [0, F2]) {
    room(2048, 640, 3200, 896, z, 'RubberBlack', 'SmoothConcrete'); room(2048, 0, 2624, 640, z, z ? 'CarpetBlue' : 'DarkTile', 'OldConcrete'); room(2624, 0, 3200, 640, z, z ? 'DarkTile' : 'FloorTile', z ? 'GreyMetal' : 'SmoothConcrete');
    room(2048, 896, 2624, 1536, z, z ? 'WoodPlanks' : 'OldConcrete', z ? 'SmoothConcrete' : 'OldConcrete'); room(2624, 896, 3200, 1664, z, 'OldConcrete', 'OldConcrete');
  }
  stairs(3104, 1264, 90);
  gap(0, 768, 90, 320, 0, 290); door(-8, 1360, 90, 'Metal'); door(-8, 192, 90, 'Blue'); gap(-640, 384, 0, 160); door(-640, 1144, 0, 'Basement');
  door(2040, 768, 90, 'SlideSteel'); door(2040, 320, 90, 'Metal'); door(2040, 1110, 90, 'Blue'); door(2336, 632, 0, 'Metal'); door(2912, 632, 0, 'Wood'); door(2336, 888, 0, 'Basement'); door(2800, 888, 0, 'Metal'); door(2616, 320, 90, 'WoodWindow');
  door(2040, 768, 90, 'Steel', F2); door(2040, 1368, 90, 'Metal', F2); door(2336, 632, 0, 'Office', F2); door(2912, 632, 0, 'AirLock', F2); door(2336, 888, 0, 'Wood', F2); gap(2800, 896, 0, 180, F2); gap(2624, 320, 90, 200, F2);
  win(2040, 300, 90, 300, F2); win(1024, 8, 0, 400, F2 + 40); win(500, 1528, 0, 300, F2); win(1400, 1528, 0, 300, F2); win(2336, 8, 0, 300, F2); win(2850, 8, 0, 280, F2); win(3192, 768, 90, 160, F2); win(-1016, 192, 90, 200); win(2336, 1528, 0, 300, F2);
  for (const [x, y] of [[400, 1370], [1000, 1370], [1600, 1370], [1880, 300], [1880, 800]]) lamp(x, y, 290, 600, .35);
  lamp(-512, 192, 300, 700, .35, '#cfe0ff');
  // containers, crates and racks
  block(700, 420, 608, 240, 250, 'RubberRed'); block(1300, 760, 240, 608, 250, 'WhiteMetal'); block(760, 940, 420, 200, 250, 'Chipboard', 0, 12); block(1240, 200, 160, 160, 160, 'Plywood', 0, 20); block(1500, 300, 128, 128, 128, 'Plywood'); block(560, 700, 128, 128, 110, 'Plywood', 0, 30);
  for (const [x, y, a] of [[180, 330, 0], [1560, 1120, 8], [1250, 1150, 0], [1640, 560, 90], [420, 160, 15]]) prop('pallet', x, y, a); for (const [x, y] of [[850, 110], [915, 140], [1500, 480], [100, 1450], [160, 1470]]) prop('drum', x, y);
  prop('box', 1500, 300, 25, 128); prop('pallet', 800, 1450, 0); prop('shelf', 1250, 1490); prop('shelf', 1460, 1490); prop('pallet', 1400, 1440, 0, F2); prop('locker', 700, 1490, 0, F2); prop('locker', 750, 1490, 0, F2); prop('drum', 1980, 100, 0, F2);
  prop('pallet', -900, 1040); prop('pallet', -120, 480); prop('drum', -960, 440); prop('drum', -900, 430); prop('locker', -980, 1200); prop('locker', -930, 1200); prop('pallet', -300, 1240); prop('pallet', -850, 90); prop('drum', -200, 60);
  prop('bench', 2140, 120, 0); prop('bench', 2420, 80, 90); prop('cabinet', 2560, 90, 180); prop('drum', 2100, 560); prop('metal', 2700, 200, 0); prop('chair', 2780, 200, 0); prop('locker', 3150, 590); prop('locker', 3150, 540); prop('shelf', 2900, 50);
  prop('pallet', 2160, 1430); prop('pallet', 2500, 1000); prop('shelf', 2400, 1490); prop('drum', 2580, 1480); prop('vending', 3140, 768 - 60, 180); prop('box', 2670, 1600, 10);
  prop('desk', 2220, 180, 0, F2); prop('chair', 2110, 180, 20, F2); prop('shelf', 2500, 50, 0, F2); prop('plant', 2110, 560, 0, F2); prop('metal', 2720, 100, 90, F2); prop('screen', 2720, 90, 90, F2 + 93); prop('rack', 3160, 560, 0, F2); prop('rack', 3160, 460, 0, F2);
  prop('couch', 2110, 1090, 0, F2); prop('table', 2400, 1300, 0, F2); prop('stool', 2400, 1230, 90, F2); prop('stool', 2400, 1370, 270, F2); prop('vending', 2580, 1000, 180, F2); prop('cooler', 2580, 1480, 180, F2);
  // objectives
  goal('Bomb', 1030, 700); goal('Bomb', 2320, 1180); goal('Satellite', 2912, 60, F2, 90); goal('Case', 2328, 1300, F2 + 76); goal('Hostage', 3080, 330, 0, 180); goal('Extract', -760, 760, 0, 0, { r: 220 }); depotSouth(m);
  for (const [x, y] of [[-880, 640], [-880, 760], [-740, 640], [-740, 760]]) m.player(x, y, 0);
  // 49 places for 24 enemies, 24 of them in the south
  enemy(560, 1130, 0, 225); enemy(1120, 560, 0, 180, [[1080, 100], [1620, 130], [1600, 960], [1080, 1050]], { loop: true }); enemy(1560, 960, 0, 180); enemy(1140, 330, 0, 180); enemy(1800, 700, 0, 180); enemy(1700, 1380, 0, 180, [[260, 1370]], { wait: 4 }); enemy(1880, 160, 0, 90);
  enemy(500, 1340, F2, 270); enemy(1200, 1340, F2, 270, [[400, 1370], [1880, 1370], [1880, 200]]); enemy(1880, 500, F2, 180, null, { weapon: 'SASS' }); enemy(1650, 1300, F2, 225);
  enemy(2300, 400, 0, 180); enemy(2520, 500, 0, 90); enemy(2850, 420, 0, 90); enemy(2990, 160, 0, 90); enemy(2700, 768, 0, 180, [[2150, 768]]); enemy(2200, 1000, 0, 270); enemy(2450, 1350, 0, 180); enemy(2760, 1200, 0, 270, [[2760, 1560], [2800, 1000, F2]], { wait: 4 });
  enemy(2450, 768, F2, 180); enemy(2400, 420, F2, 135); enemy(2750, 420, F2, 90); enemy(3040, 300, F2, 180); enemy(2200, 1400, F2, 45); enemy(2720, 1500, F2, 270);
  return { version: 1, name: 'Depot_AI', enemies: { auto: false, light: 15, medium: 7, heavy: 2 }, sky: 'Evening', win: 'all', time: 45, appear: { Bomb: 3, Satellite: 1, Case: 1, Hostage: 1 }, items: m.it };
}

// The south: a container yard, a workshop and an office block, as big as the first part again.
function depotSouth(m) {
  const { room, slab, door, gap, window: win, stairs, prop, goal, enemy, block, wall, lamp } = m, S = -1600;
  room(0, S, 2048, 0, 0, 'Asphalt', 'StainedConcrete', { hasCeil: false, lamps: 0 }); room(-1024, S, 0, 0, 0, 'OldConcrete', 'PanelConcrete', { h: 480, ceil: 'CorrugatedMetal', lamps: 1 });
  for (const z of [0, F2]) { room(2048, -256, 3200, 0, z, 'RubberBlack', 'SmoothConcrete'); room(2048, -896, 2624, -256, z, z ? 'CarpetGrey' : 'FloorTile', 'SmoothConcrete'); room(2624, -896, 3200, -256, z, z ? 'WoodPlanks' : 'DarkTile', z ? 'PanelConcrete' : 'OldConcrete'); room(2048, S, 3200, -896, z, z ? 'CarpetTan' : 'OldConcrete', z ? 'SmoothConcrete' : 'OldConcrete'); }
  // stairs inside the office block, and steps from the yard up to a landing
  stairs(2600, -1504, 0); stairs(1960, -700, 90, 0, false, 'GreyMetal'); slab(1872, -436, 2032, -16, F2, 'GreyMetal'); wall(1880, -226, 420, 96, 90, 'GreyMetal', F2);
  gap(1650, 0, 0, 320, 0, 290); door(200, -8, 0, 'Metal'); gap(-512, 0, 0, 200); gap(0, -800, 90, 320, 0, 290); door(-8, -1400, 90, 'Metal'); door(-8, -250, 90, 'Blue');
  door(2040, -128, 90, 'Basement'); door(2040, -1250, 90, 'Steel'); door(2250, -8, 0, 'Metal'); door(3090, -8, 0, 'Wood'); door(2336, -264, 0, 'Office'); door(2912, -264, 0, 'Metal'); door(2616, -576, 90, 'WoodWindow'); door(2250, -904, 0, 'Metal'); door(2950, -904, 0, 'SlideSteel');
  door(2040, -128, 90, 'Exterior', F2); door(3090, -8, 0, 'Metal', F2); door(2336, -264, 0, 'Glass', F2); door(2912, -264, 0, 'WoodWindow', F2); gap(2624, -576, 90, 200, F2); door(2250, -904, 0, 'Wood', F2); door(2950, -904, 0, 'Office', F2);
  win(2056, -600, 90, 300, F2); win(2056, -1250, 90, 300, F2); win(3192, -600, 90, 300, F2); win(3192, -1250, 90, 300, F2); win(2056, -600, 90, 260); win(-1016, -500, 90, 300); win(-1016, -1200, 90, 300);
  for (const [x, y] of [[200, -130], [1200, -130], [160, -900], [900, -710], [1780, -710], [350, -1450], [1100, -1300], [1850, -1300]]) lamp(x, y, 330, 800, .4, '#ffe2b8');
  // yard: two rows of ship containers with lanes between them
  prop('shipBlue', 1000, -420, 90); prop('shipOrange', 900, -1000, 90); prop('shipGreen', 1010, -1005, 88, 384); prop('yellow', 1480, -1430); prop('blue', 760, -1500, 90); prop('green', 330, -1300, 10);
  prop('pallet', 100, -560); prop('chest', 90, -400); prop('drum', 480, -1550); prop('drum', 545, -1550); prop('drum', 1960, -1540); prop('drum', 1250, -215); block(1700, -1420, 128, 128, 120, 'Plywood', 0, 25);
  // workshop
  prop('forklift', -880, -300); prop('pallet', -900, -640); prop('pallet', -900, -820); prop('bench', -960, -1100); prop('bench', -960, -1290); prop('cabinet', -970, -1480); prop('metal', -300, -1545, 90); prop('metal', -560, -1545, 90); prop('shelf', -800, -1560);
  prop('drum', -70, -600); prop('drum', -70, -530); prop('locker', -40, -1060, 180); prop('locker', -40, -1110, 180); block(-480, -620, 300, 160, 150, 'CorrugatedMetal'); block(-420, -1150, 200, 128, 120, 'Chipboard', 0, 15); block(-700, -950, 128, 128, 128, 'Plywood', 0, 35); prop('box', -480, -620, 20, 150);
  // offices below: guard room, workshop store, stairs
  prop('desk', 2310, -640); prop('chair', 2195, -630, 20); prop('locker', 2090, -300); prop('locker', 2140, -300); prop('cooler', 2080, -850); prop('shelf', 2750, -850); prop('metal', 3140, -560); prop('drum', 2670, -310); prop('pallet', 2800, -560);
  prop('pallet', 2140, -1090); prop('pallet', 3100, -1330); prop('shelf', 2600, -930); prop('table', 3000, -1540); prop('vending', 3150, -1100, 180); block(2560, -1200, 112, 112, 110, 'Plywood', 0, 10);
  // above: office, meeting room, hall
  prop('desk', 2220, -640, 0, F2); prop('chair', 2110, -630, 20, F2); prop('shelf', 2480, -850, 0, F2); prop('plant', 2540, -330, 0, F2); prop('cafe', 2920, -620, 0, F2); prop('stool', 3040, -620, 180, F2); prop('stool', 2920, -730, 90, F2); prop('couch', 2745, -820, 90, F2);
  for (const x of [2450, 2800]) { prop('table', x, -1180, 0, F2); prop('screen', x, -1188, 90, F2 + 76); prop('chair', x, -1115, 90, F2); prop('cubicle', x, -1232, 0, F2); } prop('vending', 3150, -1100, 180, F2); prop('shelf', 2600, -930, 0, F2); prop('plant', 2140, -1510, 0, F2); prop('locker', 2085, -960, 0, F2);
  goal('Bomb', 1200, -640); goal('Bomb', -480, -400); goal('Bomb', 2900, -1130); goal('Satellite', 3156, -360, F2, 180); goal('Case', 2375, -1180, F2 + 76); goal('Case', 3060, -1540, 76); goal('Hostage', 3050, -480, 0, 180, { who: 'Shipworker_2' }); goal('Extract', 1000, -1400, 0, 0, { r: 180 });
  enemy(235, -330, 0, 90); enemy(1000, -130, 0, 180, [[235, -130], [235, -710], [1780, -720]], { wait: 4 }); enemy(560, -710, 0, 180); enemy(1790, -960, 0, 90); enemy(1870, -1180, 0, 180); enemy(1790, -330, 0, 90, [[1790, -1080], [1860, -1420]], { wait: 3 }); enemy(1960, -230, F2, 180); enemy(560, -1330, 0, 180);
  enemy(-512, -250, 0, 90); enemy(-150, -900, 0, 90); enemy(-700, -700, 0, 90, [[-700, -250], [-200, -250], [-200, -1300], [-700, -1300]], { loop: true }); enemy(-800, -1350, 0, 45); enemy(-250, -1380, 0, 90);
  enemy(2700, -128, 0, 180); enemy(2450, -400, 0, 135); enemy(2750, -760, 0, 90); enemy(2400, -1330, 0, 90, [[2950, -1000], [2900, -400]], { wait: 4 }); enemy(2900, -1400, 0, 180);
  enemy(3000, -128, F2, 180, [[2200, -128]]); enemy(2420, -450, F2, 90); enemy(2780, -420, F2, 180, null, { weapon: 'SASS' }); enemy(2250, -1060, F2, 45); enemy(2620, -1040, F2, 90, [[3050, -1040], [3050, -1450], [2950, -400]], { wait: 3 }); enemy(3000, -1300, F2, 180);
}

const sizeOf = it => { const i = lib[it.model]; return i && i.solid !== 'none' ? i.hi.map((v, k) => (v - i.lo[k]) * it['s' + 'xyz'[k]]) : null; };
for (const map of [office(), depot()]) {
  const n = t => map.items.filter(i => i.type === t).length, e = map.enemies;
  for (const p of map.items.filter(i => i.type === 'prop')) if (!lib[p.model]) console.log('unknown model', p.model);
  console.log(map.name, `${n('room')} rooms, ${n('door')} doors, ${n('prop')} objects, ${e.light + e.medium + e.heavy} enemies on ${n('enemy')} places, ${G.solids(map.items).length} pieces`);
  console.log(`  ${(map.items.filter(i => i.type === 'room').reduce((a, r) => a + r.w * r.d, 0) / 1e6).toFixed(1)} million square units of floor`);
  // furniture that sticks in a wall, in other furniture or in a doorway
  const box = o => { const s = o.type === 'goal' ? G.GOALS[o.kind].solid && G.GOALS[o.kind].size : sizeOf(o); return s && { id: o.id, n: (o.model || o.kind).split('.').pop(), c: [o.x, o.y, o.z + s[2] / 2], h: s.map(v => v / 2), yaw: o.yaw || 0 }; }, meets = (a, b, gap = 6) => [a, b].every(p => [0, 1].every(k => { const [ux, uy] = G.rot(k ? 0 : 1, k ? 1 : 0, p.yaw), reach = q => { const [ax, ay] = G.rot(q.h[0], 0, q.yaw), [bx, by] = G.rot(0, q.h[1], q.yaw); return Math.abs(ax * ux + ay * uy) + Math.abs(bx * ux + by * uy); }; return Math.abs((a.c[0] - b.c[0]) * ux + (a.c[1] - b.c[1]) * uy) < reach(a) + reach(b) - gap; })) && Math.abs(a.c[2] - b.c[2]) < a.h[2] + b.h[2] - gap;
  const things = map.items.filter(i => i.type === 'prop' || i.type === 'goal').map(box).filter(Boolean), walls = G.solids(map.items).map(b => ({ ...b, n: b.role })), ways = map.items.filter(i => i.type === 'door' || i.type === 'opening' && i.h > 200).map(d => ({ n: 'way ' + (d.kind || ''), c: [d.x, d.y, d.z + 100], h: [60, 100, 90], yaw: d.yaw }));
  things.forEach((t, k) => { for (const o of [...things.slice(0, k), ...walls, ...ways]) if (meets(t, o)) console.log('  touches:', t.n, t.c.slice(0, 2).map(Math.round).join(), Math.round(t.c[2]), 'and', o.n, o.c.map(Math.round).join()); });
  for (const p of G.problems(map, sizeOf)) { const i = map.items.find(i => i.id === p.id); console.log(p.stop ? ' STOP' : ' note', p.text, i ? `(${i.type} ${i.x},${i.y},${i.z})` : ''); }
  if (process.argv.includes('save')) {
    fs.writeFileSync(new URL(`mapmaker/maps/${map.name}.json`, root), JSON.stringify(map, null, 1));
    fs.writeFileSync(new URL(`work/TDX_${map.name}.json`, root), JSON.stringify({ ...G.compile(map), counts: { light: e.light, medium: e.medium, heavy: e.heavy, n: n('enemy') } }));
  }
}
