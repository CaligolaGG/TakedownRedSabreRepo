# Writes the gameplay settings for solo co-op: a copy of the player's current ones, with fewer enemies.
# The player's own file is only read. The game keeps its own copy of TDX-SoloGame.ini in the player's settings folder and never
# refreshes it, so that copy must be written too, or every map gets the enemy counts of the very first one.
param([int[]]$Light = @(5, 6, 7), [int[]]$Medium = @(2, 4, 5), [int[]]$Heavy = @(1, 2, 3))   # one number per difficulty: 0, 1, 2
$ErrorActionPreference = 'Stop'
$enc = [Text.Encoding]::GetEncoding(1252)
$source = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame\Config\TakedownGame.ini"
$target = "$(Split-Path $PSScriptRoot)\game\TakedownGame\Config\TDX-SoloGame.ini"
$in = $false; $out = New-Object Collections.Generic.List[string]
foreach ($line in [IO.File]::ReadAllLines($source, $enc)) {
    if ($line -match '^\[') { $in = $line -eq '[TakeDownGame.TDTangoHuntGame]' }
    if ($in -and $line -match '^(Medium|Heavy)?EnemyCounts=') { continue }
    $out.Add($line)
    if ($in -and $line -match '^\[') {
        $Light | ForEach-Object { $out.Add("EnemyCounts=$_") }
        $Medium | ForEach-Object { $out.Add("MediumEnemyCounts=$_") }
        $Heavy | ForEach-Object { $out.Add("HeavyEnemyCounts=$_") }
    }
}
if (-not ($out -match '^HeavyEnemyCounts=')) { throw 'Tango Hunt section not found in the player settings' }
foreach ($f in $target, "$(Split-Path $source)\TDX-SoloGame.ini") { [IO.File]::WriteAllLines($f, $out, $enc) }
