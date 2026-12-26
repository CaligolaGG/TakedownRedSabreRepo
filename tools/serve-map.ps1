# Runs a map from the map maker on our own dedicated server. Not needed for playing: the menu in the game hosts by itself ("Friends can join").
# Kept for a server that runs without a player on this PC. Close the window to stop it.
param([string]$Name, [switch]$NoPackage)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $built = "$root\mapmaker\built"
$maps = @(Get-ChildItem $built -Filter *.txt -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | ForEach-Object BaseName) + 'CoopRoom'      # CoopRoom: our first co-op map
if (-not $Name) {
    if ($maps.Count -eq 1) { $Name = $maps[0] } else {
        for ($i = 0; $i -lt $maps.Count; $i++) { "  $($i + 1)  $($maps[$i])" }
        $n = Read-Host 'Which map? Type its number'; if ($n -match '^\d+$' -and [int]$n -ge 1 -and [int]$n -le $maps.Count) { $Name = $maps[[int]$n - 1] }
    }
}
if ($maps -notcontains $Name) { 'No such map. Use "Build for game" in the map maker first.'; exit 1 }
$Name = $maps | Where-Object { $_ -eq $Name } | Select-Object -First 1; $map = "TDX_$Name"
if (-not (Test-Path "$root\server\TakedownGame\CookedPCServer\$map.upk")) { "The server version of $Name is missing. Build the map again."; exit 1 }
if (Get-Process 'TakedownGameServer-Win32-Shipping' -ErrorAction SilentlyContinue) { 'A server is already running. Close its window first.'; exit 1 }
$l, $m, $h = if (Test-Path "$built\$Name.txt") { (Get-Content "$built\$Name.txt") -split ' ' | ForEach-Object { [int]$_ } } else { 5, 2, 1 }
$game = if (Test-Path "$built\$Name.game") { (Get-Content "$built\$Name.game" -TotalCount 1).Trim() } else { 'TDTangoHuntGame' }

# The server reads the enemy counts, and the map to play after a match ends, from its settings file.
$ini = "$root\server\TakedownGame\Config\DefaultGame.ini"; $enc = [Text.Encoding]::GetEncoding(1252); $in = $false
$menu = $false
$out = foreach ($line in [IO.File]::ReadAllLines($ini, $enc)) {
    if ($line -match '^\[') { $menu = $line -eq '[TDXMenu.TDXMenu]' }
    if ($menu) { continue }                                      # a section older versions wrote
    if ($line -match '^\[') { $in = $line -in '[TakeDownGame.TDTangoHuntGame]', '[TakedownGame.TDBombDisarmGame]' }      # maps with objectives run in the bomb mode
    if ($in -and $line -match '^[.+](MapRotation|(Medium|Heavy)?EnemyCounts)=|^; Enemies per') { continue }
    $line
    if ($in -and $line -match '^\[') {
        ".MapRotation=$map`?Game=TakedownGame.$game`?Difficulty=0"
        foreach ($p in ('', $l), ('Medium', $m), ('Heavy', $h)) { "+$($p[0])EnemyCounts=$($p[1])" }
    }
}
if (-not ($out -match '^\+HeavyEnemyCounts=')) { throw 'Tango Hunt section not found in the server settings' }
New-Item -ItemType Directory -Force "$root\server\TakedownGame\Localization\INT" | Out-Null
& "$PSScriptRoot\menu-list.ps1" -Out "$root\server\TakedownGame\Localization\INT\TDXMaps.int"      # for the map menu in the game
[IO.File]::WriteAllLines($ini, [string[]]$out, $enc)

"Map: $Name, $($l + $m + $h) enemies"
if (-not $NoPackage) {
    'Preparing the file for your friends...'
    $zip = Get-Item (& "$PSScriptRoot\pack-map.ps1")
    "`nFILE FOR FRIENDS (version $($zip.LastWriteTime.ToString('yyyy-MM-dd HH:mm')), $([Math]::Round($zip.Length / 1MB)) MB):`n  $($zip.FullName)"
}
"`nJOIN: start the game with play.bat, then Join a friend, and type"
'  you:      127.0.0.1'
foreach ($a in Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notmatch '^(127|169\.254)\.' }) {
    if ($a.IPAddress -like '26.*') { "  friends:  $($a.IPAddress)     (Radmin VPN)" } elseif ($a.InterfaceAlias -match 'Wi-?Fi|Ethernet') { "  same home network:  $($a.IPAddress)" }
}
"`nKeep this window and the server window open while you play. Close the server window to stop."
$bin = "$root\server\Binaries\Win32"
$s = Start-Process "$bin\TakedownGameServer-Win32-Shipping.exe" -WorkingDirectory $bin -PassThru -ArgumentList "$map`?game=TakedownGame.$game`?Difficulty=0?listen=1?bIsLanMatch=1?NumPublicConnections=12?", '-seekfreeloadingserver', '-port=7777', '-QueryPort=27015', '-forcelogflush'
$s.WaitForExit(); 'The server has stopped.'
