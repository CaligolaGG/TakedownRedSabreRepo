# Takedown: Red Sabre - playing together over the internet

We use **Radmin VPN**, a free Windows program that makes PCs in different places act as if they were on the same home network. No router changes are needed.

- **Host:** the person whose game the others join.
- **Friend:** the person joining.

> Status (2026-12-26): two players work, tested with two copies of the game on the host's PC: hosting and joining through the menu, changing the map together, the same doors, enemies and objectives for both. Joining from another PC over Radmin VPN has not been tested yet.

---

## Part 1 - Friend

### Once, before the first game

1. Install **Takedown: Red Sabre** from Steam. You don't need the Dedicated Server or the Level Editor.
2. If you ever modded the game or installed a community patch, restore the original files. In Steam, right-click the game > **Properties** > **Installed Files** > **Verify integrity of game files**. Different game files can stop you from joining.
3. Install Radmin VPN from the official site: <https://www.radmin-vpn.com>
4. Open it, choose to **join a network**, and enter the network name and password the host sent you.

### Once, and again after every change to a map

The host sends you the file `TDX_Maps.zip` with all their maps. You need it **before** you join: the game doesn't download maps.

1. Close the game.
2. In Steam, right-click the game > **Manage** > **Browse local files**. The game folder opens.
3. Extract the zip **straight into that folder**, so that its `TakedownGame` folder merges with the one already there. No file of the game is replaced.
4. Check that `play.bat` is now next to the folders `Binaries` and `TakedownGame`.

To remove everything again, see `TDX_Maps-README.txt` in the same folder.

### Every time you play

1. Open Radmin VPN and check that it's switched on and the host shows as online.
2. Ask the host for their **address**. It starts with `26.`
3. Start Steam, then double-click `play.bat` in the game folder.
4. A menu opens. Choose **Join a friend**, type the address (or paste it with `Ctrl+V`) and press `Enter`. Next time the address is already there.

When a match ends, the map starts again by itself after 25 seconds: just stay in the game.

`F2` opens the menu again: everybody can choose another map, the mode and the number of enemies there, for the whole group. You stay connected.

---

## Part 2 - Host

### Once, before the first game

1. Install Radmin VPN from <https://www.radmin-vpn.com>
2. **Create a network** with a name and a strong password. Send both to your friend privately, and only to people you trust: everyone in the network can try to reach your PC.
3. Allow the game through Windows Firewall. When you host for the first time, Windows may ask: allow it for **private and public** networks. If it doesn't ask, or friends can't join, open PowerShell **as administrator** and run the command below. Replace `C:\TakedownMaps` with your own project folder. It only allows Radmin addresses (`26.x.x.x`), and only to the game's own port.

```powershell
New-NetFirewallRule -DisplayName "Takedown host (Radmin VPN)" -Direction Inbound -Action Allow -Protocol UDP -LocalPort 7777 -RemoteAddress 26.0.0.0/8 -Program "C:\TakedownMaps\game\Binaries\Win64\TakedownGame-Win64-Shipping.exe"
```

To remove the rule later, also as administrator:

```powershell
Remove-NetFirewallRule -DisplayName "Takedown host (Radmin VPN)"
```

### Every time you play

1. Open Radmin VPN and check that it's switched on and your friend shows as online.
2. Double-click `play.bat` in the project folder. In the menu set **Friends can join** to `Yes`, choose the map and press **Play**.
3. Send your friends the **address** the menu shows, the one that starts with `26.` The other one only works in your home network.
4. If they don't have your newest maps yet, send them `share\TDX_Maps.zip`, for example through Google Drive or WeTransfer. `play.bat` keeps it up to date. It holds all your maps, about 40 MB for each.

Good to know:

- To make or change maps, see `MAP-MAKER.md`.
- Up to 6 players. The map needs a player spawn for each: the map maker warns below 4.
- The enemies are there at once. Wait for each other at the start.
- **When you leave, the match ends for everybody.** Friends can come and go.
- **After every "Build for game" your friends need the new file.** Even the same map built twice counts as two versions.
- **Change the map without leaving:** press `F2`. A friend who lacks a map can't follow when you switch to it.
- The game's own maps are in the menu too, also Team Deathmatch and the other modes against each other. Friends need no maps for them, but `play.bat` from the zip makes joining easy.
- The map file contains pictures and models from the game. Send it to friends who own the game, but don't publish it.

---

## If it doesn't work

| Problem | Try this |
|---|---|
| "No answer from ..." | Is the host **in a match**, with **Friends can join** on `Yes`? Is it the host's `26.` address, and are both of you online in Radmin? Does the friend have the newest `TDX_Maps.zip`? |
| Still no answer | Host: check the firewall rule, and that no "block" rule exists for `TakedownGame`. |
| Friend can't get in after a map was changed | They have an older version. Send the current file from the `share` folder. |
| Friend is sent back to the menu | Verify the game files in Steam (Part 1, step 2). |
| The menu doesn't open with `F2` | The game was started from Steam. Start it with `play.bat`. |

If it still fails, keep these logs, because they usually show the reason:

- **Host and friend:** `Documents\My Games\UnrealEngine3\TakedownGame\Logs\Launch.log`

The logs contain your PC name, Windows user name, Steam ID and IP addresses, so don't post them publicly.
