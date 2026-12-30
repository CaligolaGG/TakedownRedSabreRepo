# Builds a map from the map maker for the game and the server. Called by mapmaker\server.py.
param([Parameter(Mandatory)][ValidatePattern('^[A-Za-z][A-Za-z0-9_]{0,13}$')][string]$Name)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $map = "TDX_$Name"
try {
    if (Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root\*" }) { throw 'The game is running. Close it, then build again.' }
    python "$PSScriptRoot\menu.py"; if ($LASTEXITCODE) { throw 'Preparing the in-game menu failed' }
    & "$PSScriptRoot\build-map.ps1" -Map $map -Generator make_maker_map.py -Wrapper TDX_MakerBase -GeneratorArgs $Name
    New-Item -ItemType Directory -Force "$root\mapmaker\built" | Out-Null
    $c = (Get-Content "$root\work\$map.json" -Raw -Encoding utf8 | ConvertFrom-Json).counts
    "$($c.light) $($c.medium) $($c.heavy)" | Set-Content "$root\mapmaker\built\$Name.txt" -Encoding ascii
    $g = (Get-Content "$root\work\$map.json" -Raw -Encoding utf8 | ConvertFrom-Json).game; if (-not $g) { $g = 'TDTangoHuntGame' }
    $g | Set-Content "$root\mapmaker\built\$Name.game" -Encoding ascii      # the game mode and its options
    $e = (Get-Content "$root\work\$map.json" -Raw -Encoding utf8 | ConvertFrom-Json).entrances; if (-not $e) { $e = 1 }
    Set-Content "$root\mapmaker\built\$Name.menu" $e -Encoding ascii      # this map contains the in-game map menu; the number: how many entrances the players can choose from
    "READY: $Name"
} catch { "FAILED: $_"; exit 1 }
