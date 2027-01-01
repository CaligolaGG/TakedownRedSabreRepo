# Takedown: Red Sabre - map maker guide

Make your own co-op maps (Tango Hunt) in the browser, walk through them, and play them in the real game, alone or with friends.

## Quick start

New here? See `README.md` first. The very first start prepares everything and takes some minutes.

1. Double-click `map-maker.bat`. The editor opens in your browser. Keep the black window open while you use it.
2. Draw rooms, add doors, and place player and enemy spawns.
3. Click **Test map** to walk through it in the browser.
4. Click **Build for game**. This takes 2 to 3 minutes, longer with many objects. An Unreal Editor window opens and closes by itself: leave it alone. The game must be closed.
5. Click **Play in the game**, or start `play.bat` later.

The map `Demo` is a finished example, with a bomb, a server and a hard drive as objectives: **Open** > `Demo`. Two bigger ones have two floors and more spawns than enemies, so every round is different: `Office_AI` (31 rooms round a courtyard) and `Depot_AI` (24 rooms, a container yard and a workshop). Their objectives are drawn anew for every match.

## Changing one of the game's own maps

**Open** lists them under your own maps: Biolab, HQ, Night HQ, Radar Base, Radar Storm, Cargo Ship, Cargo Day, Facility and four Killhouse versions.

You get a copy with a new name, for example `MyBiolab`. The map in the game is never changed. Every wall, floor, desk and lamp is an object of its own: move, turn, copy or delete it like anything else, and add rooms, doors, enemies and objectives of your own.

- **Storey** follows the real floors of the map, so the numbers beyond them go up or down in ordinary steps.
- The top view is cut open at breast height, with walls in yellow. In 3D, turn off **Upper storeys** to look into a storey.
- To make a passage, delete a wall piece. Openings, and the hole that stairs cut, only work in walls and floors you drew yourself.
- Doors can stand anywhere, not only in drawn walls.
- The map starts with 29 enemies on about 100 spawns, so every match is different. Change the numbers in the **Map** tab.
- Building takes longer: 4 to 7 minutes for the Killhouse, about 10 for HQ. **Fast lighting** in the **Map** tab is on for these maps. Without it the shadows are finer, but the build takes an hour or more.

What is different from the original:

- Hold is missing: the level editor doesn't have most of its models. In the other maps only a few small things are missing; Radar Storm lacks its domes, some windows and red lamps.
- Stains and signs painted on walls, smoke, water, background sounds and fog are not copied.
- Doors look like the original ones, but some open to the other side.
- The missions are not copied, only the spawns of Tango Hunt. Add your own objectives.
- In Radar Base and Radar Storm 3 of 78 doors are left open, because a map can have 75.

## The screen

- **Left:** what you can add, in the tabs Build, Objects, Spawns, Objectives and Map. Drag its right edge to make it wider or narrower; a double-click brings the usual width back. Click a heading in the **Map** tab to fold or unfold that part. The editor remembers both.
- **Middle:** your map, as **Top 2D** or **3D**. **Storey** is the floor you work on: type any whole number. 1 is the ground floor, 0 the one below it, then -1 and so on. **Ceilings** and **Walls** show or hide the ceilings and walls you drew. **Flags** jumps to your editor flags. **Snap** sets the grid. **Measure** shows how far apart two points or spawns are (see [Distances and sight](#distances-and-sight)).
- **Right:** position, rotation, size and other settings of what you selected.

**Save** keeps your map in `mapmaker\maps`. The version before the last save is kept as a `.bak` file. Map names have up to 14 letters, digits and `_`, and start with a letter.

## Building

| Tool | How |
|---|---|
| **Room** | Drag a rectangle. It comes with floor, walls, ceiling and light. |
| **Wall** | Drag a line. Hold `Shift` for a slanted one. |
| **Floor or platform** | Drag a rectangle. |
| **Ceiling** | Drag a rectangle. It lies on the tallest wall there, otherwise 320 above the floor; in 3D you can drag from one wall top to another. **Above floor** on the right changes the height. While **Ceilings** at the top is off you see only its outline: click the small cross in its middle to select it. Rooms already have their own. |
| **Door** | Click on a wall. Pick one of 13 looks on the right: 10 hinged, 3 sliding. |
| **Opening** | Doorway, window or hole in the floor. For a window, raise it and make it less tall. |
| **Stairs** | Click. They go one storey up and cut the hole in the floor above. You walk on them smoothly, like on a ramp. Stairs steeper than 45 degrees feel like steps. **Open underneath** leaves out everything below the steps, like a fire escape, so people can walk there. |
| **Cover block** | Click, then resize it. It turns in every direction, for ramps, slanted roofs or beams: use **Rotate** in 3D, or **Turn**, **Tilt** and **Roll** on the right. It turns around the middle of its underside, so raise it afterwards if a corner sinks into the floor. People can walk up slopes of up to 45 degrees, but only stairs count as a way to another storey for enemy routes. |
| **Light** | Extra light. Rooms already have their own. |
| **Editor flag** | Click. A note for yourself, with a name and a description on the right. It is not in the game. Pick it in **Flags** at the top and the camera goes there. |

Click a room, wall or block to change its surfaces on the right. A cover block can also be **Invisible**: nobody sees it, and nobody can pass it.

**Objects** has over 1,100 things from the game's maps, and 22 we made ourselves (groups **Hotel** and **Fast food**, and the car under **Vehicles**). Search by name, or filter by group and source map. The doors and lamps in there are only decoration: use the tools above for working ones. Stairs can be made to work, see below.

### Objects that work as a floor or as stairs

Click an object and choose under **Works as**. It also works with several objects selected.

- **Floor:** for platforms, landings and the like. Spawns, route points and other things can stand on it without warnings.
- **Stairs:** for the game's own stairs. You walk on them smoothly, enemy routes use them, and they cut the floor above (switch that off with **Cut above**). It works for 21 stair models with straight flights, also with a landing in between. For others, only **Floor** can be chosen.
- Stretch the stairs so that their last step is level with the floor above.

### Things that break

Click an object and tick **Can be destroyed** under **Destructible**. It also works with several objects selected.

- **Glass and screens** break as in the original: the glass cracks, then bursts and leaves a jagged edge. Screens show a broken picture, the laptop falls apart. This is on by itself when you place one of the 40 objects that break in the game's own maps (the HQ's atrium, conference and walkway glass, Biolab's railings and screens, the windows of the ship and the facility).
- **Everything else** can break too. The game has no effect of its own for it, so a similar one is used and the object disappears.
- **Strength** is how much it takes. Normal is the game's glass: about two to four shots of a rifle.
- Enemies and grenades break things as well. For enemies looking for a way, a broken window stays closed.
- Doors, and the walls and blocks from the Build tab, can't break. Breakable objects cast no shadow.
- **Test map** shows it in a simple way: the object darkens, then it is gone.

### Doors

- To change the look of existing doors, select one or several and pick another.
- In the game, `Space` opens the hinged ones. Enemies open them too.
- A map can have 75 hinged doors. With more than 50, its name can have up to 9 letters. Sliding doors don't count.

**Sliding doors** (air lock, HQ glass, steel) open by themselves when a player or an enemy comes close (about one and a half door widths), and close when nobody is near. There is no key for them.

- The blue mark beside the door shows where it slides into the wall. It needs a bit more than one door width of free wall there. The editor picks the side with enough room, `R` changes it.
- All three have the sound of Biolab's air lock.
- An enemy that stands close to a sliding door keeps it open. Put the enemy further away if the door should be closed.

## Players and enemies

Both are in the **Spawns** tab. The arrow shows where they look.

- **Players:** up to 6, one spawn each. Place at least 4 for a team of 4.
- **Enemies:** one per spawn. Keep them at least one room away from the players, or they shoot at once.

### Entrances

An entrance is a green rectangle where players start. A map can have two, **A** and **B**, and then every player chooses one in the game (`F2`).

1. In **Spawns**, click **Entrance** and drag a rectangle on the floor. Do it again for the second one.
2. Place the player spawns inside. Give each entrance 4, for a team of 4.

- Once there is an entrance, player spawns only go inside one. A spawn you drag out comes back to the edge. Spawns that were already elsewhere stay there and show up red in the checks: move them in or delete them.
- Moving or turning an entrance takes its spawns along. Deleting it leaves them.
- **Make it A** (or **B**) on the right swaps the two letters.
- With one entrance everybody starts there. Without any, spawns can be anywhere, and the game picks one of them. So older maps work as before, without a new build.
- If an entrance has too few spawns, the players who don't fit start at the other one.

### How many enemies, and which armor

In the **Map** tab, **Use all** puts an enemy on every spawn, with a mix of light, medium and heavy armor. Turn it off to set the numbers yourself.

The game decides by chance who starts at which spawn, so you can't choose the armor of one certain enemy. With fewer enemies than spawns, some spawns stay empty.

### Weapons

Click an enemy and choose from **Weapon**: 23 weapons, or **Random**.

- With several enemies selected, one choice arms them all.
- Choose a weapon before placing enemies, and the next ones get it too.
- **Random** leaves it to the game: mostly AKM, MP5 or AK-74, sometimes a shotgun or only a pistol.
- All enemies have grenades. Those with a bigger weapon also carry a pistol.

### Patrol routes

Without a route, an enemy stands still until it sees or hears someone.

1. Click the enemy, then **Draw a route**.
2. Click where it should walk, point by point. Press `Esc` when done.
3. For another floor, change **Storey** and go on clicking. The way over your stairs is added by itself.

- The enemy walks there and back. With two or more points you can tick **In a loop**.
- **Wait** is the pause at each stop, also at the foot and the top of stairs.
- Drag or delete single points, or use **Remove route**.
- Stairs from the Objects list are only used when they are set to work as stairs.

### Movement area

Without one, an enemy goes wherever it sees or hears someone.

1. Click the enemy, then **Draw an area**. With several enemies selected, all of them get the same one.
2. Drag a rectangle, as for a room.

- The enemy never leaves the blue rectangle, but still shoots at what is outside. You only see the rectangle while the enemy is selected.
- It has no height: the enemy can take stairs to other storeys, as long as they are inside.
- The area moves along when you move or copy the enemy. **Draw it again**, or type **Width** and **Depth**, to change it.
- Route points outside the area are left out. The check list tells you.

### What enemies notice

In the **Map** tab, under **Enemies notice**, set how far enemies see, hear shots and hear footsteps on this map, and how near comrades must be to be called. The numbers are units, a person is about 180 tall. Empty means no limit, `0` not at all.

They are part of the map, so build it again after a change. If you type a number in the game's menu (`F2`), that one counts instead, on every map, until you use **Reset to default**.

## Distances and sight

The **Map** tab has **Enemy distances**. The numbers follow every change you make:

- how far your start is from the nearest enemy, and how far an enemy is from its nearest comrade on average. Click the first number to see the two spawns.
- how many comrades an enemy has within a **short** and a **medium** distance, and how many enemies have nobody that near. Type your own distances, in units. The editor remembers them for all maps.
- which guards see a start, from where they stand or from a point on their route. Click one to go to it.

Turn on **Measure** at the top to compare two things:

- **Two points:** right-click them, on a wall, floor, object or anything else. A third right-click starts again. Holding the right button and dragging still moves the view.
- **A spawn and a point:** click the spawn, then right-click the point.
- **Two spawns,** of players or enemies: click one, then `Shift`-click the other.

The right side shows the distance, the height difference, how far apart they are along X and Y, whether one can see the other and, if not, what is in the way. The line in the map is green for a free view and red for a blocked one. **Clear points** or `Esc` removes the points. They are not saved with the map.

Walls, closed doors and solid objects block the view. Glass, plants, invisible blocks and objects you can walk through do not.

## Objectives

Like the missions of the game: bombs to disarm, servers to hack and more. They are in the **Objectives** tab. Click one, then click in the map. A map without objectives stays a normal Tango Hunt: kill all enemies.

| Objective | What to do in the game |
|---|---|
| **Bomb** | Hold `Space` next to it, 5 seconds |
| **Server** | Hold `Space` at its keyboard, 6 seconds. The screen turns red. |
| **Hard drive** | Shoot it. One hit is enough, also from an enemy. |
| **Control panel** | Hold `Space` at its keyboard, 4 seconds |
| **Satellite terminal** | Hold `Space` at its keyboard, 4 seconds |
| **Briefcase**, **Documents** | Hold `Space` for a second to take them |
| **Hostage** | Hold `Space` for 2 seconds to free them. If a hostage dies, the mission fails. |
| **Extraction zone** | At the end, everyone who is alive goes there. With several, each match uses one of them, or as many as you enter: then every one of them will do. It doesn't have to be marked in the room: the game shows an arrow when it's time. |

### A different mission every time

This works for every kind: bombs, servers, hard drives, control panels, satellite terminals, briefcases, documents, hostages and extraction zones.

Place more than you need and let each match pick some of them. Under **How many appear**, enter a number for each kind, for example 2 of 5 bombs and 1 of 3 hostages. Empty means all. Of several extraction zones, each match uses one. Enter a higher number to have more of them at the same time: the team can go to any of them, even split up.

- The pick is new every time the map starts. The number is always the same, the places change.
- Objectives that are not picked are not there at all: no model, no arrow, nothing to do. The same goes for all objectives when the map is played as Tango Hunt.
- With only one of a kind there is nothing to choose. You also find the number on the right when an objective is selected.
- **Test map** makes a pick too.

### Good to know

- Bombs, hard drives, briefcases and documents can stand on tables: point at the table when you place them.
- Server, control panel and satellite terminal have a front. `R` turns them. Keep the front free.
- On the right you can change the seconds, the person, the size of the zone, and hide the yellow arrow above an objective.

At the bottom of the tab:

- **The mission is won when** all objectives are done and all enemies are dead, or as soon as all objectives are done. With an extraction zone, going there is the last step.
- **Time limit**: when the time is up, the mission fails. Empty means 60 minutes.

In the game, `Esc` shows what there is to do in this match and what is already done, for example "Hack 2 servers (1 of 2)". The report after the round shows the same. Maps you built before 27 December 2026 still say "Disarm all bombs" there: build them again.

**Within reach:** the game only offers an objective to a player who stands close, about 85 units from a folder or briefcase. In the middle of a big table nobody gets that near. The check list warns you, so put such things near the edge and keep chairs away from there.

**Test map** plays the objectives too: hold `Space`, shoot hard drives with the left mouse button. The top left corner shows what is left. Hostages can't die there, and there is no time limit.

## Sky

Choose it in the **Map** tab, under **Sky**. You see it through windows and openings, and in rooms without a ceiling (turn off **Ceiling** on the room). The 3D view and **Test map** show it as it looks in the game.

| Sky | Used in the game by |
|---|---|
| Day, blue sky | Killhouse |
| Day, big clouds | HQ |
| Day, grey clouds | Cargo Ship, day version |
| Storm clouds | Radar Base |
| Night, moon | Biolab |
| Night, blue clouds | Radar Base, night version |
| Night, very dark | Cargo Ship; HQ, night version |
| Morning, Evening | None of the game's maps. They came with the sky of Killhouse. |

- **Sunlight** lets the sun or moon shine into the map, with shadows. The night skies give very little light, so add lamps outside.
- The editor doesn't show the sunlight itself, only the sky. After a fresh setup the skies are simple drawings there; the game shows the real ones.
- Without a sky, everything outside is black.

## Moving and copying

| Do this | Result |
|---|---|
| `Shift`+click, or drag a rectangle in the top view | Select several things |
| `Ctrl`+`A` | Select everything on this storey |
| `Ctrl`+`C`, `Ctrl`+`X`, `Ctrl`+`V` | Copy, cut, paste, also into another map |
| `Ctrl`+`D` | Duplicate |
| `Delete` | Remove |
| `R`, `Shift`+`R` | Turn by 90 degrees; by 15 degrees |
| `W` `A` `S` `D` | Move the camera; with `Shift` faster |
| `Q`, `E` | In 3D: turn the camera left, right on the spot; with `Shift` faster |
| `Space`+`W` | In 3D: camera up; with `Shift` faster |
| `Space`+`S` | In 3D: camera down; with `Shift` faster |
| Arrow keys | Move the selected thing a little; with `Shift` very little |
| `G`, `T`, `B` | Move, rotate, resize |
| `Ctrl` while resizing | Only the side you pull moves, and it stops at the **Snap** grid. The opposite side stays where it is. |
| White cube while resizing | In 3D: pull it to change all sizes at once. |
| `F` | Zoom to the selection |
| `H` | Go to the player spawn; again for the next one |
| `P` | In 3D: turn the camera around the view or around the selection |
| `Ctrl`+`Z`, `Ctrl`+`Y` | Undo, redo |
| `Ctrl`+`S` | Save |

**Pasting:** after you place a copy, it is selected, so you can move or rotate it at once. `Shift`-click to place more than one.

**Rotating several things:** select them and use **Rotate**, in 3D in every direction, or type degrees on the right: **Turn**, **Tilt** and **Roll** count from how they are now.

- **Rotate as one group** on: they turn around the middle of the group, as if they were one thing.
- Off: each one turns around itself and stays in its place.
- Only objects and cover blocks can tilt. In a tilted group, everything else (rooms, walls, doors, spawns) stays upright and only changes its place.

**Resizing several things:** select them and pull the **Resize** handles: each one grows by the same factor, around its own middle. On the right, **Width**, **Depth** and **Tall** give all of them the same size, for example the same height for all walls. **Percent** makes them bigger or smaller together. Turn on **Resize as one group** to change the distances between them too, as if they were one thing. Spawns and doors keep their size.

A room takes everything in it along when you move, copy or delete it. Turn off **Take along** on the right to handle the room alone. Copied enemies keep their weapon and route. Player spawns in a copied room stay out, because a map needs only one set.

`W` always goes the way you look in 3D, and up on the screen in the top view. The camera keeps its height, whatever its tilt. The further away it is, the faster it goes.

Mouse: the wheel zooms. The right button moves the top view and turns the 3D view. The middle button moves the 3D view.

Camera buttons, at the top right of the view:

- **Go to player spawn** brings the camera to the player spawn and selects it. In 3D you look from behind and above, in the direction the player faces. Press it again for the next spawn.
- **Turn around** (3D only) sets what the camera turns around with the right mouse button. **View** is the middle of the view, as usual. **Selection** is the middle of what you selected; with nothing selected it works like **View**. This is remembered in your browser.

## Test map

You walk with the game's own speeds, sizes and step height. `W A S D` moves, `Shift` runs, `Ctrl` sprints while running, `C` crouches, `Q` and `E` lean, `Space` opens hinged doors (sliding ones open by themselves), `Esc` pauses.

It's a rough picture for enemies: they follow their routes in straight lines, even through walls and closed doors, and never react to you.

**Start somewhere else:** in the **Spawns** tab, click **Debug spawn** and then a spot on the map, on any storey. **Test map** now starts there, looking along the arrow. There is only one: placing it again moves it. Delete it to start at the player spawn again. It is not saved in the map file and never in the game; only your browser remembers it, for each map.

## Build for game

The **Map** tab lists problems. Red ones stop the build, the others are only advice. Click one to jump to it.

The eye next to a check hides all checks of that type. They move to **Hidden checks** at the bottom of the list, where the eye brings them back. This is remembered in your browser and applies to all maps. A hidden red check still stops the build.

After the build, a `NOTE` in the log names enemies that can't walk to the players, or to a point of their route. The map still works.

**Every change needs a new build** before you see it in the game, and friends then need the new file.

## Playing

Start `play.bat`. It is the only file you need, alone and with friends. A menu opens by itself at the main menu, and with `F2` at any time, also in a match or when the round is over.

| Line | What it does |
|---|---|
| **Map** | Your maps and the game's own. `Enter` shows the whole list. |
| **Mode** | Objectives: do the tasks of the map. Tango Hunt: just kill all enemies. The game's own maps also have Bomb Disarm, Mission, and modes against each other, which need 2 players. |
| **Entrance** | `A` or `B`: where you start, on maps with two entrances, such as the game's own. Only for you: friends choose their own. It counts from the next start and is remembered. On other maps it says **picked by the game**. |
| **Enemies** | Normal: as set in the map maker. Few: half of them. Many: one on every enemy spawn. |
| **Time limit** | As the map says, or your own |
| **Enemies notice** | Four fields to type any whole number into, in units: how far enemies **see**, how far they hear **shots** and **footsteps**, and how near **comrades** must be to be called when one of them sees you. A person is about 180 units tall. An empty field (`Backspace`, `Delete`) means **as the map says**, the default: the numbers from the map maker's **Map** tab, or no limit. Without a limit it is as in the game itself: a shot reaches every enemy on the map, and enemies near each other share everything they know. `0` means not at all. **Reset to default** empties all four. It counts at once, on every map, and is remembered. With friends, the host's setting counts. |
| **Immortality** | On: shots, grenades and falls do nothing to you and your friends. For trying out a map. Not in the modes against each other. It goes off when you quit the game. |
| **Friends can join** | `Yes` lets friends join you. See `PLAY-OVER-INTERNET.md`. |
| **Play it now**, **Play it after this round** | Starts it. Friends in your game come along. |
| **Join a friend** | Type or paste your friend's address |
| **The game's own menu** | Weapons, controls, graphics |

Choose with `Up` and `Down`, change with `Left` and `Right`, `Enter` for OK, `Esc` to go back. The mouse works too: click, or right-click to go the other way. The menu remembers what you played last.

- Alone, the game pauses while the menu is open. With friends it goes on.
- With friends, everybody can choose, and everybody sees who chose what. The change comes 5 seconds later. When a round ends, you have 25 seconds to choose, then the same map starts again.
- A new map shows up in the menu after you start the game again.

Always play with `play.bat`, not from Steam: only our own copy of the game contains your maps.

In the game, step away once if you start right in front of a door: it reacts only when you walk up to it.

## If something goes wrong

| Problem | Try this |
|---|---|
| The browser shows nothing | Is the black window still open? If not, start `map-maker.bat` again. |
| "The game is running" | Close the game, then build again. |
| The build fails | Your map is safe. Read the last lines in the log, then try once more. |
| A new feature is missing in the editor | Reload the page. |
| The game doesn't start | Start Steam and log in, then try again. |
| The change isn't in the game | Click **Build for game** again. |
| An enemy stands still although it has a route | It may have been alarmed, or can't reach a point: look for a `NOTE` in the build log. |
