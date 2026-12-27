# Checks a map's start logic without opening the game: runs the dedicated server hidden, only on this PC, for some seconds, and shows what our menu logged.
param([string]$Name = 'AITest', [string]$Game = 'TDBombDisarmGame?BombsDifficulty=99', [int]$Times = 3, [int]$Seconds = 14)
$root = Split-Path (Split-Path $PSScriptRoot); $bin = "$root\server\Binaries\Win32"; $log = "$root\server\TakedownGame\Logs\Launch.log"
if (Get-Process 'TakedownGameServer-Win32-Shipping' -ErrorAction SilentlyContinue) { 'A server is already running.'; exit 1 }
for ($i = 0; $i -lt $Times; $i++) {
    $s = Start-Process "$bin\TakedownGameServer-Win32-Shipping.exe" -WorkingDirectory $bin -PassThru -WindowStyle Hidden -ArgumentList "TDX_$Name`?game=TakedownGame.$Game`?Difficulty=0?listen=1?bIsLanMatch=1?", '-seekfreeloadingserver', '-port=7787', '-multihome=127.0.0.1', '-forcelogflush'
    Start-Sleep $Seconds; if (-not $s.HasExited) { Stop-Process -Id $s.Id -Force } else { 'the server closed by itself' }; Start-Sleep 1
    Select-String -Path $log -Pattern 'TDXMenu|Accessed None|Critical' | ForEach-Object { $_.Line } | Select-Object -Last 40; '---'
}
