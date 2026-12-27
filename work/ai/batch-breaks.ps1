# The tests for breaking things and door sounds, one after the other
param([string[]]$Do = @('breaks', 'new', 'glass', 'demo', 'biolab'))
$root = Split-Path (Split-Path $PSScriptRoot); Set-Location $root; $t = "$PSScriptRoot\sound-test.ps1"
if (-not (Get-Process steam -ErrorAction SilentlyContinue)) { Start-Process (Get-ItemProperty 'HKCU:\Software\Valve\Steam').SteamExe '-silent'; Start-Sleep 25 }
foreach ($k in ($Do -split ',')) { switch ($k) {
    'breaks' { & $t -Map AITest -Steps work\ai\steps-breaks.txt -Name breaks }
    { $_ -in 'a', 'b', 'c' } { & $t -Map AITest -Steps "work\ai\steps-breaks-$k.txt" -Name $k; foreach ($p in Get-ChildItem "$PSScriptRoot\AITest-*.png" | Where-Object Name -match '^AITest-\d') { Move-Item $p.FullName ($p.FullName -replace 'AITest-', "Break$k-") -Force } }
    'tango'  { & "$root\tools\ai-test.ps1" -Map AITest -Steps work\ai\steps-tango.txt -Url 'TDX_AITest?Game=TakedownGame.TDTangoHuntGame?Difficulty=0?Mutator=TDXMenu.TDXMutator'; Copy-Item "$PSScriptRoot\AITest.log" "$PSScriptRoot\Tango.log" }
    'fx'     { & "$root\tools\build-maker-map.ps1" -Name AIFx | Select-Object -Last 2; & "$root\tools\ai-test.ps1" -Map AIFx -Steps work\ai\steps-fx.txt; 'FX DONE' }
    'coop'   { powershell -NoProfile -ExecutionPolicy Bypass -File "$root\tools\coop-test.ps1" -Url 'TDX_AITest?Game=TakedownGame.TDBombDisarmGame?BombsDifficulty=99?Difficulty=0?Mutator=TDXMenu.TDXMutator?Listen=1?bIsLanMatch=1' -Steps work\ai\coop-breaks.txt -Other 'TD052_Killhouse_TH?Game=TakedownGame.TDTangoHuntGame' }
    'new'    { & $t -Map AITest -Steps work\ai\steps-door-new.txt -Name new }
    'glass'  { & $t -Map AITest -Steps work\ai\steps-door-glass.txt -Name glass }
    'demo'   { & $t -Map Demo -Steps work\ai\steps-door-demo.txt -Name demo }
    'biolab' { & $t -Map Biolab -Url 'TD00_Biolab?Game=TakedownGame.TDTangoHuntGame?Difficulty=0?Mutator=TDXMenu.TDXMutator' -Steps work\ai\steps-door-biolab.txt -Name biolab }
} }
'BATCH DONE'
