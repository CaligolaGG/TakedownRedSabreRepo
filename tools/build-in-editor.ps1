# Opens a map in our editor copy, runs a command file on it, then closes the editor.
# Paths must not contain spaces.
# Success means the output file was really rewritten.
param([Parameter(Mandatory)][string]$CommandFile, [Parameter(Mandatory)][string]$OpenMap, [Parameter(Mandatory)][string]$OutputFile)
$root = Split-Path $PSScriptRoot
$bin = Join-Path $root 'editor\Binaries\Win64'
$old = if (Test-Path $OutputFile) { (Get-Item $OutputFile).LastWriteTimeUtc } else { [DateTime]::MinValue }
$p = Start-Process (Join-Path $bin 'TakedownGame.exe') -WorkingDirectory $bin -ArgumentList "editor $OpenMap -nodatabase -NoGADWarning -noloadstartuppackages -forcelogflush" -WindowStyle Minimized -PassThru
try {
    for ($i = 0; $i -lt 60; $i++) { Start-Sleep 1; $p.Refresh(); if ($p.HasExited -or $p.MainWindowTitle -like 'Unreal Editor*') { break } }
    Start-Sleep 8
    & (Join-Path $PSScriptRoot 'ued-exec.ps1') -EditorPid $p.Id -CommandFile $CommandFile
    Start-Sleep 3
    Add-Type @"
using System;using System.Text;using System.Runtime.InteropServices;
public class Dlg{ public delegate bool P(IntPtr h,IntPtr l);
[DllImport("user32.dll")]public static extern bool EnumWindows(P p,IntPtr l);
[DllImport("user32.dll")]public static extern bool EnumChildWindows(IntPtr w,P p,IntPtr l);
[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
static string T(IntPtr h){var s=new StringBuilder(600);GetWindowText(h,s,600);return s.ToString();}
public static string List(uint pid){var o="";EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&IsWindowVisible(h)){o+="window: "+T(h)+"\n";if(!T(h).StartsWith("Unreal Editor")&&!T(h).StartsWith("Content Browser"))EnumChildWindows(h,(c,m)=>{if(T(c)!="")o+="    "+T(c)+"\n";return true;},IntPtr.Zero);}return true;},IntPtr.Zero);return o;}}
"@
    [Dlg]::List([uint32]$p.Id)
} catch { "ERROR: $_" }
finally {
    $p.Refresh(); if (-not $p.HasExited) { Stop-Process -Id $p.Id -Force }
    Get-Process SwarmAgent, UnrealLightmass -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root\editor\*" } | Stop-Process -Force
}   # QUIT_EDITOR crashes, so end the process we started
$new = if (Test-Path $OutputFile) { (Get-Item $OutputFile).LastWriteTimeUtc } else { [DateTime]::MinValue }
if ($new -gt $old) { "SAVED: $OutputFile ($((Get-Item $OutputFile).Length) bytes)"; exit 0 } else { "NOT SAVED: $OutputFile"; exit 1 }
