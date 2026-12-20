using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Plumouse
{
    // Explicit manual acceptance test only. Never invoked by build or -Test.
    internal partial class NativeTests
    {
        [DllImport("user32.dll",CharSet=CharSet.Unicode)]
        static extern IntPtr LoadCursor(IntPtr module,IntPtr resource);

        static string Fingerprint(int role,string phase)
        {
            IntPtr h=LoadCursor(IntPtr.Zero,new IntPtr(role));
            IconInfo info;
            if (!GetIconInfo(h,out info)) throw new Exception("Unavailable role "+role);
            try
            {
                using (var source=Image.FromHbitmap(info.color==IntPtr.Zero?info.mask:info.color))
                using (var image=new Bitmap(source.Width,info.color==IntPtr.Zero?source.Height/2:source.Height))
                using (var data=new MemoryStream())
                using (var hash=SHA256.Create())
                {
                    using (var g=Graphics.FromImage(image))
                    {
                        g.Clear(Color.FromArgb(20,25,33));
                        var dc=g.GetHdc();
                        try { Check(DrawIconEx(dc,0,0,h,image.Width,image.Height,0,IntPtr.Zero,3),"read role"); }
                        finally { g.ReleaseHdc(dc); }
                    }
                    image.Save(data,System.Drawing.Imaging.ImageFormat.Png);
                    if (role==32512) File.WriteAllBytes(".build/arrow-"+phase+".png",data.ToArray());
                    string description=image.Width+"x"+image.Height+" @ "+info.x+","+info.y+" "+
                        BitConverter.ToString(hash.ComputeHash(data.ToArray())).Replace("-","");
                    Console.WriteLine(phase+" "+role+" "+description);
                    return description;
                }
            }
            finally
            {
                if (info.color!=IntPtr.Zero) DeleteObject(info.color);
                DeleteObject(info.mask);
            }
        }
        static int LiveTrial()
        {
            Environment.SetEnvironmentVariable("PLUMOUSE_LIVE_TEST","1");
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            int result=1;
            var profile=Path.GetFullPath(".build/live-"+Guid.NewGuid().ToString("N"));
            var arrow=Fingerprint(32512,"before");
            var text=Fingerprint(32513,"before");
            var hand=Fingerprint(32649,"before");
            using (var form=new Studio(profile))
            {
                form.StartPosition=FormStartPosition.Manual;
                form.Location=new Point(SystemInformation.VirtualScreen.Right+90,80);
                form.ShowInTaskbar=false;
                form.Shown+=async delegate {
                    try
                    {
                        await WaitFor(()=>form.Ready || form.StartupError!=null,"startup");
                        if (form.StartupError!=null) throw form.StartupError;
                        var web=form.Browser;
                        await Task.Delay(400);
                        await CheckPage(web,"document.querySelector('#name').textContent==='青锋' && document.querySelector('#shortcut').dataset.action==='trial' && document.querySelector('#sound').getAttribute('aria-checked')==='false'");
                        var timer=Stopwatch.StartNew();
                        await web.ExecuteScriptAsync("document.querySelector('#shortcut').click()");
                        await Task.Delay(550);
                        string during=Fingerprint(32512,"trial");
                        string duringText=Fingerprint(32513,"trial");
                        string duringHand=Fingerprint(32649,"trial");
                        Console.WriteLine(await web.ExecuteScriptAsync("document.querySelector('#desktopState').textContent+' / '+document.querySelector('#hotkeyHint').textContent+' / '+document.querySelector('#toast').textContent"));
                        await web.ExecuteScriptAsync("document.querySelector('#tray').click()");
                        await Task.Delay(Math.Max(1,15500-(int)timer.ElapsedMilliseconds));
                        string after=Fingerprint(32512,"after");
                        Check(after==arrow && text==Fingerprint(32513,"after") && hand==Fingerprint(32649,"after"),"scheme restoration");
                        Check(arrow!=during && duringText==text && duringHand==hand,"only normal select replaced");
                        Check(!form.Visible,"tray");
                        Console.WriteLine("PASS single 15-second native trial, hand and I-beam preserved, arrow image and hotspot restored");
                        result=0;
                    }
                    catch (Exception e) { Console.Error.WriteLine(e); }
                    finally { form.ExitStudio(); }
                };
                Application.Run(form);
            }
            Check(Fingerprint(32512,"exit")==arrow,"restored after close");
            return result;
        }
    }
}
