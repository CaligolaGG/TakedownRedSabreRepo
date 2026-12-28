// Makes the map Hotel_AI_Adv: node hotel.mjs [save]      Without "save" it only checks it. Don't save again: the user has changed the map in the map maker since 2026-12-28.
// The long side of the L lies along X with its front to -Y; the short side goes back (+Y) from its right end.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs'; import { report, room as walk, spotsOn } from './check-map.mjs';
const root = new URL('../../', import.meta.url), F2 = G.STOREY, ROOF = 2 * G.STOREY, X = 4160, D = 1184, W = 3136, N = 2464;      // long side X by D, short side from W, back to N
const P = { chair: 'TD_Common_Props_P.Mesh.TD_Stackable_Chair', table: 'TD_Common_Props_P.Mesh.TD_Cafe_Table', couch: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_CouchLobby', armchair: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_ChairLobby', low: 'TD-4_Props_Furn.Mesh.TD04_Props_Furn_SM_TableLobby',
  desk: 'TD-4_Atrium_Arch.Mesh.TD04_Atrrium_Desk01', screen: 'TD_Common_Props_P.Mesh.TD_LCD_monitor', phone: 'TD_Common_Props_P.Mesh.TD_Office_Phone', lamp: 'TD_Common_Props_P.Mesh.TD_Desk_Lamp', plant: 'TD-4_Foliage.Mesh.TD04_Plant01', pot: 'TD-4_Foliage.Mesh.TD-4_Props_SM_PlanterRound', fern: 'PT_Props_Vegetation.Mesh.PT_Props_SM_BirdsNestFern',
  tree: 'TD-4_Foliage.Mesh.TD04_TreeHigh01', bush: 'TD-4_Foliage.Mesh.TD04_MidBush01', bamboo: 'TD-4_Foliage.Mesh.TD04_Tree_Bambo01', planter: 'TD-4_Atrium_Arch.Mesh.TD_4_Atrium_MainFloorPlanter', bench: 'TD-4_Exterior_Arch.Mesh.TD_4_Exterior_Bench01', dumpster: 'TD_Common_Props_P.Mesh.TD_SM_Dumpster', bollard: 'TD-1_Pipes_P.Mesh.TD-1_SM_Bollard',
  sinks: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_CabSink', upper: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_UpperCab', fridge: 'TD-2_Props_Misc.Mesh.TD02_Props_Refrigerator', micro: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_Micro', pan: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_Pot01', pitcher: 'TD-2_Props_Misc.Mesh.TD02_Props_Kitchen_Pitcher',
  shelf: 'PT_Props_Furn_P.Mesh.PT_Props_Furn_SM_Shelves', rack: 'TD-2_Props_Misc.Mesh.TD_2_Prop_StorageRackSmall', box: 'TD-2_Props_Misc.Mesh.TD_2_Prop_CardboardBox01', drum: 'TD-2_Props_Misc.Mesh.TD02_Props_Drum01', bucket: 'TD_Common_Props_P.Mesh.TD_SM_MopBucket', pallet: 'TD05_Props_M.Mesh.TD_5_Prop_WoodPallet_Boxes',
  hvac: 'TD-2_Roof_P.Mesh.TD02_P_Roof_HVAC02', antenna: 'PT_Props_Roof_P.Mesh.PT_SM_Antenna3', rail: 'TD-3_Railings_P.Mesh.TD_3_SM_ShipRail2', rail1: 'TD-3_Railings_P.Mesh.TD_3_SM_ShipRail1', hand: 'TD-3_Metal_P.Mesh.TD_3_SM_Handrail', glass: 'TD-4_Arch_Glass.Mesh.TD04_Conference_Glass02', frame: 'TD-1_StorageCavern_P.Mesh.TD_1_Storage_WindowFrame', art: 'TD-3_Signage_P.Mesh.TD-3_SM_WallArt', exit: 'TD-4_Light_Fixtures.Meshes.TD04_Props_ExitSign' };
for (const k of ['Bed_Double', 'Nightstand', 'Wardrobe', 'Curtains', 'Toilet', 'Washbasin', 'Shower', 'Stove', 'Washer', 'Dryer', 'Laundry_Cart', 'Car', 'Table_Setting', 'Plates', 'Glasses', 'Hotel_Sign']) P[k] = 'TDXModels.' + k;

let id = 1; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: 0, ...o }), it.at(-1));
const room = (x0, y0, x1, y1, z, floor, wall, o = {}) => add({ type: 'room', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor, wall, ceil: 'CeilingPanel', ...o });
const slab = (x0, y0, x1, y1, z, mat) => add({ type: 'floor', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: x1 - x0, d: y1 - y0, mat });
const wall = (x0, y0, x1, y1, h, mat, z = 0, d = 16) => add({ type: 'wall', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, w: Math.hypot(x1 - x0, y1 - y0), d, h, yaw: x0 === x1 ? 90 : 0, mat });       // from corner to corner, along its middle
const block = (x, y, w, d, h, mat, z = 0, yaw = 0) => add({ type: 'block', x, y, z, w, d, h, mat, yaw });
// A door leaf swings towards: yaw 0 -Y, 90 +X, 180 +Y, 270 -X. Its hinge is on the left when it swings away from you.
const door = (x, y, yaw, kind, z = 0) => add({ type: 'door', x, y, yaw, z, kind }), gap = (x, y, yaw, w = 160, z = 0, h = 250) => add({ type: 'opening', x, y, yaw, z, w, d: 96, h });
const prop = (k, x, y, yaw = 0, z = 0, o = {}) => add({ type: 'prop', model: P[k], x, y, z, yaw, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, ...o });
const win = (x, y, yaw, w = 240, z = 0) => { add({ type: 'opening', x, y, yaw, z: z + 110, w, d: 96, h: 130 }); prop('glass', x, y, yaw, z + 110, { sx: w / 144, sz: 130 / 111.5, breaks: true }); prop('frame', x, y, yaw, z + 103, { sx: w / 288, sy: .8, sz: .9, thru: true }); };
const lamp = (x, y, z, radius = 700, bright = .4, color = '#ffe2b8') => add({ type: 'light', x, y, z, radius, bright, color }), goal = (kind, x, y, z = 0, yaw = 0, o = {}) => add({ type: 'goal', kind, x, y, z, yaw, ...o }), flag = (name, x, y, z = 0) => add({ type: 'flag', name, note: '', x, y, z });
const enemy = (x, y, z, yaw, route, o = {}) => { const e = add({ type: 'enemy', x, y, z, yaw, ...o }); for (const [px, py, pz = z] of route || []) add({ type: 'point', of: e.id, x: px, y: py, z: pz }); };
const stairs = (x, y, yaw, z, o = {}) => add({ type: 'stairs', x, y, yaw, z, w: 528, d: 144, h: F2, mat: 'OldConcrete', cut: true, ...o });
const PLASTER = 'SmoothConcrete', TILE = 'FloorTile', small = { thru: true };

// ---------- ground floor ----------
room(0, 0, 2304, D, 0, 'WoodPlanks', PLASTER, { lamps: .9 });                  // restaurant
room(2304, 0, 2720, 416, 0, TILE, TILE); room(2720, 0, W, 416, 0, TILE, TILE); // two bathrooms
room(2304, 416, W, D, 0, 'DarkTile', PLASTER);                                // buffer zone
room(W, 0, X, D, 0, 'DarkTile', PLASTER);                                     // reception
room(W, D, X, N, 0, TILE, PLASTER);                                           // kitchen
room(2048, D, W, 1440, 0, TILE, PLASTER, { lamps: .8 });                      // service passage
wall(W + 16, 2088, 3544, 2088, 320, TILE); wall(3536, 2096, 3536, N - 16, 320, TILE);      // pantry in the kitchen
flag('Restaurant', 1150, 540); flag('Buffer zone', 2850, 700); flag('Reception', 3500, 500); flag('Kitchen', 3900, 2000); flag('Service passage', 2600, 1312);
door(3572, 8, 0, 'SlideGlass'); door(3724, 8, 180, 'SlideGlass');              // main entrance: two halves that slide apart
door(2296, 640, 90, 'Glass'); door(3128, 640, 270, 'WoodWindow'); door(2560, 408, 0, 'Wood'); door(2976, 408, 0, 'Wood');
door(2176, D - 8, 0, 'WoodWindow'); door(3128, 1312, 270, 'Metal'); door(3500, D - 8, 180, 'WoodWindow'); door(3528, 2270, 90, 'Metal'); door(3900, N - 8, 0, 'Exterior');
stairs(2734, D - 88, 0, 0);
for (const x of [260, 700, 1140, 1580, 2020]) win(x, 8, 0, 300); for (const x of [600, 1140, 1680]) win(x, D - 8, 0, 300); for (const x of [3240, 4056]) win(x, 8, 0, 160); win(X - 8, 2100, 90, 200); win(X - 8, 760, 90, 240);

// restaurant: round tables for four, columns between them, a buffet at the back
const seats = (x, y, turn = 0) => { prop('table', x, y); prop('Table_Setting', x, y, turn, 80.4, small); for (const a of [0, 90, 180, 270]) { const [dx, dy] = G.rot(0, -100, a + turn); prop('chair', x + dx, y + dy, a + turn); } };
[260, 700, 1140, 1580, 2020].forEach((x, i) => { seats(x, 270); seats(x, 800); if (i) block(x - 220, 535, 80, 80, 320, 'DarkTile'); });
block(1140, 1124, 620, 72, 92, 'Chipboard'); block(1140, 1122, 640, 84, 6, 'DarkTile', 92);
prop('Plates', 900, 1124, 0, 98, small); prop('Plates', 960, 1124, 0, 98, small); prop('Glasses', 1060, 1124, 0, 99.5, small); prop('Glasses', 1110, 1124, 0, 99.5, small); prop('pitcher', 1180, 1120, 0, 98); prop('pitcher', 1215, 1130, 40, 98); prop('pan', 1310, 1124, 90, 98); prop('pan', 1370, 1124, 90, 98);
prop('fern', 110, 1080); prop('fern', 110, 540); prop('art', 18, 900, 0, 120, small);

// bathrooms downstairs
for (const x of [2304, 2720]) { prop('Toilet', x + 330, 62, 90); prop('Washbasin', x + 49, 120, 0); prop('bucket', x + 40, 350); }
// buffer zone and reception
prop('couch', 2450, 850, 270); prop('plant', 3060, 960); prop('art', 3118, 850, 180, 120, small);
prop('desk', 3780, 820, 180); prop('screen', 3780, 750, 0, 92); prop('phone', 3690, 750, 0, 92); prop('shelf', 3830, 1150, 0); 
prop('couch', 3210, 300, 0); prop('low', 3340, 300); prop('couch', 4085, 360, 180); prop('low', 3955, 360); prop('armchair', 4090, 190, 180); prop('fern', 3260, 1064); prop('plant', 4085, 560);
for (const x of [3400, 3890]) block(x, 540, 72, 72, 320, 'DarkTile');
// kitchen
[1420, 1545, 1670, 1795].forEach(y => prop('Stove', 4097, y, 180)); prop('upper', 4120, 1540, 180, 190); prop('sinks', 3594, 1700, 180); prop('sinks', 3687, 1700, 0);
prop('Plates', 3594, 1560, 0, 108, small); prop('Plates', 3690, 1600, 0, 108, small); prop('Glasses', 3594, 1640, 0, 109.5, small); prop('pan', 4090, 1420, 0, 113); prop('pan', 4090, 1670, 0, 113); prop('micro', 3690, 1840, 90, 108);
prop('fridge', 4090, 2405, 270); prop('fridge', 3600, 2405, 270); prop('fridge', 3195, 1500, 0); prop('fridge', 3195, 1596, 0); prop('shelf', 3270, 2420, 0); prop('shelf', 3270, 2125, 0); prop('box', 3190, 2280, 90); prop('box', 3190, 2280, 80, 35); prop('plant', 3215, 1890);

// ---------- second floor ----------
room(0, 768, X, D, F2, 'CarpetPattern', PLASTER);                             // corridor
wall(2466, D - 172, 2966, D - 172, 100, 'WoodPlanks', F2, 12); wall(2464, D - 168, 2464, D - 16, 100, 'WoodPlanks', F2, 12);
flag('Corridor', 1200, 960, F2);
for (let n = 0; n < 5; n++) {                                                   // bedrooms with their own bathroom
  const x = 832 * n, blue = n % 2; room(x, 0, x + 832, 768, F2, blue ? 'CarpetBlue' : 'CarpetTan', PLASTER);
  wall(x + 16, 416, x + 376, 416, 320, TILE, F2); wall(x + 368, 424, x + 368, 752, 320, TILE, F2); slab(x + 16, 424, x + 360, 752, F2 + 1, TILE);
  door(x + 740, 760, 0, 'Wood', F2); door(x + 368, 600, 90, 'Wood', F2); lamp(x + 190, 590, F2 + 280, 420, .35, '#fff4e5');
  win(x + 520, 8, 0, 240, F2); prop('Curtains', x + 520, 36, 90, F2 + 50, small);
  prop('Bed_Double', x + 144, 216, 0, F2); for (const y of [74, 358]) prop('Nightstand', x + 48, y, 0, F2); prop('lamp', x + 44, 74, 0, F2 + 63); prop('phone', x + 46, 358, 90, F2 + 63); prop('art', x + 18, 216, 0, F2 + 160, small);
  prop('Wardrobe', x + 774, 330, 180, F2); prop('armchair', x + 700, 90, 135, F2); prop('low', x + 590, 90, 0, F2);
  prop('Shower', x + 78, 692, 0, F2); prop('Toilet', x + 62, 530, 0, F2); prop('Washbasin', x + 250, 458, 90, F2); flag('Bedroom ' + (n + 1), x + 520, 300, F2);
}
room(W, D, X, 1568, F2, 'DarkTile', PLASTER); room(W, 1568, X, N, F2, TILE, PLASTER); flag('Stairs to the roof', 3250, 1300, F2); flag('Laundry', 3700, 2000, F2);
gap(3700, D, 0, 280, F2); door(4010, 1576, 180, 'Metal', F2); stairs(3586, 1480, 0, F2);
for (let i = 0; i < 4; i++) { prop('Washer', 3196, 1700 + 94 * i, 0, F2); prop('Dryer', 3420 + 94 * i, 2403, 270, F2); }
block(3640, 1960, 320, 130, 88, 'Chipboard', F2); block(3640, 1960, 332, 142, 6, 'WhiteMetal', F2 + 88); prop('Laundry_Cart', 3240, 2210, 90, F2); prop('Laundry_Cart', 4060, 2050, 90, F2); prop('Laundry_Cart', 3930, 2380, 0, F2); prop('shelf', 3280, 2422, 0, F2); prop('shelf', 3400, 1610, 0, F2); prop('bucket', 3560, 1610, 0, F2); 
win(X - 8, 1800, 90, 240, F2); win(3500, N - 8, 0, 240, F2); win(3900, N - 8, 0, 200, F2); for (const x of [500, 1300, 2050]) win(x, D - 8, 0, 240, F2);
door(8, 976, 90, 'Exterior', F2); door(X - 8, 976, 270, 'Exterior', F2);

// ---------- roof ----------
slab(0, 0, X, D, ROOF, 'OldConcrete'); slab(W, D, X, N, ROOF, 'OldConcrete'); flag('Roof', 1500, 600, ROOF);
room(3296, 1376, 4080, 1568, ROOF, 'OldConcrete', PLASTER, { hasFloor: false, h: 280, ceil: 'OldConcrete' }); door(3966, 1384, 0, 'Metal', ROOF);
const LOW = 96, edge = (...a) => wall(...a, LOW, PLASTER, ROOF);
edge(0, 8, X, 8); edge(0, D - 8, W, D - 8); edge(W + 8, D, W + 8, N); edge(W, N - 8, X, N - 8); edge(8, 16, 8, 200); edge(8, 344, 8, D - 16); edge(X - 8, 16, X - 8, 200); edge(X - 8, 344, X - 8, N - 16);
prop('hvac', 700, 420, 0, ROOF); prop('hvac', 1900, 800, 90, ROOF); prop('hvac', 2750, 380, 0, ROOF); prop('hvac', 3600, 2050, 0, ROOF); prop('antenna', 2350, 1050, 0, ROOF); block(1250, 950, 260, 120, 110, 'GreyMetal', ROOF); block(3400, 800, 120, 260, 110, 'GreyMetal', ROOF); block(3800, 500, 220, 120, 110, 'GreyMetal', ROOF); prop('pallet', 1500, 250, 20, ROOF);
for (const [x, y] of [[900, 700], [2400, 700], [3700, 900], [3650, 1800]]) lamp(x, y, ROOF + 300, 900, .3, '#cfe0ff');

// ---------- fire escapes: one on each side, over the second floor to the roof ----------
for (const [e, s] of [[0, -1], [X, 1]]) {
  const at = d => e + s * d, x0 = Math.min(at(0), at(344)), x1 = Math.max(at(0), at(344)), metal = 'CorrugatedMetal', plate = (y0, y1, z) => slab(x0, y0, x1, y1, z, metal);
  stairs(at(96), 616, 90, 0, { mat: metal, cut: false, open: true }); stairs(at(264), 616, 270, F2, { mat: metal, cut: false, open: true }); plate(880, 1072, F2); plate(184, 352, ROOF);
  for (const [d, y] of [[336, 1064], [336, 888], [336, 192], [336, 344]]) block(at(d), y, 16, 16, y > 600 ? F2 - 16 : ROOF - 16, 'GreyMetal');
  const rail = (d, y, along, z, k = 'rail') => prop(k, at(d), y, along ? 90 : 0, z); rail(172, 1062, false, F2); rail(334, 976, true, F2, 'rail1'); rail(172, 194, false, ROOF); rail(334, 290, true, ROOF, 'rail1');
  // handrails along the stairs, on both sides of each flight
  for (const [d, z, dir] of [[20, 0, 1], [172, 0, 1], [188, F2, -1], [340, F2, -1]]) if (d !== 20) { add({ type: 'prop', model: P.hand, x: at(d), y: 616, z: z + F2 / 2 + 95, yaw: 90 * dir, pitch: 33.7, roll: 0, sx: .92, sy: 1, sz: 1, thru: true }); for (const k of [-1, 0, 1]) block(at(d), 616 + dir * k * 200, 5, 5, 100, 'GreyMetal', z + F2 / 2 + k * 133 - 4); }
  lamp(at(180), 976, F2 + 260, 600, .4); lamp(at(400), 400, 260, 700, .35);
}

// ---------- outside ----------
const B = { x0: -704, x1: X + 704, y0: -1440, y1: N + 512 }, GROUND = 'Asphalt', HIGH = 280, BRICK = 'StainedConcrete';
slab(B.x0, B.y0, 2048, 0, 0, GROUND); slab(2048, B.y0, B.x1, 0, 0, GROUND); slab(B.x0, 0, 0, D + 64, 0, GROUND); slab(X, 0, B.x1, N, 0, GROUND); slab(2048, 1440, W, N, 0, GROUND); slab(2048, N, B.x1, B.y1, 0, GROUND);
wall(B.x0, B.y0 + 8, B.x1, B.y0 + 8, HIGH, BRICK); wall(B.x0 + 8, B.y0 + 16, B.x0 + 8, D + 64, HIGH, BRICK); wall(B.x0 + 16, D + 56, 0, D + 56, HIGH, BRICK); wall(B.x1 - 8, B.y0 + 16, B.x1 - 8, B.y1, HIGH, BRICK); wall(2048, B.y1 - 8, B.x1 - 16, B.y1 - 8, HIGH, BRICK); wall(2056, 1440, 2056, B.y1 - 16, HIGH, BRICK);
slab(0, -200, X, 0, 2, 'StoneTile'); slab(3400, -520, 3896, -200, 2, 'StoneTile');                          // pavement and the way in
slab(3340, -330, 3956, 0, 292, 'WhiteMetal'); for (const x of [3380, 3916]) block(x, -290, 48, 48, 276, 'DarkTile'); prop('Hotel_Sign', 3648, -340, 270, 292);
prop('Car', 3020, -420, 90); prop('Car', 2740, -420, 90, 0, { mats: { 0: 'TDX.CarSilver' } }); prop('Car', 2060, -420, 270, 0, { mats: { 0: 'TDX.CarBlue' } }); prop('Car', 1420, -420, 90, 0, { mats: { 0: 'TDX.CarBlack' } }); prop('Car', 4360, -640, 75, 0, { mats: { 0: 'TDX.CarGreen' } }); prop('Car', 760, -430, 270, 0, { mats: { 0: 'TDX.CarSilver' } }); prop('Car', 3640, -900, 8, 0, { mats: { 0: 'TDX.CarBlack' } });
wall(1640, -1040, 2440, -1040, 200, BRICK, 0, 32);                            // hides the spawn from the windows
for (const [x, y] of [[1150, -900], [2750, -960], [340, -760], [-380, -500], [4560, -1100]]) { prop('planter', x, y, x === 2750 ? 90 : 0, 0); prop('tree', x, y, x % 360, 60, { sx: .55, sy: .55, sz: .55, thru: true }); }
for (const [x, y] of [[1400, -1000], [2560, -1000], [3150, -760], [900, -820]]) prop('bush', x, y, x % 360, 0, { sx: .7, sy: .7, sz: .5, thru: true });
for (const x of [300, 2400]) prop('bench', x, -300, 0); for (const x of [3340, 3956]) prop('bollard', x, -540); prop('pot', 3420, -60, 0, 2); prop('pot', 3876, -60, 0, 2);
prop('dumpster', 3240, 2600, 90); prop('dumpster', 3500, 2600, 90); prop('pallet', 2300, 1700); prop('pallet', 2320, 2250, 30); prop('drum', 2960, 1560); prop('drum', 3030, 1560); prop('Car', 2700, 2100, 100, 0, { mats: { 0: 'TDX.CarBlue' } }); prop('dumpster', 4650, 1400, 0); prop('pallet', 4400, 2050, 15); prop('pallet', -500, 350); prop('dumpster', -560, 900, 0);
for (const [x, y] of [[300, -700], [1200, -650], [2100, -650], [2900, -650], [4300, -400], [2500, 1900], [3700, 2700], [4600, 1700], [4600, 2700]]) lamp(x, y, 380, 900, .35); lamp(3648, -160, 260, 600, .6);

// ---------- mission ----------
for (const [x, y, z] of [[1360, 540, 0], [2900, 860, 0], [3780, 1010, 0], [3340, 1700, 0], [1140 + 800, 1080, 0], [3860, 1760, F2], [832 * 3 + 440, 330, F2], [2200, 420, ROOF]]) goal('Bomb', x, y, z);
goal('Hostage', 470, 130, F2, 45); goal('Hostage', 832 * 2 + 450, 330, F2, 0, { who: 'Shipworker_2' }); goal('Hostage', 832 * 4 + 440, 330, F2, 90); goal('Hostage', 3420, 2270, 0, 90, { who: 'Shipworker_2' });
goal('Extract', 2040, -1250, 0, 0, { r: 200 }); goal('Extract', 1500, 620, ROOF, 0, { r: 220 });
for (const [x, y] of [[1840, -1170], [1840, -1310], [1980, -1170], [1980, -1310], [2120, -1170], [2120, -1310]]) add({ type: 'player', x, y, yaw: 90 });
// ground floor
enemy(480, 1000, 0, 270); enemy(920, 300, 0, 270, [[920, 1010], [2110, 1020], [1580, 535]], { loop: true, wait: 3 }); enemy(1800, 330, 0, 270); enemy(480, 180, 0, 0); enemy(1500, 1010, 0, 270);
enemy(2700, 620, 0, 180); enemy(3300, 700, 0, 270); enemy(3300, 460, 0, 270, [[3500, 420], [3400, 1050], [3700, 1300], [3850, 2100]], { wait: 4 }); enemy(3420, 860, 0, 250); enemy(3780, 610, 0, 270);
enemy(3420, 1900, 0, 90); enemy(3900, 1450, 0, 135); enemy(3650, 2250, 0, 0); enemy(2500, 1312, 0, 180, [[2150, 1312], [3000, 1312]], { wait: 3 });
// second floor
enemy(250, 960, F2, 0, [[2300, 900], [4000, 960]], { wait: 4 }); enemy(1500, 960, F2, 180); enemy(3300, 960, F2, 180);
for (let n = 0; n < 5; n++) enemy(832 * n + 590, 220 + 40 * (n % 2), F2, 90); enemy(832 + 620, 450, F2, 0); enemy(832 * 3 + 620, 450, F2, 0);
enemy(3900, 1300, F2, 180); enemy(3400, 1780, F2, 90); enemy(3900, 1960, F2, 180); enemy(3650, 2230, F2, 45);
// roof and yards
enemy(1000, 800, ROOF, 270, [[1000, 250], [2300, 250], [2300, 800]], { loop: true, wait: 3 }); enemy(3100, 700, ROOF, 270, null, { weapon: 'SASS' }); enemy(3900, 1900, ROOF, 0);
enemy(2500, 1800, 0, 90, [[2500, 2700], [3700, 2720], [4400, 2500]], { wait: 3 }); enemy(4500, 1800, 0, 270); enemy(-420, 700, 0, 270);

const map = { version: 1, name: 'Hotel_AI_Adv', enemies: { auto: false, light: 13, medium: 6, heavy: 3 }, sky: 'Evening', win: 'objectives', time: 45, appear: { Bomb: 3, Hostage: 2, Extract: 2 }, items: it };
report(map, process.argv.includes('save'));
const area = [B.x0, B.y0, B.x1, B.y1], toilets = [2304, 2720].map(x => ['toilet', x + 200, 150]);
walk(map, 0, [3648, -150], [...spotsOn(map, 0), ...toilets, ['stairs', 2400, D - 88], ['fire escape west', -96, 300], ['fire escape east', X + 96, 300], ['pantry', 3380, 2270]], area);
walk(map, F2, [1200, 960], [...spotsOn(map, F2), ...[0, 1, 2, 3, 4].flatMap(n => [['bathroom', 832 * n + 220, 600], ['bed side', 832 * n + 400, 200], ['wardrobe', 832 * n + 640, 330]]), ['head of the stairs', 3060, D - 88], ['stairs to the roof', 3230, 1480], ['washers', 3320, 1850], ['dryers', 3560, 2270]], area);
walk(map, ROOF, [1500, 520], [...spotsOn(map, ROOF), ['head of the stairs', 3950, 1480], ['west escape', -100, 268], ['east escape', X + 100, 268]], area);
