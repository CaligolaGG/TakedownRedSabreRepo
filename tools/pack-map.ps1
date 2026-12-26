# Makes the file that friends need, share\TDX_Maps.zip: all maps of the menu, the menu itself and play.bat. They extract it into their game folder.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $names = @(& "$PSScriptRoot\menu-list.ps1" -PassThru | ForEach-Object { ($_ -split ';')[0] })
if (-not $names) { throw 'No map has been built yet.' }
$cooked = "$root\game\TakedownGame\CookedPC"
$files = @(Get-ChildItem "$cooked\Maps" -Filter 'TDX_*.umap' | Where-Object { $_.BaseName -match "^TDX_($($names -join '|'))(_(Doors|Spawn|Geometry|TangoHunt)\w*)?$" })
$files += Get-Item "$cooked\TDXMenu.u", "$root\play.bat"
$version = ($files | Sort-Object LastWriteTime | Select-Object -Last 1).LastWriteTime
$zip = "$root\share\TDX_Maps.zip"
$list = "$($names -join ', ')"; $old = "$root\share\TDX_Maps.txt"
if ((Test-Path $zip) -and (Get-Item $zip).LastWriteTime -eq $version -and (Test-Path $old) -and (Get-Content $old -TotalCount 1) -eq $list) { return $zip }      # still up to date
New-Item -ItemType Directory -Force "$root\share" | Out-Null
$note = @"
Custom co-op maps for Takedown: Red Sabre: $list
Version: $($version.ToString('yyyy-MM-dd HH:mm'))

Everyone needs exactly this version. After every change to a map you need the new file.

INSTALL
1. Close the game.
2. In Steam, right-click Takedown: Red Sabre > Manage > Browse local files. The game folder opens.
3. Extract this zip straight into that folder, so that its folder "TakedownGame" merges with the one already there.
   Afterwards the file play.bat must be next to the folders Binaries and TakedownGame.
   No file of the game is replaced.

PLAY
1. Start Steam, then double-click play.bat in the game folder.
2. The menu opens. Choose "Join a friend", type your friend's address, for example 26.1.2.3, and press Enter.
F2 opens the menu again at any time.

REMOVE
Delete play.bat and TDX_Maps-README.txt in the game folder, TDXMenu.u in TakedownGame\CookedPC, TDXMaps.int in TakedownGame\Localization\INT,
and the files that start with TDX_ in TakedownGame\CookedPC\Maps.

The maps contain pictures and models from the game. Please don't publish them.
"@ -replace "`r?`n", "`r`n"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$tmp = "$zip.tmp"; if (Test-Path $tmp) { Remove-Item $tmp }
$z = [IO.Compression.ZipFile]::Open($tmp, 'Create')
try {
    foreach ($f in $files) {
        $to = if ($f.Extension -eq '.umap') { "TakedownGame/CookedPC/Maps/$($f.Name)" } elseif ($f.Extension -eq '.u') { "TakedownGame/CookedPC/$($f.Name)" } else { $f.Name }
        [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $f.FullName, $to, 'Optimal')
    }
    $int = "$root\share\TDXMaps.int"; & "$PSScriptRoot\menu-list.ps1" -Out $int
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z, $int, 'TakedownGame/Localization/INT/TDXMaps.int'); Remove-Item $int
    $w = New-Object IO.StreamWriter($z.CreateEntry('TDX_Maps-README.txt').Open(), (New-Object Text.UTF8Encoding($false))); $w.Write($note); $w.Close()
} finally { $z.Dispose() }
Move-Item $tmp $zip -Force; (Get-Item $zip).LastWriteTime = $version; Set-Content $old $list -Encoding ascii
$zip
