# Automated check: starts our server on a map, joins it with our game copy in a window,
# KNOWN LIMIT (2026-12-24): the console command typed by this script does not reach the game, so it cannot join yet.
# Join by hand with play-test-room.bat instead. Must run from a normal terminal: the game cannot find Steam otherwise.
# takes a picture of the game window only, closes both and restores the player's game settings.
param([string]$Map = 'TDX_TestRoom', [string]$Mode = 'TDTeamDeathmatchGame', [int]$PlaySec = 15)
$root = Split-Path $PSScriptRoot
$doc = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame"
if (Get-Process 'TakedownGame-Win64-Shipping', 'TakedownGameServer-Win32-Shipping' -ErrorAction SilentlyContinue) { 'The game or a server is already running. Close it first.'; exit 2 }
$backup = "$root\work\config-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
Copy-Item "$doc\Config" $backup -Recurse
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class Shot{ public struct R{public int L,T,Rt,B;}
[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint f);
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
[DllImport("user32.dll")]static extern uint MapVirtualKey(uint c,uint t);
public static void Key(IntPtr h,int vk){uint s=MapVirtualKey((uint)vk,0);PostMessage(h,0x100,(IntPtr)vk,(IntPtr)(1|(s<<16)));System.Threading.Thread.Sleep(80);PostMessage(h,0x101,(IntPtr)vk,(IntPtr)unchecked((int)(0xC0000001|(s<<16))));}
public static void Text(IntPtr h,string t){foreach(char c in t){PostMessage(h,0x102,(IntPtr)c,(IntPtr)1);System.Threading.Thread.Sleep(30);}}}
"@
[void][Shot]::SetProcessDPIAware()
$server = $null; $client = $null; $joined = $false
try {
    $sb = "$root\server\Binaries\Win32"
    $server = Start-Process "$sb\TakedownGameServer-Win32-Shipping.exe" -WorkingDirectory $sb -PassThru -WindowStyle Minimized -ArgumentList "${Map}?game=takedowngame.${Mode}?listen=1?bIsLanMatch=1?NumPublicConnections=12? -seekfreeloadingserver -port=7777 -QueryPort=27015 -forcelogflush"
    for ($i = 0; $i -lt 20; $i++) { Start-Sleep 1; $server.Refresh(); if ($server.MainWindowTitle -match 'players\)') { break } }
    "server: $($server.MainWindowTitle)"
    $gb = "$root\game\Binaries\Win64"
    $client = Start-Process "$gb\TakedownGame-Win64-Shipping.exe" -WorkingDirectory $gb -PassThru -ArgumentList '-windowed -ResX=1280 -ResY=720 -forcelogflush'
    # Joining from the command line never completes, even on stock maps. Use the console at the main menu, like a player.
    $log = "$doc\Logs\Launch.log"
    for ($i = 0; $i -lt 30; $i++) { Start-Sleep 1; if ((Select-String -Path $log -Pattern 'Initializing Engine Completed' -Quiet) -and $i -gt 10) { break } }
    Start-Sleep 4; $client.Refresh(); $h = $client.MainWindowHandle
    [Shot]::Key($h, 9); Start-Sleep -Milliseconds 700        # Tab opens the one-line console
    [Shot]::Text($h, 'open 127.0.0.1'); Start-Sleep -Milliseconds 400
    [Shot]::Key($h, 13)
    for ($i = 0; $i -lt 25; $i++) { Start-Sleep 1; $server.Refresh(); $client.Refresh(); if ($client.HasExited) { break }; if ($server.MainWindowTitle -match '\(1 players\)') { $joined = $true; break } }
    "joined: $joined after $i s"
    if ($joined) { Start-Sleep $PlaySec }
    $client.Refresh(); $server.Refresh()
    "server now: $($server.MainWindowTitle); game closed: $($client.HasExited)"
    if (-not $client.HasExited) {
        $r = New-Object Shot+R; [void][Shot]::GetClientRect($client.MainWindowHandle, [ref]$r)
        if ($r.Rt -gt 0) {
            $b = New-Object Drawing.Bitmap $r.Rt, $r.B; $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc()
            [void][Shot]::PrintWindow($client.MainWindowHandle, $dc, 3); $g.ReleaseHdc($dc)
            $b.Save("$root\work\join-test.png"); "picture: $root\work\join-test.png ($($r.Rt)x$($r.B))"
        }
    }
} finally {
    foreach ($p in $client, $server) { if ($p) { $p.Refresh(); if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force } } }
    Start-Sleep 2
    Copy-Item "$backup\*" "$doc\Config" -Force
}
'--- game log'
Get-Content "$doc\Logs\Launch.log" | Where-Object { $_ -match "LoadMap|$Map|mismatch|Critical|Game class|up for play|Pending connect|ScriptWarning" } | Select-Object -Last 15 | ForEach-Object { $_.Substring(0, [Math]::Min(230, $_.Length)) }
'--- server log'
Get-Content "$root\server\TakedownGame\Logs\Launch.log" | Where-Object { $_ -match 'NetComeGo|Critical|rror|StartMatch|Spawn' } | Select-Object -Last 10 | ForEach-Object { $_.Substring(0, [Math]::Min(230, $_.Length)) }
if ($joined) { exit 0 } else { exit 1 }
