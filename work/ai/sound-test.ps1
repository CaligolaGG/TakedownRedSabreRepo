# Plays a test and records the sound with it: sound-test.ps1 -Map Demo -Steps work\ai\steps-door-demo.txt -Name demo [-Url ...]  > work\ai\sound-<Name>.wav
param([string]$Map, [string]$Steps, [string]$Name, [string]$Url, [int]$Seconds = 130)
$root = Split-Path (Split-Path $PSScriptRoot); Set-Location $root
$r = Start-Process powershell -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "$PSScriptRoot\record.ps1", '-Out', "$PSScriptRoot\sound-$Name.wav", '-Seconds', $Seconds
$a = @{ Map = $Map; Steps = $Steps }; if ($Url) { $a.Url = $Url }
& "$root\tools\ai-test.ps1" @a
$r.WaitForExit(); "SOUND $Name DONE"
