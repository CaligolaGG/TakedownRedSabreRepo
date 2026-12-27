# Seconds since somebody last touched mouse or keyboard. Look here before a test that opens a game window.
if (-not ("Idle" -as [type])) {
Add-Type 'using System;using System.Runtime.InteropServices;public class Idle{public struct L{public uint s,t;}[DllImport("user32.dll")]static extern bool GetLastInputInfo(ref L l);public static uint Get(){L l=new L();l.s=8;GetLastInputInfo(ref l);return ((uint)Environment.TickCount-l.t)/1000;}}' }
[Idle]::Get()
