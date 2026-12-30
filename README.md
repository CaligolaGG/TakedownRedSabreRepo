# Takedown: Red Sabre - map maker

Make your own co-op maps for **Takedown: Red Sabre** (2013) in the browser, walk through them, and play them in the real game, alone or with friends.

- Rooms, walls, stairs, 13 kinds of doors, over 1,100 objects from the game's own maps, 16 of our own (bed, bathroom, stove, car...), and skies
- The game's own maps, except Hold, open in the editor too: make your own version of Biolab, HQ, Radar Base, Cargo Ship, Facility or the Killhouse
- Enemies with patrol routes, areas they don't leave, and the weapons you choose
- Objectives: bombs, servers, hard drives, hostages, extraction and more, picked at random among the places you choose if you like
- Glass, screens and other objects that can be shot to pieces
- One menu inside the game (`F2`) for everything: map, mode, entrance, number of enemies, time limit, how far enemies see and hear, immortality for trying things out, alone or with friends. It also starts the game's own maps.
- One button builds the finished map

## What you need

- Windows 10 or 11, and about 15 GB of free space
- [Python 3.10 or newer](https://www.python.org/downloads/). Tick **Add python.exe to PATH** while installing.
- From Steam, all three installed:
  - **Takedown: Red Sabre**. Start it once up to the main menu.
  - **Takedown: Red Sabre Dedicated Server**
  - **Takedown: Red Sabre Level Editor (beta)**

You find the last two in your Steam library, under Tools. Or press `Win`+`R` and enter `steam://install/261020` (server) and `steam://install/277000` (editor).

## Setup, once

1. Download the project into a folder **without spaces in its path**, for example `C:\TakedownMaps`:

   ```powershell
   git clone https://github.com/CaligolaGG/TakedownRedSabreRepo.git C:\TakedownMaps
   ```

   Without git: green **Code** button > **Download ZIP**, then extract it.
2. Double-click `map-maker.bat`. The first start prepares everything, which takes some minutes, and says what is missing, if anything.

It copies the game, server and editor out of Steam and prepares the copies. Steam's own folders are never changed. At the end the level editor opens and closes by itself. If something stops it, start the same file again: it goes on where it was.

## Make and play a map

1. Start `map-maker.bat`. The editor opens in your browser.
2. **Open** > `Demo` is a finished example, `Office_AI`, `Depot_AI`, `Hotel_AI_Adv` and `Hotel_V1` (the same hotel, roomier) are bigger ones with two floors. Or draw your own.
3. **Test map** walks through it in the browser.
4. **Build for game** makes the real map, in about 3 minutes. The first build takes longer.
5. **Play in the game**, or start `play.bat`.

| Guide | About |
|---|---|
| [MAP-MAKER.md](MAP-MAKER.md) | Everything the map maker can do |
| [PLAY-OVER-INTERNET.md](PLAY-OVER-INTERNET.md) | Playing with friends |
| [CLAUDE.md](CLAUDE.md) | Technical notes: how it works, what was tried, how to test. Read it before changing the code. |

## The .bat files

There are only two:

| File | What it does |
|---|---|
| `map-maker.bat` | Opens the map maker, to make or change maps |
| `play.bat` | Starts the game, for everything: alone, with friends, your maps, the game's own maps |

Everything else is chosen in the game. The menu opens by itself at the main menu, and with `F2` at any time:

| In the menu | |
|---|---|
| **Map**, **Mode**, **Enemies**, **Time limit** | What you play |
| **Entrance** | Where you start, `A` or `B`, on maps with two entrances |
| **Enemies notice** | How far enemies see, hear shots and hear footsteps, and how near comrades must be to be called, in units, with a reset to what the map says (set in the map maker, otherwise no limit) |
| **Immortality** | Shots, grenades and falls do nothing to the players, for trying things out. Off again when the game is started anew |
| **Friends can join** | `No`: alone. `Yes`: friends can join you, no server needed. The menu shows your address. |
| **Play** | Starts it. In a match also **Play it after this round**. |
| **Join a friend** | Type your friend's address |
| **The game's own menu** | Weapons and settings |

Your friends don't need this project. They need the game from Steam and the file `share\TDX_Maps.zip`, which holds your maps and the same `play.bat`. See [PLAY-OVER-INTERNET.md](PLAY-OVER-INTERNET.md).

## What is where

| Folder | Content |
|---|---|
| `mapmaker\` | The editor (`web\`), its small local server, and the maps (`maps\`) |
| `tools\` | Everything that turns a drawing into a game map, plus setup and test scripts |
| `work\ai\` | Tools for studying the game and testing in it |
| `game\`, `server\`, `editor\` | Copies of the Steam programs, made at the first start, not in this repository |

After `git pull`, reload the editor's page. Your own maps are not part of the repository; to share one, use `git add -f mapmaker\maps\<name>.json`.

## Please don't publish game files

This is a fan project, not connected to the makers of the game. The repository contains no files of the game, only names and settings of things in it. Models and pictures are taken from your own Steam copy on your PC. Built maps contain them too: share those only with friends who own the game.

The editor uses [three.js](https://threejs.org) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh); their licenses are in `mapmaker\web\vendor`.
