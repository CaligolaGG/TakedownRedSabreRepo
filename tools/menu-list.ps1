# Tells the menu in the game which maps there are: writes TakedownGame\Localization\INT\TDXMaps.int, a text file the game can read.
# Maps: id;modes;title;light,medium,heavy;entrances      modes: see tools\menu\TDXMenu.uc. The numbers of enemies only for maps that don't know them themselves,
# entrances only if there are two to choose from.
# -PassThru  returns the lines of the maps from the map maker instead of writing the file. -Out <file>  writes the file for friends, without our address.
# -Start <map>  the game goes straight into this map.
param([switch]$PassThru, [string]$Out, [string]$Start)
$root = Split-Path $PSScriptRoot; $maps = "$root\game\TakedownGame\CookedPC\Maps"
$list = @(foreach ($f in Get-ChildItem "$root\mapmaker\built" -Filter *.game -ErrorAction SilentlyContinue | Sort-Object BaseName) {
    $n = $f.BaseName
    if (-not (Test-Path "$root\mapmaker\built\$n.menu") -or -not (Test-Path "$maps\TDX_$n.umap")) { continue }
    "$n;$(if ((Get-Content $f.FullName -TotalCount 1) -match 'BombDisarm') { 'OT' } else { 'T' });$($n -replace '_', ' ')$(if ((Get-Content "$root\mapmaker\built\$n.menu" -TotalCount 1) -eq '2') { ';;2' })"
})
if ($PassThru) { return $list }
if (-not $Out) {      # our first co-op map, made by script
    if (Test-Path "$maps\TDX_CoopRoom.umap") { $list += 'CoopRoom;T;First co-op room;5,2,1' }
}
$text = @('; Written by tools\menu-list.ps1. Changes here are lost.', '[Maps]'); $i = 0
foreach ($l in $list) { $text += "Map$i=$l"; $i++ }
if (-not $Out) {
    $ip = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.AddressState -eq 'Preferred' })
    $a = @($ip | Where-Object IPAddress -like '26.*' | ForEach-Object { "$($_.IPAddress) (Radmin VPN)" }) + @($ip | Where-Object { $_.InterfaceAlias -match '^(Wi-?Fi|Ethernet)' -and $_.IPAddress -notmatch '^(26|127|169\.254)\.' } | ForEach-Object { "$($_.IPAddress) (same home network)" })
    if (-not ($a -like '26.*')) { $a = @($a | Select-Object -First 1) + 'internet: switch on Radmin VPN first' }
    if ($a) { $text += '[Host]', "Address=$(($a | Select-Object -First 2) -join ', ')" }
    if ($Start) { $text += '[Start]', "Map=$Start" }
    $Out = "$root\game\TakedownGame\Localization\INT\TDXMaps.int"
}
[IO.File]::WriteAllLines($Out, [string[]]$text, [Text.Encoding]::ASCII)
