# Automated check: runs play-coop-solo.bat, without a server, takes pictures of the game window only,
# then closes it and restores the player's game settings. Run it from a normal terminal, or the game cannot find Steam.
# With -Map <name> it runs a map from the map maker through play-map.ps1 instead.
param([string]$Shots = '25+32', [string]$Map, [int]$UseAtSec = 0)   # UseAtSec: walk forward a little and press Space (use) then, but only if the game has the focus
$root = Split-Path $PSScriptRoot; [int[]]$ShotsAtSec = $Shots -split '\+'   # e.g. 24+29; a comma list is misread with -File
$doc = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame"
if (Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue) { 'The game is already running. Close it first.'; exit 2 }
$backup = "$root\work\config-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"
Copy-Item "$doc\Config" $backup -Recurse
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class Shot{ public struct R{public int L,T,Rt,B;}
[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint f);
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")]public static extern void keybd_event(byte k,byte scan,uint flags,UIntPtr x);}
"@
[void][Shot]::SetProcessDPIAware()
$gb = "$root\game\Binaries\Win64"; $c = $null
try {
    # Start it exactly as the player would, through the launcher.
    if ($Map) { & "$PSScriptRoot\play-map.ps1" -Name $Map -Window } else { & cmd.exe /c "$root\play-coop-solo.bat" -windowed -ResX=1280 -ResY=720 -forcelogflush }
    for ($i = 0; $i -lt 20 -and -not $c; $i++) { Start-Sleep -Milliseconds 300; $c = Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue | Select-Object -First 1 }
    if (-not $c) { throw 'the game did not start' }
    $t = Get-Date; $n = 0
    foreach ($s in $ShotsAtSec) {
        if ($UseAtSec -and $s -gt $UseAtSec) {
            while (((Get-Date) - $t).TotalSeconds -lt $UseAtSec) { Start-Sleep -Milliseconds 200 }
            $c.Refresh(); [void][Shot]::SetForegroundWindow($c.MainWindowHandle); Start-Sleep -Milliseconds 400
            if ([Shot]::GetForegroundWindow() -eq $c.MainWindowHandle) { [Shot]::keybd_event(87, 17, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 700; [Shot]::keybd_event(87, 17, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 700   # W, then Space
                [Shot]::keybd_event(32, 57, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 250; [Shot]::keybd_event(32, 57, 2, [UIntPtr]::Zero); 'pressed use' } else { 'game not in front, no key pressed' }
            $UseAtSec = 0
        }
        while (((Get-Date) - $t).TotalSeconds -lt $s -and -not $c.HasExited) { Start-Sleep -Milliseconds 300 }
        $c.Refresh(); if ($c.HasExited) { "game closed by itself"; break }
        $n++; $r = New-Object Shot+R; [void][Shot]::GetClientRect($c.MainWindowHandle, [ref]$r)
        if ($r.Rt -gt 0) {
            $b = New-Object Drawing.Bitmap $r.Rt, $r.B; $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc()
            [void][Shot]::PrintWindow($c.MainWindowHandle, $dc, 3); $g.ReleaseHdc($dc)
            $f = if ($Map) { "$root\work\$Map-$n.png" } else { "$root\work\solo-$n.png" }; $b.Save($f); "picture: $f"
        } else { "no picture ${n}: window hidden" }
    }
} finally {
    if ($c) { $c.Refresh(); if (-not $c.HasExited) { Stop-Process -Id $c.Id -Force } }
    Start-Sleep 2; Copy-Item "$backup\*" "$doc\Config" -Force; Remove-Item $backup -Recurse
}
Copy-Item "$doc\Logs\Launch.log" "$root\work\solo-test.log"
"done, log: $root\work\solo-test.log"
