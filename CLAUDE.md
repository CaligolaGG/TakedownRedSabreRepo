# Takedown: Red Sabre - custom map project

Goal: make custom maps for Takedown: Red Sabre (Unreal Engine 3, 2013) with our own simple map maker, because the official level editor is too complicated for the user. **The user's main use is co-op Tango Hunt, usually alone**, sometimes with friends on our own dedicated server.

Status (2026-12-27): the whole chain works. A map drawn in the browser editor becomes a lit, playable map for solo and for the server, with working doors (hinged and sliding), stairs, a sky, enemy patrols, chosen enemy weapons, mission objectives (all or some at random), breakable objects and a map menu in the game (`F2`). Tested solo and with two game copies on one PC (one hosting inside the game). Not tested yet: a second PC, Radmin VPN, more than two players, breaching doors.

Documents, keep them in step with changes:

- `MAP-MAKER.md`: how to use the map maker, for the user. Update it when the editor changes.
- `PLAY-OVER-INTERNET.md`: playing with friends, for the user and friends.
- `README.md`: for people who download the project from GitHub: what is needed, setup, where things are.
- `CLAUDE.md`: this file, the technical notes.

What to start. **Only these two; the user wants as few start files as possible.** Settings for playing belong in the in-game menu, not into files. Should a `.bat` for development ever be needed, its name starts with `dev-ai_`.

| File | For |
|---|---|
| `map-maker.bat` | the map maker |
| `play.bat [map]` | the game, for everything: solo, hosting, joining, our maps, stock maps. `tools\play.ps1`; with a name straight into that map (used by the map maker's **Play in the game**) |

Both call `tools\setup.ps1` first, which ends at once when everything is done (`work\setup\ready.txt` holds the checksum of the script, so a changed setup runs again).

## Map maker (`map-maker.bat`)

Our own 3D editor, made for co-op Tango Hunt. It runs in the browser from a small local server (`mapmaker\server.py`, port 8377, this PC only).

- `mapmaker\web\geometry.js`: the rules that turn items (rooms, walls, doors, stairs...) into plain boxes, plus the tables of doors and weapons, the routes, the build checks and limits (75 hinged doors, 3000 pieces, 8000 units from the centre). The editor, the walk-around test and the export all use it, so keep it that way. `compile()` returns everything the build needs.
- Cover blocks may have `pitch` and `roll` (`tilted()`, `axes()` in `geometry.js`, the same order as `axes()` in `make_maker_map.py`). Drawing, sight, test walk and `brush()` use the slanted box itself. Everything about standing and walking goes through `upright()`, which replaces it by upright columns; the build gets them as `columns` for the cover points. Checked in numbers, not yet built into a map.
- A drawn ceiling (`type: 'ceil'`) has the floor it hangs over as `z` and the height of its underside as `h`, so it belongs to the storey below it. In the build it is the same as the ceiling of a room; nobody is expected to walk on it. `lift()` in `app.js` puts handles and mouse up there.
- `mapmaker\web\sight.js`: line of sight and the distances in the Map tab. Same rule as `ClearView` in `TDXMenu.uc` (eyes 150 above the feet, looking for heights 150 and 114), so change both together. It uses the models' collision shapes in one BVH that is kept until a wall, door or object changes. Objectives are left out: which ones are there is drawn anew every match.
- `mapmaker\web\app.js` editor, `scene.js` 3D objects, `play.js` walk-around test, `selftest.js` movement checks (`(await import('./selftest.js')).run()` in the browser console).
- Selecting several things (`app.js`): `selected` is the main one, `extra` the others, `picks()` both, `together()` also what the chosen rooms hold (`contents()`: middle inside the room, plus doors and openings in its walls; switched by "Take along"). Moving, turning, copying and deleting always act on `together()` as one rigid piece. Copies skip player spawns that merely stand in a copied room, and doors that would land on an existing one. The clipboard is in the browser's storage, so it works between maps.
- For automated checks `window.tdx` offers `picks`, `together`, `choose`, `screen(x, y, z)` (map to screen position) and more. The test pane may not draw frames, so never rely on a redraw.
- `mapmaker\maps\*.json` saved maps (`.bak` is the previous save). `mapmaker\built\*.txt` enemy counts of built maps.
- `mapmaker\web\assets`: 1,258 models from all the game's maps plus surface pictures, written by `tools\export_assets.py` (30 s). Extracted game content: don't publish it.
- **Build for game** saves `work\TDX_<name>.json`, then runs `tools\build-maker-map.ps1` > `build-map.ps1`: `make_maker_map.py` (source files) > editor (import, paths, light) > `navmesh.py --no-drops` > `check_map.py` > `patrols.py` (routes, weapons, sliding doors, objectives) > cooking for server and game > `check_doors.py` > `install_map.py`. Play with `play.bat`.
- Units are Unreal's. The browser swaps Y and Z. Object positions are the middle of the underside, not the model's own origin. Storeys are numbered from 0 (`levelBase`, `levelOf`), without a limit in both directions; the field shows them from 1.
- Rotating several things: `rotateAll()` > `spin()` (one rigid piece around `center()`) or, with `ui.asOne` off, each pick around its own origin (`eachAlone()`). Only `tilts()` (props, blocks) get pitch and roll; the rest stays upright. While dragging, `objectChange` starts from the copies in `dragging.list` every time and must remove `pitch`/`roll` they don't have, or the turn adds up. `S.angles()` handles straight up and down. Pasting selects the copies (`on` in the clipboard marks what was picked, not just taken along).
- Editor flags are items `{type: 'flag', name, note}`; everything outside the editor ignores them.
- The debug spawn (start of Test map) is an item `{type: 'debug'}` only while editing. `clean(map)` takes it out before saving, building and the draft; `keepDebug()` keeps it in localStorage (`tdx.debug`, by map name) and `setMap()` puts it back. Placing it doesn't make the map "Not saved".
- **Mouse in the walk test:** without pointer lock, turning ends at the edge of the screen. The browser refuses the lock for over a second after Esc, so `lock()` in `play.js` asks several times and again at every click. It asks for raw movement first, because the ordinary kind can jump back.
- **Wire glass:** materials of the master `GlassWire` repeat their picture 20 to 100 times (`wire` in `assets.json`); drawn once, the wire was too big to be seen. Beware of rules by name: the ones that leave out skies also left out the skylights.

Facts behind it:

- A stock model is usable when all its materials have shaders in the game's shader file, checked by the master material's ID (`tools\assets.py`). 601 are offered (2026-12-25).
- 20 stock content packages had other IDs than the game's. `tools\align_packages.py` gave them the game's IDs **in our editor copy** (`--restore` undoes it, originals in `work\original-package-ids.json`). The game then logs "duplicate NetIndex" messages: harmless, also with two players on the server.
- Doors are stock Killhouse doors (`TD05AD_S_Doors`, "finalFlip" prefabs) moved into place in the map's door layer. Their Kismet stays intact. A use area needs a collision shape (14 stock ones have none), so each borrows a complete one (see Enemy movement). `tools\check_doors.py` verifies this in every build. Confirmed in game: `Space` opens them.
- The use hint only appears when a player walks into the area. A player who spawns inside it must step out first (game quirk).
- The real game has no jump: `JumpZ` is 0 and `Space` is "use". Movement: radius 34, height 180 (crouched 144), step 30, walk 200, run 400, sprint 600, crouch 150, sideways x0.5, backwards x0.4, gravity 750.
- Enemies spawn once per `TDTeamPlayerStart`; a taken spot is refused, so never ask for more enemies than spawns.
- Build times: about 80 seconds without lighting, 2.5 minutes for `Demo`, 4 minutes for a room with 60 detailed objects. All objects at once (535 then) took over 10 minutes of lighting and was stopped (it loads fine unlit, without a crash).
- The example map `Demo`: 7 rooms on 2 storeys, 6 doors of different kinds (one air lock), 9 enemies, 3 patrols, 4 chosen weapons, 3 objectives (bomb in one of three places, server and hard drive in one of two), one breakable pane of glass. It is rebuilt for every new feature.
- `Office_AI` (31 rooms, 43 doors, 24 enemies on 47 spawns) and `Depot_AI` (24 rooms, 34 doors, 24 enemies on 49 spawns): two storeys each, doubled in size on 2026-12-27 (`officeNorth`, `depotSouth`), made by `work\ai\maps_ai.mjs`, which also lists furniture that sticks in walls, doorways or other furniture. Running it with `save` again overwrites changes made in the map maker.
- `Hotel_AI_Adv` (2026-12-28): an L-shaped hotel with restaurant, five bedrooms, laundry, roof and two fire escapes, 22 enemies on 34 spawns, 3 of 8 bombs, 2 of 4 hostages, two extraction zones at the same time. Made by `work\ai\hotel.mjs [save]`; changed by the user since, so don't save it from the script again. `TD_1_WindowFrameGlass` alone is so clear in the game that the user took the windows for empty: they now have the HQ's striped glass and a frame (not seen in the game yet). `work\ai\check-map.mjs` holds the checks for all three scripts; its `room()` measures how wide the way to every spot is with all hinged doors open (hotel: at least 110; a person is 68 wide).
- `Hotel_V1` (2026-12-29, called `Hotel_Temp` at first, the user's own copy): the hotel 1.5 times as long and deep, second floor at 704, roof at 1408, paths about a third wider, objects at their old size. Made by `work\ai\bigger.mjs` from `work\Hotel_Temp-before.json`; the user has changed it a lot since. `bigger-check.mjs <before> <after>`: who sees the start, distances, room to walk. Not built yet.
- `ESB_AI` (2026-12-31): a fast food (0) with an evil base below: offices at -704 (an H), servers at -1408 (an E), labs and stores at -2112 (a T on its side); two ways down between all floors, two entrances (A dining hall, B kitchen), 25 enemies on 35 places. Made by `work\ai\esb.mjs [save]`; don't save from the script once the user has changed the map. Its table `P` holds the direction every model's front has at yaw 0 (looked up in pictures): `put(name, x, y, dir)` and `back(name, wall, ...)` place things by where the front looks, and the script reports whatever faces a wall. `well()` and `guard()` make stairs of two flights over two storeys.The user found the first version too tight (it is `work\ESB_AI-before.json`), so the floors underground are 1.5 times as long and deep since: the script still names their first coordinates, `mx`/`my` and the part "make room" enlarge them, furniture keeps its size. Only doors (about 130 of free width) are narrower than 170 except two spots at 144 and 160. Not built yet.
- **Room to walk in new maps:** the user found every map made by a script too tight. Aim for at least 170 between things (a person is 68 wide), not just the 100 to 110 the checks once asked for.
- The level editor crashes at its start while no mouse is connected (`CreateDevice( GUID_SysMouse`). `work\ai\build-when-mouse.ps1 -Maps A,B` waits for one.
- Big maps are imported in portions (`portions()` in `make_maker_map.py`). None may come near 500 objects: what was imported stays selected, and with more the editor asks before the next import (also before `SELECT NONE`), which then never happens.
- Not seen in the game yet (2026-12-27): `TDXPause` and the doubled maps. `node work\ai\play-goals.mjs <map>` writes steps for `ai-test.ps1` that play the whole mission; `wait-idle.ps1` waits until the PC is free.
- Names may contain `_`, so scripts must not take `TDX_Foo_AI` for a layer of `TDX_Foo`: `build-map.ps1`, `install_map.py` and `pack-map.ps1` look for the known layer names.
- `"nolight":1` in `work\TDX_<name>.json` skips the lighting for quick technical tests.

### Kinds of doors (tested in the real game, 2026-12-25)

- Ten leaves: the table `DOORS` in `geometry.js` (model, `turn`, scale) is the only list; every build passes it to the exporter. A door item has `kind`; without it, it is the plywood one. To add one: any usable model hinged at its own origin, 143 to 146 wide, about 247 tall. Set `drop` so that it reaches the floor, and `h` if it is shorter than 243 after that.
- **No gaps (2026-12-28, not yet seen in the game):** the doorway (141 x 243) is smaller than every closed leaf, so the leaf's edges sit inside the wall. It was 148 x 250, which left 2 to 3 units on each side, enough to shoot through. `drop` lowers the leaf to the floor (there were 2 to 6 units under it); `doorDrop()` leaves it out for the doors of the game's own maps, which fit their frames. Both the drawn shape and the collision shape must cover the opening.
- All use the same stock door mechanism. `make_maker_map.py` adds the models to the door layer's import list (`add_models`: longer name and import tables at the file's end) and sets model, turn and scale per door (`set_leaf`, `place_actor`).
- The stock leaves carry light baked for another room (black patches on other models). `set_leaf` removes it, the editor bakes new light for the door layer too, and `File/Save All Writable` after the lighting saves that layer. Stock layers that are loaded along get write protection first. With `nolight` doors are black.
- Enemies open and pass them, and two players see the same state.

### Sliding doors (tested in the real game, 2026-12-25)

- Entries of `DOORS` with `slide` (`AirLock`, `SlideGlass`, `SlideSteel`): own opening size, moving parts `leaf`, fixed `frame`, distance `slide`. They are not in the door layers and have no limit. `compile()` gives `slideDoors` with final positions, and leaves them out of `doorTypes`.
- Copied from Biolab's `PT_PF_DoorSlideAirlock_Seq*` (`TD00_S_Doors`): touch event of an area > `SeqAct_Interp` Play (rate 1.3, 1 s track), "Empty" > Reverse, plus the `A_Props` sounds.
- **Sound:** all three kinds use Biolab's air lock sounds (wish of the user). An event only sounds when a loaded bank contains it: the bank its object names (`A_Props`) has just the office door, the air lock is in `A_TD00_environment`. So `Board.bank()` in `goals.py` loads that one at the start of the map, on every player's PC. Until 2026-12-27 these doors were silent: `AkEvent` and `AkBank` are classes of `Engine`, not of `AkAudio`, and the cooker drops a reference with the wrong class without a word. `install_map.py` now checks for that. `python work\ai\bank.py <event>...` shows which bank has an event. The prefab of the same name in the editor's package is an older version with a use key.
- `make_maker_map.py` `sliding_door()` places `InterpActor` `SlideLeaf_n_k`, the frame, and a `Trigger` `SlideArea_n` (radius `SENSOR` 190). `patrols.py` `slide()` writes the logic. Parts move relative to their own rotation, so `move` differs per part.
- The leaves are listed in the pylon's `OnBuild_DisableCollisionForThese`, otherwise the closed doors cut the enemy walkways.
- `SeqAct_Interp` objects end with one extra empty list (4 zero bytes) after the properties. Without it the cooker crashes with "Bad export index". `python work\ai\tails.py <packages>` shows such endings per class.
- The leaf is 14 thick so it disappears in a 16 thick wall. `slideRoom()` checks the wall beside the door; the editor turns the door by itself when only the other side has room (`roomy()`).
- Test: `node work\ai\slide.mjs [light]` makes a room with all kinds and enemies walking through; `python work\ai\slides.py AITest` shows each door's movement over time.

### Stairs feel like a ramp (tested in the real game, 2026-12-27)

- `ramp()` in `geometry.js`: an invisible slope that touches the edge of every step. In the game it is the `BlockingVolume` `StairRamp*` (`stair_helpers()`), which stops people but not bullets; the editor's test walks on it too. Every step used to lift the view with a jerk.
- Until 2026-12-31 the `StairRamp*` was a solid wedge down to the ground, also under stairs with `open`: nothing to see there, but people bumped into it. Under open stairs and under objects that work as stairs (`hollow()`) the slope and the walkway guards now end 8 below the steps. Not yet seen in the game; maps need a rebuild.
- Over 45 degrees nobody can walk on a slope (`WalkableFloorZ` 0.7), so such stairs stay steps.

### Objects that work as stairs or floor (2026-12-28, not yet seen in the game)

- `it.as` = `'stairs'` or `'floor'` on an object. `tools\flights.py` finds the steps in the models (21 have some) and writes them into `assets.json` as `flights`; the editor copies them to the object, so geometry.js and the build need no model. `climbs()` turns them into the same boxes as drawn stairs: ramp, guards for the walkways, routes and the hole above all use that (`compile().climbs`, instead of `ramps`).
- Tested by building `node work\ai\climb.mjs nolight`: two storeys joined only by stock stairs, every enemy finds its way; in the editor's test the jerk per step fell from 30 to 2.
- **Placing in 3D:** `spot()` in `app.js` takes the surface under the mouse; before, everything went to the floor of the chosen storey behind it. Openings follow the mouse up the wall, doors stand at the foot of the wall pointed at.

### Things that break (tested in the real game, 2026-12-27)

- An object with `breaks` (and `tough`: a key of `TOUGH`). `BREAKS` in `geometry.js` lists the 40 models with an effect in the stock maps, found with `work\ai\breaks.py` and `panes.py`: cracked surface, effect, what is left, or `keep` for screens. The editor ticks `breaks` for these when they are placed, and `stock_maps.py` keeps it for those that break in the original (417 in HQ).
- Stock logic: `InterpActor` > TakeDamage 100 > `SetMaterial` (cracks) > TakeDamage 100 > emitter, loose `...Broken` piece, `Destroy`. Ours (`tools\breaks.py`) uses one event at 100 and one at 200, and hides the object without collision instead of deleting it, so players who join later see the same.
- `kit()` chooses for all other objects: glass gets the effect of the HQ pane most like it, placed over its middle (`BreakAt_n`), the rest one of two general effects.
- Rifle bullets do 40 to 100 damage. Breakable objects cast no baked shadow, or it would stay behind.
- Numbers of our logic objects: patrols from 900, objectives from 5000 and their events 8000 + n, sliding doors' bank 15000, breaking things from 20000. The menu switches off by number (`Quiet`), so keep these ranges apart.
- Two players (tested 2026-12-27): both see the same broken things and the same objectives, also who joins later. A thing hidden before the match stayed solid on the guest's PC; `TDXMenu.Soften()` cures that there (written after that test, not tested yet).
- Not tested: how the sliding doors sound since the class of the events was corrected. Do it when the PC is free: `batch-breaks.ps1 -Do new,glass,biolab`, then `python work\ai\compare.py biolab new glass` must show the same bursts for all three.
- Tests: `node work\ai\breaks.mjs light` (all kinds, air locks, stairs, random objectives), then `work\ai\batch-breaks.ps1` from the Terminal panel; `effects.mjs` compares effects.

### Skies (tested in the real game, 2026-12-25)

- `SKIES` in `geometry.js` is the list: dome model, material, sun. `map.sky` holds the key, `map.sun === false` turns the sunlight off. `compile()` gives `sky` with everything `tools\skies.py` needs.
- All stock skies use three masters that are in the game's shader file: `MapTemplates.Sky.M_Procedural_Sky_MASTER02` (Killhouse, Biolab), `TD-2_Sky_M_Clouds` (Radar Base, HQ, TD08, TD10) and `TD-3_Sky_M_CloudsNight` (Cargo Ship, TD12). The ready-made instances of the first one have own shaders the file lacks, so we write our own instances (`TDXS_Sky`) with the same numbers.
- Left out: the TD13 sky (own texture, its package is not in the editor), Biolab's skyline and the moon of TD10. TD01 has no sky.
- The clouds of the `sphere` dome are lit by a `DominantDirectionalLight`; without one they are black. Ours is on the lighting channel `Unnamed_1` together with the dome, so it lights nothing else. The dome has `bUsePrecomputedShadows=False`, or the light build turns the clouds black again.
- Sunlight on the map: a baked `DirectionalLight` plus a soft one from above for the light of the sky. The sun disc of the `sphere` skies is fixed at yaw 143, 48 degrees high; `sun` matches it.
- The editor's sky pictures (`mapmaker\web\skies`) are photographs from the game. To redo them: `node work\ai\skies.mjs`, build `AITest`, `ai-test.ps1` with `work\ai\steps.txt`, then `python tools\skies.py`. `show SkeletalMeshes` hides the gun, `fov 121.28` gives a square of 90 degrees. Game content: don't publish it.

### Mission objectives (tested in the real game, 2026-12-26)

- `GOALS` in `geometry.js` is the only list; items are `{type: 'goal', kind}`. `mission()` works out everything for the build (`compile().mission`), `gameUrl()` how the game is started (`compile().game`, stored in `mapmaker\built\<name>.game` and used by play, server and test scripts). `map.win` ('objectives', else enemies must die too) and `map.time` (minutes) belong to the map.
- `tools\goals.py` places the things (`actors`) and writes the logic (`logic`, called by `patrols.py`).
- The game has one class for all "hold the use key" objectives, `TDObj_Bomb`; only models and `ContextMessageClass` differ. The stock missions do the same. Hard drives are `InterpActor`s with a TakeDamage event, hostages are spawned by `SeqAct_ActorFactory` (no controller, team 0) and watched with a Death event. On-screen texts are `TDKismetMessage` numbers, so only the game's own texts are possible, but in the player's language.
- Tango Hunt ends when all enemies are dead, so maps with objectives run as `TDBombDisarmGame` with `BombsDifficulty=99` (all bombs active). That mode ends when all its bombs are done, so one more bomb, `GoalHold`, lies out of reach far below the map. Our logic alone decides about winning.
- `bomb_mode()` changes the map's start logic: `TDSeqCond_GameType` follows the connection whose **label** is the exact class name of the mode, not the position in the list. Otherwise the match never starts and the player has no body.
- What changes when an objective is done is made of two sets of parts (`GoalOn_*`, `GoalOff_*`), one hidden: hiding reaches all players over the network, changed materials only partly. `TDObj_Bomb`'s own models stay black in baked light, so they are not used.
- Yellow arrows: `LensFlareSource` with `TD_Common_ObjectiveMarkers.Markers.TD_Common_LF_Arrow2` / `..._ArrowExtract`. They are hidden behind solid things.
- Hostages: only the two ship workers have the kneeling pose, the scientist stands like a soldier.
- **Only some take part:** `map.appear` = `{Bomb: 2}`. `mission().picks` goes into the menu actor as `Picks` (`2:0,3,5;...`). `TDXMenu.Draw()` picks anew for every match, switches off the events of the others (number 8000 + n), hides their parts, lowers the `TDXTotal` variable, and keeps their `TDObj_Bomb` inactive (`KeepOut`, because the bomb mode activates all at the start). Every kind works; of several extraction zones (`GoalZone_n`, entry `1z:...`) it is always one, and it doesn't count for `TDXTotal`. Logic variables that point to a removed thing are emptied, or the logic would show a zone's arrow again. In Tango Hunt all objectives are hidden that way. So all parts are movable objects without a baked shadow, also the fixed ones (`GoalFix_*`).
- **Within reach:** an objective is offered when the player's body (radius 34) touches its area `at`. `standing()` in `geometry.js` looks for a free spot near enough (the editor warns), `check_map.py` asks the same of the finished walkways, `node work\ai\reach.mjs <map>` shows the spots.
- **Several extraction zones at once:** `map.appear.Extract` = 2. Without it always one. All zones share one counter, so the mission is won when everybody alive is in any of them.
- **Texts in the pause menu and the report:** the game has one fixed text per mode ("Disarm all bombs"). `TDXPause` replaces both screens: `TDXMenu` gives it to the HUD as `TDPauseClass`, `TDXMenuUI.OwnReport()` swaps the report, which the game creates itself. The map holds `Goals` (`Bomb:0,3;Kill:;Extract:7`, from `goals.todo()`); the host turns it into `Todo` (`Bomb,1,2/...`), which travels to guests behind the current map in `sMapVariant`.
- Test without opening the game: `node work\ai\pick-all.mjs` (all kinds three times), build `AITest`, then `work\ai\server-check.ps1` runs the server hidden and shows what was drawn.
- Study tools in `work\ai`: `objs.py` (which stock maps use which objective classes), `bombs.py` (all stock objectives), `graph.py <map>` (what leads to messages and results), `sounds.py`. Tests: `goals.mjs` (all kinds), `goals2.mjs [coop]` (winning, losing), steps in `steps-goals.txt`, `steps-win.txt`, `steps-lose.txt`; `recook.ps1` packs again without the editor.

### The menu in the game (`F2`) and hosting (tested 2026-12-26)

- Our own script code: `tools\menu\*.uc`. `tools\menu.py` compiles it with the editor's `make`, packs it (`CookPackages TDXMenu`) and copies `TDXMenu.u` to `game\TakedownGame\CookedPC` (about 25 s, only after a change; every build and the setup call it). It adds `EditPackages=TDXMenu` to the editor's settings and puts back every other script file. Compile errors: `work\menu-build.txt`.
- **How it gets into the game:** the game loads extra script packages by name. `play.bat` starts `TakedownEntry?Mutator=TDXMenu.TDXMutator`, and `TDXMenu.Address()` adds the same to every map it starts. **This is also the way for future mods:** a mutator in its own package, added to that option (several with commas). The dedicated server can't load loose packages (tried `.u`, `.upk`, `_SF.upk`), only what is packed into a map.
- `TDXMenu` the match side: list, rules, changing maps. One stands in every map of the map maker (`MapMenu`). `TDXHost` is the same for all other maps, created by `TDXMutator`. `TDXMenuUI` is the screen, keys and mouse: made once, it stays in the viewport's list from map to map, lets go of everything in `NotifyGameSessionEnded` and finds the next `TDXMenu` through `Attach`. `TDXScreen` only exists to reach that protected list. `TDXPause`: see Mission objectives.
- Every map also has the menu packed inside, for friends without the loose file and for the dedicated server. **Whichever is loaded first wins.** From the main menu that is the loose one, so a changed menu needs no new maps. Starting the game directly in a map loads the map's own, maybe older one: that is why `play.bat <map>` also goes through the main menu (`[Start]` in the map list, `bStarted`). Tests that start with a map address have the same effect.
- **Hosting:** `?Listen=1?bIsLanMatch=1`, the game itself is the server (UDP 7777). Without the second option the host checks players through Steam: two copies with the same account are refused ("Duplicate UID"), and the check could fail over a VPN. No dedicated server needed. Friends join with `open <address>`. When the host leaves, it ends for all.
- **Rules of the match:** `TDXMenu` sets enemy counts (stored in the map; `Foes` in the address), time limit (`Mins`), and the mode the start logic waits for (`TDSeqCond_GameType` is changed at run time). So a map with objectives also runs as Tango Hunt: the objectives' events (numbered from 5000 by `goals.py`), arrows and bombs are switched off. For stock maps only the counts from the settings are scaled. `GameInfo.ServerOptions` is empty except on a dedicated server, so the mutator keeps the options.
- **Teams** (`TDXMutator.ModifyLogin`): the game's lobby chooses teams, and nobody passes through it here. In modes against each other a new player gets the smaller team, or the match never starts; otherwise team 0.
- Enemies that find no free spot have no body and don't count, so a map with too many stays winnable.
- **List of maps:** `tools\menu-list.ps1` writes `game\TakedownGame\Localization\INT\TDXMaps.int`, read with `Localize()`: maps and the host's own address (Radmin `26.*`, home network). Stock maps and their modes are in `TDXMenu`'s defaults.
- What the player chose last and friends' addresses: `TakedownTDX.ini` in the player's settings folder (`config(TDX)`, written by the game).
- **Network:** a host refuses players if one of its packages is unknown to their game ("Downloading package failed"). So `TDXMenu.upkg` marks the package `ServerSideOnly`, and nothing of it is sent over the network: the host's answer (current map, next map, message, list in pages of 8) travels in the unused text `TDGameReplicationInfo.sMapVariant`, players' choices in the engine message `mutate tdx ...`. The actor needs `RemoteRole=ROLE_SimulatedProxy` in its defaults, or it sleeps on the players' PCs; the host sets it to `ROLE_None`.
- Changing maps: `ServerTravel` when hosting, `open` alone. After a round the menu replaces the game's own 5 seconds by 25.
- `Interaction.PostRender` is never called in this game; drawing works through `HUD.AddPostRenderedActor` with `bShowOverlays`, also in the main menu. The game's own (Flash) screens lie on top, so `Fit()` shrinks them. When joining fails, the game makes a new main menu (`MainSeen`). In UnrealScript a variable called `Left` hides the function `Left()`, and `Do` is a reserved word.
- `play.ps1` starts Steam if it is off. **Test with Steam on:** without it the game runs too, but as "Player", in English, and hosting behaves differently.
- The game's start movies take 17 s; the menu appears after them.
- `share\TDX_Maps.zip` (`tools\pack-map.ps1`, brought up to date by every `play.bat`): maps, `TDXMenu.u`, a map list without our address, and `play.bat`, which also works in a friend's game folder.
- Tests: `ai-test.ps1` and `coop-test.ps1` know `key F2`, `key Enter`..., `ai-test.ps1` also `click x y` and `move x y`. Steps: `steps-play.txt`, `steps-play2.txt` (stock map, back to the main menu), `steps-join.txt` (nobody there), `steps-mouse.txt`, `coop-play.txt` (hosting, joining, changing the map), `coop-versus.txt`, `coop-versus2.txt` (against each other), `all-stock.ps1` (every stock map), `play-check.ps1` (the real `play.bat`; `-Bat` for a friend's folder). Start in the main menu with `-Url "TakedownEntry?Mutator=TDXMenu.TDXMutator" -Load 23`. `python work\ai\pics.py <name>` puts the pictures side by side. Sound: `work\ai\sound-test.ps1` records only the game (never the whole PC: the user may be listening to something), `hear.py` shows it. The game is silent unless its window is in front, so the step `hold` keeps it there, but only when nobody is using the PC. The scripts put the player's settings back afterwards.
- `work\ai\wait-free.sh` waits until nobody uses editor, game or server; `menu-round.sh <map>...` packs maps again.

### Entrances (2026-12-30, tested on the hidden server, not yet with a two-entrance map of ours in the game)

- The game: `TDPlayerStart.InsertionTag` is InsertionA or InsertionB. Each player's choice is in their profile (setting 116, 0 or 1) and goes to the host with `ServerSetInsertionPoint` whenever they start (`ClientResolveLoadout`). `TDXMenuUI.SetEntrance` writes that same setting, so the game's own menu agrees. Never call `ServerSetInsertionPoint` in a match: it brings dead players back.
- When the chosen entrance is full, the game rates the other entrance and the enemies' spots the same. So `TDXMutator.FindPlayerStart` > `TDXMenu.StartFor` picks: a free spot of the entrance, then any free player spot. Only in co-op modes.
- Editor: items `{type: 'entrance', tag, x, y, z, yaw, w, d}`, at most two. `geometry.js`: `entranceOf`, `intoEntrance`, `startTags`. `settle()` in `app.js` runs after every change and keeps placed or moved spawns inside. `together(false)` leaves out the spawns of an entrance (delete, copy).
- `compile()` gives player spawns `entrance: 'A'|'B'` only if both entrances have spawns; all others get a start for A and one for B, as before. `built\<map>.menu` holds the number of entrances (1 or 2), `menu-list.ps1` adds `;;2` to the map's line. Stock maps count as having two, except in Team Deathmatch and Last Man Standing.
- Tests: `node work/ai/entrances.mjs`, and on the hidden server `python work/ai/hidden/make.py`, then `entr.sh <map> <port>`.

### Our own models (`tools\models.py`, 2026-12-28)

- 22 low-poly models drawn in code (`MODELS`): bed, nightstand, wardrobe, curtains, toilet, washbasin, shower, stove, washer, dryer, laundry cart, car, table setting, plates, glasses, hotel sign; since 2026-12-31 fast food sign, menu board, till, ordering stand, fryer, soda machine (`text()` writes with little blocks, `burger()` draws one). At most 8 surfaces per model. Plain colors only, given as in `substitute.py` (`paint`, `chrome`, `glow`, glass), so nothing in them comes from the game.
- `tools\build-models.ps1` makes `editor\...\Content\TDXModels.upk` (part of the setup; again after changing a model): each model is imported as one brush, then the editor's own command `STATICMESH FROM SELECTION PACKAGE= NAME=` turns it into a model, and `OBJ SAVEPACKAGE` saves the package. The editor joins overlapping parts and sorts the surfaces its own way: `--finish` notes that order in `work\models-order.json`, cuts the stand-in materials and marks the package `ServerSideOnly` (as with `TDXMenu`, otherwise hosts would refuse players).
- `python tools\models.py` adds them to the map maker's library, as does `export_assets.py`. They collide with their drawn triangles since 2026-12-29: `solid()` sets that in the package, before that people, looks and shots went through all of them. Maps built earlier need a rebuild. The game's trees, bushes and grass stop nothing, as in its own maps. Other car colors: `COLORS`, used per object as `mats: {0: 'TDX.CarBlue'}`.
- Making models leaves `Content\GameAssetDatabase.journal` in our editor copy. With it, the editor stops at every start at a warning about its asset database and builds time out, so `build-models.ps1` deletes it.
- The package travels inside each map, so friends need nothing extra.

### Models whose materials the game has no shaders for

- 37 of them (HQ desk and table, server cabinet, reception desk, fume hood, elevator, signs, lamps...) work through `tools\substitute.py`: it cuts the link to the unusable material in **our editor copy** (4 bytes per surface, log in `work\original-mesh-materials.json`, `--restore` undoes it), and `make_maker_map.py` gives each placed object one of our own materials (`TDXS_*`): same color or picture, on a base the game accepts. Such objects are forced to their first detail level.
- Cause: the editor lacks the packages `env_01_*` (material functions, some textures), so these masters got other IDs than in the game. Models that only miss a **texture** from such a package (29: cubicle walls, meeting table, café set, lobby furniture...) work as they are.
- Checked in the real game, lit, and joined once over the server. After changing the rules in `substitute.py` run `python tools\substitute.py`, then `python tools\export_assets.py`.
- Still left out: rooms, halls and ceilings of the stock maps (your own rooms do that), broken pieces, things under 2 or over 2500 units.
- `ued-exec.ps1` presses a dialog button again until the dialog closes: once the click on the lighting dialog got lost and the build hung.

### Enemy movement (tested in the real game, 2026-12-25)

Enemies open doors in all four directions (by touching the use area), walk between rooms and use stairs up and down. What it took:

- **Stairs:** the editor's walkway mesh was a patchwork on steps. `make_maker_map.py` adds helper shapes (a slope and side guards, `StairHelp*`) that collide only while the walkways are built (`OnBuild_EnableCollisionForThese` of the Pylon); they do nothing in the game.
- **"Drop down" shortcuts:** the editor adds them at every open floor edge. Enemies choose them but never jump and freeze at the edge. `navmesh.py --no-drops` closes them in every build, so enemies always take the stairs.
- **Doors at 0 degrees never opened, for anyone:** no stock door facing that way has a complete trigger shape (a small `BrushComponent`, 76 or 144 bytes, is empty; 881 is good). They now use the shape of the opposite direction, and `check_doors.py` checks the size.
- **Settings files:** the game keeps its own copy of any `-GAMEINI`, `-INPUTINI` or `-ENGINEINI` file in the player's Documents config, by file name, and never refreshes it. `play.bat` uses none of them, so weapons and settings are the same as in the Steam game. Enemy counts come from our menu.
- Stock behaviour, not a fault: enemies without a route stand still until they see or hear something. They go to a noise only within 1200 units, and often walk just part of the way.
- **Sight and noise (measured in the real game, 2026-12-28, `work\ai\hearing.mjs`, `hearing-test.ps1`, `hearing.py`):** walls block sight. Breakable window glass does not: enemies up to 2750 units away noticed a player behind it at once. One unsilenced shot by the player was heard by all 32 enemies, up to 3350 units away and through up to three walls, so walls hardly matter for shots. Some enemies behind walls got the player as a target once their comrades fired. Not measured: silencers, doors.
- **How hearing works** (measured with `work\ai\hidden`): only loudness counts. 0.35 reaches 600 units, 0.4 1200, and from 0.45 every enemy on the map, whatever is in between. A shot is 1.0, a bullet impact 0.6, a step 0.35 + 0.1 x armor (by the comment in `TDPawn`), so 0.45 or more. `HearingThreshold` and `Alertness` do nothing.
- **Enemies knew the player at once (user, 2026-12-28; fixed in `TDXBrain`/`TDXMenu`, not yet confirmed in the real game):** the game's own sight check (native `AIVisibilityManager`) let all 26 enemies of the hotel "see" a script-controlled player through every wall within 0.25 s, up to 5,100 units away. It writes them straight into each enemy's `LocalEnemyList`, past `NotifyEnemyBecameVisible`; then enemies near each other merge into squads (`AdHocMergeSquads`) that share what they know. In an earlier test in the real game walls did hold, so whether the real game does the same to a real player is unproven. Now: `SelectEnemy` only works when the squad knows somebody (`MayAim`), `Notices`/`Sees` demand a clear line of our own (`ClearView`: walls and closed doors block, glass doesn't; `WorldInfo`, the walls, counts as hidden), `Senses` (5 times a second) repeats the check and forgets after 10 s. `Reason` logs what alarmed each enemy first (`TDXMenu: TDXBrain_7 at x,y,z saw/heard/was called by ...` in `Launch.log`): look there first when the user reports alarmed enemies.
- **Limits (F2, "Enemies notice"):** `TDXBrain` (`TDXSniper`, `TDXPirate`) is the game's `TakedownAI_Cover` with these checks, also in front of `HandleHearNoise` and `HearNoiseNoActor`. `TDXMenu.MatchStarting` makes the enemies in place of `SpawnBots`, whose class is fixed; for missions `Factories()` changes the class in the map's `ActorFactoryAI`. `See`, `Shots`, `Steps`, `Calls` in `TakedownTDX.ini` are texts, empty = as the map says: `map.notice` in the map maker, `MapSee`, `MapShots`, `MapSteps`, `MapCalls` on the map's `TDXMenu` (-1: no limit), `TDXMenuUI.Reach()` hands them over, only the host's count. With `Calls` set the game's squads are switched off (`fNextMergeSquadsTime`) and `Call` tells comrades within that distance. Hotel, start 1688,-2280, seen by the canopy guard (3376,-136): 20 enemies after 8 s without a limit, 5 with 1000.
- **Movement areas:** `enemy.area` in the map (a rectangle, middle counted from the enemy) becomes `Areas` on the map's `TDXMenu`, by number of the spot `Enemy_n`; `Fence` gives it to whoever starts there (`TDXBrain.Stay`). Destinations outside are refused (`AllowedToMoveToPoint`, `SetMovePoint`, `SetMoveGoal`), cover is only looked for among the links inside (the game's own `AllowedCoverLinks`), and `Tick` stops every other walk at the edge. The game's own `DefendZone` is no use: it tests the wrong point and only some of the walks. Checked hidden (`watch.sh` with `?Pen=300`: at most 281 from the spot on the hotel, 1963 without) and with `work\ai\area.mjs`. Not seen in the real game yet.
- **Immortality:** `Protect`: `bGodMode`, no wounds, no deadly falls. Checked hidden: 300 shots, a grenade and a fall; without it dead after 5 shots.
- **Hidden tests** (`work\ai\hidden`): mutators of our own in real matches on the editor's server, 10 to 25 s, no window, several at once. `make.py` compiles them. `run.sh`/`TDXTest.uc` noises; `sight.sh`/`TDXSight.uc` who can see the starts and how much of each model stops a look; `watch.sh`/`TDXWatch.uc` what every enemy knows over time (`all.sh`: six cases); `keys.sh`/`TDXKeys.uc` presses keys in the menu, immortality. Enemies don't react to a player's controller without a screen, and see a script-controlled one through everything (`?Mind=1`), which makes a hard test for our own check. The real game doesn't start on an invisible desktop (stops at the graphics card).
- `check_map.py` reports how many enemies can walk to the players and names those who can't, and route points an enemy can't reach (`NOTE:`). It counts walkable areas, so very simple maps pass too. The editor blocks doors turned the wrong way for their wall and warns about spawns that touch an object (an enemy on a desk stays there).

### Patrol routes (tested in the real game, 2026-12-25)

- Editor: route points are items `{type: 'point', of: <enemy id>}`; their order in the list is the walking order. The enemy item has `loop` (else there and back) and `wait` (seconds, default 3; the game gets 0.7 to 1.3 times that). Copies and deletions keep an enemy and its points together (`copyable`, `addCopies`, `remove`).
- `route()` in `geometry.js` works out the stops for editor, test and build (`compile().routes`). Between storeys it adds the foot and head of the shortest stairs. Needed: the game takes the straight line to a point overhead, stands below it and gives up for good after 5 tries. Only our own stairs count, not stair models from Objects.
- The game's own command does the walking (`TDAICmd_Patrol`, started by the Kismet action `TDSeqAct_AIPatrolPoints`, used in the HQ missions). Tango Hunt spawns enemies at random spots, so the route belongs to the spawn: `make_maker_map.py` puts a `Trigger` (`EnemyStart_n`) there and `PathNode`s (`Route_n_k`) at the stops, and `tools\patrols.py` writes a touch event per route into the saved map before cooking (T3D import can't bring Kismet). It reacts only to enemies and once.
- `patrols.py` `Writer` adds names, imports and objects to an uncompressed package. New objects need their own network number (NetIndex) and the header count raised, or the game logs `AddNetObject` errors.
- **Footsteps:** the game's enemies take a comrade's footsteps for a suspicious noise within about 600 units. Without a cure one patrol set off all 9 enemies of `Demo` within seconds, and two patrols jammed in a doorway. So the same touch event sets `MyArmorNoiseIncrease` to -3.5 on the patrolling enemy (`SeqAct_ModifyProperty`), which makes its steps silent for other enemies only. Checked: guards 500 units away stay at their posts, shared doorways work, a shot by the player still alarms everybody, two players on the server see the same patrols.
- In the editor's walk test the enemies follow the route in straight lines (`patrol()` in `play.js`), a rough picture only.

### Enemy weapons (tested in the real game, 2026-12-25)

- `WEAPONS` in `geometry.js` is the only list (23: every weapon class of the game except silenced pistols and test ones). An enemy item has `weapon`; without it the game picks at random from its own mix (`TangoLoadouts` in `DefaultGame.ini`). `compile().weapons` holds the finished loadout texts, e.g. `wAK47_FMJ|aAK47_None_None|w1911_FMJ|wGrenade|wGrenade` (weapon and ammunition, sight and silencer, spare pistol, grenades).
- The trigger on the spawn (see Patrol routes) first clears what the game handed out (`SeqAct_GiveInventory` with `bClearExisting`, nothing drops on the floor), then gives the loadout (`TDSeqAct_GiveLoadout`), and starts a route 2.5 s later. The game logs "Give Inventory without any inventory specified": harmless.
- Like routes, a weapon belongs to the spawn, so light, medium and heavy enemies can get it.
- Test: `node work\ai\weapons.mjs [names]` makes a room with every weapon; `python work\ai\arms.py AITest` compares what each enemy holds with what was asked.

### The game's own maps as editable maps

- **Open** offers 12 of them. `tools\stock_maps.py` (30 s) reads the cooked maps of `game\` and writes `mapmaker\web\stock\<name>.json` and `index.json`: ordinary map files, plus `stock` (which map it was), `levels` (floor heights, used instead of 352-unit storeys), `cover` (the stock `CoverLink`s) and `bounds` (where good light is calculated). Game content: not in the repository.
- The stock maps hardly contain drawn geometry: nearly everything is a `StaticMeshActor`, so each becomes a `prop`. Actors made from prefabs keep only what differs: `props()` follows the archetype (export field 5).
- Extra fields of a prop: `mats` (surfaces given to this one object, looked up in `assets.json` > `materials`), `thru` (no collision), `noshadow`. Lights can have `spot`, `inner`, `yaw`, `pitch`. A block with the surface `Invisible` becomes a `BlockingVolume`.
- Doors: recognized by their leaf model and turned into door items; the stock mechanism opens to one side only, so some swing the other way. `bare` leaves out the frame of an air lock.
- **75 hinged doors:** three copies of the door layer. The second takes the place of the empty spawn layer, the third that of `TD05A_S_AmbientAudio`, whose name must be exactly 20 characters, hence the short map names above 50 doors.
- Not possible: Hold (TD08), the editor has only a quarter of its models. Left out: decals, emitters, fog, sounds, water, missions.
- `substitute.py` was run for all these models too (119 more), and `export_assets.py` now exports the models of all maps. Pieces that only make sense in their own map have no `maps` and stay out of the Objects list.
- **Import in portions** (`portions()`): for every actor the editor copies all the T3D text that is still to come. Radar Base in one file took 8 minutes and 42 GB of memory, in portions seconds. More than about 500 selected actors make the editor ask a question before the next import, which then silently does nothing: hence at most 450 per portion. A material that nothing uses yet is lost between portions, so the first portion has one user of each.
- **Walkways:** a pylon can handle about 65,000 points, too few for a big map. `walk_areas()` splits it into boxes of 4,200 units (`ExpansionVolumes`) with several pylons each; a pylon on a floor that is done adds nothing. About 250 pylons crashed the editor, so there are at most about 130. Their spots are the spawns and `floors`, a grid of floor points from the map's geometry: without them a floor that spans two boxes was cut off. `navmesh.Whole` joins the pylons' meshes (`FNavMeshCrossPylonEdge`, 92 bytes). `python work\ai\areas.py <map>` shows what is connected.
- The editor answers while it works out walkways. The build waits for "Navigation mesh built successfully" in the log, or it saves half a mesh.
- **Light:** at full quality even the Killhouse needs about 45 minutes. `fastLight` in the map sets the editor's `QualityLevel` to 0 (`build-map.ps1`): 4 minutes, and it looks good. On by default in these maps, a switch in the Map tab for all.
- Two editors at the same time get stuck at the start. Never run two builds at once.
- Tests: `node work\ai\stock.mjs Breach [nolight]`, then `tools\build-maker-map.ps1 -Name StkBreach`, steps in `work\ai\steps-stock-breach.txt`.

### Testing in the real game

Start these from the Terminal panel, one at a time (the game must not be running, and not during a build).

- `tools\ai-test.ps1 -Map <name> -Steps <file>` starts a built map, sends console commands without needing the focus (F7 runs a command file in `game\Binaries`), takes pictures (`shot`) and logs every pawn to `work\ai\<name>.log`. `tools\coop-test.ps1` does the same with two players: copy 1 starts with `-Url` (add `?Listen=1`, or start in the main menu), copy 2 in the main menu.
- Useful commands: `BugItGo x y z pitch yaw roll` (also turns on ghost mode; `Walk` ends it, needed for triggers), `Invisible true`, `God`, `getall <class> <property>`, `set <class> <property> <value>`. A player's own game never knows the `Weapon` of others: read `WeaponInfo` there.
- Test rooms in `work\ai`, each written to `work\TDX_AITest.json`: `node make.mjs` (doors and stairs), then `node patrol.mjs` (adds five routes), or `node weapons.mjs` (every weapon). Build with `tools\build-maker-map.ps1 -Name AITest`, delete the `TDX_AITest*` files afterwards.
- Reading the log: `tools\ai_report.py <name>` (moves and doors), `work\ai\tracks.py` (where everyone walked), `noise.py` (who got alarmed when), `arms.py` (weapons against what was asked). 

Tried and rejected: Recast walkways (`bUseRecast`), patching `Engine.u`.

## Playing with friends (tested 2026-12-26 with two game copies on one PC)

- One player hosts inside the game, see "The menu in the game". Guide for people: `PLAY-OVER-INTERNET.md`.
- Friends extract `share\TDX_Maps.zip` into their own Steam game folder. The game never downloads maps; without the file joining does nothing. Every build has new IDs, so friends need the new zip.
- Works: two players in our maps and in a stock map, doors, patrols and enemy weapons in step for both, changing maps together.
- Not tested: a second PC, Radmin VPN, more than two players, joining with an older version of a map.
- **Dedicated server, only a fallback now:** `tools\serve-map.ps1 -Name <map>` runs a map without a player on this PC. A click into its black window freezes it (title "Seleziona"/"Select"); `Esc` continues. The build still packs the server version of every map.

## Repository and setup

- GitHub, **public**: https://github.com/CaligolaGG/TakedownRedSabreRepo. It holds only our own work. Nothing from the game may go in: no maps, packages, extracted models, sky photographs, `script-src`, zips for friends. `.gitignore` keeps them out; check `git status` before adding anything with `-f`.
- `tools\setup.ps1` (called by both `.bat` files) makes the rest from the user's Steam copy: copies `game\`, `server\`, `editor\`, sets the editor's settings (`Set-EditorSettings`), unpacks the shader file, then `align_packages.py`, `substitute.py`, `export_assets.py`, `draft_skies.py`, and the template `TDX_TemplateCoop` in a first editor run. Finished steps are marked in `work\setup\*.done`. **Any new change to our copies must also go into this script**, or it is missing for everyone else.
- `draft_skies.py` draws stand-ins for the sky pictures of the editor; real ones on this PC are never replaced.
- Maps in `mapmaker\maps` are ignored except `Demo.json`, `Office_AI.json`, `Depot_AI.json` and `Hotel_AI_Adv.json`.
- The project path must not contain spaces.

## Folder rules

- **Project folder (read/write):** this folder. All our files go here.
- **Steam's game folder (READ ONLY):** `C:\Program Files (x86)\Steam\steamapps\common\Takedown Red Sabre Early Access` (or wherever Steam is installed). Never create, edit, move or delete anything in it, including through scripts or tools that write next to their input.
- **Steam's Dedicated Server and Level Editor folders:** leave them unchanged too. Work on our copies in `server\` and `editor\`.
- To test something that needs changed game files, use a separate copy of the game, never the Steam folder.

## Paths

| What | Where |
|---|---|
| Game maps | `<game>\TakedownGame\CookedPC\Maps`, `...\CookedPC\DLC` |
| Game scripts | `<game>\TakedownGame\CookedPC\TakedownGame.u` |
| Default configs (menu map lists are in `DefaultGame.ini`) | `<game>\TakedownGame\Config` |
| User configs and game logs | `%USERPROFILE%\Documents\My Games\UnrealEngine3\TakedownGame` |
| Level Editor | Steam original: `C:\Program Files (x86)\Steam\steamapps\common\Takedown Red Sabre Level Editor` (don't change). **Working copy: `editor\`** |
| Game (our working copy, holds custom maps) | `game\` |
| Dedicated Server (Steam original, app 261020) | `C:\Program Files (x86)\Steam\steamapps\common\Takedown Red Sabre Dedicated Server` |
| **Dedicated Server (our working copy)** | `server\` in this project. Maps: `server\TakedownGame\CookedPCServer`. Log: `server\TakedownGame\Logs\Launch.log` |
| Maps of the map maker | `mapmaker\maps\<name>.json`. File for friends: `share\TDX_Maps.zip` |

## Facts checked on this machine

- Game and Level Editor both report engine version 9505, changelist 1174198. Packages are version 859, licensee 0, LZO-compressed.
- The server matches the game: same engine version and changelist, same network version (9188). 307 of 308 packages present in both have the same GUID, including `TakedownGame` and all maps. Only `Startup` differs.
- **The server uses separately cooked maps:** `.upk` files in `CookedPCServer`, much smaller than the game's `.umap` files in `CookedPC`, but with the same GUIDs. So a custom map needs two cooks (PC and PCServer) from the same saved source map; the build does both.
- Shipped `.umap` files are cooked: textures, meshes and lightmaps are packed inside.
- Maps are layered. A persistent map streams sublevels for layout, doors, audio and each game mode. A mode layer can be tiny: `TD05PvPD_S_teamdm.umap` is essentially 12 `TDTeamPlayerStart` actors.
- Launch URLs look like `<Map>?MapVar=<variant>?Game=TakedownGame.<GameClass>`. Variants are chosen with `MapVar`.
- The menu's map lists are plain `+<Mode>_MapNames=(...)` lines in `DefaultGame.ini`.
- `PCTOC.txt` lists game files with their sizes. Whether the game enforces it is unknown.
- The Level Editor log shows many missing packages (weapons, characters, FX, some shared environment materials). That session crashed right after entering Terrain Edit mode.

## Custom map pipeline

Simple map maker > T3D text > official editor imports and builds it > cooker produces the game version (`.umap`, for every player) and the server version (`.upk`). Writing cooked files from scratch is not recommended: it means recreating cooking, lighting, collision and navigation.

The basic steps, as in the first test room, `tools\build-map.ps1 -Map TDX_TestRoom -Generator make_test_room.py -Wrapper TDX_Wrapper` (about a minute). The map maker adds more, see Map maker:

1. `tools\make_test_room.py` writes the source files. The room is T3D text (brushes, lights). The wrapper `TDX_Wrapper.umap` is a patched copy of stock `TD05PvP_KillHouse`, kept for its Kismet: it streams the mode layers, stops the loading movie and starts the match. Layer names are patched in the name table and must keep the same length. Spawn layers are stock layers with new positions.
2. `tools\build-in-editor.ps1` + `tools\ued-exec.ps1` open the editor and send commands to its status bar command box: clear the wrapper, `MAP IMPORTADD`, `MAP REBUILD`, Save As.
3. `TakedownGame.com CookPackages <map> -platform=PC` and `-platform=PCServer` (7 to 20 s each).
4. `tools\install_map.py` checks the result and copies it into `game\` and `server\`.

`tools\upk.py` inspects any package.

First co-op map: `tools\build-map.ps1 -Map TDX_CoopRoom -Generator make_coop_room.py -Wrapper TDX_WrapperCoop -Template TDX_TemplateCoop` (about 90 s). It is in the menu if it was built ("First co-op room"). `TDX_TestRoom` is not: it can only run on a dedicated server ("Could not find a starting spot" when hosted in the game).

Tango Hunt needs:

- Wrapper `TD052_KillHouse_TH`. Its Kismet starts at once when solo; on a dedicated server it waits until a player has joined, so an empty server has 0 enemies.
- Spawn layer: `TDPlayerStart` with `InsertionTag` InsertionA or InsertionB for players, `TDTeamPlayerStart` with `bDefenderSpot=True` for enemies. Provide both A and B, or players can appear among the enemies.
- A `Pylon` standing on the floor plus `BUILDPATHS` for enemy navigation, and `CoverLink` actors for cover.
- Enemy counts per difficulty come from config `[TakeDownGame.TDTangoHuntGame]` (stock total: 29). Ours are set by the menu, see there.

Round-based modes (Team Deathmatch and so on) need at least 2 players.

The game's full UnrealScript source is embedded in the editor's `Script\*.u`. An extracted copy is in `work\script-src`: read it instead of guessing. It is the developers' code, so don't publish it (not in the repository, and the setup does not make it).

Materials (`tools\materials.py`, add new ones to `LIBRARY`):

- The game keeps all compiled PC shaders in one shared file (`CookedPC\RefShaderCache-PC-D3D-SM3.upk` and so on). A new material, or a stock one missing from that file, makes the game compile shaders and crash.
- So our materials are `MaterialInstanceConstant`s of `TD-3_Mats_Common_P.MatMaster.TD-3_Props_M_MAST_SatDish`, which is in that file, matches the game and has replaceable textures. Only parameters may change, never static switches.
- They are defined in the T3D inside a `TargetPoint` actor placed before the brushes, so they belong to the map and no package ID can mismatch.
- `tools\find_materials.py` lists stock materials that match the game including everything they use (results in `work\materials.txt`). Textures must come from matching packages too.
- `tools\unpack.py` unpacks a compressed package. `work\refcache-sm3.bin` is the unpacked shader file: search it for a material's name to see whether the game has its shaders.

Lighting: static `PointLight`s, a `LightmassImportanceVolume` and the editor's `BUILDLIGHTING` (production quality, about 30 s for the co-op map). `tools\check_map.py` stops the build if objects, navigation or lighting are missing.

Lessons:

- Brush faces must wind so that the cross product points along the normal, as in stock maps. Otherwise blocks are inside out and not solid.
- Editor commands sometimes get lost. `ued-exec.ps1` confirms each one in the editor's log and retries.
- Never cut off the output of `build-in-editor.ps1` with `Select-Object -First`: that kills its cleanup and leaves an editor running with files locked.
- Don't let enemies spawn in rooms next to the players' start: they kill the players within seconds.
- Wait for the editor with `@IDLE`, not a fixed pause: big maps need much longer.
- `ACTOR SELECT ALL` is blocked by a "Many Actors" dialog on big maps. `clear_actors()` blanks the level's actor list in the file instead. Importing straight into that file crashes the editor, so it is saved once as a clean template (`TDX_TemplateCoop`) first.
- The cooker is trustworthy: a stock spawn layer cooked for PCServer came out byte-for-byte identical to the official file.
- Custom maps start with `TDX_`, so they can never replace a stock file.
- **Only use content packages whose GUID matches the game's.** 163 of the 185 editor packages known to the game match. 22 differed (now aligned, see Map maker), including `TD05_Mats_Common`, `TD-1_Mats_Common_P` and `PT_Mats_Common_P`, and the game then refuses to join ("Downloading package ... failed"). `install_map.py` enforces this.
- In our editor copy `UseTextureFileCache=FALSE`, so textures are stored inside the map. Otherwise maps point into a `Textures.tfc` that doesn't match the game's.
- Only the old test room uses movable lights. All other maps have baked lighting.
- Editor quirks: it crashes if a command arrives while another is running (hence the pauses), `QUIT_EDITOR` crashes, `-EXEC=` is ignored, `-unattended` looks for a Perforce server, `MAP EXPORT` writes nothing.
- Passing the server address on the game's command line never connects, even on stock maps. Use the console.
- The game client closes at once with `-configsubdir=` (server only). `-GAMEINI=<file>` works.
- Programs started from Claude's shell can't find Steam. Start the game from the Terminal panel or by double-click.

## Dedicated server

Not needed for playing any more. Tested earlier: it starts, loads `TD05PvP_KillHouse` and listens on UDP 7777, 27015 and 14001 (LAN beacon). The user joined from the same PC by typing `open 127.0.0.1` in the game console at the main menu (`ConsoleKey=Tilde`, `TypeKey=Tab`). It writes its configs and logs inside `server\`. `Launch.log` is written in blocks, so it can lag behind. A Steam info query on 27015 got no reply with `bIsLanMatch=1`; the cause is unknown.

The rest of this section comes from the official post and `server\README.pdf`, and is not all tested.

Source: https://steamcommunity.com/app/236510/discussions/0/648812916818445422

- Run `Binaries\Win32\TakedownGameServer-Win32-Shipping.exe`, or start from `ExampleServer.bat`. The post says only `-seekfreeloadingserver` is required.
- Config: `TakedownGame\Config\PCServer-TakedownGame.ini` (server name, max players, map rotation).
- Ports: 7777-7778 plus Steam's. Options: `-port=`, `-QueryPort=`, `-multihome=`, `-configsubdir=`.
- Listed modes: `TDTeamDeathmatchGame`, `TDAttackAndDefendGame`, `TDLastManStanding`. Mission mode is not supported. Tango Hunt is not listed but works (tested). Bomb Disarm is unknown.

```text
TakedownGameServer-Win32-Shipping.exe TD05_Killhouse_AttDef?MapVar=Var1?game=takedowngame.TDAttackAndDefendGame?listen=1?bIsLanMatch=0?NumPublicConnections=12? -seekfreeloadingserver
```

## Open questions

- Can a second PC join over Radmin VPN? As of 2026-12-25 Windows Firewall has no rule for our server program; hosting now needs one for our game copy (`PLAY-OVER-INTERNET.md` tells how to add it).
- Do breaching charges work on the door kinds other than plywood?

## Cautions

- Server and clients need map packages with matching GUIDs. After changing a map, cook both versions again and redistribute them.
- In batch files, call programs with an explicit path (`.\name.exe`): this app's shell doesn't search the current folder.
- VAC is enabled in the user's config. Don't use modified DLLs or scripts on VAC-secured servers.
