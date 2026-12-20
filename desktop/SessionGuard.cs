using System;
using System.Diagnostics;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Plumouse
{
    // Started only for an active cursor. A clean shutdown signals "done" before
    // closing the host. An unexpected exit signals the process handle instead.
    internal sealed class SessionGuard : IDisposable
    {
        readonly EventWaitHandle done;
        const string Prefix = @"Local\Plumouse.Cursor.";

        public SessionGuard()
        {
            string key = Guid.NewGuid().ToString("N");
            done = new EventWaitHandle(false, EventResetMode.ManualReset, Prefix + key);
            try
            {
                using (var ready = new EventWaitHandle(false, EventResetMode.ManualReset, Prefix + key + ".ready"))
                using (var parent = Process.GetCurrentProcess())
                using (var child = Process.Start(new ProcessStartInfo(parent.MainModule.FileName,
                    "--guard " + parent.Id + " " + key) {
                        UseShellExecute=false, CreateNoWindow=true, WindowStyle=ProcessWindowStyle.Hidden
                    }))
                {
                    if (!ready.WaitOne(4000)) throw new InvalidOperationException("未能启动指针恢复保护。");
                }
            }
            catch { Dispose(); throw; }
        }

        public static int Watch(string[] args, Func<bool> recover)
        {
            int id;
            Guid token;
            if (args.Length != 3 || !int.TryParse(args[1], out id) ||
                !Guid.TryParseExact(args[2],"N",out token)) return 1;
            var key = Prefix + token.ToString("N");
            try
            {
                using (var done = EventWaitHandle.OpenExisting(key))
                using (var ready = EventWaitHandle.OpenExisting(key+".ready"))
                using (var parent = Process.GetProcessById(id))
                using (var self = Process.GetCurrentProcess())
                using (var exited = new ManualResetEvent(false))
                {
                    if (self.SessionId != parent.SessionId || self.MainModule.FileName != parent.MainModule.FileName)
                        return 1;
                    exited.SafeWaitHandle = new SafeWaitHandle(parent.Handle, false);
                    ready.Set();
                    if (WaitHandle.WaitAny(new WaitHandle[]{done,exited}) == 1)
                        return recover() ? 0 : 2;
                    return 0;
                }
            }
            catch (Exception) { return 1; }
        }

        public void Dispose() { done.Set(); done.Dispose(); }
    }
}
