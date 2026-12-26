# Builds one of our maps from scratch: source files > editor > cook for game and server > install into our copies.
# The editor window opens minimized and closes by itself.
param([Parameter(Mandatory)][string]$Map, [Parameter(Mandatory)][string]$Generator, [Parameter(Mandatory)][string]$Wrapper, [string]$Template, [string[]]$GeneratorArgs = @())
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $maps = "$root\editor\TakedownGame\Content\Maps"
$env:PYTHONDONTWRITEBYTECODE = 1
function Assert-Step($name) { if ($LASTEXITCODE -ne 0) { throw "$name failed" } }

if ($Template -and -not (Test-Path "$maps\$Template.umap")) {
    # The template is made once: importing straight into the cleared wrapper crashes the editor.
    python "$root\tools\$Generator" --template; Assert-Step 'Preparing the template'
    powershell -NoProfile -ExecutionPolicy Bypass -File "$root\tools\build-in-editor.ps1" -CommandFile "$root\work\$Template-build.txt" -OpenMap "$maps\$Wrapper.umap" -OutputFile "$maps\$Template.umap" | Select-String '^(sent|SAVED|NOT SAVED|ERROR)' | ForEach-Object { $_.Line }
    if (-not (Test-Path "$maps\$Template.umap")) { throw 'Template step failed' }
}
$open = if ($Template) { $Template } else { $Wrapper }
python "$root\tools\$Generator" @GeneratorArgs; Assert-Step 'Preparing sources'
# How carefully light is calculated: 0 is the editor's quick preview, 3 the best. The best takes about an hour for the smallest of the game's own maps.
$fast = (Test-Path "$root\work\$map.json") -and (Get-Content "$root\work\$map.json" -Raw -Encoding utf8 | ConvertFrom-Json).fastLight
$ini = "$root\editor\TakedownGame\Config\TakedownEditorUserSettings.ini"
if (Test-Path $ini) { $enc = [Text.Encoding]::GetEncoding(1252); [IO.File]::WriteAllText($ini, ([IO.File]::ReadAllText($ini, $enc) -replace '(?m)^QualityLevel=\d', "QualityLevel=$(if ($fast) { 0 } else { 3 })"), $enc) }
powershell -NoProfile -ExecutionPolicy Bypass -File "$root\tools\build-in-editor.ps1" -CommandFile "$root\work\$map-build.txt" -OpenMap "$maps\$open.umap" -OutputFile "$maps\$map.umap" | Select-String '^(sent|SAVED|NOT SAVED|ERROR)' | ForEach-Object { $_.Line }
if (-not (Test-Path "$maps\$map.umap")) { throw 'Editor step failed' }
python "$root\tools\navmesh.py" "$maps\$map.umap" --no-drops; Assert-Step 'Closing drops'
python "$root\tools\check_map.py" $map; Assert-Step 'Checking the map'
if ((Test-Path "$root\work\$map.json")) { python "$root\tools\patrols.py" $map; Assert-Step 'Adding the patrols' }
Push-Location "$root\editor\Binaries\Win64"
try {
    foreach ($platform in 'PCServer', 'PC') {
        Get-ChildItem "$root\editor\TakedownGame\Cooked$platform" -Recurse -Filter "$map*" | Where-Object { $_.BaseName -match "^$map(_(Doors|Spawn|Geometry|TangoHunt|layt|lms|tdm)\w*)?$" } | Remove-Item
        & .\TakedownGame.com CookPackages $map "-platform=$platform" -nopause > "$root\work\cook-$platform.txt"
        Assert-Step "Cooking for $platform (see work\cook-$platform.txt)"
        "cooked for $platform"
    }
} finally { Pop-Location }
foreach ($f in Get-ChildItem "$root\editor\TakedownGame\CookedPC\Maps" -Filter "$($map)_*.umap" | Where-Object { $_.BaseName -match "^$($map)_(Doors|Spawn)\w*$" }) { python "$root\tools\check_doors.py" $f.FullName | Select-Object -Last 1; Assert-Step 'Checking the doors' }
python "$root\tools\install_map.py" $map; Assert-Step 'Installing'
