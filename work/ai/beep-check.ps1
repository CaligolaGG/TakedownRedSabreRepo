# Checks the recorder: it has to hear the sound of one program (a quiet ding), and nothing else.
$p = Start-Process powershell -PassThru -WindowStyle Hidden -ArgumentList '-NoProfile', '-Command', '"Start-Sleep 4; (New-Object Media.SoundPlayer C:/Windows/Media/ding.wav).PlaySync(); Start-Sleep 5"'
& "$PSScriptRoot\record.ps1" -Out "$PSScriptRoot\sound-check.wav" -Seconds 9 -Id $p.Id
