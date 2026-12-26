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

## The .bat files

To make a map and play it with friends in a private game, you need only these four, in this order:

| Order | File | What it does | When |
|---|---|---|---|
| 1 | `setup.bat` | Copies the game, server and editor from Steam and prepares them | Once, after downloading |
| 2 | `map-maker.bat` | Opens the map maker. Draw your map there and click **Build for game**. | Whenever you make or change a map |
| 3 | `play-with-friends.bat` | Starts your private server with a map you built, and makes the file your friends need (`share\TDX_<name>.zip`) | Every time you play together. Keep its windows open. |
| 4 | `play-game.bat` | Starts the game copy that contains your maps. At the main menu, open the console and type `open 127.0.0.1` to join your own server. | Every time you play together, after number 3 |

**Your friends run none of these** and don't need this project. They need the game from Steam and the zip file from number 3. For playing over the internet, both sides also need Radmin VPN, and you allow the server through the Windows Firewall once: see [PLAY-OVER-INTERNET.md](PLAY-OVER-INTERNET.md).

The others are optional:

| File | What it does |
|---|---|
| `play-map.bat` | Plays a map you built alone, without a server. Same as **Play in the game** in the map maker. |
| `start-lan-server.bat` | Server with one of the game's own maps (Killhouse, Team Deathmatch). Friends need no file for it. |

These belong to our first two experiments, made before the map maker. You can ignore them. Their maps must first be built with the script in the last column (right-click > **Run with PowerShell**).

| File | What it does | Build first with |
|---|---|---|
| `play-coop-solo.bat` | Plays the first co-op map alone | `build-coop-room.ps1` |
| `start-coop-server.bat` | Server for the first co-op map | `build-coop-room.ps1` |
| `start-test-room-server.bat` | Server for the first test room (Team Deathmatch, needs 2 players) | `build-test-room.ps1` |
| `play-test-room.bat` | The same as `play-game.bat`, to join that server | `build-test-room.ps1` |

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
