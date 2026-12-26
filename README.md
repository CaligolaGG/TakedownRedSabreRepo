# Takedown: Red Sabre - map maker

Make your own co-op maps for **Takedown: Red Sabre** (2013) in the browser, walk through them, and play them in the real game, alone or with friends.

- Rooms, walls, stairs, 13 kinds of doors, 601 objects from the game's own maps, and skies
- Enemies with patrol routes and the weapons you choose
- Objectives: bombs, servers, hard drives, hostages, extraction and more
- One button builds the finished map for the game and for your own server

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
2. Double-click `setup.bat`. It says what is missing, if anything.

It copies the game, server and editor out of Steam and prepares the copies. Steam's own folders are never changed. At the end the level editor opens and closes by itself. If something stops it, start `setup.bat` again: it goes on where it was.

## Make and play a map

1. Start `map-maker.bat`. The editor opens in your browser.
2. **Open** > `Demo` is a finished example. Or draw your own.
3. **Test map** walks through it in the browser.
4. **Build for game** makes the real map, in about 3 minutes. The first build takes longer.
5. **Play in the game**, or `play-map.bat`. Steam must be running.

| Guide | About |
|---|---|
| [MAP-MAKER.md](MAP-MAKER.md) | Everything the map maker can do |
| [PLAY-OVER-INTERNET.md](PLAY-OVER-INTERNET.md) | Playing with friends |
| [CLAUDE.md](CLAUDE.md) | Technical notes: how it works, what was tried, how to test. Read it before changing the code. |

## What is where

| Folder | Content |
|---|---|
| `mapmaker\` | The editor (`web\`), its small local server, and the maps (`maps\`) |
| `tools\` | Everything that turns a drawing into a game map, plus setup and test scripts |
| `work\ai\` | Tools for studying the game and testing in it |
| `game\`, `server\`, `editor\` | Copies of the Steam programs, made by `setup.bat`, not in this repository |

After `git pull`, reload the editor's page. Your own maps are not part of the repository; to share one, use `git add -f mapmaker\maps\<name>.json`.

## Please don't publish game files

This is a fan project, not connected to the makers of the game. The repository contains no files of the game, only names and settings of things in it. Models and pictures are taken from your own Steam copy on your PC. Built maps contain them too: share those only with friends who own the game.

The editor uses [three.js](https://threejs.org) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh); their licenses are in `mapmaker\web\vendor`.
