using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Media;

namespace Plumouse
{
    internal sealed class Effects : IDisposable
    {
        struct PointAt
        {
            public Point p;
            public long time;
            public int radius;
            public int[][] frames;
        }
        readonly List<PointAt> trail = new List<PointAt>();
        readonly List<PointAt> hits = new List<PointAt>();
        readonly Color accent, light, glow;
        readonly Configuration config;
        readonly float scale;
        readonly int trailLife;
        readonly Bitmap burst, marks, charging;
        readonly SoundPlayer chime;
        readonly MemoryStream wav;
        long pressed=-1, lastHit=-1000, lastMark=-1000;
        Point tip, origin, priorTap;
        long tapTime=-1000;
        bool OnRelease { get { return config.Art.charged!=null; } }

        public Effects(Configuration config, float scale)
        {
            this.config=config;
            this.scale=scale;
            accent=ColorTranslator.FromHtml(config.Art.hue);
            light=ColorTranslator.FromHtml(config.Art.light);
            glow=ColorTranslator.FromHtml(config.Art.a);
            trailLife=55+config.length*31;
            try
            {
                if (config.effects && !config.calm)
                {
                    burst=LoadSheet("burst"+config.theme+".png");
                    if (OnRelease) charging=LoadSheet("hold"+config.theme+".png");
                }
                if (config.trail)
                    marks=LoadSheet("trail"+config.theme+".png");
                if (config.sound)
                {
                    wav=Chime(config);
                    chime=new SoundPlayer(wav);
                    chime.Load();
                }
            }
            catch { Dispose(); throw; }
        }
        // Decode and premultiply once on apply, before any input arrives.
        static Bitmap LoadSheet(string name)
        {
            using (var stream=Assets.Open(name))
            using (var source=new Bitmap(stream))
            {
                var pixels=new Bitmap(source.Width,source.Height,PixelFormat.Format32bppPArgb);
                try
                {
                    using (var g=Graphics.FromImage(pixels))
                    {
                        g.CompositingMode=CompositingMode.SourceCopy;
                        g.DrawImageUnscaled(source,0,0);
                    }
                    return pixels;
                }
                catch { pixels.Dispose();throw; }
            }
        }
        public bool WantsMouse { get { return config.trail || config.effects || config.sound; } }
        public bool Moving { get { return config.trail || (pressed>=0 && (config.effects || OnRelease)); } }

        bool Near(Point a,Point b,double radius)
        {
            double dx=a.X-b.X, dy=a.Y-b.Y;
            return dx*dx+dy*dy<=radius*radius*scale*scale;
        }

        public void Move(Point point,long now)
        {
            tip=point;
            if (OnRelease && pressed>=0 && !Near(origin,tip,8)) Cancel();
            if (!config.trail) return;
            if (trail.Count>0)
            {
                var prior=trail[trail.Count-1];
                if (now-prior.time>115 || Math.Abs(prior.p.X-point.X)>380*scale ||
                    Math.Abs(prior.p.Y-point.Y)>380*scale) trail.Clear();
                else if (prior.p==point || now-prior.time<7) return;
            }
            // Space the marks by time so high polling rates do not flood the trail.
            int radius=0;
            if (trail.Count>0 && now-lastMark>=50)
            {
                radius=(int)((pressed<0?13:18)*scale);
                lastMark=now;
            }
            trail.Add(new PointAt {p=point,time=now,radius=radius});
            if (trail.Count>56) trail.RemoveAt(0);
        }
        public void Press(Point point,long now)
        {
            Move(point,now);
            pressed=now;
            origin=point;
            if (!OnRelease) Impact(now,now-lastHit<300 ? 1.26 : 1,config.Art.impacts);
        }
        public void Release(Point point,long now)
        {
            if (pressed<0) return;
            Move(point,now);
            if (pressed<0) return; // Release itself can cross the drag threshold.
            long duration=now-pressed;
            pressed=-1;
            if (OnRelease)
            {
                bool chain=config.Art.chain!=null && duration<230 && now-tapTime<=335 && Near(tip,priorTap,24);
                tapTime=chain || duration>=230 ? -1000 : now;
                priorTap=tip;
                double energy=Math.Max(0,Math.Min(1,(duration-160)/695.0));
                bool charged=energy>=.5;
                // Scale within each sequence. A full hold also adds branches
                // or droplets that are absent from a normal tap.
                double strength=charged ? .8+.2*energy : 1+.36*energy;
                Impact(now,strength,chain ? config.Art.chain : charged ? config.Art.charged : config.Art.impacts);
            }
            else if (duration>=345) Impact(now,1+Math.Min(.62,(duration-270)/1100.0),config.Art.impacts);
        }
        public void Cancel() { pressed=-1;tapTime=-1000; }
        void Impact(long now,double strength,int[][] frames)
        {
            if (chime!=null) chime.Play();
            if (!config.effects) return;
            lastHit=now;
            double radius=(65+config.size*.83)*1.68*scale*strength;
            radius*=config.power==0?.66:config.power==1?1:1.32;
            if (config.calm) radius=18*scale;
            hits.Add(new PointAt {p=tip,time=now,radius=(int)Math.Min(560,radius),frames=frames});
            if (hits.Count>8) hits.RemoveAt(0);
        }
        static Rectangle Around(Point p,int r)
        {
            return new Rectangle(p.X-r,p.Y-r,r*2,r*2);
        }
        // Limit transfer size on very wide desktops and after a monitor jump.
        static Rectangle Include(Rectangle rect,Rectangle next)
        {
            if (rect.IsEmpty) return next;
            var union=Rectangle.Union(rect,next);
            return union.Width>1600 || union.Height>1280 ? rect : union;
        }
        public Rectangle Bounds(long now)
        {
            hits.RemoveAll(hit=>now-hit.time>=(config.calm ? 300 : (hit.frames.Length*1000+59)/60));
            trail.RemoveAll(mark=>now-mark.time>=trailLife);
            var rect=Rectangle.Empty;
            if (pressed>=0 && config.effects && !config.calm)
                rect=Around(tip,(int)(96*scale));
            for (int i=hits.Count-1;i>=0;i--) rect=Include(rect,Around(hits[i].p,hits[i].radius+2));
            for (int i=trail.Count-1;i>=0;i--)
                rect=Include(rect,Around(trail[i].p,Math.Max((int)(24*scale),2*trail[i].radius)));
            return rect;
        }
        public void Draw(Graphics g,long now)
        {
            if (trail.Count>1) DrawTrail(g,now);
            if (hits.Count>0) DrawImpacts(g,now);
            if (config.effects && !config.calm && pressed>=0 && now-pressed>160)
            {
                if (charging!=null)
                {
                    int frame=(int)Math.Min(31,(now-pressed-160)*31/695);
                    int size=Math.Min(256,(int)Math.Round(config.size*scale));
                    // The hands are drawn in cursor coordinates. Electricity
                    // is centred on the hammer's contact point.
                    var dest=config.Art.chain==null ?
                        new Rectangle(tip.X-CursorArt.Hotspot(config.Art.tip[0],size),
                            tip.Y-CursorArt.Hotspot(config.Art.tip[1],size),size,size) :
                        Around(tip,(int)((50+config.size*.72)*scale));
                    g.DrawImage(charging,dest,frame%8*192,frame/8*192,192,192,GraphicsUnit.Pixel);
                    return;
                }
                float hold=Math.Min(1,(now-pressed-160)/770f);
                int r=(int)((config.size*.62+20)*scale*(1-.23*hold));
                using (var pen=new Pen(Color.FromArgb((int)(234*hold),accent),2*scale))
                    for (int i=0;i<3;i++)
                        g.DrawArc(pen,Around(tip,r),i*120+(now%1600)*.225f,81);
            }
        }
        void DrawImpacts(Graphics g,long now)
        {
            var interpolation=g.InterpolationMode;
            var offset=g.PixelOffsetMode;
            if (burst!=null) g.PixelOffsetMode=PixelOffsetMode.Half;
            foreach (var hit in hits)
            {
                var frames=hit.frames;
                int elapsed=(int)(now-hit.time);
                if (config.calm)
                {
                    using (var pen=new Pen(Color.FromArgb(220-elapsed*220/300,accent),2*scale))
                        g.DrawEllipse(pen,Around(hit.p,hit.radius));
                    continue;
                }
                var crop=frames[Math.Min(frames.Length-1,(elapsed*60+500)/1000)];
                float zoom=hit.radius/192f;
                var dest=new RectangleF(hit.p.X+crop[2]*zoom,hit.p.Y+crop[3]*zoom,crop[4]*zoom,crop[5]*zoom);
                // Filter single clicks and all reductions. Above roughly one
                // megapixel of overlapping sprites use the fast expansion path.
                bool filter=hits.Count==1 || zoom<1 || 4*hit.radius*hit.radius*hits.Count<=1000000;
                g.InterpolationMode=filter ? InterpolationMode.HighQualityBilinear : InterpolationMode.NearestNeighbor;
                g.DrawImage(burst,dest,new RectangleF(crop[0],crop[1],crop[4],crop[5]),GraphicsUnit.Pixel);
            }
            g.InterpolationMode=interpolation;
            g.PixelOffsetMode=offset;
        }
        void DrawTrail(Graphics g,long now)
        {
            using (var pen=new Pen(accent))
            {
                pen.StartCap=pen.EndCap=LineCap.Round;
                for (int i=1;i<trail.Count;i++)
                {
                    Point a=trail[i-1].p,b=trail[i].p;
                    float k=1-(now-trail[i].time)/(float)trailLife;
                    float width=k*scale*(pressed<0?1:1.45f);
                    pen.Color=Color.FromArgb((int)(25*k*k),glow);pen.Width=14*width;g.DrawLine(pen,a,b);
                    pen.Color=Color.FromArgb((int)(83*k*k),glow);pen.Width=6*width;g.DrawLine(pen,a,b);
                    pen.Color=Color.FromArgb((int)(215*k*k),light);pen.Width=2*width;g.DrawLine(pen,a,b);
                    int r=trail[i].radius;
                    if (r>0)
                    {
                        int frame=(int)((now-trail[i].time)*16/trailLife);
                        var center=new Point(b.X,b.Y-(int)(r*(1-.55*k)));
                        g.DrawImage(marks,Around(center,r),frame*64,0,64,64,GraphicsUnit.Pixel);
                        continue;
                    }
                    if (trail[i].time%3!=0) continue;
                    float x=b.X+(float)Math.Sin(trail[i].time)*8*scale;
                    float y=b.Y-(1-k)*19*scale;
                    pen.Width=scale;
                    g.DrawLine(pen,x-3*width,y,x+3*width,y);
                    g.DrawLine(pen,x,y-4*width,x,y+4*width);
                }
            }
        }
        // Synthesize the original three-note theme locally, with a short attack
        // and exponential decay. No system mixer settings are touched.
        internal static MemoryStream Chime(Configuration c)
        {
            const int rate=22050;
            int i=c.theme;
            double delay=new[]{.018,.046,.077,.034,.023,.058}[i];
            double length=new[]{.38,.15,.5,.24,.62,.19}[i];
            double bend=new[]{.97,1.4,1.06,.55,.265,1.68}[i];
            int count=(int)((length+2*delay)*rate);
            var data=new MemoryStream();
            var w=new BinaryWriter(data);
            w.Write(0x46464952);w.Write(36+2*count);w.Write(0x45564157);w.Write(0x20746d66);
            w.Write(16);w.Write((short)1);w.Write((short)1);w.Write(rate);w.Write(2*rate);
            w.Write((short)2);w.Write((short)16);w.Write(0x61746164);w.Write(2*count);
            double[] phase=new double[3];
            for (int n=0;n<count;n++)
            {
                double sample=0;
                for (int j=0;j<3;j++)
                {
                    double t=n/(double)rate-j*delay;
                    if (t<0 || t>length) continue;
                    phase[j]+=2*Math.PI*c.Art.pitch[j]*Math.Pow(bend,Math.Min(1,t/(.43*length)))/rate;
                    double gain=Math.Min(1,t/.009)*Math.Exp(-7*t/length)/(j+1);
                    sample+=Math.Sin(phase[j])*gain;
                }
                w.Write((short)(sample*34*c.volume));
            }
            w.Flush();data.Position=0;
            return data;
        }
        public void Dispose()
        {
            if (chime!=null) chime.Dispose();
            if (wav!=null) wav.Dispose();
            if (burst!=null) burst.Dispose();
            if (charging!=null) charging.Dispose();
            if (marks!=null) marks.Dispose();
        }
    }
}
