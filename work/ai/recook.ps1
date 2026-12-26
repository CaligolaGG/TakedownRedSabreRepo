# packs a map again without the editor step, after a change to its logic: recook.ps1 -Map TDX_AITest
param([Parameter(Mandatory)][string]$Map)
$root = Split-Path (Split-Path $PSScriptRoot); Push-Location "$root\editor\Binaries\Win64"
try { foreach ($p in 'PCServer', 'PC') { & .\TakedownGame.com CookPackages $Map "-platform=$p" -nopause > "$root\work\cook-$p.txt"; "$p $LASTEXITCODE" } } finally { Pop-Location }
python "$root\tools\install_map.py" $Map
