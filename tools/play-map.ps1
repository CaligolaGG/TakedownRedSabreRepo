# Plays a map from the map maker alone, in our own copy of the game. Steam must be running.
param([string]$Name, [switch]$Window)
$root = Split-Path $PSScriptRoot; $built = "$root\mapmaker\built"
$maps = @(Get-ChildItem $built -Filter *.txt -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | ForEach-Object BaseName)
if (-not $maps) { 'No map has been built yet. Use "Build for game" in the map maker first.'; exit 1 }
if (-not $Name) {
    if ($maps.Count -eq 1) { $Name = $maps[0] } else {
        for ($i = 0; $i -lt $maps.Count; $i++) { "  $($i + 1)  $($maps[$i])" }
        $n = Read-Host 'Which map? Type its number'; $Name = if ($n -match '^\d+$' -and [int]$n -ge 1 -and [int]$n -le $maps.Count) { $maps[[int]$n - 1] }
    }
}
if ($maps -notcontains $Name) { 'No such map.'; exit 1 }
$l, $m, $h = (Get-Content "$built\$Name.txt") -split ' ' | ForEach-Object { [int]$_ }
& "$PSScriptRoot\solo-settings.ps1" -Light $l, $l, $l -Medium $m, $m, $m -Heavy $h, $h, $h
$game = if (Test-Path "$built\$Name.game") { (Get-Content "$built\$Name.game" -TotalCount 1).Trim() } else { 'TDTangoHuntGame' }
"Starting $Name with $($l + $m + $h) enemies..."
$a = "TDX_$Name`?Game=TakedownGame.$game`?Difficulty=0", '-GAMEINI=..\..\TakedownGame\Config\TDX-SoloGame.ini'
if ($Window) { $a += '-windowed', '-ResX=1280', '-ResY=720', '-forcelogflush' }
Start-Process "$root\game\Binaries\Win64\TakedownGame-Win64-Shipping.exe" -WorkingDirectory "$root\game\Binaries\Win64" -ArgumentList $a
