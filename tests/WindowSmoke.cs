using System;
using System.Drawing;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace Plumouse
{
    internal partial class NativeTests
    {
        // Use the actual WebView2 host, a private test profile and a substitute
        // desktop. These tests never call SetSystemCursor or play system audio.
        static async Task WaitFor(Func<bool> predicate, string description)
        {
            var clock=Stopwatch.StartNew();
            while (!predicate())
            {
                if (clock.ElapsedMilliseconds>17000) throw new Exception("Timeout "+description);
                await Task.Delay(80);
            }
        }
        static async Task CheckPage(CoreWebView2 browser,string expression)
        {
            var result=await browser.ExecuteScriptAsync("Boolean("+expression+")");
            if (result!="true") throw new Exception("WebView2 failed "+expression+" : "+result);
        }
        static int WindowSmoke()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            var fake=new Fake();
            int exitCode=1;
            var profile=Path.GetFullPath(".build/profile-"+Guid.NewGuid().ToString("N"));
            using (var form=new Studio(profile,fake))
            {
                form.StartPosition=FormStartPosition.Manual;
                form.Location=new Point(SystemInformation.VirtualScreen.Right+80,100);
                form.ShowInTaskbar=false;
                form.Shown+=async delegate {
                    try
                    {
                        await WaitFor(()=>form.Ready || form.StartupError!=null,"startup");
                        if (form.StartupError!=null) throw form.StartupError;
                        var web=form.Browser;
                        await Task.Delay(900);
                        Console.WriteLine("Host loaded "+web.Source+" "+web.Environment.BrowserVersionString);
                        await CheckPage(web,"document.querySelector('#name').textContent==='青锋' && !document.querySelector('#apply').disabled");
                        await CheckPage(web,"document.querySelector('#version').textContent==='v1.0.2'");
                        await CheckPage(web,"[...document.images].every(x=>x.naturalWidth>0)");
                        await CheckPage(web,"document.querySelectorAll('#themes .tile').length===6 && document.querySelector('#hero svg')");
                        form.Close();
                        Check(!form.Visible && !form.IsDisposed && fake.restored==0,"close to tray in preview");
                        form.BringBack();
                        await web.ExecuteScriptAsync("document.querySelectorAll('#themes .theme')[4].click()");
                        await Task.Delay(650);
                        using (var png=File.Create(".build/desktop-window.png"))
                            await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,png);
                        await web.ExecuteScriptAsync("document.querySelectorAll('.theme')[2].click(); document.querySelector('#save').click(); document.querySelector('#saveForm').requestSubmit()");
                        await Task.Delay(200);
                        Check(fake.applied==0,"save does not apply");
                        await CheckPage(web,"JSON.parse(localStorage.getItem('plumouse.studio.v1')).presets[0].theme===2");
                        await web.ExecuteScriptAsync("document.querySelectorAll('#themes .theme')[4].click(); document.querySelector('#shortcut').click()");
                        await WaitFor(()=>fake.applied==1,"trial start");
                        await Task.Delay(200);
                        await CheckPage(web,"document.querySelector('#desktopState').textContent.includes('雷神之锤') && document.querySelector('#desktopState').textContent.includes('秒后恢复')");
                        form.Close();
                        Check(!form.IsDisposed && fake.restored==0,"close keeps trial alive");
                        await WaitFor(()=>!form.Visible,"tray");
                        using (var frames=new FrameClock(form))
                        {
                            int ticks=0;
                            frames.Tick+=delegate { if (++ticks==4) frames.Stop(); };
                            frames.Start();
                            await WaitFor(()=>ticks>=4,"frames while hidden");
                            await Task.Delay(100);
                            Check(ticks==4,"frame clock sleeps when idle");
                            frames.Start();
                            await WaitFor(()=>ticks>4,"frame clock restart");
                        }
                        await WaitFor(()=>fake.restored==1,"trial expiry while hidden");
                        form.BringBack();
                        await Task.Delay(300);
                        await CheckPage(web,"document.querySelector('#desktopState').textContent==='仅预览'");
                        await web.ExecuteScriptAsync("document.querySelectorAll('#themes .theme')[5].click(); document.querySelector('#apply').click()");
                        await WaitFor(()=>fake.applied==2,"apply");
                        await Task.Delay(180);
                        await CheckPage(web,"document.querySelector('#desktopState').textContent.includes('粉色线稿') && document.querySelector('#hero .drawing').getBBox().width>0");
                        await web.ExecuteScriptAsync("document.querySelector('#tray').click()");
                        await WaitFor(()=>!form.Visible,"tray button");
                        form.BringBack();
                        form.Close();
                        Check(!form.Visible && !form.IsDisposed && fake.restored==1,"close keeps applied cursor");
                        form.BringBack();
                        await Task.Delay(200);
                        await CheckPage(web,"document.querySelector('#apply').dataset.action==='restore'");
                        fake.fail=true;
                        await web.ExecuteScriptAsync("document.querySelector('#apply').click()");
                        await Task.Delay(200);
                        await CheckPage(web,"document.querySelector('#apply span').textContent==='重试恢复' && document.querySelector('#shortcut').hidden");
                        fake.fail=false;
                        await web.ExecuteScriptAsync("document.querySelector('#apply').click()");
                        await WaitFor(()=>fake.restored==2,"manual retry");
                        await Task.Delay(180);
                        await CheckPage(web,"document.querySelector('#desktopState').textContent==='仅预览' && !document.querySelector('#shortcut').hidden");
                        await web.ExecuteScriptAsync("document.querySelector('#shortcut').click()");
                        await WaitFor(()=>fake.applied==3,"trial for confirmation");
                        await Task.Delay(180);
                        await CheckPage(web,"document.querySelector('#apply').dataset.action==='keep'");
                        await web.ExecuteScriptAsync("document.querySelector('#apply').click()");
                        await Task.Delay(180);
                        await CheckPage(web,"document.querySelector('#apply').dataset.action==='restore'");
                        Check(fake.applied==3,"keeping must not apply a second time");
                        using (var layer=new Layer())
                        {
                            var rect=new Rectangle(SystemInformation.VirtualScreen.Right+30,100,160,100);
                            layer.Begin(rect).FillEllipse(Brushes.Turquoise,rect);
                            layer.Present(rect);
                            layer.Hide();
                        }
                        form.Close();
                        Check(!form.Visible && fake.restored==2,"keep persists when hidden");
                        Console.WriteLine("PASS WebView2, storage, six themes, close to tray, reopen, 15s expiry, restoration retry, layered window");
                        exitCode=0;
                    }
                    catch (Exception e)
                    {
                        Console.Error.WriteLine(e);
                    }
                    if (exitCode!=0 && form.Browser!=null)
                        Console.WriteLine(await form.Browser.ExecuteScriptAsync("JSON.stringify([document.title,document.body.innerText.slice(0,300),[...performance.getEntriesByType('resource')].map(r=>[r.name,r.responseStatus])])"));
                    form.ExitStudio();
                };
                Application.Run(form);
            }
            if (exitCode==0) Check(fake.restored==3,"explicit tray exit restoration");
            return exitCode;
        }
    }
}
