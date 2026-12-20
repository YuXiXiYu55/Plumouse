using System;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;

namespace Plumouse
{
    internal partial class NativeTests
    {
        // A 30 Hz sheet used to repeat every other sample during the fastest
        // part of an impact. Compare rendered pixels with movement disabled.
        static void ImpactMotion()
        {
            using (var image=new Bitmap(400,400))
            using (var g=Graphics.FromImage(image))
            for (int i=0;i<Assets.Themes.Length;i++)
            {
                var c=Sample(i);
                c.trail=false;
                using (var fx=new Effects(c,1))
                {
                    var p=new Point(200,200);
                    fx.Press(p,0);
                    fx.Release(p,0);
                    int changes=0, previous=0;
                    for (int f=0;f<=12;f++)
                    {
                        long now=(f*1000+59)/60;
                        Check(!fx.Bounds(now).IsEmpty,"visible impact");
                        g.Clear(Color.Transparent);
                        fx.Draw(g,now);
                        int hash=0;
                        for (int y=40;y<360;y+=7)
                            for (int x=40;x<360;x+=7)
                                hash=unchecked(hash*31+image.GetPixel(x,y).ToArgb());
                        if (f>0 && hash!=previous) changes++;
                        previous=hash;
                    }
                    Check(changes==12,c.Art.name+" impact advances every 1/60 s, changes in 200 ms = "+changes);
                }
            }
            Console.WriteLine("PASS smooth impact onset for all themes");
        }

        static double P95(double[] times,int count)
        {
            Array.Sort(times,0,count);
            return times[(int)Math.Ceiling(count*.95)-1];
        }

        // Include message dispatch and real waiting between frames. The layer
        // stays beyond the rightmost monitor. No real mouse input is read.
        static void FrameTiming(int left)
        {
            using (var form=new Form())
            using (var layer=new Layer())
            using (var fx=new Effects(Sample(0),1.25f))
            using (var timeout=new Timer {Interval=3500})
            using (var frames=new FrameClock(form))
            {
                var handle=form.Handle;
                var intervals=new System.Collections.Generic.List<double>();
                var clock=new Stopwatch();
                var p=new Point(left,640);
                int presses=0;
                double previous=0;
                bool done=false;
                timeout.Tick+=delegate { Application.ExitThread(); };
                frames.Tick+=delegate {
                    long now=clock.ElapsedMilliseconds;
                    if (now>=1200)
                    {
                        frames.Stop();
                        done=true;
                        Application.ExitThread();
                        return;
                    }
                    if (now>=presses*100) { fx.Press(p,now); presses++; }
                    if (now%100>=35) fx.Release(p,now);
                    var rect=fx.Bounds(now);
                    fx.Draw(layer.Begin(rect),now);
                    layer.Present(rect);
                    double stamp=clock.Elapsed.TotalMilliseconds;
                    intervals.Add(stamp-previous);
                    previous=stamp;
                };
                timeout.Start();
                clock.Start();
                fx.Press(p,0);presses++;
                frames.Start();
                Application.Run();
                Check(done && presses==12,"timer completed 12 clicks");
                double p95=P95(intervals.ToArray(),intervals.Count);
                Console.WriteLine("timed replay {0} updates in 1200 ms, first {1:F2} ms, interval p95 {2:F2} ms",
                    intervals.Count,intervals[0],p95);
                Check(intervals.Count>=65 && intervals[0]<16.67 && p95<25,"prompt first frame and regular submissions");
            }
        }

        // Optional offscreen benchmark. Replay identical input at fixed
        // timestamps, measuring CPU work and Win32 submission, not display FPS.
        static int FrameBench()
        {
            int left=SystemInformation.VirtualScreen.Right+1000;
            foreach (var mode in new[]{"single","repeat","moving","large"})
            {
                var c=Sample(0);
                if (mode=="large") { c.power=2; c.size=96; }
                var clock=Stopwatch.StartNew();
                using (var fx=new Effects(c,mode=="large"?2:1.25f))
                using (var layer=new Layer())
                {
                    double setup=clock.Elapsed.TotalMilliseconds;
                    const int count=72;
                    var begin=new double[count];
                    var draw=new double[count];
                    var present=new double[count];
                    var total=new double[count];
                    int slow=0, rendered=0;
                    for (int f=0;f<count;f++)
                    {
                        long now=(f*1000+59)/60;
                        int dx=mode=="moving"?(int)(Math.Sin(f*.1)*390):0;
                        var point=new Point(left+dx,640);
                        clock.Restart();
                        if (f==0 || (mode!="single" && f%6==0)) fx.Press(point,now);
                        if (f%6==2) fx.Release(point,now);
                        if (mode=="moving") fx.Move(point,now);
                        var rect=fx.Bounds(now);
                        if (rect.IsEmpty) { layer.Hide();continue; }
                        var g=layer.Begin(rect);
                        int i=rendered++;
                        begin[i]=clock.Elapsed.TotalMilliseconds;
                        fx.Draw(g,now);
                        double painted=clock.Elapsed.TotalMilliseconds;
                        layer.Present(rect);
                        total[i]=clock.Elapsed.TotalMilliseconds;
                        draw[i]=painted-begin[i];
                        present[i]=total[i]-painted;
                        if (total[i]>1000.0/60) slow++;
                    }
                    Check(rendered>0 && (mode=="single" || rendered==count),"visible frames for "+mode);
                    double first=total[0];
                    double p95=P95(total,rendered);
                    Console.WriteLine("{0} setup {1:F2} first {2:F2} p95 begin {3:F2} draw {4:F2} submit {5:F2} total {6:F2} max {7:F2} ms over 16.67 ms {8}/{9}",
                        mode,setup,first,P95(begin,rendered),P95(draw,rendered),P95(present,rendered),p95,total[rendered-1],slow,rendered);
                    Check(p95<1000.0/60,mode+" p95 exceeds a 60 Hz frame budget");
                }
            }
            FrameTiming(left);
            return 0;
        }
    }
}
