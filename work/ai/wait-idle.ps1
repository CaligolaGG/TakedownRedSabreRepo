# Ends as soon as nobody has touched mouse or keyboard for some minutes and no game is running: the moment for tests that open a game window.
param([int]$Seconds = 240, [int]$Hours = 8)
$end = (Get-Date).AddHours($Hours)
do { if ((Get-Date) -gt $end) { 'the PC was never free'; exit 1 }; Start-Sleep 15; $idle = [int](& "$PSScriptRoot\idle.ps1") } while ($idle -lt $Seconds -or (Get-Process 'TakedownGame-Win64-Shipping', 'TakedownGame' -ErrorAction SilentlyContinue))
"free for $idle s"
