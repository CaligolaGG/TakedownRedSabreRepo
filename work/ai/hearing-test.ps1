# Builds the test map of hearing.mjs and runs both tests, each only while nobody uses the PC. Start it from the Terminal panel. Read the result with hearing.py see shot. Delete the TDX_AITest* files afterwards.
$root = Split-Path (Split-Path $PSScriptRoot); $out = "$PSScriptRoot\hearing-done.txt"; Remove-Item $out -ErrorAction SilentlyContinue
try {
    & "$PSScriptRoot\wait-idle.ps1" -Seconds 20; & "$root\tools\build-maker-map.ps1" -Name AITest *> "$PSScriptRoot\build-AITest.txt"
    if (-not (Select-String -Path "$PSScriptRoot\build-AITest.txt" -Pattern 'READY' -Quiet)) { 'BUILD FAILED' | Set-Content $out; return }
    foreach ($t in 'see', 'shot') {
        & "$PSScriptRoot\wait-idle.ps1" -Seconds 20; & "$root\tools\ai-test.ps1" -Map AITest -Steps "$PSScriptRoot\steps-$t.txt"
        Copy-Item "$PSScriptRoot\AITest.log" "$PSScriptRoot\hearing-$t.log"; Get-ChildItem "$PSScriptRoot\AITest-*.png" | ForEach-Object { Move-Item $_ "$PSScriptRoot\hearing-$t-$($_.Name)" -Force }
    }
    'DONE' | Set-Content $out
} catch { "ERROR $_" | Set-Content $out }
