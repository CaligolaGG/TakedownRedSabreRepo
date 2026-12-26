# Takedown: Red Sabre - playing together over the internet

We use **Radmin VPN**, a free Windows program that makes PCs in different places act as if they were on the same home network. No router changes are needed.

- **Host:** the person running the server.
- **Friend:** the person joining.

> Status (2026-12-25): two players in one custom map work, tested with two copies of the game on the host's PC. Doors, enemy patrols and enemy weapons are the same for both. In an earlier test one of them was a clean copy with only the map file added. Joining from another PC over Radmin VPN has not been tested yet.

---

## Part 1 - Friend

### Once, before the first game

1. Install **Takedown: Red Sabre** from Steam. You don't need the Dedicated Server or the Level Editor.
2. If you ever modded the game or installed a community patch, restore the original files. In Steam, right-click the game > **Properties** > **Installed Files** > **Verify integrity of game files**. Different game files can stop you from joining.
3. Install Radmin VPN from the official site: <https://www.radmin-vpn.com>
4. Open it, choose to **join a network**, and enter the network name and password the host sent you.

### Once for every map, and again after every change to it

The host sends you a file such as `TDX_Demo.zip`. You need it **before** you join: the game doesn't download maps, and without the file simply nothing happens.

1. Close the game.
2. In Steam, right-click the game > **Manage** > **Browse local files**. The game folder opens.
3. Extract the zip **straight into that folder**, so that its `TakedownGame` folder merges with the one already there. No file of the game is replaced.
4. Check that this file now exists: `TakedownGame\CookedPC\Maps\TDX_Demo.umap`

To remove a map, delete the files starting with its name (`TDX_Demo...`) from that folder.

### Every time you play

1. Open Radmin VPN and check that it's switched on and the host shows as online.
2. Ask the host for their **Radmin address**. It starts with `26.`
3. Start the game from Steam and wait for the **main menu**.
4. Open the console, a hidden text box:
   - Italian keyboard: press `ò`, just right of `L`
   - US keyboard: press `~`, above Tab
   - If nothing appears, try `Tab`
5. Type this with the host's real address, then press Enter:

```text
open 26.x.x.x
```

The map should load and put you in the match. When a match ends, the map starts again by itself after a few seconds: just stay in the game.

---

## Part 2 - Host

### Once, before the first game

1. Install Radmin VPN from <https://www.radmin-vpn.com>
2. **Create a network** with a name and a strong password. Send both to your friend privately, and only to people you trust: everyone in the network can try to reach your PC.
3. Allow the server through Windows Firewall. Open PowerShell **as administrator** and run the command below. Replace `C:\TakedownMaps` with your own project folder. It only allows Radmin addresses (`26.x.x.x`), and only to the server's game port.

```powershell
New-NetFirewallRule -DisplayName "Takedown server (Radmin VPN)" -Direction Inbound -Action Allow -Protocol UDP -LocalPort 7777 -RemoteAddress 26.0.0.0/8 -Program "C:\TakedownMaps\server\Binaries\Win32\TakedownGameServer-Win32-Shipping.exe"
```

To remove the rule later, also as administrator:

```powershell
Remove-NetFirewallRule -DisplayName "Takedown server (Radmin VPN)"
```

### Every time you play

1. Open Radmin VPN and check that it's switched on and your friend shows as online.
2. Double-click `play-with-friends.bat` in the project folder and pick a map. It starts the server with the enemies as you set them in the map maker. Keep both windows open: closing the server window stops the server.
3. The window shows the **file for your friends** in the `share` folder, with its version. Send it if they don't have that version yet, for example through Google Drive or WeTransfer. It is about 40 MB for the `Demo` map.
4. Send your friends your own **Radmin address**. The window shows it too, as `open 26.x.x.x`. Don't send `192.168.x.x` or `127.0.0.1`, which won't work for them.
5. Start `play-game.bat`, not the game from Steam: only our own copy contains your maps. Open the console at the main menu and type:

```text
open 127.0.0.1
```

The server window's title shows the number of players, for example `(2 players)`.

Good to know:

- To make or change maps, see `MAP-MAKER.md`.
- Up to 6 players. The map needs a player spawn for each: the map maker warns below 4.
- The match starts when the first player joins, and the enemies are there at once. Wait for each other at the start.
- **After every "Build for game" your friends need the new file.** Even the same map built twice counts as two versions.
- To play a stock map instead, use `start-lan-server.bat`. Friends need no file for that.
- The map file contains pictures and models from the game. Send it to friends who own the game, but don't publish it.

---

## If it doesn't work

| Problem | Try this |
|---|---|
| The console doesn't open | Make sure you're at the main menu, then try `ò`, `~`, `\` and `Tab`. |
| Friend can't connect | Check that both of you are online in Radmin, the server window is open, and the address is the **host's** `26.` address. |
| Still can't connect | Host: check that the firewall rule was created, and that no "block" rule exists for `TakedownGameServer`. |
| Nobody can join, and the server window's title starts with "Seleziona" (or "Select") | Someone clicked inside that window, which freezes the server. Click it once and press `Esc`. |
| Host can't join either | The server isn't running. Start `play-with-friends.bat` again. |
| Friend types `open ...` and nothing happens | Look at the player count in the server window's title. **It went up:** the connection works, but the map file is missing or in the wrong folder (see "Once for every map"). **It didn't:** the connection doesn't get through, see the lines above. |
| Friend can't get in after the map was changed | They have an older version. Send the current file from the `share` folder. |
| Friend is sent back to the menu | Verify the game files in Steam (Part 1, step 2). |
| Server closes at once | It may already be running. Close the other server window first. |

If it still fails, keep these logs, because they usually show the reason:

- **Server (host):** `server\TakedownGame\Logs\Launch.log` in the project folder
- **Game (both):** `Documents\My Games\UnrealEngine3\TakedownGame\Logs\Launch.log`

The logs contain your PC name, Windows user name, Steam ID and IP addresses, so don't post them publicly.
