# Automated check with two players: copy 1 starts with -Url, the others in the main menu, where they join through our menu (or in -Other, a stock map, for a step "open 127.0.0.1"); runs console commands and closes everything.
# usage: coop-test.ps1 -Url "TDX_Demo?Game=TakedownGame.TDTangoHuntGame?Listen=1" -Steps <file> [-Clients 2] [-Game <other game folder for the last client>]
# step lines: <seconds to wait first> <client number> <commands, separated by |>     "shot" takes a picture, "forward <seconds>" walks. Run it from the Terminal panel.
param([Parameter(Mandatory)][string]$Url, [Parameter(Mandatory)][string]$Steps, [int]$Clients = 2, [string]$Game, [int]$Load = 24, [string]$Other = "TakedownEntry?Mutator=TDXMenu.TDXMutator")
$root = Split-Path $PSScriptRoot; $doc = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame"; if (-not $Game) { $Game = "$root\game" }
if (Get-Process 'TakedownGame-Win64-Shipping', 'TakedownGameServer-Win32-Shipping' -ErrorAction SilentlyContinue) { 'The game or a server is already running. Close it first.'; exit 2 }
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class Win{ public struct R{public int L,T,Rt,B;}
[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint f);
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")]public static extern void keybd_event(byte k,byte scan,uint flags,UIntPtr x);
[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);}
"@
[void][Win]::SetProcessDPIAware(); $enc = [Text.Encoding]::GetEncoding(1252)
$input7 = [IO.File]::ReadAllText("$doc\Config\TakedownInput.ini", $enc) -replace '(?m)^Bindings=.*\r?\n', '' -replace '(?m)^\[GameFramework\.DebugCameraInput\]', "Bindings=(Name=`"F7`",Command=`"exec tdx-test.txt`")`r`nBindings=(Name=`"F8`",Command=`"Axis aBaseY Speed=1.0`")`r`n`r`n[GameFramework.DebugCameraInput]"
$backup = "$root\work\config-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"; Copy-Item "$doc\Config" $backup -Recurse
& "$PSScriptRoot\menu-list.ps1"; $c = @(); $n = 0; $home7 = @()
try {
    Remove-Item "$doc\Config\TDX-Test*.ini" -ErrorAction SilentlyContinue
    for ($k = 1; $k -le $Clients; $k++) {
        $g = if ($k -eq $Clients) { $Game } else { "$root\game" }; $home7 += $g; $bin = "$g\Binaries\Win64"
        [IO.File]::WriteAllText("$g\TakedownGame\Config\TDX-TestInput.ini", $input7, $enc)
        $c += Start-Process "$bin\TakedownGame-Win64-Shipping.exe" -WorkingDirectory $bin -PassThru -ArgumentList $(if ($k -eq 1) { $Url } else { $Other }), '-INPUTINI=..\..\TakedownGame\Config\TDX-TestInput.ini', '-windowed', '-ResX=960', '-ResY=540', '-forcelogflush'
        Start-Sleep 5
    }
    Start-Sleep $Load
    foreach ($line in Get-Content $Steps) {
        if ($line -notmatch '^\s*([\d.]+)\s+(\d)\s+(.+)$') { continue }
        Start-Sleep -Milliseconds ([int]([double]$Matches[1] * 1000)); $k = [int]$Matches[2] - 1; $do = $Matches[3]; if ($k -ge $c.Count) { continue }; $p = $c[$k]; $p.Refresh()
        if ($p.HasExited) { "client $($k + 1) closed by itself"; continue }
        if ($do -eq 'shot') {
            $n++; $r = New-Object Win+R; [void][Win]::GetClientRect($p.MainWindowHandle, [ref]$r); if ($r.Rt -le 0) { 'no picture'; continue }
            $b = New-Object Drawing.Bitmap $r.Rt, $r.B; $gr = [Drawing.Graphics]::FromImage($b); $dc = $gr.GetHdc(); [void][Win]::PrintWindow($p.MainWindowHandle, $dc, 3); $gr.ReleaseHdc($dc); $b.Save("$root\work\ai\coop-$n.png"); "picture $n, client $($k + 1)"; continue
        }
        if ($do -match '^forward ([\d.]+)$') { $sec = [double]$Matches[1]         # walk straight ahead for some seconds
            [void][Win]::SetForegroundWindow($p.MainWindowHandle); Start-Sleep -Milliseconds 500      # walking only works with a real key press
            if ([Win]::GetForegroundWindow() -ne $p.MainWindowHandle) { [Win]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [void][Win]::SetForegroundWindow($p.MainWindowHandle); [Win]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 400 }
            if ([Win]::GetForegroundWindow() -eq $p.MainWindowHandle) { [Win]::keybd_event(0x77, 0x42, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds ([int]($sec * 1000)); [Win]::keybd_event(0x77, 0x42, 2, [UIntPtr]::Zero); 'walked' } else { 'not in front: did not walk' }
            continue
        }
        if ($do -match '^key (\w+)$') {                      # presses one key, for the map menu
            $v = @{ F2 = 0x71; Enter = 0x0D; Escape = 0x1B; Up = 0x26; Down = 0x28; Left = 0x25; Right = 0x27; Period = 0xBE; Back = 0x08 }[$Matches[1]]; if (-not $v) { $v = [int][char]$Matches[1] }
            [void][Win]::PostMessage($p.MainWindowHandle, 0x100, [IntPtr]$v, [IntPtr]1); Start-Sleep -Milliseconds 120; [void][Win]::PostMessage($p.MainWindowHandle, 0x101, [IntPtr]$v, [IntPtr]0xC0000001L); continue
        }
        [IO.File]::WriteAllLines("$($home7[$k])\Binaries\tdx-test.txt", [string[]]($do -split '\s*\|\s*'), [Text.Encoding]::ASCII)
        [void][Win]::PostMessage($p.MainWindowHandle, 0x100, [IntPtr]0x76, [IntPtr]0x00410001); Start-Sleep -Milliseconds 120
        [void][Win]::PostMessage($p.MainWindowHandle, 0x101, [IntPtr]0x76, [IntPtr]0xC0410001L)
    }
} finally {
    foreach ($p in $c) { $p.Refresh(); if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force } }
    Start-Sleep 2
    Copy-Item "$backup\*" "$doc\Config" -Force; Remove-Item $backup -Recurse
    Remove-Item "$doc\Config\TDX-Test*.ini" -ErrorAction SilentlyContinue; foreach ($g in $home7 | Select-Object -Unique) { Remove-Item "$g\Binaries\tdx-test.txt", "$g\TakedownGame\Config\TDX-TestInput.ini" -ErrorAction SilentlyContinue }
}
Copy-Item "$doc\Logs\Launch.log" "$root\work\ai\coop-client1.log"; if ($Clients -gt 1) { Copy-Item "$doc\Logs\Launch_2.log" "$root\work\ai\coop-client2.log" -ErrorAction SilentlyContinue }
'COOP TEST DONE'
