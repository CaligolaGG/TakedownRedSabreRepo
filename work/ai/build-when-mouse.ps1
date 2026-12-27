# The level editor cannot start while no mouse is connected ("CreateDevice( GUID_SysMouse" in its log). This waits for one, then builds the maps, one after the other.
param([Parameter(Mandatory)][string]$Maps, [int]$Hours = 9)
$root = Split-Path (Split-Path $PSScriptRoot); $end = (Get-Date).AddHours($Hours)
while (-not (Get-PnpDevice -Class Mouse -PresentOnly -ErrorAction SilentlyContinue)) { if ((Get-Date) -gt $end) { 'NO MOUSE: nothing was built'; exit 1 }; Start-Sleep 20 }
"mouse found $(Get-Date -Format HH:mm)"; $bad = 0
foreach ($m in $Maps -split ',') {
    while (Get-Process 'TakedownGame-Win64-Shipping', 'TakedownGame' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root\*" }) { Start-Sleep 20 }      # the game or an editor is open
    $t = Get-Date; powershell -NoProfile -ExecutionPolicy Bypass -File "$root\tools\build-maker-map.ps1" -Name $m *> "$root\work\ai\build-$m.txt"; if ($LASTEXITCODE) { $bad++ }
    "=== $m, $([int]((Get-Date) - $t).TotalSeconds) s"; Get-Content "$root\work\ai\build-$m.txt" | Select-String 'READY|FAILED|ERROR|NOTE|walkways|objectives:|map contents'
}
exit $bad
