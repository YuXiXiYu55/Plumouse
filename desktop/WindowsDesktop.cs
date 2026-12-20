using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Plumouse
{
    internal sealed class WindowsDesktop : NativeWindow, IDesktop
    {
        const int WM_INPUT=0xff, WM_HOTKEY=0x312, HotkeyId=91;
        const int OCR_NORMAL=32512, SPI_SETCURSORS=0x57;
        [StructLayout(LayoutKind.Sequential)]
        struct Device { public ushort page, usage; public uint flags; public IntPtr target; }
        // This target is x64 only. RAWINPUTHEADER is 24 bytes. The button flags
        // are the low word of the union at offset 4 in RAWMOUSE.
        [StructLayout(LayoutKind.Explicit, Size=48)]
        struct MouseInput
        {
            [FieldOffset(0)] public uint type;
            [FieldOffset(28)] public ushort buttons;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct CursorInfo { public int size, flags; public IntPtr cursor; public Point point; }
        [DllImport("user32.dll",SetLastError=true)]
        static extern bool RegisterRawInputDevices(ref Device device, uint count, uint size);
        [DllImport("user32.dll")]
        static extern uint GetRawInputData(IntPtr input, uint command, out MouseInput data, ref uint size, uint header);
        [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CursorInfo info);
        [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
        [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
        [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr h);
        [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint modifiers, uint key);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
        [DllImport("user32.dll",SetLastError=true)] static extern bool SetSystemCursor(IntPtr cursor,uint id);
        [DllImport("user32.dll",SetLastError=true,CharSet=CharSet.Unicode)]
        static extern bool SystemParametersInfo(uint action,uint param,IntPtr value,uint flags);

        readonly Stopwatch clock=Stopwatch.StartNew();
        readonly FrameClock frames;
        readonly Form owner;
        readonly Action<string> restore;
        SessionGuard guard;
        Layer layer;
        Effects effects;
        bool listening, pending;
        public bool Hotkey { get; private set; }

        public WindowsDesktop(Form owner, Action<string> restore)
        {
            this.owner=owner; this.restore=restore;
            CreateHandle(new CreateParams {Parent=new IntPtr(-3)}); // HWND_MESSAGE
            frames=new FrameClock(owner);
            frames.Tick+=(s,e)=>Render();
        }
        void Listen(bool on)
        {
            if (on==listening) return;
            // Only the mouse usage, without capture or suppression of legacy events.
            var device=new Device {page=1,usage=2,flags=on?0x100u:1u,target=on?Handle:IntPtr.Zero};
            if (!RegisterRawInputDevices(ref device,1,(uint)Marshal.SizeOf(device)))
            {
                if (on) throw new Win32Exception();
                return;
            }
            listening=on;
        }
        public void Apply(Configuration config)
        {
            float scale=Math.Max(1,GetDpiForWindow(owner.Handle)/96f);
            int pixels=Math.Min(256,(int)Math.Round(config.size*scale));
            var next=new Effects(config,scale);
            var cursor=IntPtr.Zero;
            bool previous=listening;
            try
            {
                cursor=CursorArt.Create(config,pixels);
                if (next.WantsMouse) Listen(true);
                if (layer==null && (config.trail || config.effects)) layer=new Layer();
                if (guard==null) guard=new SessionGuard();
                // Windows takes ownership of this fresh handle. Never hand it
                // the shared cursor returned by LoadCursor.
                if (!SetSystemCursor(cursor,OCR_NORMAL)) throw new Win32Exception();
                cursor=IntPtr.Zero;
            }
            catch
            {
                if (cursor!=IntPtr.Zero) CursorArt.DestroyCursor(cursor);
                next.Dispose();
                Listen(previous);
                if (effects==null) Stop();
                throw;
            }
            frames.Stop();pending=false;
            if (layer!=null) layer.Hide();
            if (effects!=null) effects.Dispose();
            effects=next;
            if (!effects.WantsMouse) Listen(false);
            if (!Hotkey) Hotkey=RegisterHotKey(Handle,HotkeyId,0x4003,0x78); // Ctrl+Alt+F9
        }
        public static bool ReloadScheme()
        {
            // No SPIF_UPDATEINIFILE, no registry writes.
            return SystemParametersInfo(SPI_SETCURSORS,0,IntPtr.Zero,0);
        }
        public void Restore()
        {
            if (effects==null) return;
            if (!ReloadScheme()) throw new Win32Exception();
            Stop();
        }
        void Stop()
        {
            if (guard!=null) { guard.Dispose();guard=null; }
            if (Hotkey) UnregisterHotKey(Handle,HotkeyId);
            Hotkey=false;
            Listen(false);
            frames.Stop();pending=false;
            if (layer!=null) { layer.Dispose();layer=null; }
            if (effects!=null) { effects.Dispose();effects=null; }
        }
        bool Position(out Point point)
        {
            var info=new CursorInfo {size=Marshal.SizeOf(typeof(CursorInfo))};
            bool visible=GetCursorInfo(ref info) && info.flags==1;
            point=info.point;
            return visible && (!owner.Visible || GetAncestor(WindowFromPoint(point),2)!=owner.Handle);
        }
        protected override void WndProc(ref Message m)
        {
            if (m.Msg==WM_HOTKEY && m.WParam.ToInt32()==HotkeyId && Hotkey)
                restore("已通过快捷键恢复系统指针");
            if (m.Msg==WM_INPUT && effects!=null && listening)
            {
                MouseInput input;
                uint size=48;
                if (GetRawInputData(m.LParam,0x10000003,out input,ref size,24)==48 && input.type==0)
                    Mouse(input.buttons);
            }
            base.WndProc(ref m);
        }
        void Mouse(int flags)
        {
            // Coalesce high-rate mouse movement, but process every button edge.
            if ((flags & 15)!=0)
            {
                Point p;
                if (Position(out p))
                {
                    if ((flags & 5)!=0) effects.Press(p,clock.ElapsedMilliseconds);
                    if ((flags & 10)!=0) effects.Release(p,clock.ElapsedMilliseconds);
                }
                else effects.Cancel();
            }
            else if (!effects.Moving) return;
            pending=true;
            if (layer!=null && !frames.Enabled) frames.Start();
        }
        void Render()
        {
            if (effects==null || layer==null) return;
            try
            {
                long now=clock.ElapsedMilliseconds;
                if (pending && effects.Moving)
                {
                    Point p;
                    if (Position(out p)) effects.Move(p,now);
                    else effects.Cancel();
                }
                pending=false;
                var rect=effects.Bounds(now);
                if (rect.IsEmpty) { frames.Stop();layer.Hide();return; }
                effects.Draw(layer.Begin(rect),now);
                layer.Present(rect);
            }
            catch (Exception)
            {
                frames.Stop();layer.Hide();
                restore("绘制特效失败，已恢复系统指针");
            }
        }
        public void Dispose()
        {
            if (effects!=null && !ReloadScheme())
            {
                // Keep the guard armed for one final attempt after process exit.
                guard=null;
            }
            Stop();frames.Dispose();DestroyHandle();
        }
    }
}
