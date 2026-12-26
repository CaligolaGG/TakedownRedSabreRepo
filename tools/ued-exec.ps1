# Sends console commands to an already running Unreal Editor through its status bar command box.
# It targets the box by window handle, so the mouse and keyboard are not used.
param(
    [Parameter(Mandatory)][int]$EditorPid,
    [Parameter(Mandatory)][string]$CommandFile,   # one editor command per line
    [int]$TimeoutPerCommandSec = 3600,
    [int]$PauseMs = 3000   # the editor crashes if a command arrives while the previous one is still running
)
$ErrorActionPreference = 'Stop'
Add-Type @"
using System;using System.Text;using System.Runtime.InteropServices;
public class UedWin{
 public delegate bool P(IntPtr h,IntPtr l);
 [DllImport("user32.dll")]public static extern bool EnumWindows(P p,IntPtr l);
 [DllImport("user32.dll")]public static extern bool EnumChildWindows(IntPtr w,P p,IntPtr l);
 [DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetClassName(IntPtr h,StringBuilder s,int n);
 [DllImport("user32.dll")]public static extern int GetDlgCtrlID(IntPtr h);
 [DllImport("user32.dll")]public static extern IntPtr GetParent(IntPtr h);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern IntPtr SendMessageTimeout(IntPtr h,uint m,IntPtr w,string l,uint f,uint t,out IntPtr r);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern IntPtr SendMessageTimeout(IntPtr h,uint m,IntPtr w,IntPtr l,uint f,uint t,out IntPtr r);
 [DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);
 [DllImport("user32.dll")]public static extern IntPtr GetMenu(IntPtr h);
 [DllImport("user32.dll")]public static extern IntPtr GetSubMenu(IntPtr m,int i);
 [DllImport("user32.dll")]public static extern int GetMenuItemCount(IntPtr m);
 [DllImport("user32.dll")]public static extern uint GetMenuItemID(IntPtr m,int i);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetMenuString(IntPtr m,uint i,StringBuilder s,int n,uint f);
 [DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
 public static IntPtr Dialog(uint pid,string title){IntPtr r=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);var s=new StringBuilder(200);GetWindowText(h,s,200);if(p==pid&&IsWindowVisible(h)&&C(h)=="#32770"&&s.ToString()==title){r=h;return false;}return true;},IntPtr.Zero);return r;}
 public static IntPtr Window(uint pid,string title){IntPtr r=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);var s=new StringBuilder(200);GetWindowText(h,s,200);if(p==pid&&IsWindowVisible(h)&&s.ToString()==title){r=h;return false;}return true;},IntPtr.Zero);return r;}
 public static IntPtr Button(IntPtr dlg,string text){IntPtr r=IntPtr.Zero;EnumChildWindows(dlg,(c,m)=>{var s=new StringBuilder(200);GetWindowText(c,s,200);if(C(c)=="Button"&&s.ToString().Replace("&","")==text){r=c;return false;}return true;},IntPtr.Zero);return r;}
 // The file name box: an Edit inside a ComboBox, below the address bar's own controls.
 public static IntPtr NameBox(IntPtr dlg){IntPtr r=IntPtr.Zero;EnumChildWindows(dlg,(c,m)=>{if(C(c)=="Edit"&&IsWindowVisible(c)&&C(GetParent(c))=="ComboBox"){r=c;return false;}return true;},IntPtr.Zero);return r;}
 public static IntPtr MainFrame(uint pid){IntPtr r=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid&&GetMenu(h)!=IntPtr.Zero&&GetMenuItemCount(GetMenu(h))>3){r=h;return false;}return true;},IntPtr.Zero);return r;}
 public static string Menu(IntPtr m,string path){var o="";int n=GetMenuItemCount(m);for(int i=0;i<n;i++){var s=new StringBuilder(300);GetMenuString(m,(uint)i,s,300,0x400);var t=s.ToString().Split('\t')[0].Replace("&","");var sub=GetSubMenu(m,i);if(sub!=IntPtr.Zero)o+=Menu(sub,path+t+"/");else o+=GetMenuItemID(m,i)+"|"+path+t+"\n";}return o;}
 static string C(IntPtr h){var s=new StringBuilder(200);GetClassName(h,s,200);return s.ToString();}
 // The command box is a ComboBox (id 20215) that sits in the status bar.
 public static IntPtr FindBox(uint pid){IntPtr found=IntPtr.Zero;
  EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p!=pid)return true;
   EnumChildWindows(h,(c,m)=>{if(C(c)=="ComboBox"&&GetDlgCtrlID(c)==20215&&C(GetParent(c)).ToLower().Contains("statusbar")){found=c;return false;}return true;},IntPtr.Zero);
   return found==IntPtr.Zero;},IntPtr.Zero);return found;}
 public static IntPtr FindEdit(IntPtr box){IntPtr e=IntPtr.Zero;EnumChildWindows(box,(c,m)=>{if(C(c)=="Edit"){e=c;return false;}return true;},IntPtr.Zero);return e;}
}
"@
$box = [UedWin]::FindBox([uint32]$EditorPid)
if ($box -eq [IntPtr]::Zero) { throw "Command box not found in process $EditorPid" }
$edit = [UedWin]::FindEdit($box)
if ($edit -eq [IntPtr]::Zero) { throw "Command box has no text field" }
$r = [IntPtr]::Zero
$logDir = Join-Path (Split-Path (Split-Path (Split-Path (Get-Process -Id $EditorPid).Path))) 'TakedownGame\Logs'
# The text of the editor's current log. Needs -forcelogflush.
function Get-LogText {
    $all = ''
    foreach ($f in Get-ChildItem $logDir -Filter 'Launch*.log' | Where-Object { $_.Name -notlike '*backup*' }) {
        try {
            $s = New-Object IO.StreamReader([IO.File]::Open($f.FullName, 'Open', 'Read', 'ReadWrite, Delete'))
            $all += $s.ReadToEnd(); $s.Close()
        } catch { }
    }
    $all
}
# How often the log says the editor ran this command.
function Get-RunCount([string]$cmd) { ([regex]::Matches((Get-LogText), 'Cmd: ' + [regex]::Escape($cmd))).Count }
foreach ($line in Get-Content $CommandFile) {
    $line = $line.Trim()
    if (-not $line -or $line.StartsWith('#')) { continue }
    if ((Get-Process -Id $EditorPid -ErrorAction SilentlyContinue) -eq $null) { throw "Editor closed before: $line" }
    if ($line -match '^@CLICK (.+)\|(.+)$') {   # press a button in a dialog: @CLICK window title|button text
        $title = $Matches[1]; $text = $Matches[2]; $w = [IntPtr]::Zero
        for ($i = 0; $i -lt 40 -and $w -eq [IntPtr]::Zero; $i++) { $w = [UedWin]::Window([uint32]$EditorPid, $title); if ($w -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 250 } }
        if ($w -eq [IntPtr]::Zero) { throw "Dialog '$title' did not open" }
        $b = [UedWin]::Button($w, $text)
        if ($b -eq [IntPtr]::Zero) { throw "No '$text' button in '$title'" }
        # A click sometimes gets lost, so press again until the dialog is gone. A busy editor does not answer: then it was pressed.
        for ($try = 0; $try -lt 10; $try++) {
            [void][UedWin]::PostMessage($b, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero)   # BM_CLICK
            Start-Sleep 2
            if ([UedWin]::Window([uint32]$EditorPid, $title) -eq [IntPtr]::Zero) { break }
            if ([UedWin]::SendMessageTimeout($edit, 0, [IntPtr]::Zero, [IntPtr]::Zero, 0, 1000, [ref]$r) -eq [IntPtr]::Zero) { break }
        }
        if ($try -eq 10) { throw "The dialog '$title' stays open" }
        "sent: $line"; continue
    }
    if ($line -match '^@WAITLOG (\d+) (.+)$') {   # wait until the editor's log matches: @WAITLOG seconds pattern
        $limit = [int]$Matches[1]; $pattern = $Matches[2]; $found = $false
        for ($i = 0; $i -lt $limit -and -not $found; $i++) { $found = (Get-LogText) -match $pattern; if (-not $found) { if (-not (Get-Process -Id $EditorPid -ErrorAction SilentlyContinue)) { throw 'The editor closed while working' }; Start-Sleep 1 }; if ($i % 30 -eq 29) { "sent: still working on the $(if ($pattern -match 'Navigation') { 'enemy walkways' } else { 'lighting' }), $($i + 1) s" } }
        if (-not $found) { throw "Not seen in the log within $limit s: $pattern" }
        "seen after $i s: $pattern"; continue
    }
    if ($line -match '^@IDLE (\d+)$') {   # wait until the editor has finished working: it answers at once, five times in a row
        $limit = (Get-Date).AddSeconds([int]$Matches[1]); $calm = 0
        while ($calm -lt 5) {
            if ((Get-Date) -gt $limit) { throw 'The editor is still busy. The map may be too big.' }
            if (-not (Get-Process -Id $EditorPid -ErrorAction SilentlyContinue)) { throw 'The editor closed while working' }
            if ([UedWin]::SendMessageTimeout($edit, 0, [IntPtr]::Zero, [IntPtr]::Zero, 0, 500, [ref]$r) -eq [IntPtr]::Zero) { $calm = 0 } else { $calm++; Start-Sleep -Milliseconds 700 }
        }
        "editor idle"; continue
    }
    if ($line -match '^@WAIT (\d+)$') { Start-Sleep ([int]$Matches[1]); continue }
    if ($line -match '^@SAVEAS (.+)$') {   # File/Save As... to a file that does not exist yet
        $target = $Matches[1]
        if (Test-Path $target) { throw "Will not overwrite $target" }
        $frame = [UedWin]::MainFrame([uint32]$EditorPid)
        $id = ([UedWin]::Menu([UedWin]::GetMenu($frame), '') -split "`n" | Where-Object { ($_ -split '\|', 2)[1] -eq 'File/Save As...' }) -replace '\|.*'
        [void][UedWin]::PostMessage($frame, 0x0111, [IntPtr][int]$id, [IntPtr]::Zero)
        $dlg = [IntPtr]::Zero
        for ($i = 0; $i -lt 40 -and $dlg -eq [IntPtr]::Zero; $i++) { Start-Sleep -Milliseconds 250; $dlg = [UedWin]::Dialog([uint32]$EditorPid, 'Save As') }
        if ($dlg -eq [IntPtr]::Zero) { throw 'Save As dialog did not open' }
        Start-Sleep 1
        $nameBox = [UedWin]::NameBox($dlg)
        if ($nameBox -eq [IntPtr]::Zero) { throw 'File name box not found' }
        [void][UedWin]::SendMessageTimeout($nameBox, 0x000C, [IntPtr]::Zero, $target, 2, 10000, [ref]$r)
        [void][UedWin]::PostMessage($dlg, 0x0111, [IntPtr]1, [IntPtr]::Zero)   # the Save button
        for ($i = 0; $i -lt 1200 -and -not (Test-Path $target); $i++) { Start-Sleep -Milliseconds 500 }
        if (-not (Test-Path $target)) { throw "Not saved: $target" }
        Start-Sleep -Milliseconds $PauseMs
        "sent: $line"; continue
    }
    if ($line -match '^@MENU (.+)$') {   # click a main menu item by its path, e.g. @MENU File/Save
        $want = $Matches[1]; $frame = [UedWin]::MainFrame([uint32]$EditorPid)
        $items = [UedWin]::Menu([UedWin]::GetMenu($frame), '') -split "`n" | Where-Object { $_ }
        $hit = @($items | Where-Object { ($_ -split '\|', 2)[1] -eq $want })
        if ($hit.Count -ne 1) { throw "Menu item '$want' not found once. File menu: $(($items | Where-Object { $_ -match '\|File/' }) -join '; ')" }
        [void][UedWin]::PostMessage($frame, 0x0111, [IntPtr][int]($hit[0] -split '\|')[0], [IntPtr]::Zero)   # WM_COMMAND
        Start-Sleep -Milliseconds $PauseMs
        "sent: $line"; continue
    }
    $before = Get-RunCount $line; $done = $false
    for ($try = 1; $try -le 3 -and -not $done; $try++) {
        [void][UedWin]::SendMessageTimeout($edit, 0x000C, [IntPtr]::Zero, $line, 2, 10000, [ref]$r)      # WM_SETTEXT
        [void][UedWin]::PostMessage($edit, 0x0100, [IntPtr]13, [IntPtr]0x001C0001)                       # WM_KEYDOWN, Enter
        [void][UedWin]::PostMessage($edit, 0x0101, [IntPtr]13, [IntPtr]::new(0xC01C0001L))               # WM_KEYUP, Enter
        Start-Sleep -Milliseconds $PauseMs
        # Check that the editor responds again, then that its log confirms the command.
        $ok = [UedWin]::SendMessageTimeout($edit, 0, [IntPtr]::Zero, [IntPtr]::Zero, 0, [uint32]($TimeoutPerCommandSec * 1000), [ref]$r)
        if ($ok -eq [IntPtr]::Zero -and (Get-Process -Id $EditorPid -ErrorAction SilentlyContinue)) { throw "Timed out on: $line" }
        for ($k = 0; $k -lt 10 -and -not $done; $k++) { if ((Get-RunCount $line) -gt $before) { $done = $true } else { Start-Sleep -Milliseconds 500 } }
    }
    if (-not $done) { throw "The editor never ran: $line" }
    "sent: $line"
}
