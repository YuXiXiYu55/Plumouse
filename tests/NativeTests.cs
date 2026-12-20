using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

namespace Plumouse
{
    internal partial class NativeTests
    {
        [StructLayout(LayoutKind.Sequential)]
        struct IconInfo { public int icon, x, y; public IntPtr mask, color; }
        [DllImport("user32.dll", SetLastError=true)]
        static extern bool GetIconInfo(IntPtr icon, out IconInfo info);
        [DllImport("gdi32.dll")]
        static extern bool DeleteObject(IntPtr h);
        [DllImport("user32.dll", SetLastError=true)]
        static extern bool DrawIconEx(IntPtr dc, int x, int y, IntPtr cursor, int w, int h, int frame, IntPtr brush, uint flags);

        static void Check(bool state, string name)
        {
            if (!state) throw new Exception("FAIL " + name);
        }

        internal static Configuration Sample(int theme)
        {
            return new Configuration { theme=theme,size=56,power=1,length=6,volume=45,trail=true,effects=true };
        }
        static void Handle(Configuration config, int size)
        {
            var handle = CursorArt.Create(config,size);
            try
            {
                IconInfo info;
                if (!GetIconInfo(handle,out info)) throw new Win32Exception();
                try
                {
                    Check(info.icon == 0 && info.x == CursorArt.Hotspot(config.Art.tip[0], size) &&
                          info.y == CursorArt.Hotspot(config.Art.tip[1],size),
                          config.Art.name+" hotspot at "+size+", actual "+info.x+","+info.y);
                    using (var image = Image.FromHbitmap(info.color))
                        Check(image.Width == size && image.Height == size,"native dimensions "+image.Size);
                }
                finally { DeleteObject(info.color); DeleteObject(info.mask); }
                using (var bitmap = new Bitmap(size*2,size))
                {
                    using (var g=Graphics.FromImage(bitmap))
                    {
                        g.Clear(Color.FromArgb(12,18,23));
                        var dc=g.GetHdc();
                        try
                        {
                            Check(DrawIconEx(dc,0,0,handle,size,size,0,IntPtr.Zero,3),"first frame");
                            if (!config.calm)
                                Check(DrawIconEx(dc,size,0,handle,size,size,8,IntPtr.Zero,3),"animation frame");
                        }
                        finally { g.ReleaseHdc(dc); }
                    }
                    int changed=0, visible=0;
                    for (int y=0; y<size; y++)
                        for (int x=0; x<size; x++)
                        {
                            if(bitmap.GetPixel(x,y).GetBrightness()>.25) visible++;
                            if(bitmap.GetPixel(x,y)!=bitmap.GetPixel(size+x,y)) changed++;
                        }
                    Check(visible > size*size/30,"empty cursor");
                    Check(config.calm || changed>0,"no movement between frames");
                }
            }
            finally { CursorArt.DestroyCursor(handle); }
        }

        class Fake : IDesktop
        {
            public int applied, restored;
            public bool fail;
            public bool Hotkey { get { return false; } }
            public void Apply(Configuration c) { if (fail) throw new Win32Exception(); applied++; }
            public void Restore() { if (fail) throw new Win32Exception(); restored++; }
            public void Dispose() { }
        }

        static void MustReject(Action action)
        {
            try { action(); }
            catch (ArgumentException) { return; }
            catch (Win32Exception) { return; }
            throw new Exception("expected rejection");
        }

        static void SessionBehavior()
        {
            var fake = new Fake();
            long clock=0;
            using (var session=new Session(fake,()=>clock))
            {
                Check(fake.applied==0 && session.Active==null,"opt in");
                foreach (var invalidate in new Action<Configuration>[] {c=>c.theme=Assets.Themes.Length,c=>c.theme=-1,c=>c.size=25,
                    c=>c.size=20,c=>c.size=100,c=>c.volume=0,c=>c.volume=101,c=>c.length=10,
                    c=>c.length=0,c=>c.power=-1,c=>c.power=3,c=>c.calm=true})
                {
                    var invalid=Sample(1);invalidate(invalid);
                    MustReject(()=>session.Apply(invalid,false));
                }
                Check(fake.applied==0,"invalid requests blocked");
                session.Apply(Sample(0),true);
                MustReject(()=>session.Apply(Sample(1),true));
                clock=14999;
                Check(session.TrialMs==1 && !session.Expire(),"trial duration");
                clock++;
                Check(session.Expire() && session.Active==null && fake.restored==1,"trial restore");
                session.Restore();
                Check(fake.restored==1,"no extra restore");
                session.Apply(Sample(1),true);
                session.Apply(Sample(2),false);
                clock+=60000;
                Check(!session.Expire() && session.Active.theme==2,"confirm trial");
                fake.fail=true;
                MustReject(()=>session.Apply(Sample(3),false));
                MustReject(()=>session.Restore());
                Check(session.Active.theme==2,"preserve state on failure");
                fake.fail=false;
            }
            Check(fake.restored==2,"restore on exit");
            fake.fail=false;
            using (var session=new Session(fake,()=>clock))
            {
                session.Apply(Sample(0),true);
                clock+=Session.TrialLength;
                fake.fail=true;
                MustReject(()=>session.Expire());
                fake.fail=false;
                Check(session.RecoveryRequired && !session.IsTrial && session.Active!=null && !session.Expire(),
                      "failed expiry must stop automatic retries and keep manual recovery available");
                session.Restore();
                Check(!session.RecoveryRequired && fake.restored==3 && session.Active==null,"manual retry after failed expiry");
            }
        }
        static void KeepBehavior()
        {
            var fake=new Fake();
            long clock=0;
            using (var session=new Session(fake,()=>clock))
            {
                Check(!session.KeepTrial(),"no trial to keep");
                session.Apply(Sample(3),true);
                clock=Session.TrialLength-1;
                Check(session.KeepTrial() && !session.IsTrial && fake.applied==1,"keep without reapplying");
                clock+=1000;
                Check(!session.Expire() && session.Active.theme==3,"kept past deadline");
                session.Restore();
                session.Apply(Sample(1),true);
                clock+=Session.TrialLength;
                Check(!session.KeepTrial() && !session.KeepTrial() && session.Active==null &&
                      fake.restored==2 && fake.applied==2,"late confirmation never reapplies");
            }
        }
        static void EffectsBehavior()
        {
            using (var canvas=new Bitmap(Assets.Themes.Length*320,470))
            using (var g=Graphics.FromImage(canvas))
            {
                g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                g.Clear(Color.FromArgb(13,15,20));
                for (int i=0;i<Assets.Themes.Length;i++)
                {
                    var c=Sample(i);
                    using (var audio=Effects.Chime(c))
                    using (var player=new System.Media.SoundPlayer(audio))
                    {
                        player.Load();
                        Check(player.IsLoadCompleted && audio.Length>6000,"audio buffer");
                    }
                    int x=i*320+160;
                    using (var fx=new Effects(c,1))
                    {
                        Check(fx.Bounds(0).IsEmpty,"idle");
                        for (int j=0;j<13;j++) fx.Move(new Point(x-140+j*11,225-j*6),j*15);
                        int y=c.Art.charged!=null?200:145;
                        fx.Press(new Point(x,y),185);
                        if (c.Art.charged!=null) fx.Release(new Point(x,y),195);
                        var bounds=fx.Bounds(348);
                        Check(bounds.Contains(x,y) && bounds.Width<=1600,"active bounds");
                        fx.Draw(g,348);
                        Check(canvas.GetPixel(x,y).GetBrightness()>.15,"effect pixels");
                        if (c.Art.charged!=null) fx.Press(new Point(x,150),360);
                        fx.Release(new Point(x,150),900);
                        Check(fx.Bounds(1500).Contains(x,150),"charged release");
                        Check(fx.Bounds(2200).IsEmpty,"idle after effect");
                    }
                    c.effects=false;c.length=9;
                    using (var trail=new Effects(c,1))
                    {
                        trail.Press(new Point(x-132,416),0);
                        for (int j=1;j<=22;j++)
                            trail.Move(new Point(x-132+12*j,416+(int)(18*Math.Sin(j*.27))),j*15);
                        Check(trail.Bounds(330).Contains(x+132,416+(int)(18*Math.Sin(22*.27))),"trail bounds");
                        trail.Draw(g,330);
                        Check(canvas.GetPixel(x+108,402).GetBrightness()>.35,"trail renders without impacts");
                        trail.Release(new Point(x+132,411),340);
                        Check(trail.Bounds(680).IsEmpty,"trail fades after release");
                    }
                    c.trail=false;
                    using (var disabled=new Effects(c,1))
                    {
                        disabled.Press(new Point(4,4),0);
                        Check(!disabled.WantsMouse && disabled.Bounds(100).IsEmpty,"everything off");
                    }
                    c.effects=true;
                    using (var stationary=new Effects(c,1))
                    {
                        stationary.Press(new Point(200,200),0);
                        stationary.Release(new Point(200,200),50);
                        stationary.Move(new Point(720,200),80);
                        var area=stationary.Bounds(150);
                        Check(area.Contains(200,200) && !area.Contains(720,200),
                              c.Art.name+" impact stays at click when pointer moves");
                    }
                    var h=CursorArt.Create(c,78);
                    try
                    {
                        var dc=g.GetHdc();
                        try { Check(DrawIconEx(dc,x-39,282,h,78,78,0,IntPtr.Zero,3),"sample"); }
                        finally { g.ReleaseHdc(dc); }
                    }
                    finally { CursorArt.DestroyCursor(h); }
                }
                canvas.Save(".build/native-effects.png",System.Drawing.Imaging.ImageFormat.Png);
            }
            Console.WriteLine("PASS stationary impacts, themed trails, charged release, idle, chimes");
        }
        static int VisiblePixels(Bitmap image,Rectangle box)
        {
            int count=0;
            for (int y=box.Top;y<box.Bottom;y++)
                for (int x=box.Left;x<box.Right;x++)
                    if (image.GetPixel(x,y).A>60) count++;
            return count;
        }
        static void ReleaseGestures()
        {
            var point=new Point(200,200);
            var area=new Rectangle(0,0,400,400);
            var upper=new Rectangle(0,0,400,120);
            using (var image=new Bitmap(400,400))
            using (var g=Graphics.FromImage(image))
            foreach (int theme in new[]{4,5})
            {
                var c=Sample(theme);
                c.trail=false;
                c.size=96;
                using (var fx=new Effects(c,1))
                {
                    fx.Press(point,0);
                    g.Clear(Color.Transparent);
                    fx.Draw(g,80);
                    Check(VisiblePixels(image,area)==0,"no impact before release");
                    fx.Draw(g,855);
                    Check(VisiblePixels(image,new Rectangle(145,150,55,130))>30 &&
                          VisiblePixels(image,new Rectangle(200,150,55,130))>30,"two-sided hold "+c.Art.name);
                    fx.Move(new Point(209,200),870);
                    fx.Release(point,900);
                    Check(fx.Bounds(900).IsEmpty,"returning after drag does not fire");
                    fx.Press(point,950);
                    fx.Release(new Point(200,214),970);
                    Check(fx.Bounds(970).IsEmpty,"release outside threshold");
                    fx.Press(point,1000);
                    fx.Release(point,1050);
                    g.Clear(Color.Transparent);
                    fx.Draw(g,1170);
                    int single=VisiblePixels(image,upper);
                    Check(single>0,"single tap paints above hotspot");
                    if (theme==4)
                    {
                        fx.Press(point,1200);
                        fx.Release(point,1250);
                        g.Clear(Color.Transparent);
                        fx.Draw(g,1370);
                        Check(VisiblePixels(image,upper)>single*1.25,"double tap adds lightning branches");
                    }
                    Check(fx.Bounds(2300).IsEmpty,"short taps expire");
                    fx.Press(point,2400);
                    fx.Release(point,3300);
                    g.Clear(Color.Transparent);
                    fx.Draw(g,3420);
                    Check(VisiblePixels(image,upper)>single*1.25,"charged burst exceeds tap "+c.Art.name);
                    Check(fx.Bounds(4300).IsEmpty,"charge expires");
                }
                c.calm=true;
                using (var fx=new Effects(c,1))
                {
                    fx.Press(point,0);
                    Check(fx.Bounds(900).IsEmpty,"reduced motion skips charge");
                    fx.Release(point,901);
                    Check(!fx.Bounds(902).IsEmpty && fx.Bounds(1201).IsEmpty,"brief reduced motion feedback");
                }
            }
            Console.WriteLine("PASS deferred hits, hold, double lightning, stronger release, drag cancel and reduced motion");
        }
        static int RunTestGuard(string[] args)
        {
            string name=Environment.GetEnvironmentVariable("PLUMOUSE_TEST_EVENT");
            if (String.IsNullOrEmpty(name)) return 1;
            if (args[0]=="--guard")
                return SessionGuard.Watch(args,delegate {
                    using (var seen=EventWaitHandle.OpenExisting(name)) seen.Set();
                    return true;
                });
            var guard=new SessionGuard();
            if (args[0]=="--clean") guard.Dispose();
            return 0;
        }
        static void Protection()
        {
            foreach (var mode in new[]{"--clean","--abrupt"})
            {
                var name=@"Local\Plumouse.Test."+Guid.NewGuid().ToString("N");
                using (var seen=new EventWaitHandle(false,EventResetMode.ManualReset,name))
                {
                    var start=new ProcessStartInfo(typeof(NativeTests).Assembly.Location,mode) {
                        UseShellExecute=false,CreateNoWindow=true
                    };
                    start.EnvironmentVariables["PLUMOUSE_TEST_EVENT"]=name;
                    using (var p=Process.Start(start))
                    {
                        Check(p.WaitForExit(6000) && p.ExitCode==0,"guard parent");
                        Check(seen.WaitOne(mode=="--clean"?300:3000)==(mode=="--abrupt"),"guard "+mode);
                    }
                }
            }
            Console.WriteLine("PASS process guard (clean / unexpected shutdown, simulated recovery)");
        }
        [STAThread]
        public static int Main(string[] args)
        {
            try
            {
                if (args.Length!=0)
                {
                    if (args[0]=="--window") return WindowSmoke();
                    if (args[0]=="--frames") return FrameBench();
                    if (args[0]=="--live-blade-15s") return LiveTrial();
                    if (args[0]=="--guard" && Environment.GetEnvironmentVariable("PLUMOUSE_LIVE_TEST")=="1")
                        return SessionGuard.Watch(args,WindowsDesktop.ReloadScheme);
                    return RunTestGuard(args);
                }
                SessionBehavior();
                KeepBehavior();
                Console.WriteLine("PASS lifecycle, validation, trial, keep, late confirmation, rollback, exit");
                Check(Assets.Themes.Length==6,"six themes");
                for (int theme=0; theme<Assets.Themes.Length; theme++)
                {
                    var c=Sample(theme);
                    foreach (bool calm in new[]{false,true})
                    {
                        c.calm=calm; c.trail=!calm;
                        foreach (int n in new[]{24,56,96,120,144,192}) Handle(c,n);
                    }
                    Console.WriteLine("PASS " + c.Art.name + " animated/static, pixels and hotspots");
                }
                EffectsBehavior();
                ReleaseGestures();
                ImpactMotion();
                Protection();
                return 0;
            }
            catch (Exception e) { Console.Error.WriteLine(e); return 1; }
        }
    }
}
