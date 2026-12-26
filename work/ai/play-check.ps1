# Starts play.bat [map] as the player does, but in a window, takes a picture after some seconds and closes the game again: play-check.ps1 [-Map Demo] [-Bat <other play.bat>]
param([string]$Map, [string]$Bat, [int]$Sec = 38)
$root = Split-Path (Split-Path $PSScriptRoot); if (-not $Bat) { $Bat = "$root\play.bat" }
$doc = "$env:USERPROFILE\Documents\My Games\UnrealEngine3\TakedownGame"; $backup = "$root\work\config-backup-$(Get-Date -Format yyyyMMdd-HHmmss)"; Copy-Item "$doc\Config" $backup -Recurse
Add-Type -AssemblyName System.Drawing
Add-Type 'using System;using System.Runtime.InteropServices;public class W{public struct R{public int L,T,Rt,B;}[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr d,uint f);}'
$a = @('/c', $Bat); if ($Map) { $a += $Map }; if (Test-Path "$(Split-Path $Bat)\tools\play.ps1") { $a += '-Window' }
$t = Get-Date; & cmd.exe @a; "play.bat ended after $([int]((Get-Date) - $t).TotalSeconds) s, code $LASTEXITCODE"
Start-Sleep ([Math]::Max(1, $Sec - ((Get-Date) - $t).TotalSeconds))
$p = Get-Process 'TakedownGame-Win64-Shipping' -ErrorAction SilentlyContinue | Where-Object StartTime -ge $t
if ($p) { "running from $($p.Path)"; $r = New-Object W+R; [void][W]::GetClientRect($p.MainWindowHandle, [ref]$r); $b = New-Object Drawing.Bitmap $r.Rt, $r.B; $g = [Drawing.Graphics]::FromImage($b); $d = $g.GetHdc(); [void][W]::PrintWindow($p.MainWindowHandle, $d, 3); $g.ReleaseHdc($d); $b.Save("$root\work\ai\check-1.png"); Stop-Process -Id $p.Id -Force } else { 'the game is not running' }
Start-Sleep 2; Copy-Item "$backup\*" "$doc\Config" -Force; Remove-Item $backup -Recurse; Copy-Item "$doc\Logs\Launch.log" "$root\work\ai\check.log"; 'CHECK DONE'
