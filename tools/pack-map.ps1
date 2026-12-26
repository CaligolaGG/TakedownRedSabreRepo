# Makes the file that friends need for one map: share\TDX_<name>.zip. They extract it into their game folder.
param([Parameter(Mandatory)][ValidatePattern('^[A-Za-z][A-Za-z0-9]{0,13}$')][string]$Name)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $map = "TDX_$Name"
$files = @(Get-ChildItem "$root\game\TakedownGame\CookedPC\Maps" -Filter "$map*.umap" | Where-Object { $_.BaseName -match "^$map(_|$)" })
if (-not ($files | Where-Object BaseName -eq $map)) { throw "The map $Name has not been built yet." }
$version = ($files | Sort-Object LastWriteTime | Select-Object -Last 1).LastWriteTime
$zip = "$root\share\$map.zip"
if ((Test-Path $zip) -and (Get-Item $zip).LastWriteTime -eq $version) { return $zip }      # still up to date
New-Item -ItemType Directory -Force "$root\share" | Out-Null
$note = @"
$map - a custom co-op map for Takedown: Red Sabre
Version: $($version.ToString('yyyy-MM-dd HH:mm'))

Everyone needs exactly this version. After every change to the map you need the new file.

INSTALL
1. Close the game.
2. In Steam, right-click Takedown: Red Sabre > Manage > Browse local files. The game folder opens.
3. Extract this zip straight into that folder, so that its folder "TakedownGame" merges with the one already there.
   Afterwards this file must exist:  TakedownGame\CookedPC\Maps\$map.umap
   No file of the game is replaced.

JOIN
1. Start the game from Steam and wait for the main menu.
2. Open the console: the key right of L on an Italian keyboard, the key above Tab on a US keyboard.
3. Type  open  followed by the host's address, for example  open 26.1.2.3  and press Enter.

REMOVE
Delete the files that start with $map in TakedownGame\CookedPC\Maps.

The map contains pictures and models from the game. Please don't publish it.
"@ -replace "`r?`n", "`r`n"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$tmp = "$zip.tmp"; if (Test-Path $tmp) { Remove-Item $tmp }
$z = [IO.Compression.ZipFile]::Open($tmp, 'Create')
try {
    foreach ($f in $files) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $f.FullName, "TakedownGame/CookedPC/Maps/$($f.Name)", 'Optimal') }
    $w = New-Object IO.StreamWriter($z.CreateEntry("$map-README.txt").Open(), (New-Object Text.UTF8Encoding($false))); $w.Write($note); $w.Close()
} finally { $z.Dispose() }
Move-Item $tmp $zip -Force; (Get-Item $zip).LastWriteTime = $version
$zip
