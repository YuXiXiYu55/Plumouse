using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

namespace Plumouse
{
    // WM_TIMER can be delayed by a busy input queue. Wake the UI thread at
    // the next frame deadline without changing the system timer resolution.
    internal sealed class FrameClock : IDisposable
    {
        sealed class WakeTimer : WaitHandle
        {
            [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]
            static extern SafeWaitHandle CreateWaitableTimerEx(IntPtr attributes,string name,uint flags,uint access);
            public WakeTimer()
            {
                // HIGH_RESOLUTION, SYNCHRONIZE | TIMER_MODIFY_STATE
                SafeWaitHandle=CreateWaitableTimerEx(IntPtr.Zero,null,2,0x100002);
            }
        }
        [DllImport("kernel32.dll")]
        static extern bool SetWaitableTimer(SafeWaitHandle timer,ref long due,int period,IntPtr callback,IntPtr arg,bool resume);
        [DllImport("kernel32.dll")]
        static extern bool CancelWaitableTimer(SafeWaitHandle timer);

        readonly Control owner;
        readonly WakeTimer timer=new WakeTimer();
        readonly RegisteredWaitHandle wait;
        readonly System.Windows.Forms.Timer fallback=new System.Windows.Forms.Timer {Interval=15};
        readonly Action dispatch;
        readonly long period=Stopwatch.Frequency/60;
        long next;
        int posted;
        public bool Enabled { get; private set; }
        public event EventHandler Tick;

        public FrameClock(Control owner)
        {
            this.owner=owner;
            dispatch=Frame;
            if (!timer.SafeWaitHandle.IsInvalid)
                wait=ThreadPool.RegisterWaitForSingleObject(timer,Post,null,Timeout.Infinite,false);
            fallback.Tick+=delegate { if (Enabled) Tick(this,EventArgs.Empty); };
        }
        public void Start()
        {
            if (Enabled) return;
            Enabled=true;
            next=Stopwatch.GetTimestamp();
            Post(null,false); // First frame immediately after processing the input.
        }
        void Post(object state,bool timedOut)
        {
            if (Interlocked.Exchange(ref posted,1)!=0) return;
            try { owner.BeginInvoke(dispatch); }
            catch (InvalidOperationException) { Interlocked.Exchange(ref posted,0); }
        }
        void Frame()
        {
            Interlocked.Exchange(ref posted,0);
            if (!Enabled || fallback.Enabled) return;
            long start=Stopwatch.GetTimestamp();
            if (start>=next-Stopwatch.Frequency/1000)
            {
                Tick(this,EventArgs.Empty);
                if (!Enabled) return;
                next+=period;
            }
            // Account for drawing time, and skip missed deadlines without
            // queuing a burst of stale frames after a stall.
            long now=Stopwatch.GetTimestamp();
            if (next<now) next=now;
            long due=-Math.Max(1,(next-now)*TimeSpan.TicksPerSecond/Stopwatch.Frequency);
            if (wait==null || !SetWaitableTimer(timer.SafeWaitHandle,ref due,0,IntPtr.Zero,IntPtr.Zero,false))
                fallback.Start();
        }
        public void Stop()
        {
            if (!Enabled) return;
            Enabled=false;
            fallback.Stop();
            if (wait!=null) CancelWaitableTimer(timer.SafeWaitHandle);
        }
        public void Dispose()
        {
            Stop();
            if (wait!=null) wait.Unregister(null);
            timer.Dispose();
            fallback.Dispose();
        }
    }
}
