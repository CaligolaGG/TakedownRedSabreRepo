# Takedown: Red Sabre - custom map project

Goal: make custom maps for Takedown: Red Sabre (Unreal Engine 3, 2013) with our own simple map maker, because the official level editor is too complicated for the user. **The user's main use is co-op Tango Hunt, usually alone**, sometimes with friends on our own dedicated server.

Status (2026-12-26): the whole chain works. A map drawn in the browser editor becomes a lit, playable map for solo and for the server, with working doors (hinged and sliding), stairs, a sky, enemy patrols, chosen enemy weapons and mission objectives. Tested solo and with two game copies on one PC. Not tested yet: a second PC, Radmin VPN, more than two players, breaching doors.

Documents, keep them in step with changes:

- `MAP-MAKER.md`: how to use the map maker, for the user. Update it when the editor changes.
- `PLAY-OVER-INTERNET.md`: playing with friends, for the user and friends.
- `README.md`: for people who download the project from GitHub: what is needed, setup, where things are.
- `CLAUDE.md`: this file, the technical notes.

What to start:

| File | For |
|---|---|
| `setup.bat` | once after downloading: makes everything that is not in the repository |
| `map-maker.bat` | the map maker |
| `play-map.bat [name]` | playing a built map alone |
| `play-with-friends.bat [name]` | server for a built map, plus the file for friends |
| `play-game.bat` | our game copy, to join a server |
| `start-lan-server.bat` | server with a stock map (Team Deathmatch) |
| `play-coop-solo.bat`, `start-coop-server.bat`, `build-coop-room.ps1` | first co-op map `TDX_CoopRoom` (made by script, 8 enemies) |
| `play-test-room.bat`, `start-test-room-server.bat`, `build-test-room.ps1` | first test room `TDX_TestRoom` |

## Map maker (`map-maker.bat`)

Our own 3D editor, made for co-op Tango Hunt. It runs in the browser from a small local server (`mapmaker\server.py`, port 8377, this PC only).

- `mapmaker\web\geometry.js`: the rules that turn items (rooms, walls, doors, stairs...) into plain boxes, plus the tables of doors and weapons, the routes, the build checks and limits (25 hinged doors, 3000 pieces, 8000 units from the centre). The editor, the walk-around test and the export all use it, so keep it that way. `compile()` returns everything the build needs.
- `mapmaker\web\app.js` editor, `scene.js` 3D objects, `play.js` walk-around test, `selftest.js` movement checks (`(await import('./selftest.js')).run()` in the browser console).
- Selecting several things (`app.js`): `selected` is the main one, `extra` the others, `picks()` both, `together()` also what the chosen rooms hold (`contents()`: middle inside the room, plus doors and openings in its walls; switched by "Take along"). Moving, turning, copying and deleting always act on `together()` as one rigid piece. Copies skip player spawns that merely stand in a copied room, and doors that would land on an existing one. The clipboard is in the browser's storage, so it works between maps.
- For automated checks `window.tdx` offers `picks`, `together`, `choose`, `screen(x, y, z)` (map to screen position) and more. The test pane may not draw frames, so never rely on a redraw.
- `mapmaker\maps\*.json` saved maps (`.bak` is the previous save). `mapmaker\built\*.txt` enemy counts of built maps.
- `mapmaker\web\assets`: 601 models from Biolab, HQ and Killhouse plus surface pictures, written by `tools\export_assets.py` (15 s). Extracted game content: don't publish it.
- **Build for game** saves `work\TDX_<name>.json`, then runs `tools\build-maker-map.ps1` > `build-map.ps1`: `make_maker_map.py` (source files) > editor (import, paths, light) > `navmesh.py --no-drops` > `check_map.py` > `patrols.py` (routes, weapons, sliding doors, objectives) > cooking for server and game > `check_doors.py` > `install_map.py`. Play with `play-map.bat [name]`.
- Units are Unreal's. The browser swaps Y and Z. Object positions are the middle of the underside, not the model's own origin.

Facts behind it:

- A stock model is usable when all its materials have shaders in the game's shader file, checked by the master material's ID (`tools\assets.py`). 601 are offered (2026-12-25).
- 20 stock content packages had other IDs than the game's. `tools\align_packages.py` gave them the game's IDs **in our editor copy** (`--restore` undoes it, originals in `work\original-package-ids.json`). The game then logs "duplicate NetIndex" messages: harmless, also with two players on the server.
- Doors are stock Killhouse doors (`TD05AD_S_Doors`, "finalFlip" prefabs) moved into place in the map's door layer. Their Kismet stays intact. A use area needs a collision shape (14 stock ones have none), so each borrows a complete one (see Enemy movement). `tools\check_doors.py` verifies this in every build. Confirmed in game: `Space` opens them.
- The use hint only appears when a player walks into the area. A player who spawns inside it must step out first (game quirk).
- The real game has no jump: `JumpZ` is 0 and `Space` is "use". Movement: radius 34, height 180 (crouched 144), step 30, walk 200, run 400, sprint 600, crouch 150, sideways x0.5, backwards x0.4, gravity 750.
- Enemies spawn once per `TDTeamPlayerStart`; a taken spot is refused, so never ask for more enemies than spawns.
- `tools\solo-test.ps1 -Map <name> -Shots 24+31 [-UseAtSec 25]` starts a built map, optionally walks forward and presses `Space`, and takes pictures. For more, see Testing in the real game.
- Build times: about 80 seconds without lighting, 2.5 minutes for `Demo`, 4 minutes for a room with 60 detailed objects. All objects at once (535 then) took over 10 minutes of lighting and was stopped (it loads fine unlit, without a crash).
- The example map `Demo`: 7 rooms on 2 storeys, 6 doors of different kinds (one air lock), 9 enemies, 3 patrols, 4 chosen weapons, 3 objectives (bomb, server, hard drive). It is rebuilt for every new feature.
- `"nolight":1` in `work\TDX_<name>.json` skips the lighting for quick technical tests.

### Kinds of doors (tested in the real game, 2026-12-25)

- Ten leaves: the table `DOORS` in `geometry.js` (model, `turn`, scale) is the only list; every build passes it to the exporter. A door item has `kind`; without it, it is the plywood one. To add one: any usable model hinged at its own origin, 143 to 146 wide, about 247 tall.
- All use the same stock door mechanism. `make_maker_map.py` adds the models to the door layer's import list (`add_models`: longer name and import tables at the file's end) and sets model, turn and scale per door (`set_leaf`, `place_actor`).
- The stock leaves carry light baked for another room (black patches on other models). `set_leaf` removes it, the editor bakes new light for the door layer too, and `File/Save All Writable` after the lighting saves that layer. Stock layers that are loaded along get write protection first. With `nolight` doors are black.
- Enemies open and pass them, and two players see the same state.

### Sliding doors (tested in the real game, 2026-12-25)

- Entries of `DOORS` with `slide` (`AirLock`, `SlideGlass`, `SlideSteel`): own opening size, moving parts `leaf`, fixed `frame`, distance `slide`, `sound`. They are not in the door layer and have no limit of 25. `compile()` gives `slideDoors` with final positions, and leaves them out of `doorTypes`.
- Copied from Biolab's `PT_PF_DoorSlideAirlock_Seq*` (`TD00_S_Doors`): touch event of an area > `SeqAct_Interp` Play (rate 1.3, 1 s track), "Empty" > Reverse, plus the `A_Props` sounds. The prefab of the same name in the editor's package is an older version with a use key.
- `make_maker_map.py` `sliding_door()` places `InterpActor` `SlideLeaf_n_k`, the frame, and a `Trigger` `SlideArea_n` (radius `SENSOR` 190). `patrols.py` `slide()` writes the logic. Parts move relative to their own rotation, so `move` differs per part.
- The leaves are listed in the pylon's `OnBuild_DisableCollisionForThese`, otherwise the closed doors cut the enemy walkways.
- `SeqAct_Interp` objects end with one extra empty list (4 zero bytes) after the properties. Without it the cooker crashes with "Bad export index". `python work\ai\tails.py <packages>` shows such endings per class.
- The leaf is 14 thick so it disappears in a 16 thick wall. `slideRoom()` checks the wall beside the door; the editor turns the door by itself when only the other side has room (`roomy()`).
- Test: `node work\ai\slide.mjs [light]` makes a room with all kinds and enemies walking through; `python work\ai\slides.py AITest` shows each door's movement over time.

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
- Study tools in `work\ai`: `objs.py` (which stock maps use which objective classes), `bombs.py` (all stock objectives), `graph.py <map>` (what leads to messages and results), `sounds.py`. Tests: `goals.mjs` (all kinds), `goals2.mjs [coop]` (winning, losing), steps in `steps-goals.txt`, `steps-win.txt`, `steps-lose.txt`; `recook.ps1` packs again without the editor.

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
- **Enemy counts:** the game keeps its own copy of any `-GAMEINI`, `-INPUTINI` or `-ENGINEINI` file in the player's Documents config, by file name, and never refreshes it. So `solo-settings.ps1` writes `TDX-SoloGame.ini` there too. Before that, every map got 5+2+1 enemies.
- Stock behaviour, not a fault: enemies without a route stand still until they see or hear something. They hear badly through walls, go to a noise only within 1200 units, and often walk just part of the way.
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

### Testing in the real game

Start these from the Terminal panel, one at a time (the game must not be running, and not during a build).

- `tools\ai-test.ps1 -Map <name> -Steps <file>` starts a built map, sends console commands without needing the focus (F7 runs a command file in `game\Binaries`), takes pictures (`shot`) and logs every pawn to `work\ai\<name>.log`. `tools\coop-test.ps1` does the same with a server and two players; its steps must begin with `0 1 open 127.0.0.1` and `1 2 open 127.0.0.1`.
- Useful commands: `BugItGo x y z pitch yaw roll` (also turns on ghost mode; `Walk` ends it, needed for triggers), `Invisible true`, `God`, `getall <class> <property>`, `set <class> <property> <value>`. A player's own game never knows the `Weapon` of others: read `WeaponInfo` there.
- Test rooms in `work\ai`, each written to `work\TDX_AITest.json`: `node make.mjs` (doors and stairs), then `node patrol.mjs` (adds five routes), or `node weapons.mjs` (every weapon). Build with `tools\build-maker-map.ps1 -Name AITest`, delete the `TDX_AITest*` files afterwards.
- Reading the log: `tools\ai_report.py <name>` (moves and doors), `work\ai\tracks.py` (where everyone walked), `noise.py` (who got alarmed when), `arms.py` (weapons against what was asked). 

Tried and rejected: Recast walkways (`bUseRecast`), patching `Engine.u`.

## Playing with friends (tested 2026-12-25 with two game copies on one PC)

- `play-with-friends.bat [name]` > `tools\serve-map.ps1`: writes the map's enemy counts and the map rotation into `server\TakedownGame\Config\DefaultGame.ini` (the server refreshes its own copy when that file changes), makes `share\TDX_<name>.zip` through `tools\pack-map.ps1` if it is outdated, shows the addresses, starts the server. The host plays with `play-game.bat`. Guide for people: `PLAY-OVER-INTERNET.md`.
- Friends extract the zip into their own Steam game folder. A clean game copy plus the zip joined without problems. The game never downloads maps; without the file `open` does nothing and shows no message, although the server counts the player. Every build has new IDs, so friends need the new zip.
- Works: two players in `TDX_Demo`, 9 enemies, doors, patrols and enemy weapons in step for both, after a lost match the map restarts and both players rejoin by themselves.
- A click into the server's black window freezes the server (title "Seleziona"/"Select"); `Esc` continues. Clients then wait and give up.
- Not tested: a second PC, Radmin VPN, more than two players, joining with an older version of a map.
- `tools\coop-test.ps1 -Map <name> -Steps <file> -Clients 2 [-Game <folder>]` automates this (Terminal panel; it brings a game window to the front for "forward" steps). The main menu swallows the test key, so the copies start in a stock map and join from there.

## Repository and setup

- GitHub, **public**: https://github.com/CaligolaGG/TakedownRedSabreRepo. It holds only our own work. Nothing from the game may go in: no maps, packages, extracted models, sky photographs, `script-src`, zips for friends. `.gitignore` keeps them out; check `git status` before adding anything with `-f`.
- `setup.bat` > `tools\setup.ps1` makes the rest from the user's Steam copy: copies `game\`, `server\`, `editor\`, sets the editor's settings (`Set-EditorSettings`), unpacks the shader file, then `align_packages.py`, `substitute.py`, `export_assets.py`, `draft_skies.py`, and the template `TDX_TemplateCoop` in a first editor run. Finished steps are marked in `work\setup\*.done`. **Any new change to our copies must also go into this script**, or it is missing for everyone else.
- `draft_skies.py` draws stand-ins for the sky pictures of the editor; real ones on this PC are never replaced.
- Maps in `mapmaker\maps` are ignored except `Demo.json`.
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
| Maps of the map maker | `mapmaker\maps\<name>.json`. Files for friends: `share\TDX_<name>.zip` |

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

The basic steps, as in `build-test-room.ps1` (about a minute). The map maker adds more, see Map maker:

1. `tools\make_test_room.py` writes the source files. The room is T3D text (brushes, lights). The wrapper `TDX_Wrapper.umap` is a patched copy of stock `TD05PvP_KillHouse`, kept for its Kismet: it streams the mode layers, stops the loading movie and starts the match. Layer names are patched in the name table and must keep the same length. Spawn layers are stock layers with new positions.
2. `tools\build-in-editor.ps1` + `tools\ued-exec.ps1` open the editor and send commands to its status bar command box: clear the wrapper, `MAP IMPORTADD`, `MAP REBUILD`, Save As.
3. `TakedownGame.com CookPackages <map> -platform=PC` and `-platform=PCServer` (7 to 20 s each).
4. `tools\install_map.py` checks the result and copies it into `game\` and `server\`.

Then `start-test-room-server.bat`, `play-test-room.bat`, and `open 127.0.0.1` in the console. `tools\upk.py` inspects any package.

Co-op map: `build-coop-room.ps1` does the same for `TDX_CoopRoom` with `tools\make_coop_room.py` (about 90 s; both build scripts share `tools\build-map.ps1`). Play alone with `play-coop-solo.bat` (no server or console). With friends: `start-coop-server.bat`. `tools\solo-test.ps1` starts the solo launcher and saves pictures to `work\`; run it from the Terminal panel.

Tango Hunt needs:

- Wrapper `TD052_KillHouse_TH`. Its Kismet starts at once when solo; on a dedicated server it waits until a player has joined, so an empty server has 0 enemies.
- Spawn layer: `TDPlayerStart` with `InsertionTag` InsertionA or InsertionB for players, `TDTeamPlayerStart` with `bDefenderSpot=True` for enemies. Provide both A and B, or players can appear among the enemies.
- A `Pylon` standing on the floor plus `BUILDPATHS` for enemy navigation, and `CoverLink` actors for cover.
- Enemy counts per difficulty come from config `[TakeDownGame.TDTangoHuntGame]` (stock total: 29). Ours: `tools\solo-settings.ps1` for solo, `server\TakedownGame\Config\DefaultGame.ini` for the server.

Round-based modes (Team Deathmatch and so on) need at least 2 players.

The game's full UnrealScript source is embedded in the editor's `Script\*.u`. An extracted copy is in `work\script-src`: read it instead of guessing. It is the developers' code, so don't publish it (not in the repository, and `setup.bat` does not make it).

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

Tested: `start-lan-server.bat` starts, loads `TD05PvP_KillHouse` and listens on UDP 7777, 27015 and 14001 (LAN beacon). The user joined from the same PC by typing `open 127.0.0.1` in the game console at the main menu (`ConsoleKey=Tilde`, `TypeKey=Tab`). It writes its configs and logs inside `server\`. `Launch.log` is written in blocks, so it can lag behind. A Steam info query on 27015 got no reply with `bIsLanMatch=1`; the cause is unknown.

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

- Can a second PC join over Radmin VPN? As of 2026-12-25 Windows Firewall has no rule for our server program (`PLAY-OVER-INTERNET.md` tells how to add it).
- Do breaching charges work on the door kinds other than plywood?

## Cautions

- Server and clients need map packages with matching GUIDs. After changing a map, cook both versions again and redistribute them.
- In batch files, call programs with an explicit path (`.\name.exe`): this app's shell doesn't search the current folder.
- VAC is enabled in the user's config. Don't use modified DLLs or scripts on VAC-secured servers.
