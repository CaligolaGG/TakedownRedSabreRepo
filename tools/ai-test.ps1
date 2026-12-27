# Watches how enemies move in a built map: starts the game in a window, runs console commands from a steps file and logs every enemy's position.
# usage: ai-test.ps1 -Map AITest -Steps work\ai\steps.txt      each line: <seconds to wait first> <commands, separated by |>;  "shot" takes a picture
# Run it from the Terminal panel, or the game cannot find Steam. The result is work\ai\<Map>.log; read it with tools\ai_report.py.
param([Parameter(Mandatory)][string]$Map, [Parameter(Mandatory)][string]$Steps, [int]$Load = 21, [string]$Url)      # -Url: start with this address instead, for example the main menu
$root = Split-Path $PSScriptRoot; $doc = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame"; $cfg = "$root\game\TakedownGame\Config"; $bin = "$root\game\Binaries\Win64"
if (Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue) { 'The game is already running. Close it first.'; exit 2 }
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class Win{ public struct R{public int L,T,Rt,B;}
[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint f);
[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();
[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int c);
public struct P{public int X,Y;}
public struct L{public uint size,time;} [DllImport("user32.dll")]static extern bool GetLastInputInfo(ref L l);
public static int Idle(){L l=new L();l.size=8;GetLastInputInfo(ref l);return (int)((uint)Environment.TickCount-l.time)/1000;}
[DllImport("user32.dll")]public static extern bool ClientToScreen(IntPtr h,ref P p);
[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern void keybd_event(byte k,byte scan,uint flags,UIntPtr x);
[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);
[DllImport("user32.dll")]public static extern void mouse_event(uint f,int x,int y,uint d,UIntPtr e);
[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);}
"@
[void][Win]::SetProcessDPIAware()
$enc = [Text.Encoding]::GetEncoding(1252); $macro = "$root\game\Binaries\tdx-test.txt"
# Copies of the player's settings: one with a test key (F7 runs our command file), one that shows the enemy messages in the log.
$t = [IO.File]::ReadAllText("$doc\Config\TakedownInput.ini", $enc)
$t = $t -replace '(?m)^Bindings=.*\r?\n', ''      # no other key or mouse movement may disturb the test
$t = $t -replace '(?m)^\[GameFramework\.DebugCameraInput\]', "Bindings=(Name=`"F7`",Command=`"exec tdx-test.txt`")`r`n`r`n[GameFramework.DebugCameraInput]"
[IO.File]::WriteAllText("$cfg\TDX-TestInput.ini", $t, $enc)
$t = [IO.File]::ReadAllText("$doc\Config\TakedownEngine.ini", $enc)
$t = $t -replace '(?m)^\+?Suppress=(TD|Takedown|BlockedMove|MoveToGoal|MoveToEnemy|AINoise|Context|PercentTravel|DevNavMesh|DevPath)\w*\r?\n', ''
[IO.File]::WriteAllText("$cfg\TDX-TestEngine.ini", $t, $enc)
if (-not $Url) {
    $game = if (Test-Path "$root\mapmaker\built\$Map.game") { (Get-Content "$root\mapmaker\built\$Map.game" -TotalCount 1).Trim() } else { 'TDTangoHuntGame' }
    $Url = "TDX_$Map`?Game=TakedownGame.$game`?Difficulty=0?Mutator=TDXMenu.TDXMutator"
}
& "$PSScriptRoot\menu-list.ps1"
$backup = "$root\work\config-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"; Copy-Item "$doc\Config" $backup -Recurse
$hold = $false
function Wait-Step($ms) {
    if (-not $hold) { Start-Sleep -Milliseconds $ms; return }
    $end = (Get-Date).AddMilliseconds($ms); $w = $c.MainWindowHandle
    do { if ([Win]::GetForegroundWindow() -ne $w) { [Win]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [void][Win]::SetForegroundWindow($w); [Win]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero) }; Start-Sleep -Milliseconds ([Math]::Max(1, [Math]::Min(150, ($end - (Get-Date)).TotalMilliseconds))) } while ((Get-Date) -lt $end)
}
$c = $null; $n = 0; Remove-Item "$doc\Config\TDX-Test*.ini"      # the game's own copies of our test settings, or it would keep using old ones
try {
    $c = Start-Process "$bin\TakedownGame-Win64-Shipping.exe" -WorkingDirectory $bin -PassThru -ArgumentList $Url, "-INPUTINI=$cfg\TDX-TestInput.ini", "-ENGINEINI=$cfg\TDX-TestEngine.ini", '-windowed', '-ResX=960', '-ResY=540', '-forcelogflush'
    Start-Sleep $Load
    foreach ($line in Get-Content $Steps) {
        if ($line -notmatch '^\s*([\d.]+)\s+(.+)$') { continue }
        $do = $Matches[2]; Wait-Step ([int]([double]$Matches[1] * 1000)); $c.Refresh()
        if ($c.HasExited) { 'game closed by itself'; break }
        if ($do -eq 'shot') {
            $n++; $r = New-Object Win+R; [void][Win]::GetClientRect($c.MainWindowHandle, [ref]$r); if ($r.Rt -le 0) { [void][Win]::ShowWindow($c.MainWindowHandle, 4); Start-Sleep -Milliseconds 700; [void][Win]::GetClientRect($c.MainWindowHandle, [ref]$r) }      # minimised: bring it back
            if ($r.Rt -le 0) { 'no picture'; continue }
            $b = New-Object Drawing.Bitmap $r.Rt, $r.B; $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [void][Win]::PrintWindow($c.MainWindowHandle, $dc, 3); $g.ReleaseHdc($dc); $b.Save("$root\work\ai\$Map-$n.png"); continue
        }
        if ($do -eq 'hold') { for ($i = 0; $i -lt 60 -and [Win]::Idle() -lt 8; $i++) { Start-Sleep 1 }; if ([Win]::Idle() -lt 8) { 'the PC is in use: this test has no sound' } else { $hold = $true }; continue }      # sound: the game is silent unless its window is in front. Waits until nobody uses the PC (up to a minute, else it goes on without), then keeps it there until the test ends
        if ($do -match '^(click|move|tap) (-?\d+) (-?\d+)$') {      # real mouse, needs the window in front. click: a place in the window (960 x 540); move: by so much, once the game holds the mouse; tap 0 0: click where it is
            $x = [int]$Matches[2]; $y = [int]$Matches[3]; $kind = $Matches[1]; $w = $c.MainWindowHandle
            if ([Win]::GetForegroundWindow() -ne $w) { [Win]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [void][Win]::SetForegroundWindow($w); [Win]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero); Start-Sleep -Milliseconds 500 }
            if ([Win]::GetForegroundWindow() -ne $w) { 'not in front: no mouse'; continue }
            if ($kind -eq 'click') { $q = New-Object Win+P; $q.X = $x; $q.Y = $y; [void][Win]::ClientToScreen($w, [ref]$q); [void][Win]::SetCursorPos($q.X, $q.Y) } elseif ($kind -eq 'move') { [Win]::mouse_event(1, $x, $y, 0, [UIntPtr]::Zero) }
            Start-Sleep -Milliseconds 300
            if ($kind -ne 'move') { [Win]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 80; [Win]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero) }
            continue
        }
        if ($do -match '^key (\w+)$') {                      # presses one key, for the map menu
            $v = @{ F2 = 0x71; Enter = 0x0D; Escape = 0x1B; Up = 0x26; Down = 0x28; Left = 0x25; Right = 0x27; Period = 0xBE; Back = 0x08 }[$Matches[1]]; if (-not $v) { $v = [int][char]$Matches[1] }
            [void][Win]::PostMessage($c.MainWindowHandle, 0x100, [IntPtr]$v, [IntPtr]1); Start-Sleep -Milliseconds 120; [void][Win]::PostMessage($c.MainWindowHandle, 0x101, [IntPtr]$v, [IntPtr]0xC0000001L); continue
        }
        [IO.File]::WriteAllLines($macro, [string[]]($do -split '\s*\|\s*'), [Text.Encoding]::ASCII)
        [void][Win]::PostMessage($c.MainWindowHandle, 0x100, [IntPtr]0x76, [IntPtr]0x00410001); Start-Sleep -Milliseconds 120
        [void][Win]::PostMessage($c.MainWindowHandle, 0x101, [IntPtr]0x76, [IntPtr]0xC0410001L)
    }
} finally {
    if ($c) { $c.Refresh(); if (-not $c.HasExited) { Stop-Process -Id $c.Id -Force } }
    Start-Sleep 2; Copy-Item "$backup\*" "$doc\Config" -Force; Remove-Item $backup -Recurse; Remove-Item "$doc\Config\TDX-Test*.ini"; Remove-Item $macro -ErrorAction SilentlyContinue
}
Copy-Item "$doc\Logs\Launch.log" "$root\work\ai\$Map.log"
'AI TEST DONE'
