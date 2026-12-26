# Starts the game with our menu (F2). Everything else is chosen in the game: map, mode, enemies, alone or with friends. Started by play.bat and the map maker.
# -Map <name>  goes straight into a built map      -Window  in a window, for tests
param([string]$Map, [switch]$Window)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $bin = "$root\game\Binaries\Win64"
try {
    if (Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue) { throw 'The game is already running.' }
    # The game needs Steam for your name, weapons and settings: start it and wait until you are logged in.
    $key = 'HKCU:\Software\Valve\Steam'; $user = { (Get-ItemProperty "$key\ActiveProcess" -ErrorAction SilentlyContinue).ActiveUser }
    if (-not (Get-Process steam -ErrorAction SilentlyContinue) -or -not (& $user)) {
        $exe = (Get-ItemProperty $key -ErrorAction SilentlyContinue).SteamExe
        if (-not $exe -or -not (Test-Path $exe)) { throw 'Steam was not found. Start Steam first.' }
        'Starting Steam...'; if (-not (Get-Process steam -ErrorAction SilentlyContinue)) { Start-Process $exe '-silent' }
        for ($i = 0; $i -lt 90 -and -not ((Get-Process steam -ErrorAction SilentlyContinue) -and (& $user)); $i++) { Start-Sleep 1 }
        if (-not (& $user)) { throw 'Log in to Steam, then start this file again.' }
        Start-Sleep 3
    }
    if (-not (Test-Path "$root\game\TakedownGame\CookedPC\TDXMenu.u")) { 'Preparing the menu, only this once...'; & python "$PSScriptRoot\menu.py"; if ($LASTEXITCODE) { throw 'Preparing the menu failed.' } }
    if ($Map -and -not (Test-Path "$root\mapmaker\built\$Map.menu")) { throw "The map $Map has not been built yet." }
    & "$PSScriptRoot\menu-list.ps1" -Start $Map
    $a = @('TakedownEntry?Mutator=TDXMenu.TDXMutator')      # also with -Map: started directly, the map would bring its own, maybe older menu
    if ($Window) { $a += '-windowed', '-ResX=1280', '-ResY=720', '-forcelogflush' }
    Start-Process "$bin\TakedownGame-Win64-Shipping.exe" -WorkingDirectory $bin -ArgumentList $a
    'The game is starting. F2 opens the menu at any time.'
    if (Test-Path "$root\mapmaker\built\*.menu") { 'Checking the file with your maps for friends (this window closes by itself)...'; [void](& "$PSScriptRoot\pack-map.ps1") }
} catch { "`n$_`n"; exit 1 }
