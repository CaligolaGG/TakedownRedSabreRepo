// Makes the map ESB_AI, an evil secret base under a fast food: node esb.mjs [save]      Without "save" it only checks it. Once the user has changed the map, don't save again.
// Surface at 0, then three floors, each two storeys lower: offices (an H), servers (an E), labs and stores (a T on its side). The front of the fast food looks to +Y.
import * as G from '../../mapmaker/web/geometry.js'; import fs from 'fs'; import { report, room as walk, spotsOn } from './check-map.mjs';
const root = new URL('../../', import.meta.url), lib = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('mapmaker/web/assets/assets.json', root))).models.map(m => [m.id, m]));
const F1 = -2 * G.STOREY, F2 = -4 * G.STOREY, F3 = -6 * G.STOREY;
// name: [model, direction its front has at yaw 0 (0 +X, 90 +Y, 180 -X, 270 -Y)]. Looked up in pictures of every model; seats: where the person looks, desks: where the person sits.
const C = 'TD_Common_Props_P.Mesh.', T2 = 'TD-2_Props_Misc.Mesh.', T1 = 'TD-1_Props_Misc.Mesh.', FURN = 'TD-4_Props_Furn.Mesh.', PF = 'PT_Props_Furn_P.Mesh.', LAB = 'PT_Props_Lab_P.Mesh.', LOB = 'PT_Props_Lobby_P.Mesh.', PIPE = 'TD-1_Pipes_P.Mesh.', DUCT = 'TD-1_Ductwork_P.Mesh.', X = 'TDXModels.';
const P = {
  chair: [C + 'TD_Stackable_Chair', 90], office: [T1 + 'TD01_chair', 90], exec: [PF + 'PT_Props_SM_ExecChair', 90], stool: [PF + 'PT_Props_SM_LabStool', 90], couch: [PF + 'PT_Props_Furn_SM_CouchLobby', 180], armchair: [PF + 'PT_Props_Furn_SM_ChairOffice', 180], white: [FURN + 'TD04_Props_Furn_SM_CouchLobby', 180], whitechair: [FURN + 'TD04_Props_Furn_SM_ChairLobby', 180],
  cafe: [C + 'TD_Cafe_Table', 90], low: [FURN + 'TD04_Props_Furn_SM_TableLobby', 90], table: [FURN + 'TD04_Furn_Table01', 90], conf: [C + 'TD_ConfTable', 90], desk: [T2 + 'TD02_Props_Desk', 0], ldesk: [FURN + 'TD04_Furn_SM_Desk1', 90], hutch: [PF + 'PT_Props_Furn_SM_Desk1', 90], reception: ['TD-4_Atrium_Arch.Mesh.TD04_Atrrium_Desk01', 90],
  screen: [C + 'TD_LCD_monitor', 90], keys: [C + 'TD_Keyboard', 90], laptop: [C + 'TD_SM_Laptop', 90], phone: [C + 'TD_Office_Phone', 90], lamp: [C + 'TD_Desk_Lamp', 90], mug: [C + 'TD_CoffeeMug01', 90], binder: [C + 'TD_Binder01', 90], frame: [C + 'TD_PictureFrame01', 90], stand: [C + 'TD_ComputerStand', 90], can: [C + 'TD_Desk_Garabe_Can', 90], bin: [C + 'TD_SM_SmallTrashCanBlue', 90], trash: [C + 'TD_01_trash_can_01', 90],
  vending: [C + 'TD_Vending01', 0], cooler: [T2 + 'TD02_Props_Watercooler', 0], fridge: [T2 + 'TD02_Props_Refrigerator', 0], sinks: [T2 + 'TD02_Props_Kitchen_CabSink', 0], upper: [T2 + 'TD02_Props_Kitchen_UpperCab', 0], stove: [X + 'Stove', 0], micro: [T2 + 'TD02_Props_Kitchen_Micro', 90], pot: [T2 + 'TD02_Props_Kitchen_Pot01', 90], pitcher: [T2 + 'TD02_Props_Kitchen_Pitcher', 90], plates: [X + 'Plates', 0], glasses: [X + 'Glasses', 0], bottle: [C + 'TD_VendingBottle01', 90], bottle2: [C + 'TD_VendingBottle02', 90], pop: [C + 'TD_SM_PopCan1', 90], wrap: ['PT_Props_Trash_P.Mesh.PT_trash_fastfood01', 90], bun: ['PT_Props_Trash_P.Mesh.PT_trash_fastfood02', 90],
  tv: [LOB + 'PT_Props_Arch_SM_VidMonSingle', 0], tv2: [LOB + 'PT_SM_VidMonitorLob2', 0], tv3: [LOB + 'PT_SM_VidMonitorLob3', 0], tv4: [LOB + 'PT_SM_VidMonitorLob4', 0], board: ['PT_Props_Signage_P.Mesh.PT_Props_SM_BoardWhite', 0], worldmap: ['TD-3_Signage_P.Mesh.TD-3_SM_WallArt', 0], burgers: [X + 'Burger_Sign', 0], menu: [X + 'Menu_Board', 0], till: [X + 'Till', 0], order: [X + 'Order_Stand', 0], fryer: [X + 'Fryer', 0], soda: [X + 'Soda_Machine', 0],
  maven: ['TD-4_Atrium_Arch.Mesh.TD04_MAVN_Sign01', 90], maven2: ['TD-4_Atrium_Arch.Mesh.TD04_MAVN_Sign02', 90],
  locker: [T2 + 'TD04_Prop_Locker', 90], shelf: [PF + 'PT_Props_Furn_SM_Shelves', 90], rack: [T2 + 'TD_2_Prop_StorageRack', 90], rackS: [T2 + 'TD_2_Prop_StorageRackSmall', 90], plant: ['TD-4_Foliage.Mesh.TD04_Plant01', 90], pod: [FURN + 'TD04_Furn_CubicleWalls_Upper01', 90], partition: [FURN + 'TD04_Furn_Cubicle_Wall02', 90],
  server: ['PT_Props_ServerRoom_P.Mesh.PT_Props_SM_Server', 0], srack: ['PT_Props_ServerRoom_P.Mesh.TD_SM_ServerRack', 0], comp: ['PT_Props_ServerRoom_P.Mesh.PT_Props_SM_ServerComponent', 0], console: [T1 + 'TD_1_ControlPanel01', 270], breakers: [T1 + 'TD01_SM_ElectricBreakers', 90], electric: [T1 + 'TD01_Props_Electric02', 90], electricL: [T1 + 'TD01_Props_Electric01', 90], panel: [T1 + 'TD01_SM_ElectricPanel', 90], generator: ['PT_Props_MechRm_P.Mesh.PT_Props_SM_Generator', 90], gas: ['PT_Props_MechRm_P.Mesh.PT_Props_Arch_SM_GasValves', 90], valve: [PIPE + 'PT_Props_SM_PipeValve2', 90],
  duct: [DUCT + 'TD_1_SM_DuctLong', 90], fan: [DUCT + 'TD_1_SM_ExhaustFan', 90], cooling: ['TD-2_Roof_P.Mesh.TD02_P_Roof_HVAC01', 0], wires: ['PT_Props_ServerRoom_P.Mesh.PT_Props_SM_WiresClg01', 0], tube: ['PT_Props_ServerRoom_P.Mesh.PT_Props_SM_FloLight01', 0], hall: ['TD-1_LightFixtures_P.Mesh.TD1_SM_WareHouseLightFixture', 0],
  bench: [LAB + 'PT_Props_Lab_SM_CabOpen', 0], sinkbench: [LAB + 'PT_Props_Lab_SM_CabSink', 0], island: [LAB + 'PT_Props_Lab_SM_CabBig', 0], labupper: [LAB + 'PT_Props_Lab_SM_CabUpper', 0], hood: [LAB + 'PT_Props_SM_FumeHood', 270], incubator: ['PT_Props_LabEquip_P.Mesh.PT_Props_SM_Incubator', 0], scale: ['PT_Props_LabEquip_P.Mesh.PT_Props_SM_Scale', 0], beaker: [LAB + 'PT_Props_SM_Beaker01', 90], bottles: [LAB + 'LabCenterCabinetS_LabBottleRack', 0],
  vat: ['TD-1_StorageCavern_P.Mesh.TD_1_Props_StorCavContainer', 0], crateB: ['TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleBlue2', 0], crateG: ['TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleGreen', 0], crateY: ['TD-1_Containers_P.Mesh.TD01_SM_ContainerSimpleYellow', 0], tank: [T2 + 'TD02_Prop_ContainerSm01', 90], drum: [T2 + 'TD02_Props_Drum01', 90], box: [T2 + 'TD_2_Prop_CardboardBox01', 90], pallet: [T2 + 'TD_2_Prop_WoodPallet', 90], boxes: [T2 + 'TD_2_Prop_WoodPallet_Boxes', 90], blue: ['TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainerBlu', 90], orange: ['TD-3_PropsLarge_P.Mesh.TD_3_SM_CargoContainerOrange', 90], forklift: ['TD-1_Props_Equip_P.Mesh.TD_1_SM_Forklift', 90],
  bio: ['PT_Props_Signage_P.Mesh.PT_Props_SM_SignBioWarning', 90], warning: ['TD-1_Signage_P.Mesh.TD-1_SignWarning', 90], restricted: ['TD-1_Signage_P.Mesh.TD-1_SignRestricted', 90], caution: ['PT_Props_Signage_P.Mesh.PT_Props_SM_SignCaution1', 90], extinguisher: [LAB + 'PT_Props_SM_FireExtinguisher1', 90],
  glass: ['TD-4_Arch_Glass.Mesh.TD04_Conference_Glass02', 90], pane: ['TD-1_StorageCavern_P.Mesh.TD_1_Storage_WindowFrame', 90], bucket: [C + 'TD_SM_MopBucket', 90], dumpster: [C + 'TD_SM_Dumpster', 90], car: [X + 'Car', 0], bollard: [PIPE + 'TD-1_SM_Bollard', 0], bush: ['TD-4_Foliage.Mesh.TD04_MidBush01', 0], outbench: ['TD-4_Exterior_Arch.Mesh.TD_4_Exterior_Bench01', 90] };
const dim = k => { const m = lib[P[k][0]]; if (!m) throw new Error('no model ' + k); return m.hi.map((v, i) => v - m.lo[i]); };

// The floors underground are written down at their first size; everything there is drawn BIG times as far apart, things keep their size (see `roomier` below).
const BIG = 1.5, mx = x => 320 + BIG * x, my = y => 400 + BIG * y, placed = new Set(), alone = new Set(), cells = [], under = () => Z < 0;
let id = 1, Z = 0; const it = [], add = o => (it.push({ id: id++, yaw: 0, z: Z, ...o }), it.at(-1)), small = { thru: true };
// ---------- building ----------
const NAMES = [], room = (name, x0, y0, x1, y1, floor, wall, o = {}) => {
  const { fix = 'tube', at, ...q } = o; if (under() && !at) { cells.push({ z: Z, r: [x0, y0, x1, y1] }); [x0, x1] = [x0, x1].map(mx); [y0, y1] = [y0, y1].map(my); }
  const n0 = it.length, r = add({ type: 'room', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, d: y1 - y0, h: 320, hasFloor: true, hasCeil: true, lamps: 1, floor, wall, ceil: 'CeilingPanel', ...q });
  if (name) { NAMES.push(name); add({ type: 'flag', name, note: '', x: r.x, y: r.y }); }
  if (fix && r.lamps) { const d = dim(fix); for (const l of G.lights([r])) add({ type: 'prop', model: P[fix][0], x: l.x, y: l.y, z: Z + r.h - d[2], yaw: r.w > r.d ? 90 : 0, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, thru: true, noshadow: true }); }       // a lamp to every light
  if (under()) it.slice(n0).forEach(i => placed.add(i));
  return r; };
const slab = (x0, y0, x1, y1, mat, z = 0) => add({ type: 'floor', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Z + z, w: x1 - x0, d: y1 - y0, mat });
const wall = (x0, y0, x1, y1, h, mat, z = 0, d = 16) => add({ type: 'wall', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Z + z, w: Math.hypot(x1 - x0, y1 - y0), d, h, yaw: x0 === x1 ? 90 : 0, mat });
const block = (x, y, w, d, h, mat, z = 0, yaw = 0) => add({ type: 'block', x, y, z: Z + z, w, d, h, mat, yaw });
const pillar = (x, y, s = 72, h = 320, mat = 'PanelConcrete') => block(x, y, s, s, h, mat);
// A door on the line between two rooms: `to` is the side its leaf swings to (N -Y, S +Y, E +X, W -X).
const YAW = { N: 0, E: 90, S: 180, W: 270 }, STEP = { N: [0, -8], S: [0, 8], E: [8, 0], W: [-8, 0] };
const door = (x, y, to, kind) => add({ type: 'door', x: x + STEP[to][0], y: y + STEP[to][1], yaw: YAW[to], kind });
// The door at the foot of a stair, in line with its lower flight.
const footDoor = (w, end, to, kind) => { const [x, y] = local(w[0], w[1], w[2], end, -w[3] * 88); placed.add(door(Math.round(x), Math.round(y), to, kind)); };
const gap = (x, y, across, w = 160, h = 250) => add({ type: 'opening', x, y, yaw: across ? 90 : 0, w, d: 96, h });
const win = (x, y, across, w = 240) => { const yaw = across ? 90 : 0; add({ type: 'opening', x, y, yaw, z: Z + 110, w, d: 96, h: 130 }); put('glass', x, y, yaw + 90, 110, { sx: w / 144, sz: 130 / 111.5, breaks: true }); put('pane', x, y, yaw + 90, 103, { sx: w / 288, sy: .9, sz: .9, thru: true }); };
// ---------- things: `dir` is where the front looks, so nothing can end up facing a wall by mistake ----------
const put = (k, x, y, dir = 90, z = 0, o = {}) => add({ type: 'prop', model: P[k][0], x, y, z: Z + z, yaw: ((dir - P[k][1]) % 360 + 360) % 360, pitch: 0, roll: 0, sx: 1, sy: 1, sz: 1, ...o });
// With its back against a wall: side = which wall of the room (N, S, E, W), at = the edge of the room there, along = place along it. `off`: distance from the wall.
const LOOK = { N: 90, S: 270, W: 0, E: 180 };
const back = (k, side, at, along, z = 0, o = {}, off = 2) => { const deep = dim(k)[P[k][1] % 180 ? 1 : 0] * (o[P[k][1] % 180 ? 'sy' : 'sx'] ?? 1) / 2 + 16 + off, s = side === 'N' || side === 'W' ? 1 : -1; return side === 'N' || side === 'S' ? put(k, along, at + s * deep, LOOK[side], z, o) : put(k, at + s * deep, along, LOOK[side], z, o); };
const sign = (k, side, at, along, z = 170) => { const s = side === 'N' || side === 'W' ? 17.5 : -17.5, dir = LOOK[side]; add({ type: 'prop', model: P[k][0], x: side === 'N' || side === 'S' ? along : at + s, y: side === 'N' || side === 'S' ? at + s : along, z: Z + z, yaw: (dir + 270) % 360, pitch: 0, roll: 90, sx: 1, sy: 1, sz: 1, thru: true }); };
const goal = (kind, x, y, dir = 0, z = 0, o = {}) => add({ type: 'goal', kind, x, y, z: Z + z, yaw: (dir + 360) % 360, ...o });
const goalAt = (kind, side, at, along) => { const g = G.GOALS[kind], s = side === 'N' || side === 'W' ? 1 : -1, off = 18 + g.size[0] / 2; return side === 'N' || side === 'S' ? goal(kind, along, at + s * off, LOOK[side]) : goal(kind, at + s * off, along, LOOK[side]); };
const enemy = (x, y, dir, route, o = {}) => { const e = add({ type: 'enemy', x, y, yaw: dir, ...o }); for (const [px, py] of route || []) add({ type: 'point', of: e.id, x: px, y: py }); };
const local = (x, y, dir, dx, dy) => { const [a, b] = G.rot(dx, dy, dir); return [x + a, y + b]; };
// A simple desk with somebody's things and a chair: `dir` is the side the person sits on.
const work = (x, y, dir, o = {}) => { put('desk', x, y, dir); const at = (dx, dy) => local(x, y, dir, dx, dy); put('screen', ...at(-14, o.flip ? 34 : -34), dir, 93); put('keys', ...at(20, o.flip ? 34 : -34), dir, 93, small); put(o.lamp ? 'lamp' : 'phone', ...at(-12, o.flip ? -60 : 60), dir, 93); if (!o.empty) put('office', ...at(92, 0), dir + 180 + (o.turn ?? 0)); };
// An office corner desk: its corner lies at (-,-) of its own frame, the person sits in the open side and looks to `turn`-90.
const corner = (x, y, turn, chair = 'office', o = {}) => { put('ldesk', x, y, turn + 90); const at = (dx, dy) => local(x, y, turn, dx, dy); put('screen', ...at(30, -90), turn + 90, 76); put('keys', ...at(30, -58), turn + 90, 76, small); put(o.lamp ? 'lamp' : 'phone', ...at(-92, 40), turn, 76); put('mug', ...at(-80, -40), turn, 76, small); put(chair, ...at(38, 34), turn - 90); };
// Four corner desks around the partitions of an open office. Walls are 181 high, so nobody looks over them.
const cluster = (x, y) => { put('pod', x, y); for (const [sx, sy, turn] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) { const w = turn % 180 ? 118 : 128.5, d = turn % 180 ? 128.5 : 118; corner(x + sx * (w + 12), y + sy * (d + 10), turn, 'office', { lamp: turn === 90 }); } };
const seats = (x, y, food = false, sides = [0, 90, 180, 270], turn = 0) => { put('cafe', x, y); for (const a of sides) { const [dx, dy] = G.rot(0, -98, a + turn); put('chair', x + dx, y + dy, 90 + a + turn); } if (food) { put('bun', x - 22, y - 18, 30, 80, small); put('bun', x + 26, y + 22, 200, 80, small); put('pop', x + 8, y - 34, 90, 80, small); put('bottle', x - 34, y + 20, 90, 80, small); put('wrap', x + 6, y + 4, 70, 80, { ...small, sx: .6, sy: .6 }); } };
const pallet = (what, x, y, dir = 90) => { put('pallet', x, y, dir); if (what === 'drums') for (const [a, b] of [[-38, -38], [38, -38], [-38, 38], [38, 38]]) put('drum', ...local(x, y, dir - 90, a, b), dir, 14); if (what === 'tank') put('tank', x, y, dir, 14); };
// A heavy rack along X or Y with something on it. Goods on the floor level keep people from looking through.
const heavy = (x, y, dir, load = ['drum', 'box', 'tank']) => { put('rack', x, y, dir); const at = (dx, dy) => local(x, y, dir - 90, dx, dy); for (const s of [-1, 1]) { const k = load[(s + 1) / 2]; if (k === 'drum') for (const a of [-1, 1]) for (const b of [-1, 1]) put('drum', ...at(s * 82 + a * 32, b * 40), dir, 0); else put(k, ...at(s * 82, 0), dir, 0, k === 'boxes' ? { sx: .95, sy: .95 } : {}); put(load[2], ...at(s * 82, 0), dir, 166, load[2] === 'boxes' ? { sx: .9, sy: .9 } : {}); } };
// A row of server cabinets along `along` ('x' or 'y'), front towards `dir`.
const row = (x, y, along, n, dir, k = 'server') => { for (let i = 0; i < n; i++) put(k, along === 'x' ? x + 48 + 96 * i : x, along === 'y' ? y + 48 + 96 * i : y, dir); };

// ---------- stairs: two flights with a landing between them, two storeys in all. Foot and head are at the same end, towards `dir`. ----------
// Z is the lower floor. s = which lane is the upper one (the hole above). `end`: how far its room goes beyond the middle. Its room is 368 wide.
const well = (cx, cy, dir, s, end, look) => {
  const n0 = it.length, at = (u, v) => local(cx, cy, dir, u, v), rect = (u0, v0, u1, v1) => { const [a, b] = at(u0, v0), [c, d] = at(u1, v1); return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)].map(v => Math.round(v)); };
  const r = rect(-456, -184, end, 184); room(null, ...r, look.floor, look.wall, { h: 672, ceil: 'OldConcrete', fix: null, lamps: 0, at: true });
  const [ux, uy] = at(0, s * 88), [lx, ly] = at(0, -s * 88), o = { type: 'stairs', w: 528, d: 160, h: 352, mat: look.step || 'OldConcrete' };
  add({ ...o, x: lx, y: ly, yaw: (dir + 180) % 360, cut: false }); add({ ...o, x: ux, y: uy, yaw: dir, z: Z + 352, cut: true });
  slab(...rect(-440, -168, -264, 168), 'OldConcrete', 352);
  const [m0, m1] = [at(-264, 0), at(264, 0)]; wall(...m0.map(Math.round), ...m1.map(Math.round), 672, look.wall);
  const [a, b] = at(end - 90, -s * 88), [c, d] = at(-350, 0); for (const [x, y, z, k] of [[a, b, 280, .35], [c, d, 610, .4], ...(end > 900 ? [[...at(500, 0), 280, .35]] : [])]) add({ type: 'light', x, y, z: Z + z, radius: 620, bright: k, color: '#ffe9c8' });
  it.slice(n0).forEach(i => placed.add(i));
};
// The low walls around the hole on the upper floor (Z), open at the head. `both`: also along the outer side, where there is no room wall.
const guard = (cx, cy, dir, s, mat, both = false) => {
  const n0 = it.length, at = (u, v) => local(cx, cy, dir, u, v).map(Math.round), line = (u0, v0, u1, v1) => wall(...at(u0, v0), ...at(u1, v1), 104, mat, 0, 12);
  line(-276, s * 2, 264, s * 2); line(-270, s * 8, -270, s * 168); if (both) line(-276, s * 174, 264, s * 174); it.slice(n0).forEach(i => placed.add(i)); };

// ==================== surface: the fast food ====================
const S1 = [244, -1544, 0, -1], S2 = [-824, -696, 90, 1], END = 664,
  D1 = [mx(-896) - END, my(-1792) + 184, 0, -1], D2 = [mx(896) + END, my(1280) - 184, 180, -1], D3 = [mx(896) + END, my(-1792) + 184, 180, 1], D4 = [mx(-1792) + 184, my(192) + END, 270, -1];      // real places: S1 and S2 come from the fast food and stay under it
Z = 0;
room('Fast food', -128, -928, 1152, 0, 'FloorTile', 'SmoothConcrete', { lamps: 1.1 }); room('Kitchen', -128, -1728, 1152, -928, 'FloorTile', 'FloorTile');
door(436, 0, 'N', 'SlideGlass'); Object.assign(it.at(-1), { yaw: 0 }); door(588, 0, 'N', 'SlideGlass'); Object.assign(it.at(-1), { yaw: 180 });      // the entrance: two halves that slide apart
door(1000, -928, 'N', 'WoodWindow'); door(-128, -1130, 'W', 'Exterior');
win(70, -8, false, 260); win(960, -8, false, 270); win(-120, -190, true, 220);
// the hall: counter with three tills, menu screens above, ordering stands, vending machines, tables
block(372, -640, 968, 72, 98, 'RubberRed'); block(372, -640, 968, 88, 6, 'WhiteMetal', 98);
for (const x of [60, 370, 680]) put('till', x, -644, 270, 104); put('wrap', 200, -632, 40, 104, small); put('bun', 230, -630, 10, 104, small); put('plates', 520, -640, 90, 104, small); put('glasses', 790, -640, 90, 104, small);
block(420, -884, 960, 56, 90, 'WhiteMetal'); put('micro', 100, -890, 90, 90); put('micro', 170, -890, 90, 90); put('pitcher', 260, -890, 90, 90); put('pitcher', 290, -890, 90, 90); for (const x of [380, 400, 420, 440]) put('bottle2', x, -892, 90, 90, small); for (const x of [470, 484, 498, 512]) put('pop', x, -890, 90, 90, small); put('soda', 640, -884, 90, 90); put('soda', 750, -884, 90, 90); put('glasses', 850, -890, 90, 90, small);
for (const x of [130, 480]) back('menu', 'N', -928, x, 206, { thru: true }, 0); back('tv4', 'N', -928, 790, 206, { sy: .8, sz: .75, thru: true }, 0);
for (const y of [-500, -390]) back('order', 'E', 1152, y);                 // the automatic ordering stands
back('vending', 'W', -128, -540); back('vending', 'W', -128, -420); seats(110, -190, true); seats(800, -165, true); seats(800, -385, true, [90, 270]); put('trash', 330, -40); back('plant', 'E', 1152, -90); put('bucket', 1112, -868);
add({ type: 'entrance', tag: 'A', x: 440, y: -340, w: 320, d: 300 }); for (const [x, y] of [[340, -430], [440, -430], [540, -430], [340, -260], [540, -260]]) add({ type: 'player', x, y, yaw: 90 });
// the kitchen with the first stairs
guard(...S1, 'WhiteMetal'); sign('restricted', 'N', -1728, 240, 190);
for (const y of [-1590, -1468, -1346]) back('stove', 'E', 1152, y); put('pot', 1096, -1590, 180, 107); put('pot', 1096, -1350, 180, 107); back('fridge', 'N', -1728, 800); back('fridge', 'N', -1728, 898); for (const y of [-1240, -1154]) back('fryer', 'E', 1152, y); back('sinks', 'S', -928, 560); back('upper', 'S', -928, 560, 190); put('plates', 470, -968, 270, 92, small); put('micro', 700, -968, 270, 92);
block(300, -1240, 340, 110, 88, 'WhiteMetal'); block(300, -1240, 352, 122, 6, 'GreyMetal', 88); put('pot', 200, -1240, 90, 94); put('plates', 300, -1240, 90, 94, small); put('bun', 380, -1230, 90, 94, small); put('bun', 410, -1250, 40, 94, small); back('rackS', 'S', -928, 130, 0, { sz: .85 }); put('box', 90, -1010, 90, 16); put('box', 175, -1010, 80, 16); put('box', 120, -1010, 95, 101); put('drum', 300, -980); back('shelf', 'W', -128, -1400);
add({ type: 'entrance', tag: 'B', x: 720, y: -1290, w: 300, d: 300 }); for (const [x, y] of [[640, -1370], [800, -1370], [640, -1210], [800, -1210]]) add({ type: 'player', x, y, yaw: 180 });
// outside: street in front, yard with the second stairs to the left
const FENCE = 'StainedConcrete'; slab(-1344, -1344, -128, 0, 'OldConcrete'); slab(-1344, 0, 1408, 960, 'Asphalt'); slab(-1344, 0, 1408, 170, 'StoneTile', 2);
wall(-1336, -1344, -1336, 960, 300, FENCE); wall(-1328, -1336, -128, -1336, 300, FENCE); wall(-136, -1728, -136, -1344, 336, FENCE, 0, 15); wall(1160, 8, 1408, 8, 300, FENCE); wall(1400, 16, 1400, 960, 300, FENCE); wall(-1328, 952, 1392, 952, 300, FENCE);
block(512, 14, 1300, 28, 90, 'RubberRed', 262); put('burgers', 512, 42, 90, 274, { thru: true }); block(512, 90, 420, 130, 12, 'RubberRed', 250);
guard(...S2, 'StainedConcrete', true); slab(-1030, -990, -806, -400, 'CorrugatedMetal', 296); for (const [x, y] of [[-1022, -982], [-814, -982], [-1022, -408], [-814, -408]]) block(x, y, 14, 14, 280, 'GreyMetal'); put('warning', -806, -700, 0, 40, { yaw: 270, roll: 90, thru: true });
put('dumpster', -460, -1220, 90); put('dumpster', -690, -1220, 90); put('boxes', -1220, -1180); put('drum', -1290, -1020); put('drum', -1290, -950); put('boxes', -1220, -120, 60); put('pallet', -500, -1020, 20); put('trash', -160, -900); put('bin', -170, -960); put('outbench', -340, -660, 90); put('cooling', -270, -330, 180);
put('car', -900, 640, 90, 0, { mats: { 0: 'TDX.CarBlack' } }); put('car', -560, 640, 270, 0, { mats: { 0: 'TDX.CarSilver' } }); put('car', 160, 640, 90); put('car', 1080, 620, 270, 0, { mats: { 0: 'TDX.CarBlue' } }); for (const x of [330, 694]) put('bollard', x, 190); for (const [x, y] of [[-1200, 860], [1290, 860], [1290, 120]]) put('bush', x, y, x % 360, 0, { sx: .7, sy: .7, sz: .6, thru: true });
for (const [x, y, z, r, b] of [[-900, 300, 380, 900, .35], [100, 420, 380, 900, .35], [1000, 420, 380, 900, .35], [-450, -900, 340, 800, .35], [-1130, -300, 340, 700, .35], [512, 110, 235, 420, .5]]) add({ type: 'light', x, y, z, radius: r, bright: b, color: '#ffe2b8' });

// ==================== floor -1: offices, an H ====================
Z = F1; const CONC = 'SmoothConcrete';
well(...S1, mx(640) - S1[0], { floor: 'FloorTile', wall: 'FloorTile' }); well(...S2, my(-312) - S2[1], { floor: 'OldConcrete', wall: 'StainedConcrete' });
room('Lockers, stairs down', -1792, -1792, -640, -1152, 'DarkTile', CONC); room('Accounting', -1792, -1152, -1264, -312, 'CarpetBlue', CONC); room('Corridor west', -1264, -1152, -1008, -312, 'DarkTile', CONC); room('Reception', -1792, -312, -640, 400, 'DarkTile', CONC); room('Manager', -1792, 400, -1344, 1280, 'CarpetTan', CONC); room('Meeting room', -1344, 400, -640, 1280, 'CarpetPattern', CONC);
room('Open office', -640, -640, 640, 256, 'CarpetPattern', CONC); room('Copy corridor', -640, 256, 640, 512, 'DarkTile', CONC);
room('Archive', 640, -1792, 1792, -1152, 'CarpetGrey', CONC); room('Corridor east', 640, -1152, 896, -480, 'DarkTile', CONC); room('The boss', 896, -1152, 1792, -480, 'WoodPlanks', CONC); room('Canteen', 640, -480, 1792, 192, 'FloorTile', CONC); room('Records', 640, 192, 1216, 768, 'CarpetGrey', CONC); room('Human resources', 1216, 192, 1792, 768, 'CarpetBlue', CONC); room('Lounge, stairs down', 640, 768, 1792, 1280, 'DarkTile', CONC);
footDoor(S1, mx(640) - S1[0], 'E', 'Metal'); footDoor(S2, my(-312) - S2[1], 'S', 'Metal');                                    // from the two stairs
door(-1136, -1152, 'N', 'Office'); door(-1640, -1152, 'S', 'Office'); door(-1264, -560, 'W', 'Office'); door(-1136, -312, 'S', 'Office'); door(-1480, -312, 'N', 'Office'); door(-1560, 400, 'S', 'Wood'); door(-900, 400, 'S', 'Glass'); door(-1344, 1130, 'W', 'Wood'); door(-640, -60, 'E', 'Office'); door(-640, 328, 'E', 'Office');
door(0, 256, 'N', 'Office'); door(640, -300, 'E', 'Office'); door(640, 400, 'E', 'Office'); door(826, -1152, 'S', 'Office'); door(1620, -1152, 'S', 'Wood'); door(896, -900, 'E', 'Wood'); door(768, -480, 'S', 'Office'); door(1240, -480, 'N', 'Wood'); door(1000, 192, 'S', 'Office'); door(1660, 192, 'S', 'Office'); door(1216, 640, 'E', 'Office'); door(860, 768, 'N', 'Office'); door(1500, 768, 'N', 'Office');
win(-1130, 400, false, 200);
// lockers and the stairs down
guard(...D1, 'GreyMetal'); back('locker', 'S', -1152, -1500); back('locker', 'S', -1152, -1450); back('locker', 'S', -1152, -1400); back('locker', 'S', -1152, -1350); back('white', 'N', -1792, -820); put('low', -820, -1620); back('cooler', 'E', -640, -1240); pillar(-930, -1400); back('white', 'E', -640, -1440); put('can', -680, -1330); back('worldmap', 'E', -640, -1440, 140, small, 0);
// accounting
for (const y of [-920, -690, -460]) work(-1704, y, 0, { flip: y === -690, lamp: y === -460, turn: y === -920 ? 25 : 0 }); back('shelf', 'E', -1264, -960); back('shelf', 'E', -1264, -760); back('board', 'W', -1792, -700, 150, small, 0); put('bin', -1600, -350);
back('extinguisher', 'E', -1008, -760, 120, small); back('cooler', 'E', -1008, -900); back('tv', 'W', -1264, -900, 160, { sy: .7, sz: .7, thru: true }, 0);
// reception: the desk looks at whoever comes from the stairs
put('reception', -1490, 60, 0, 0, { sx: .85 }); for (const b of [-60, 60]) { put('screen', -1390, 60 + b, 180, 82); put('keys', -1420, 60 + b, 180, 82, small); put('office', -1530, 60 + b, b / 4); } back('maven2', 'W', -1792, 60, 90, { sx: 1.2, sy: .6, sz: 1.1, thru: true }, 0); back('plant', 'E', -640, 130); back('couch', 'S', 400, -1200); put('low', -1200, 235); pillar(-900, 130); back('couch', 'N', -312, -930); back('tv2', 'N', -312, -930, 150, { thru: true }, 0);
// manager and meeting room
corner(-1630, 900, 0, 'exec', { lamp: true }); back('couch', 'W', -1792, 560); put('low', -1610, 560); back('shelf', 'S', 1280, -1550); back('worldmap', 'W', -1792, 900, 140, small, 0); back('plant', 'S', 1280, -1722);
put('conf', -992, 860, 0, 0, { sx: .8 }); for (const y of [650, 755, 860, 965, 1070]) { put('office', -992 - 150, y, 0); put('office', -992 + 150, y, 180); } back('tv', 'S', 1280, -992, 120, { thru: true }, 0); back('board', 'E', -640, 860, 120, small, 0); put('laptop', -1060, 755, 180, 80); put('laptop', -920, 965, 0, 80); put('phone', -992, 860, 90, 80); back('plant', 'E', -640, 1210);
// open office
cluster(-30, -192); for (const x of [-590, 590]) back('can', 'N', -640, x); put('bin', 20, -480); for (const x of [-420, 0, 420]) back(x ? 'worldmap' : 'board', 'N', -640, x, 120, small, 0); back('board', 'S', 256, 260, 120, small, 0); back('tv3', 'S', 256, -330, 130, { thru: true }, 0);
block(-300, 480 - 24, 110, 60, 100, 'WhiteMetal'); put('laptop', -300, 460, 270, 100, small); block(-180, 456, 90, 60, 76, 'WhiteMetal'); back('locker', 'S', 512, 260); back('locker', 'S', 512, 310); back('locker', 'S', 512, 360); back('box', 'N', 256, 200); back('box', 'N', 256, 280); put('box', 240, 298, 80, 35); back('vending', 'S', 512, 60);
// archive: rows of shelves, back to back, with a cross aisle
for (const x of [960, 1240, 1520]) for (const [y, n] of [[-1660, 1], [-1466, 1]]) { put('shelf', x - 25, y, 180); put('shelf', x + 25, y, 0); } for (const x of [1390, 1470]) put('box', x, -1225, x / 5); back('shelf', 'E', 1792, -1500); back('shelf', 'E', 1792, -1300); put('table', 1150, -1240, 90); put('binder', 1120, -1240, 90, 76, small); put('binder', 1135, -1240, 90, 76, small); back('can', 'W', 640, -1700);
back('extinguisher', 'W', 640, -800, 120, small); back('plant', 'W', 640, -650); back('worldmap', 'W', 640, -900, 140, small, 0);
// the boss: a big desk that looks at the door, seats in front
corner(1580, -830, 270, 'exec', { lamp: true }); back('shelf', 'E', 1792, -1036); back('shelf', 'E', 1792, -600); back('worldmap', 'E', 1792, -830, 130, { sy: 1.3, sz: 1.2, thru: true }, 0); put('armchair', 1310, -900, 0); put('armchair', 1310, -760, 0); back('couch', 'N', -1152, 1190); put('low', 1190, -985); back('plant', 'W', 896, -560); back('tv4', 'W', 896, -700, 140, { sy: .7, sz: .7, thru: true }, 0); pillar(1100, -620, 64, 320, 'DarkTile');
// canteen
seats(960, -240, true); seats(1340, -80, true); seats(1600, -265, true, [0, 180]); back('sinks', 'S', 192, 1290, 0); back('upper', 'S', 192, 1290, 190); back('fridge', 'S', 192, 1530); back('micro', 'S', 192, 1150, 92, {}, 6); back('vending', 'E', 1792, 0); back('vending', 'E', 1792, -118); back('cooler', 'N', -480, 1000); back('can', 'N', -480, 940); back('white', 'N', -480, 1410); back('tv3', 'W', 640, -40, 150, { thru: true }, 0);
// records, human resources, lounge
for (const x of [888, 1080]) { put('shelf', x, 335, 270); put('shelf', x, 384, 90); } work(702, 625, 0);
work(1290, 465, 0); work(1704, 480, 180, { lamp: true, flip: true }); back('shelf', 'S', 768, 1332); back('shelf', 'S', 768, 1672); back('board', 'E', 1792, 480, 130, small, 0); back('can', 'N', 192, 1270); alone.add(put('chair', 1500, 420, 180));
guard(...D2, 'GreyMetal'); back('couch', 'S', 1280, 830); put('low', 830, 1100); back('armchair', 'W', 640, 1100); back('vending', 'N', 768, 1180); back('tv', 'N', 768, 1010 + 20, 150, { sy: .7, sz: .8, thru: true }, 0); pillar(1180, 960); back('white', 'E', 1792, 950); back('extinguisher', 'N', 768, 1650, 120, small);
sign('restricted', 'N', -1792, -1336, 170); sign('restricted', 'S', 1280, 1336, 170);

// ==================== floor -2: servers, an E ====================
Z = F2; const PANEL = 'PanelConcrete', RAISED = 'WhiteMetal', high = { h: 448 };
well(...D1, END, { floor: 'OldConcrete', wall: PANEL }); well(...D2, END, { floor: 'OldConcrete', wall: PANEL });
room('Checkpoint', -896, -1792, -384, -1216, 'DarkTile', PANEL); room('Batteries', -896, -1216, -384, -832, 'OldConcrete', PANEL); room('Control room', -1792, -1424, -896, -832, 'DarkTile', PANEL); room('Server hall north', -384, -1792, 832, -832, RAISED, PANEL, { ...high, lamps: .9 }); room('Cooling, stairs down', 832, -1792, 1792, -832, 'OldConcrete', PANEL, high);
room('Work stations', -1792, -832, -1024, 192, 'CarpetGrey', PANEL); room('Main corridor', -1024, -832, -640, 512, 'DarkTile', PANEL); room('Observation', -640, -576, -128, 64, 'CarpetBlue', PANEL); room('Mainframe', -128, -576, 896, 64, 'DarkTile', PANEL, high); room('Service duct', 448, 64, 704, 320, 'CorrugatedMetal', PANEL);
room('Tape archive, stairs down', -1792, 192, -1024, 1280, 'OldConcrete', PANEL); room('Spare parts', -1024, 512, -640, 1280, 'OldConcrete', PANEL); room('Workshop', -640, 320, -128, 1280, 'OldConcrete', PANEL); room('Server hall south', -128, 320, 896, 1280, RAISED, PANEL, { ...high, lamps: .9 }); room('Power', 896, 320, 1792, 912, 'OldConcrete', PANEL, { h: 400 });
footDoor(D1, END, 'E', 'Steel'); footDoor(D2, END, 'W', 'Steel');                                      // from the two stairs
door(-560, -1216, 'S', 'Metal'); door(-384, -1310, 'E', 'SlideSteel'); door(-896, -1310, 'W', 'SlideSteel'); door(-384, -940, 'W', 'Metal'); door(-896, -1000, 'W', 'Metal'); door(-768, -832, 'S', 'Metal'); door(-1180, -832, 'S', 'Office'); door(832, -1180, 'E', 'Steel'); door(-1024, -300, 'W', 'Office'); door(-1240, 192, 'S', 'Metal'); door(-1024, 400, 'W', 'Metal');
door(-640, -420, 'E', 'Office'); door(-128, -60, 'E', 'SlideSteel'); door(576, 64, 'N', 'Metal'); gap(576, 320, false); door(-640, 416, 'E', 'Metal'); door(-832, 512, 'S', 'Metal'); door(-640, 1080, 'E', 'Metal'); door(-1024, 1000, 'E', 'Metal'); door(-128, 640, 'W', 'Steel'); door(896, 600, 'E', 'Metal');
win(-128, -410, true, 220);
// checkpoint: a desk with cover, facing the stairs
block(-560, -1560, 60, 300, 100, 'GreyMetal'); put('screen', -556, -1620, 0, 100); put('screen', -556, -1500, 0, 100); put('office', -480, -1600, 180); put('office', -480, -1480, 190); back('tv', 'E', -384, -1600, 150, { thru: true }, 0); back('locker', 'N', -1792, -430); back('locker', 'N', -1792, -480); back('locker', 'N', -1792, -530); sign('warning', 'N', -1792, -760, 170);
for (const [x, y] of [[-660, -1060], [-660, -960]]) for (const k of [-1, 1]) put('comp', x + 21 * k, y, k > 0 ? 0 : 180); for (const [x, y] of [[-660, -1060], [-660, -960]]) for (const k of [-1, 1]) put('comp', x + 21 * k, y, k > 0 ? 0 : 180, 58); back('breakers', 'N', -1216, -790 + 20); back('electric', 'S', -832, -520, 40, small);
// control room: consoles towards the screens on the west wall
for (const [k, y] of [['tv2', -1290], ['tv4', -1000]]) back(k, 'W', -1792, y, 150, { thru: true }, 0); for (const y of [-1300, -1060]) { put('console', -1560, y, 0); put('office', -1440, y, 180); } work(-1120, -1075, 180); work(-1120, -1300, 180, { lamp: true, flip: true }); back('shelf', 'N', -1424, -1330); back('cooler', 'S', -832, -1000); back('wires', 'N', -1424, -1100, 270, small);
// server halls: rows that never line up, so there is no long view
for (const [y, l] of [[-1590, [[-250, 5], [400, 3]]], [-1320, [[-210, 3], [220, 5]]], [-1050, [[-230, 5], [400, 3]]]]) for (const [x, n] of l) { row(x, y - 25, 'x', n, 270); row(x, y + 25, 'x', n, 90, (y + n) % 3 ? 'server' : 'srack'); }
for (const x of [-100, 420]) put('duct', x, -1455, 90, 300, small); for (const x of [60, 560]) put('wires', x, -1185, 0, 330, small);
// cooling and the second stairs down
guard(...D3, 'GreyMetal'); for (const [x, y] of [[1240, -1330], [1240, -1010], [1540, -1170]]) put('cooling', x, y, 0); back('gas', 'E', 1792, -1000); back('valve', 'S', -832, 1500); back('valve', 'S', -832, 1580); back('breakers', 'S', -832, 1000); back('panel', 'N', -1792, 960); put('duct', 1240, -1170, 0, 290, small); put('duct', 1540, -1400, 90, 290, small); put('drum', 1740, -1390); put('drum', 1740, -1320); pillar(980, -1420, 72, 448); sign('caution', 'W', 832, -1440, 170);
// work stations
for (const y of [-560, -230]) { put('partition', -1489, y - 84, 90, 0, { sx: 2.2 }); work(-1600, y, 90); work(-1377, y, 90, { flip: true, lamp: true }); } for (const y of [-700, -604]) back('srack', 'E', -1024, y); back('board', 'W', -1792, -400, 120, small, 0); back('srack', 'W', -1792, -740); back('shelf', 'S', 192, -1570); back('shelf', 'S', 192, -1370); back('can', 'N', -832, -1400);
// main corridor: cabinets on alternating sides as cover
row(-985, -700, 'y', 3, 0); row(-679, -180, 'y', 3, 180); row(-985, 30, 'y', 2, 0); back('extinguisher', 'E', -640, -620, 120, small); put('duct', -832, -500, 0, 176, small); put('duct', -832, 60, 0, 176, small); put('wires', -832, -200, 0, 270, small); back('box', 'E', -640, 240); sign('caution', 'E', -640, -500, 170);
// observation and mainframe
put('table', -196, -330, 180); put('screen', -196, -370, 180, 76); put('screen', -196, -290, 180, 76); put('office', -280, -370, 0); put('office', -280, -280, 10); back('couch', 'N', -576, -400); back('shelf', 'S', 64, -450); back('cooler', 'S', 64, -240); back('board', 'W', -640, -150, 120, small, 0); pillar(-430, -200, 64);
block(400, -256, 260, 260, 448, 'GreyMetal'); for (const [k, dir, dx, dy] of [['tv2', 0, 148, 0], ['tv3', 90, 0, 148], ['tv4', 180, -148, 0], ['tv', 270, 0, -148]]) put(k, 400 + dx, -256 + dy, dir, 190, { sy: .9, thru: true }); for (const [x, y, dir] of [[400, -62 + 20, 90], [400, -470, 270]]) put('console', x, y, dir); row(20, -533, 'x', 2, 90); row(610, -533, 'x', 2, 90); row(853, -300, 'y', 3, 180); row(80, 21, 'x', 2, 270); put('console', 130, -256, 180); back('wires', 'N', -576, 400, 330, small);
back('panel', 'W', 448, 200, 60, small); put('wires', 576, 190, 0, 270, small);
// tape archive and the stairs down
guard(...D4, 'GreyMetal'); for (const y of [560, 760]) { put('shelf', -1300, y - 25, 270); put('shelf', -1300, y + 25, 90); } for (const x of [-1420, -1220]) put('shelf', x, 1120, 270); back('shelf', 'S', 1280, -1300); put('boxes', -1690, 1180); back('extinguisher', 'E', -1024, 620, 120, small); sign('restricted', 'W', -1792, 632, 170); pillar(-1330, 340, 64);
// spare parts, workshop
back('rackS', 'S', 1280, -880, 0, { sz: .85 }); put('boxes', -950, 640, 90, 0, { sx: .8, sy: .8 }); back('shelf', 'E', -640, 780); put('box', -960, 780, 10); put('box', -960, 780, 80, 35); for (const [x, z] of [[-940, 16], [-830, 16], [-880, 101]]) put('comp', x, 1215, 270, z);
for (const y of [620, 900]) { put('table', -420, y, 0, 0, { sx: 1.3 }); put('comp', -420, y - 50, 0, 76); put('laptop', -410, y + 40, 0, 76); put('stool', -340, y, 180); } back('shelf', 'S', 1280, -480); back('shelf', 'S', 1280, -270); back('locker', 'E', -128, 1000); back('locker', 'E', -128, 1050); back('electric', 'N', 320, -330, 40, small); back('srack', 'W', -640, 700); put('bucket', -600, 930);
// server hall south: rows the other way
for (const [x, l] of [[110, [[430, 3], [850, 3]]], [384, [[540, 5]]], [658, [[430, 3], [840, 4]]]]) for (const [y, n] of l) { row(x - 25, y, 'y', n, 180); row(x + 25, y, 'y', n, 0, n === 3 ? 'srack' : 'server'); } for (const y of [560, 1040]) put('duct', 247, y, 0, 300, small);
// power
put('generator', 1370, 560, 90, 0, { sx: .62, sy: .62, sz: .62 }); back('breakers', 'E', 1792, 700); back('electricL', 'S', 912, 1400, 0, { sx: .9 }); back('breakers', 'N', 320, 1050); put('drum', 1740, 380); put('drum', 1740, 450); put('drum', 1670, 380); sign('warning', 'W', 896, 780, 170); put('duct', 1370, 400, 90, 250, small);

// ==================== floor -3: labs and stores, a T on its side ====================
Z = F3; const STONE = 'StainedConcrete', CLEAN = 'WallPanel', tall = { h: 480, fix: 'hall' };
well(...D3, END, { floor: 'OldConcrete', wall: STONE }); well(...D4, END, { floor: 'OldConcrete', wall: STONE });
room('Receiving', 512, -1792, 896, -1056, 'OldConcrete', STONE); room('Drum store', 896, -1424, 1792, -320, 'OldConcrete', STONE, tall); room('Gas store', 512, -1056, 896, -320, 'OldConcrete', STONE); room('Vat hall', 512, -320, 1792, 704, 'OldConcrete', STONE, { h: 640, fix: 'hall', lamps: 1.3 }); room('Container store', 512, 704, 1792, 1792, 'OldConcrete', STONE, tall);
room('Changing room', -1792, -448, -1152, 192, 'FloorTile', CLEAN); room('Main lab', -1152, -448, -256, 192, 'FloorTile', CLEAN); room('Test chamber', -256, -448, 512, 192, 'FloorTile', CLEAN); room('Clean corridor west', -1424, 192, -448, 448, 'FloorTile', CLEAN); room('Clean corridor east', -448, 192, 512, 448, 'FloorTile', CLEAN); room('Biology lab', -1424, 448, -448, 1088, 'FloorTile', CLEAN); room('Specimen store', -448, 448, 512, 1088, 'FloorTile', CLEAN);
footDoor(D3, END, 'W', 'Basement'); footDoor(D4, END, 'N', 'Basement');                                // from the two stairs
door(700, -1056, 'S', 'Basement'); door(896, -1240, 'E', 'SlideSteel'); door(896, -480, 'E', 'Metal'); door(640, -320, 'S', 'Metal'); door(1480, -320, 'S', 'SlideSteel'); door(512, -40, 'E', 'AirLock'); door(512, 330, 'E', 'Blue'); door(512, 600, 'E', 'Metal'); door(840, 704, 'S', 'SlideSteel'); door(1620, 704, 'S', 'Metal'); door(512, 940, 'W', 'Metal');
door(-1152, -250, 'E', 'AirLock'); door(-1300, 192, 'N', 'Blue'); door(-448, 320, 'E', 'Blue'); door(-820, 192, 'N', 'AirLock'); door(-256, -180, 'E', 'AirLock'); door(60, 192, 'N', 'Blue'); door(-1080, 448, 'S', 'AirLock'); door(-448, 860, 'E', 'Blue'); door(-120, 448, 'S', 'Blue');
win(-256, 60, true, 200);
// receiving and gas store
put('boxes', 620, -1680); put('boxes', 790, -1690, 0); put('forklift', 600, -1330, 90, 0, { sx: .9, sy: .9, sz: .9 }); put('drum', 850, -1100); put('drum', 560, -1100); sign('caution', 'W', 512, -1480, 170); back('extinguisher', 'E', 896, -1390, 120, small);
back('gas', 'W', 512, -880); back('valve', 'W', 512, -660); back('valve', 'W', 512, -570); back('electric', 'E', 896, -900, 40, small); pallet('tank', 798, -700, 90); put('drum', 850, -960); put('drum', 850, -890);
// drum store: racks and pallets, staggered
heavy(1142, -1190, 0, ['drum', 'boxes', 'tank']); heavy(1548, -1130, 0, ['tank', 'drum', 'boxes']); heavy(1142, -740, 0, ['boxes', 'drum', 'boxes']); heavy(1548, -650, 0, ['drum', 'tank', 'tank']); pallet('drums', 1150, -425); pallet('tank', 1685, -430, 0); for (const [x, y] of [[1744, -1370], [1744, -1308], [1682, -1370], [1344, -1370]]) put('drum', x, y); sign('bio', 'W', 896, -700, 170);
// vat hall: six vats; people walk between them
for (const [x, y, s] of [[814, -40, .6], [1290, -40, .7], [1010, 440, .6], [1500, 400, .66]]) put('vat', x, y, 0, 0, { sx: s, sy: s, sz: s }); back('console', 'E', 1792, 130); back('console', 'W', 512, 160); back('breakers', 'E', 1792, -130); back('electric', 'N', -320, 860, 40, small); for (const [x, y] of [[560, 440], [560, 500], [1250, 650], [1310, 650], [560, -180]]) put('drum', x, y); sign('bio', 'N', -320, 1040, 190); for (const y of [-190, 560]) put('duct', 1240, y, 90, 480, small);
// container store: freight containers with racks and crates around them
put('blue', 790, 1200, 90, 0, { sx: .8, sy: .42, sz: .7 }); put('orange', 1370, 1130, 0, 0, { sx: .8, sy: .4, sz: .7 }); heavy(1330, 1530, 90, ['boxes', 'drum', 'boxes']); put('crateB', 1672, 1500); put('crateY', 1030, 1686); pallet('drums', 840, 1690); put('boxes', 612, 1692); put('forklift', 1180, 790, 0); for (const [x, y] of [[1744, 1010], [1744, 1075], [1744, 1345], [560, 800], [620, 762], [1744, 1740], [1680, 1740]]) put('drum', x, y);
// changing room
for (let i = 0; i < 6; i++) back('locker', 'N', -448, -1640 + 50 * i); for (let i = 0; i < 4; i++) back('locker', 'W', -1792, -260 + 50 * i); block(-1500, -230, 300, 50, 46, 'Chipboard'); block(-1640 + 40, 0, 200, 50, 46, 'Chipboard'); back('sinkbench', 'E', -1152, 20 - 60, 0, { sy: .6 }); sign('bio', 'E', -1152, -390, 170);
// main lab: two islands, benches along the walls, fume hoods
for (const [x, l] of [[-1000, [1]], [-560, [-1, 1]]]) { put('island', x, -10, 0, 0, { sy: .4 }); put('bottles', x, -10, 0, 92, { sy: 1.5 }); put('beaker', x + 60, -90, 90, 92); put('beaker', x + 40, 70, 90, 92); put('beaker', x - 60, 60, 90, 92); put('screen', x - 60, -70, 180, 92); for (const s of l) put('stool', x + 146 * s, 40 * s, s > 0 ? 180 : 0); } back('hood', 'N', -448, -780); back('bench', 'N', -448, -1006, 0, { sy: .6 }); back('sinkbench', 'N', -448, -470); back('labupper', 'N', -448, -470, 180); back('incubator', 'S', 192, -390); back('incubator', 'S', 192, -310); back('tv4', 'S', 192, -590, 150, { sy: .8, sz: .8, thru: true }, 0);
// test chamber: a glass-green pool of lights around the machine in the middle
put('vat', 120, -150, 0, 0, { sx: .42, sy: .42, sz: .42 }); for (const [x, y, dir] of [[-70, -150, 180], [310, -110, 0]]) put('console', x, y, dir, 0, { sx: .8, sy: .8, sz: .8 }); back('hood', 'N', -448, -120); back('incubator', 'N', -448, 330); back('incubator', 'N', -448, 410); back('bench', 'S', 192, 310, 0, { sy: .8 }); put('screen', 280, 150, 270, 92); put('beaker', 360, 146, 90, 92); put('stand', -180, 130, 300); back('tv4', 'N', -448, 120, 150, { thru: true }, 0); sign('bio', 'E', 512, -260, 170);
// clean corridors
block(-1190, 416, 60, 60, 110, 'WhiteMetal'); block(-640, 224, 100, 40, 110, 'WhiteMetal'); back('cooler', 'N', 192, -1100); back('tv2', 'S', 448, -700, 150, { sy: .8, sz: .8, thru: true }, 0); back('locker', 'S', 448, -880); back('extinguisher', 'N', 192, -560, 120, small); back('locker', 'N', 192, -300); back('locker', 'N', 192, -250); pillar(240, 408, 56); back('incubator', 'N', 192, 330); sign('bio', 'S', 448, 60, 170);
// biology lab
for (const x of [-1170, -800]) { const y = 690; put('island', x, y, 90, 0, { sy: .38 }); put('bottles', x, y, 90, 92, { sy: 1.4 }); put('beaker', x + 90, y + 50, 90, 92); put('beaker', x - 80, y - 50, 90, 92); put('screen', x - 80, y + 55, 90, 92); } put('stool', -1230, 935, 90); put('stool', -640, 940, 90); back('bench', 'S', 1088, -1180); back('labupper', 'S', 1088, -1180, 180); back('hood', 'S', 1088, -860); back('sinkbench', 'S', 1088, -600, 0, { sy: .6 }); back('fridge', 'E', -448, 540); back('fridge', 'E', -448, 636); back('board', 'N', 448, -700, 120, small, 0); back('tv2', 'W', -1424, 700, 150, { thru: true }, 0);
// specimen store: small vats, incubators, shelves
for (const [x, y] of [[-180, 640], [60, 830], [-150, 930], [270, 700]]) put('vat', x, y, 0, 0, { sx: .28, sy: .28, sz: .36 }); for (const y of [560, 640, 720]) back('incubator', 'W', -448, y); for (const x of [200, 396, -60]) back('shelf', 'S', 1088, x); put('tank', 330, 522); put('drum', -390, 1030); put('drum', -325, 1030); sign('bio', 'N', 448, 120, 170);

// ==================== mission ====================
// a match uses only some of them, see `appear` below
Z = F1; goal('Papers', 1582, -930 + 210, 180, 76); goal('Papers', -992, 1120, 90, 80); goal('Papers', 1190, -1236, 90, 76);
goal('Disk', -1712, -865, 0, 93); goal('Disk', 1700, 425, 180, 93); goal('Disk', 700, 685, 0, 93); goal('Disk', -1722, 870, 0, 76);
Z = F2; goalAt('Server', 'E', 832, -920); goalAt('Server', 'N', 320, 820 - 20); goalAt('Server', 'S', 64, 780); goalAt('Server', 'W', -1792, -40);
goalAt('Panel', 'S', 912, 1090); goalAt('Panel', 'E', 1792, -1240); goalAt('Panel', 'S', -832, -1350);
Z = F3; goal('Case', 590, 1230, 90, 0); goal('Case', 1720, -900, 90, 0); goal('Case', 1236, 270, 0, 0);
goal('Papers', -918, -30, 0, 92); goal('Papers', -800, 772, 90, 92); goal('Papers', 230, 140, 270, 92);

// ==================== enemies: 35 places, 25 of them in a match ====================
Z = F1;
enemy(-980, -1600, 180); enemy(-1470, -830, 90); enemy(-1700, 60, 0); enemy(-1200, -180, 0, [[-780, 230], [-1220, 90]], { wait: 5 }); enemy(-1430, 950, 270); enemy(-1240, 1190, 0);
enemy(420, -550, 180, [[-530, -540], [-530, 140], [530, 140]], { loop: true, wait: 4 }); enemy(1660, -1650, 90); enemy(1100, -830, 180); enemy(1500, 10, 180); enemy(1450, 610, 90); enemy(980, 990, 0);
Z = F2;
enemy(-470, -1390, 180); enemy(-1330, -1190, 180); enemy(-330, -1700, 0, [[760, -1710], [760, -1455], [-330, -1455]], { loop: true, wait: 3 }); enemy(420, -920, 270); enemy(1060, -1290, 180); enemy(-1180, -120, 0); enemy(-830, -640, 90, [[-830, 120], [-860, 420]], { wait: 4 });
enemy(-550, -90, 0); enemy(700, -140, 180); enemy(-1130, 700, 180); enemy(-250, 780, 90); enemy(390, 1200, 0); enemy(980, 800, 0);
Z = F3;
enemy(730, -850, 90); enemy(1716, -1060, 180); enemy(1345, -480, 180); enemy(1600, 140, 180, [[1033, 190], [1033, -200], [1250, 200], [1245, 520]], { loop: true, wait: 4 }); enemy(1500, 910, 180); enemy(1006, 1340, 270, [[1006, 920], [590, 880]], { wait: 5 });
enemy(-1300, -330, 180); enemy(-740, -170, 180); enemy(410, -30, 180); enemy(-610, 720, 180);

// ==================== make room ====================
// Rooms and stairs are in place. Doors, windows, enemies and routes move with the rooms; furniture moves in groups that keep their shape, and what stands at a wall stays at that wall.
{
  const hull = i => { const m = lib[i.model]; let w = 40, d = 40; if (m) { w = (m.hi[0] - m.lo[0]) * i.sx; d = (m.hi[1] - m.lo[1]) * i.sy; if (i.roll) d = 4; } else if (i.type === 'goal') [w, d] = G.GOALS[i.kind].size; else if (i.w) [w, d] = [i.w, i.d]; const a = (i.yaw || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [i.x - (w * c + d * s) / 2, i.y - (w * s + d * c) / 2, i.x + (w * c + d * s) / 2, i.y + (w * s + d * c) / 2]; };
  const floorOf = i => [F3, F2, F1].find(f => i.z < f + 700), loose = it.filter(i => i.z < -1 && !placed.has(i)), things = [];
  for (const i of loose) {
    if (i.type === 'door') { const [a, b] = STEP[Object.keys(YAW).find(k => YAW[k] === i.yaw)]; i.x = mx(i.x - a) + a; i.y = my(i.y - b) + b; }
    else if (['enemy', 'point', 'flag', 'light', 'opening'].includes(i.type) || [P.glass[0], P.pane[0]].includes(i.model)) { i.x = mx(i.x); i.y = my(i.y); }
    else { const f = floorOf(i); things.push({ i, h: hull(i), c: cells.find(({ z, r }) => z === f && i.x > r[0] && i.x < r[2] && i.y > r[1] && i.y < r[3]).r, f, up: i.thru && i.z - f > 240, seat: /[Cc]hair|Couch|TableLobby|Stool/.test(i.model || '') }); }
  }
  const lead = new Map(things.map(t => [t, t])), find = t => lead.get(t) === t ? t : find(lead.get(t));
  things.forEach((a, k) => { for (const b of things.slice(0, k)) if (a.c === b.c && !a.up && !b.up && !alone.has(a.i) && !alone.has(b.i)) { const t = a.seat || b.seat ? 40 : 4, p = a.h, q = b.h; if (p[0] < q[2] + t && q[0] < p[2] + t && p[1] < q[3] + t && q[1] < p[3] + t) lead.set(find(a), find(b)); } });
  const sets = new Map(); for (const t of things) { const g = find(t); sets.has(g) ? sets.get(g).push(t) : sets.set(g, [t]); }
  for (const l of sets.values()) {
    const c = l[0].c, b = [0, 1, 2, 3].map(k => Math[k < 2 ? 'min' : 'max'](...l.map(t => t.h[k])));
    const by = [mx, my].map((f, k) => { const lo = b[k] - c[k], hi = c[k + 2] - b[k + 2], mid = (b[k] + b[k + 2]) / 2; return Math.round(lo < 75 && lo <= hi ? f(c[k]) - c[k] : hi < 75 ? f(c[k + 2]) - c[k + 2] : f(mid) - mid); });
    for (const { i } of l) { i.x += by[0]; i.y += by[1]; }
    if (process.argv.includes('groups') && l.length > 1) console.log('group', l[0].f, b.map(Math.round).join(), l.length);
  }
}
const map = { version: 1, name: 'ESB_AI', enemies: { auto: false, light: 14, medium: 7, heavy: 4 }, sky: 'NightClouds', win: 'objectives', time: 60, appear: { Papers: 4, Disk: 2, Server: 2, Panel: 2, Case: 2 }, notice: { calls: 600, steps: 800, shots: 1600 }, items: it };
for (const d of it) if (d.type === 'door' && G.slides(d) && !G.slideRoom(G.solids(it), d)) d.yaw = (d.yaw + 180) % 360;        // let it slide to the side with enough wall
export { map };
report(map, process.argv.includes('save'));

// ---------- is anything facing a wall? A body has to fit in front of every seat and of everything one uses ----------
const front = Object.fromEntries(Object.values(P).map(([m, f]) => [m, f])), boxes = G.upright(G.solids(it)), name = o => o.model.split('.').pop();
const size = o => { const m = lib[o.model]; return m.hi.map((v, k) => (v - m.lo[k]) * o['s' + 'xyz'[k]]); }, hits = (x, y, z, r, skip) => boxes.find(b => { const [a, c] = G.rot(x - b.c[0], y - b.c[1], -b.yaw); return Math.abs(a) < b.h[0] + r && Math.abs(c) < b.h[1] + r && b.c[2] + b.h[2] > z + 40 && b.c[2] - b.h[2] < z + 60; });
let bad = 0; for (const o of it) if (o.type === 'prop' && /Chair|chair|Couch|Stool|Desk|Vending|Refrig|Stove|Fryer|Till|Order_Stand|Soda|Menu_|Shelves|Locker|Server$|ServerRack|Hood|Incub|Cab|ControlPanel|VidMon|Board|WallArt|Breakers|Electric|monitor|Watercooler/.test(name(o)) && !o.roll) {
  const dir = o.yaw + front[o.model], s = size(o), deep = (front[o.model] % 180 ? s[1] : s[0]) / 2, need = /Couch|Chair|chair/.test(name(o)) ? 45 : /VidMon|Board|WallArt|monitor/.test(name(o)) ? 20 : 60, [x, y] = local(o.x, o.y, dir, deep + need, 0), floor = [0, F1, F2, F3].findLast((f, i, l) => o.z >= f - 1) ?? 0, base = [0, F1, F2, F3].filter(f => o.z >= f - 1)[0], h = hits(x, y, base + (o.z - base > 60 ? o.z - base : 0), 0);
  if (h && !(h.role === 'block' && /chair/i.test(name(o)))) { bad++; console.log('  faces a wall:', name(o), o.x, o.y, o.z, 'towards', ((dir % 360) + 360) % 360, h.role); }
}
console.log(bad ? bad + ' things face a wall' : 'nothing faces a wall');
const LEAST = 125, area = [-2603, -2603, 3300, 3400], to = (x, y) => [mx(x), my(y)], foot = (w, end, lane = -1) => local(w[0], w[1], w[2], end, lane * w[3] * 88), stops = z => spotsOn(map, z);
walk(map, 0, [512, -100], [...stops(0), ['stairs kitchen', 570, -1632], ['stairs yard', -912, -370], ['tills', 372, -760]], area, 100);
walk(map, F1, to(-1000, -100), [...stops(F1), ['stairs down 1', ...foot(D1, 330, 1)], ['stairs down 2', ...foot(D2, 330, 1)], ['stairs up 1', ...foot(S1, 330)], ['stairs up 2', ...foot(S2, 330)]], area, LEAST);
walk(map, F2, to(-832, 440), [...stops(F2), ['stairs down 3', ...foot(D3, 330, 1)], ['stairs down 4', ...foot(D4, 330, 1)], ['stairs up 1', ...foot(D1, 330)], ['stairs up 2', ...foot(D2, 330)]], area, LEAST);
walk(map, F3, to(-900, 320), [...stops(F3), ['stairs up 3', ...foot(D3, 330)], ['stairs up 4', ...foot(D4, 330)]], area, LEAST);
