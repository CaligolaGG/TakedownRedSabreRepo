# Prepares a fresh download of this project: copies the three Steam programs into it and makes everything the map maker needs.
# Started by play.bat and map-maker.bat every time. When everything is done it ends at once, and after an update of this script it looks again.
# Finished steps are skipped, so after a problem the same file can simply be started again.
# -Steam <folder>   the "steamapps\common" folder, if it is not found by itself      -CheckOnly   only looks whether everything needed is there
param([string]$Steam, [switch]$CheckOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot; $work = "$root\work"; $maps = "$root\editor\TakedownGame\Content\Maps"
$env:PYTHONDONTWRITEBYTECODE = 1; $start = Get-Date
$parts = @(
    @{ Dir = 'game'; Name = 'Takedown: Red Sabre'; Id = 236510; Folder = 'Takedown Red Sabre Early Access'; File = 'Binaries\Win64\TakedownGame-Win64-Shipping.exe'; Skip = @('Redist') }
    @{ Dir = 'server'; Name = 'Takedown: Red Sabre Dedicated Server'; Id = 261020; Folder = 'Takedown Red Sabre Dedicated Server'; File = 'Binaries\Win32\TakedownGameServer-Win32-Shipping.exe'; Skip = @() }
    @{ Dir = 'editor'; Name = 'Takedown: Red Sabre Level Editor (beta)'; Id = 277000; Folder = 'Takedown Red Sabre Level Editor'; File = 'Binaries\Win64\TakedownGame.exe'; Skip = @('Binaries\DebugBinaries', 'Binaries\ActorX', 'TakedownGame\Autosaves', 'Engine\Shaders\WorkingDirectory') }
)
$ready = "$work\setup\ready.txt"; $me = (Get-FileHash $PSCommandPath -Algorithm MD5).Hash
if (-not $CheckOnly -and (Test-Path $ready) -and (Get-Content $ready -TotalCount 1) -eq $me) { exit 0 }
function Done($name) { Test-Path "$work\setup\$name.done" }
function Set-Done($name) { Set-Content "$work\setup\$name.done" (Get-Date -Format s) }
function Invoke-Python { & python @args; if ($LASTEXITCODE) { throw "python $(Split-Path $args[0] -Leaf) failed" } }

# Runs a line of Python quietly; error output must not stop this script.
function Test-Python($code) { $ErrorActionPreference = 'Continue'; try { & python -c $code 2>$null } catch { $global:LASTEXITCODE = 1 } }

function Find-Steam {
    $s = foreach ($k in 'HKCU:\Software\Valve\Steam', 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam') { $p = Get-ItemProperty $k -ErrorAction SilentlyContinue; $p.SteamPath; $p.InstallPath }
    $s = @($s | Where-Object { $_ } | ForEach-Object { $_ -replace '/', '\' })
    $s + @(foreach ($d in $s) { $f = "$d\steamapps\libraryfolders.vdf"; if (Test-Path -LiteralPath $f) { Select-String -LiteralPath $f -Pattern '"path"\s+"(.+)"' | ForEach-Object { $_.Matches[0].Groups[1].Value -replace '\\\\', '\' } } }) |
        ForEach-Object { "$_\steamapps\common" } | Select-Object -Unique
}

# The settings our builds rely on. The editor rewrites its settings files when it starts for the first time, so this runs before and after that.
function Set-EditorSettings {
    $enc = [Text.Encoding]::GetEncoding(1252); $cpu = [Math]::Max(2, [Environment]::ProcessorCount - 2)
    foreach ($c in @(
        @('Engine\Config\BaseEngine.ini', '(?m)^UseTextureFileCache=TRUE', 'UseTextureFileCache=FALSE'),              # textures go into the map itself
        @('TakedownGame\Config\TakedownEngine.ini', '(?m)^UseTextureFileCache=TRUE', 'UseTextureFileCache=FALSE'),
        @('TakedownGame\Config\TakedownEditorUserSettings.ini', '(?m)^QualityLevel=\d', 'QualityLevel=3'),            # production quality lighting
        @('Binaries\SwarmAgent.Options.xml', '<CacheFolder>.*?</CacheFolder>', "<CacheFolder>$work\swarm-cache</CacheFolder>"),
        @('Binaries\SwarmAgent.DeveloperOptions.xml', '<LocalJobsDefaultProcessorCount>\d+<', "<LocalJobsDefaultProcessorCount>$cpu<"))) {
        $f = "$root\editor\$($c[0])"; $old = [IO.File]::ReadAllText($f, $enc); $new = $old -replace $c[1], $c[2]
        if ($new -notmatch [regex]::Escape($c[2])) { throw "Setting not found in $f" }
        if ($new -cne $old) { [IO.File]::WriteAllText($f, $new, $enc) }
    }
}

try {
    "Setup in $root`n`n1. Looking for what is needed"
    $bad = @()
    if ($root -match '[^\x21-\x7e]') { $bad += "The project folder's path must not contain spaces or special letters: the old level editor can't handle them. Move the project, for example to C:\TakedownMaps." }
    $v = Test-Python 'import sys; print(*sys.version_info[:2])'
    $v = if ("$v" -match '^(\d+) (\d+)$') { [version]"$($Matches[1]).$($Matches[2])" }
    if (-not $v -or $v -lt [version]'3.10') { $bad += "Python 3.10 or newer is missing. Get it from https://www.python.org/downloads/ and tick 'Add python.exe to PATH' while installing. Then open a new window." }
    $common = @(if ($Steam) { $Steam } else { Find-Steam })
    foreach ($p in $parts) {
        if (Done "copy-$($p.Dir)") { continue }
        $p.Source = $common | ForEach-Object { "$_\$($p.Folder)" } | Where-Object { Test-Path -LiteralPath "$_\$($p.File)" } | Select-Object -First 1
        if ($p.Source) { "   $($p.Name): $($p.Source)" } else { $bad += "'$($p.Name)' is not installed. Install it in Steam (search your library, also under Tools), or press Win+R and enter  steam://install/$($p.Id)" }
    }
    $settings = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame\Config\TakedownGame.ini"
    if (-not (Test-Path -LiteralPath $settings)) { $bad += 'The game has never been started on this PC. Start it once from Steam up to the main menu, then close it.' }
    $need = if (Done 'copy-editor') { 2GB } else { 15GB }
    if ((New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($root))).AvailableFreeSpace -lt $need) { $bad += "Not enough space on the drive: $($need / 1GB) GB are needed." }
    $busy = @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root\*" })
    if ($busy) { $bad += "Close these programs of the project first: $(($busy.ProcessName | Select-Object -Unique) -join ', ')" }
    if ($bad) { "`nPlease fix this, then start the same file again:"; $bad | ForEach-Object { "  - $_" }; exit 1 }
    if ($CheckOnly) { '   Everything is there.'; exit 0 }
    New-Item -ItemType Directory -Force "$work\setup", "$work\swarm-cache", "$root\mapmaker\maps" | Out-Null
    Test-Python 'import numpy, PIL'
    if ($LASTEXITCODE) { '   Installing the Python packages numpy and Pillow'; Invoke-Python -m pip install --user --quiet --disable-pip-version-check -r "$root\requirements.txt" }

    "`n2. Copying from Steam (10 GB, some minutes; Steam's folders are only read)"
    foreach ($p in $parts) {
        if (Done "copy-$($p.Dir)") { "   $($p.Dir): already done"; continue }
        "   $($p.Dir)..."
        $a = @($p.Source, "$root\$($p.Dir)", '/E', '/XO', '/MT:8', '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP')       # /XO: never replaces newer files of ours
        if ($p.Skip) { $a += '/XD'; $a += $p.Skip | ForEach-Object { "$($p.Source)\$_" } }
        & robocopy @a | Where-Object { $_.Trim() }
        if ($LASTEXITCODE -ge 8) { throw "Copying $($p.Name) failed" }
        Set-Done "copy-$($p.Dir)"
    }

    "`n3. Preparing our copy of the editor"
    Set-EditorSettings
    if (-not (Done 'shaders')) { Invoke-Python "$root\tools\unpack.py" "$root\game\TakedownGame\CookedPC\RefShaderCache-PC-D3D-SM3.upk" "$work\refcache-sm3.bin"; Set-Done 'shaders' }
    if (-not (Done 'packages')) {
        Invoke-Python "$root\tools\align_packages.py" | Select-Object -Last 1
        Set-Done 'packages'
    }
    if (-not (Done 'models3')) { Invoke-Python "$root\tools\substitute.py" | Select-Object -Last 1; Set-Done 'models3' }      # the number goes up when older copies need it again

    "`n4. Taking models and pictures out of the game for the map maker"
    if (Done 'assets4') { '   already done' } else { Invoke-Python "$root\tools\export_assets.py" | Select-Object -First 1; Set-Done 'assets4' }
    if (Done 'stock-maps2') { '   game maps: already done' } else { Invoke-Python "$root\tools\stock_maps.py" | Out-Null; Set-Done 'stock-maps2'; "   the game's own maps can be opened in the map maker" }
    Invoke-Python "$root\tools\draft_skies.py"

    "`n5. First start of the level editor (a window opens and closes by itself: leave it alone)"
    if (Test-Path "$maps\TDX_TemplateCoop.umap") { '   already done' } else {
        # An empty map that all our maps grow from. If this fails, a message of Windows or the editor usually tells what is missing.
        Invoke-Python "$root\tools\make_coop_room.py" --template
        powershell -NoProfile -ExecutionPolicy Bypass -File "$root\tools\build-in-editor.ps1" -CommandFile "$work\TDX_TemplateCoop-build.txt" -OpenMap "$maps\TDX_WrapperCoop.umap" -OutputFile "$maps\TDX_TemplateCoop.umap" |
            Tee-Object "$work\setup\editor.txt" | Select-String '^(SAVED|NOT SAVED|ERROR)' | ForEach-Object { "   $($_.Line)" }
        if (-not (Test-Path "$maps\TDX_TemplateCoop.umap")) { throw "The level editor did not do its job. Start it once from Steam: Steam then installs what it needs. Then start the same file again. Details: $work\setup\editor.txt" }
    }
    if (Test-Path "$root\editor\TakedownGame\Content\TDXModels.upk") { '   our own models: already done' } else { & "$root\tools\build-models.ps1" | Out-Null; '   our own models (bed, car...) are in the map maker' }
    Set-EditorSettings
    Invoke-Python "$root\tools\menu.py"
    Set-Content $ready $me
    "`nREADY after $([int]((Get-Date) - $start).TotalMinutes) minutes.`n"
} catch { "`nSTOPPED: $_`nStart the same file again to continue from here."; exit 1 }
