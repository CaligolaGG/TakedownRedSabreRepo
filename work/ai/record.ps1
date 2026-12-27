# Records what one program plays, and nothing else, into a wav file: record.ps1 -Out <file.wav> -Seconds 60 [-Name <process>]   (waits until the program runs)
param([Parameter(Mandatory)][string]$Out, [int]$Seconds = 60, [string]$Name = 'TakedownGame-Win64-Shipping', [int]$Id)
Add-Type -TypeDefinition @"
using System; using System.IO; using System.Runtime.InteropServices; using System.Threading;
public static class Loop {
  [Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport] public interface IClient {
    [PreserveSig] int Initialize(int mode, uint flags, long buf, long period, IntPtr fmt, IntPtr session); int GetBufferSize(out uint n); int GetStreamLatency(out long l); int GetCurrentPadding(out uint n);
    int IsFormatSupported(int m, IntPtr f, out IntPtr c); int GetMixFormat(out IntPtr f); int GetDevicePeriod(out long a, out long b); int Start(); int Stop(); int Reset(); int SetEventHandle(IntPtr h); int GetService(ref Guid id, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
  [Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport] public interface ICapture { int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong pos, out ulong time); int ReleaseBuffer(uint frames); int GetNextPacketSize(out uint n); }
  [Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport] public interface IOp { void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
  [Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport] public interface IDone { void ActivateCompleted(IOp op); }
  [Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown), ComImport] public interface IAgile {}
  public class Done : IDone, IAgile { public ManualResetEvent E = new ManualResetEvent(false); public void ActivateCompleted(IOp op) { E.Set(); } }
  [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = false)] static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string dev, ref Guid id, IntPtr prop, IDone done, out IOp op);
  public static void Record(int pid, string file, double seconds) {
    IntPtr par = Marshal.AllocHGlobal(12); Marshal.WriteInt32(par, 0, 1); Marshal.WriteInt32(par, 4, pid); Marshal.WriteInt32(par, 8, 0);      // only this program and what it started
    IntPtr v = Marshal.AllocHGlobal(24); for (int i = 0; i < 24; i++) Marshal.WriteByte(v, i, 0); Marshal.WriteInt16(v, 0, 65); Marshal.WriteInt32(v, 8, 12); Marshal.WriteIntPtr(v, 16, par);
    Guid g = typeof(IClient).GUID; Done d = new Done(); IOp op; ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref g, v, d, out op); d.E.WaitOne(5000);
    int hr; object o; op.GetActivateResult(out hr, out o); Marshal.ThrowExceptionForHR(hr); IClient c = (IClient)o;
    int rate = 48000; IntPtr f = Marshal.AllocHGlobal(18); Marshal.WriteInt16(f, 0, 1); Marshal.WriteInt16(f, 2, 2); Marshal.WriteInt32(f, 4, rate); Marshal.WriteInt32(f, 8, rate * 4); Marshal.WriteInt16(f, 12, 4); Marshal.WriteInt16(f, 14, 16); Marshal.WriteInt16(f, 16, 0);
    Marshal.ThrowExceptionForHR(c.Initialize(0, 0x20000, 2000000, 0, f, IntPtr.Zero)); g = typeof(ICapture).GUID; c.GetService(ref g, out o); ICapture q = (ICapture)o; c.Start();
    DateTime start = DateTime.UtcNow; long total = (long)(rate * seconds); short[] all = new short[total]; short[] buf = new short[1 << 20];
    int turn = 0;
    while ((DateTime.UtcNow - start).TotalSeconds < seconds) {
      if (++turn % 200 == 0) { try { System.Diagnostics.Process.GetProcessById(pid); } catch (ArgumentException) { break; } }
      Thread.Sleep(5); uint n; q.GetNextPacketSize(out n); long w = -1;
      while (n > 0) { IntPtr p; uint frames, flags; ulong a, b; q.GetBuffer(out p, out frames, out flags, out a, out b);
        if (w < 0) w = (long)((DateTime.UtcNow - start).TotalSeconds * rate) - frames;
        if ((flags & 2) == 0) { Marshal.Copy(p, buf, 0, (int)frames * 2); for (int i = 0; i < frames; i++) { long at = w + i; if (at >= 0 && at < total) all[at] = (short)Math.Max(-32000, Math.Min(32000, (buf[2 * i] + buf[2 * i + 1]) * 3)); } }
        w += frames; q.ReleaseBuffer(frames); q.GetNextPacketSize(out n); }
    }
    c.Stop();
    using (var s = new BinaryWriter(File.Create(file))) { s.Write(0x46464952); s.Write((int)(36 + total * 2)); s.Write(0x45564157); s.Write(0x20746d66); s.Write(16); s.Write((short)1); s.Write((short)1); s.Write(rate); s.Write(rate * 2); s.Write((short)2); s.Write((short)16); s.Write(0x61746164); s.Write((int)(total * 2)); foreach (short x in all) s.Write(x); }
  }
}
"@
$end = (Get-Date).AddSeconds($Seconds)
while (-not ($p = if ($Id) { Get-Process -Id $Id } else { Get-Process $Name -ErrorAction SilentlyContinue | Select-Object -First 1 })) { if ((Get-Date) -gt $end) { 'the program did not start'; exit 1 }; Start-Sleep -Milliseconds 300 }
Start-Sleep 1; [Loop]::Record($p.Id, $Out, [Math]::Max(5, ($end - (Get-Date)).TotalSeconds)); 'recorded'
