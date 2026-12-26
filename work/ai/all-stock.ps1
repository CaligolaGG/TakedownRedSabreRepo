# Starts every map and mode of the menu once, hosted in the game: all-stock.ps1 [a|b]   a Tango Hunt, b Bomb Disarm and Mission. The waiting screen of the modes against each other swallows the test key: see coop-versus.txt, coop-versus2.txt
param([string[]]$Part = @('a', 'b'))
foreach ($p in $Part) { & "$PSScriptRoot\..\..\tools\ai-test.ps1" -Map "all$p" -Url 'TD05PvP_KillHouse' -Steps "$PSScriptRoot\steps-all-$p.txt" -Load 21 }
