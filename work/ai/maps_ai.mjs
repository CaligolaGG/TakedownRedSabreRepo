// Makes the two example maps Office_AI and Depot_AI for the map maker: node maps_ai.mjs [save]      Without "save" it only checks them.
// The maps are normal ones afterwards: change them in the map maker. Saving again would undo such changes.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
const F2 = 352, P = { desk: 'TD-4_Props_Furn.Mesh.TD04_Furn_SM_Desk1', table: 'TD-4_Props_Furn.Mesh.TD04_Furn_Table01', conf: 'TD_Common_Props_P.Mesh.TD_ConfTable', chair: 'PT_Props_Furn_P.Mesh.PT_Props_SM_ExecChair', stool: 'TD_Common_Props_P.Mesh.TD_Stackable_Chair',
  shelf: 'PT_Props_Furn_P.Mesh.PT_Props_Furn_SM_Shelves', locker: 'TD-2_Props_Misc.Mesh.TD04_Prop_Locker', drum: 'TD-2_Props_Misc.Mesh.TD02_Props_Drum01', cooler: 'TD-2_Props_Misc.Mesh.TD02_Props_Watercooler', box: 'TD-2_Props_Misc.Mesh.TD_2_Prop_CardboardBox01',
  pallet: 'TD05_Props_M.Mesh.TD_5_Prop_WoodPallet_Boxes', couch: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_CouchLobby', low: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_TableLobby', plant: 'TD-4_Foliage.Mesh.TD04_Plant01', rack: 'TD-4_OuterBuilding_Arch.Mesh.TD-4_Props_SM_Server',
  cubicle: 'TD-4_Props_Furn.Mesh.TD04_Furn_Cubicle_Wall01', screen: 'TD_Common_Props_P.Mesh.TD_LCD_monitor', vending: 'TD_Common_Props_P.Mesh.TD_Vending01', metal: 'TD-2_Props_Misc.Mesh.TD02_Props_Desk', cabinet: 'TD05_Props_M.Mesh.TD05_Plywood_Cabinet01', bench: 'TD05_Props_M.Mesh.TD05_Plywood_Desk' };
function maker() {
  let id = 1; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: 0, ...o }), it.at(-1));
  return { it, add,
    room: (x0, y0, x1, y1, z, floor, wall, o = {}) => add({ type: 'room', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor, wall, ceil: 'CeilingPanel', ...o }),
    slab: (x0, y0, x1, y1, z, mat) => add({ type: 'floor', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, mat }),
    door: (x, y, yaw, kind, z = 0) => add({ type: 'door', x, y, yaw, z, kind }), gap: (x, y, yaw, w = 160, z = 0, h = 250) => add({ type: 'opening', x, y, yaw, z, w, d: 96, h }), window: (x, y, yaw, w = 200, z = 0) => add({ type: 'opening', x, y, yaw, z: z + 110, w, d: 96, h: 120 }),
    stairs: (x, y, yaw, z = 0, cut = true, mat = 'OldConcrete') => add({ type: 'stairs', x, y, yaw, z, w: 528, d: 144, h: 352, mat, cut }), block: (x, y, w, d, h, mat, z = 0, yaw = 0) => add({ type: 'block', x, y, z, w, d, h, mat, yaw }), wall: (x, y, w, h, yaw, mat, z = 0) => add({ type: 'wall', x, y, z, w, d: 16, h, yaw, mat }),
    lamp: (x, y, z, radius = 700, bright = .4, color = '#fff4e5') => add({ type: 'light', x, y, z, radius, bright, color }),
    prop: (k, x, y, yaw = 0, z = 0) => add({ type: 'prop', model: P[k], x, y, z, yaw, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1 }), goal: (kind, x, y, z = 0, yaw = 0, o = {}) => add({ type: 'goal', kind, x, y, z, yaw, ...o }),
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
  win(512, 8, 0, 300); win(8, 640, 90, 300); win(1400, 8, 0); win(2176, 8, 0, 300); win(1660, 1400, 0, 300); win(1300, 8, 0, 300, F2); win(2500, 8, 0, 300, F2); win(1536, 1400, 0, 300, F2); win(2560, 1400, 0, 300, F2); win(8, 900, 90, 300, F2); win(3576, 1100, 90, 200, F2);
  // furniture
  prop('couch', 90, 640, 0); prop('couch', 90, 860, 0); prop('low', 230, 750); prop('plant', 90, 80); prop('plant', 930, 930); prop('metal', 720, 800, 0); prop('stool', 650, 800, 180); prop('cooler', 960, 700, 180);
  prop('desk', 1300, 170, 0); prop('chair', 1180, 180, 40); prop('shelf', 1600, 50); prop('locker', 1080, 330);
  Object.assign(prop('conf', 2176, 130), { sx: .75, sy: .8 });
  prop('rack', 2600, 90); prop('rack', 2600, 190); prop('rack', 3030, 90); prop('rack', 3030, 190);
  for (const [x, y] of [[1250, 1000], [1250, 1280], [1800, 1000], [1800, 1280]]) { prop('table', x, y); prop('screen', x, y - 8, 90, 76); prop('chair', x, y + 65, 90); prop('cubicle', x, y - 52, 0); }
  prop('vending', 1070, 900, 0); prop('shelf', 2150, 1370);
  prop('pallet', 2480, 860); prop('pallet', 2480, 1260); prop('pallet', 2860, 1290); prop('drum', 2660, 1340); prop('drum', 2720, 1340); prop('box', 2950, 860, 20); prop('box', 2950, 860, 70, 35); prop('shelf', 2700, 1000); m.block(2860, 1000, 96, 96, 110, 'Plywood', 0, 15);
  prop('couch', 90, 640, 0, F2); prop('low', 230, 640, 0, F2); prop('table', 640, 700, 0, F2); prop('stool', 640, 630, 90, F2); prop('stool', 640, 770, 270, F2); prop('vending', 60, 460, 0, F2); prop('plant', 950, 1330, 0, F2); prop('plant', 100, 90, 0, F2); prop('plant', 900, 90, 0, F2);
  prop('desk', 1700, 170, 180, F2); prop('chair', 1830, 190, 200, F2); prop('couch', 1100, 200, 0, F2); prop('shelf', 1500, 50, 0, F2);
  for (const x of [2060, 2280, 2720, 2940]) prop('shelf', x, 50, 0, F2); prop('shelf', 2200, 210, 0, F2); prop('shelf', 2760, 210, 0, F2);
  for (const [x, y] of [[1280, 900], [1280, 1160], [1720, 900], [1720, 1160]]) { prop('table', x, y, 0, F2); prop('screen', x, y - 8, 90, F2 + 76); prop('chair', x, y + 65, 90, F2); prop('cubicle', x, y - 52, 0, F2); }
  prop('conf', 2560, 1090, 0, F2); prop('stool', 2400, 1250, 270, F2); prop('stool', 2720, 1250, 270, F2); prop('cooler', 2990, 1360, 0, F2); prop('locker', 3110, 40); prop('locker', 3160, 40);
  // objectives
  goal('Server', 2816, 52, 0, 90); goal('Disk', 1690, 170, F2 + 76, 180); goal('Papers', 2440, 1090, F2 + 80); goal('Extract', 300, 300, 0, 0, { r: 220 });
  for (const [x, y] of [[180, 200], [180, 320], [310, 200], [310, 320]]) m.player(x, y, 45);
  // 24 places for 13 enemies
  enemy(1500, 300, 0, 180); enemy(2300, 335, 0, 180); enemy(2500, 330, 0, 180); enemy(2700, 250, 0, 90);
  enemy(2900, 600, 0, 180, [[1700, 560]], { wait: 4 }); enemy(1950, 470, 0, 180); enemy(1500, 1100, 0, 225); enemy(2050, 1150, 0, 180, [[2050, 850], [1500, 850], [1500, 1180]], { loop: true }); enemy(1090, 1300, 0, 0);
  enemy(2620, 860, 0, 270); enemy(2900, 1150, 0, 180); enemy(3180, 900, 0, 180, [[3180, 500], [3250, 1000, F2]], { wait: 3 }); enemy(3250, 1300, 0, 270);
  enemy(3200, 300, F2, 90); enemy(2900, 540, F2, 180, [[1200, 540]]); enemy(1800, 470, F2, 180); enemy(1250, 300, F2, 0); enemy(1500, 320, F2, 90); enemy(2400, 300, F2, 90); enemy(2950, 320, F2, 180);
  enemy(1500, 1300, F2, 270); enemy(1900, 800, F2, 180, [[1900, 1040], [2250, 900], [2250, 1330]]); enemy(2900, 850, F2, 225); enemy(800, 900, F2, 90, [[400, 900], [400, 520]], { wait: 5, weapon: 'SAIGA' });
  return { version: 1, name: 'Office_AI', enemies: { auto: false, light: 8, medium: 4, heavy: 1 }, sky: 'Day', win: 'all', time: 30, items: m.it };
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
  win(2040, 300, 90, 300, F2); win(1024, 8, 0, 400, F2 + 40); win(500, 1528, 0, 300, F2); win(1400, 1528, 0, 300, F2); win(2336, 8, 0, 300, F2); win(2912, 8, 0, 300, F2); win(3192, 768, 90, 160, F2); win(-1016, 192, 90, 200); win(2336, 1528, 0, 300, F2);
  for (const [x, y] of [[400, 1370], [1000, 1370], [1600, 1370], [1880, 300], [1880, 800]]) lamp(x, y, 290, 600, .35);
  lamp(-512, 192, 300, 700, .35, '#cfe0ff');
  // containers, crates and racks
  block(700, 420, 608, 240, 250, 'RubberRed'); block(1300, 760, 240, 608, 250, 'WhiteMetal'); block(760, 940, 420, 200, 250, 'Chipboard', 0, 12); block(1240, 200, 160, 160, 160, 'Plywood', 0, 20); block(1500, 300, 128, 128, 128, 'Plywood'); block(560, 700, 128, 128, 110, 'Plywood', 0, 30);
  for (const [x, y, a] of [[180, 330, 0], [1560, 1120, 8], [1250, 1150, 0], [1640, 560, 90], [420, 160, 15]]) prop('pallet', x, y, a); for (const [x, y] of [[850, 110], [915, 140], [1500, 480], [100, 1450], [160, 1470]]) prop('drum', x, y);
  prop('box', 1500, 300, 25, 128); prop('pallet', 800, 1450, 0); prop('shelf', 1250, 1490); prop('shelf', 1460, 1490); prop('pallet', 1400, 1440, 0, F2); prop('locker', 700, 1490, 0, F2); prop('locker', 750, 1490, 0, F2); prop('drum', 1980, 100, 0, F2);
  prop('pallet', -900, 1040); prop('pallet', -120, 480); prop('drum', -960, 440); prop('drum', -900, 430); prop('locker', -980, 1200); prop('locker', -930, 1200); prop('pallet', -300, 1240); prop('pallet', -850, 90); prop('drum', -200, 60);
  prop('bench', 2140, 120, 0); prop('bench', 2380, 80, 90); prop('cabinet', 2560, 90, 180); prop('drum', 2100, 560); prop('metal', 2700, 200, 0); prop('chair', 2780, 200, 0); prop('locker', 3150, 590); prop('locker', 3150, 540); prop('shelf', 2900, 50);
  prop('pallet', 2160, 1430); prop('pallet', 2500, 1000); prop('shelf', 2400, 1490); prop('drum', 2580, 1480); prop('vending', 3140, 768 - 60, 180); prop('box', 2670, 1600, 10);
  prop('desk', 2220, 180, 0, F2); prop('chair', 2110, 180, 20, F2); prop('shelf', 2500, 50, 0, F2); prop('plant', 2110, 560, 0, F2); prop('metal', 2720, 100, 90, F2); prop('screen', 2720, 90, 90, F2 + 93); prop('rack', 3160, 560, 0, F2); prop('rack', 3160, 460, 0, F2);
  prop('couch', 2110, 1090, 0, F2); prop('table', 2400, 1300, 0, F2); prop('stool', 2400, 1230, 90, F2); prop('stool', 2400, 1370, 270, F2); prop('vending', 2580, 1000, 180, F2); prop('cooler', 2580, 1480, 180, F2);
  // objectives
  goal('Bomb', 1030, 700); goal('Bomb', 2320, 1180); goal('Satellite', 2912, 60, F2, 90); goal('Case', 2400, 1300, F2 + 76); goal('Hostage', 3080, 330, 0, 180); goal('Extract', -760, 760, 0, 0, { r: 220 });
  for (const [x, y] of [[-880, 640], [-880, 760], [-740, 640], [-740, 760]]) m.player(x, y, 0);
  // 25 places for 14 enemies
  enemy(560, 1130, 0, 225); enemy(1120, 560, 0, 180, [[1080, 100], [1620, 130], [1600, 960], [1080, 1050]], { loop: true }); enemy(1560, 960, 0, 180); enemy(1140, 330, 0, 180); enemy(1800, 700, 0, 180); enemy(1700, 1380, 0, 180, [[260, 1370]], { wait: 4 }); enemy(1880, 160, 0, 90);
  enemy(500, 1340, F2, 270); enemy(1200, 1340, F2, 270, [[400, 1370], [1880, 1370], [1880, 200]]); enemy(1880, 500, F2, 180, null, { weapon: 'SASS' }); enemy(1650, 1300, F2, 225);
  enemy(2300, 400, 0, 180); enemy(2520, 500, 0, 90); enemy(2850, 420, 0, 90); enemy(2990, 160, 0, 90); enemy(2700, 768, 0, 180, [[2150, 768]]); enemy(2200, 1000, 0, 270); enemy(2450, 1350, 0, 180); enemy(2760, 1200, 0, 270, [[2760, 1560], [2800, 1000, F2]], { wait: 4 });
  enemy(2450, 768, F2, 180); enemy(2400, 420, F2, 135); enemy(2750, 420, F2, 90); enemy(3040, 300, F2, 180); enemy(2200, 1400, F2, 45); enemy(2720, 1500, F2, 270);
  return { version: 1, name: 'Depot_AI', enemies: { auto: false, light: 9, medium: 4, heavy: 1 }, sky: 'Evening', win: 'all', time: 30, items: m.it };
}

const sizeOf = it => { const i = lib[it.model]; return i && i.solid !== 'none' ? i.hi.map((v, k) => (v - i.lo[k]) * it['s' + 'xyz'[k]]) : null; };
for (const map of [office(), depot()]) {
  const n = t => map.items.filter(i => i.type === t).length, e = map.enemies;
  for (const p of map.items.filter(i => i.type === 'prop')) if (!lib[p.model]) console.log('unknown model', p.model);
  console.log(map.name, `${n('room')} rooms, ${n('door')} doors, ${n('prop')} objects, ${e.light + e.medium + e.heavy} enemies on ${n('enemy')} places, ${G.solids(map.items).length} pieces`);
  for (const p of G.problems(map, sizeOf)) { const i = map.items.find(i => i.id === p.id); console.log(p.stop ? ' STOP' : ' note', p.text, i ? `(${i.type} ${i.x},${i.y},${i.z})` : ''); }
  if (process.argv.includes('save')) {
    fs.writeFileSync(new URL(`mapmaker/maps/${map.name}.json`, root), JSON.stringify(map, null, 1));
    fs.writeFileSync(new URL(`work/TDX_${map.name}.json`, root), JSON.stringify({ ...G.compile(map), counts: { light: e.light, medium: e.medium, heavy: e.heavy, n: n('enemy') } }));
  }
}
