using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Plumouse
{
    internal sealed class Studio : Form
    {
        const string Origin="https://plumouse.invalid/";
        const string Home=Origin+"ui/index.html";
        static readonly Dictionary<string,string> Types=new Dictionary<string,string> {
            {"ui/index.html","text/html; charset=utf-8"},
            {"ui/desktop.css","text/css; charset=utf-8"}, {"ui/plumouse.css","text/css; charset=utf-8"},
            {"ui/desktop.js","text/javascript; charset=utf-8"}, {"ui/plumouse.js","text/javascript; charset=utf-8"},
            {"brand/plumouse.svg","image/svg+xml"}, {"brand/plumouse-lockup.svg","image/svg+xml"},
            {"brand/app-icon.svg","image/svg+xml"}, {"preview/scenes/blade.webp","image/webp"},
            {"preview/scenes/paw.webp","image/webp"}, {"preview/scenes/butterfly.webp","image/webp"},
            {"preview/scenes/star.webp","image/webp"}, {"preview/scenes/hammer.webp","image/webp"},
            {"preview/scenes/pink.webp","image/webp"}, {"ui/pink.png","image/png"},
            {"ui/gestures.js","text/javascript; charset=utf-8"}
        };
        [DllImport("dwmapi.dll")]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
        [DllImport("user32.dll")] static extern uint GetDpiForSystem();
        readonly string profile;
        readonly WebView2 view=new WebView2 {Dock=DockStyle.Fill,AllowExternalDrop=false};
        readonly Session session;
        readonly NotifyIcon tray=new NotifyIcon();
        readonly ContextMenuStrip menu=new ContextMenuStrip();
        readonly ToolStripMenuItem reset=new ToolStripMenuItem("恢复系统指针");
        readonly Timer trial=new Timer {Interval=120};
        readonly Icon brand;
        bool cleaned, fullscreen, ready, exiting;
        FormWindowState previousState;
        Rectangle previousBounds;
        internal CoreWebView2 Browser { get { return view.CoreWebView2; } }
        internal bool Ready { get { return ready; } }
        internal Exception StartupError { get; private set; }
        readonly bool testing;

        public Studio(string profile, IDesktop substitute=null)
        {
            this.profile=profile;
            testing=substitute!=null;
            var stopwatch=Stopwatch.StartNew();
            session=new Session(substitute ?? new WindowsDesktop(this,Restore),()=>stopwatch.ElapsedMilliseconds);
            AutoScaleMode=AutoScaleMode.None;
            Text="点羽 Plumouse";
            brand=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            Icon=tray.Icon=brand;
            StartPosition=FormStartPosition.CenterScreen;
            Rectangle work=Screen.PrimaryScreen.WorkingArea;
            double scale=Math.Max(1,GetDpiForSystem()/96.0);
            MinimumSize=new Size(Math.Min(work.Width,(int)(864*scale)),Math.Min(work.Height,(int)(606*scale)));
            Size=new Size(Math.Min((int)(1390*scale),(int)(work.Width*.94)),
                          Math.Min((int)(896*scale),(int)(work.Height*.94)));
            BackColor=view.DefaultBackgroundColor=Color.FromArgb(13,15,20);
            Controls.Add(view);
            menu.ShowImageMargin=false;
            menu.Items.Add("打开点羽",null,(s,e)=>BringBack());
            reset.Click+=(s,e)=>Restore("已恢复系统指针");
            menu.Items.Add(reset);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("退出点羽",null,(s,e)=>ExitStudio());
            tray.ContextMenuStrip=menu;
            tray.MouseClick+=(s,e)=>{if (e.Button==MouseButtons.Left) BringBack();};
            trial.Tick+=(s,e)=>{
                try { if (session.Expire()) Publish("试用结束，已恢复系统指针"); }
                catch { trial.Stop(); RestoreFailed(); }
            };
        }
        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            int dark=1, color=0x191311;
            DwmSetWindowAttribute(Handle,20,ref dark,4);
            DwmSetWindowAttribute(Handle,35,ref color,4);
        }
        protected override async void OnShown(EventArgs e)
        {
            base.OnShown(e);
            try
            {
                var environment=await CoreWebView2Environment.CreateAsync(null,profile);
                if (IsDisposed) return;
                await view.EnsureCoreWebView2Async(environment);
                if (IsDisposed) return;
                var web=Browser;
                var settings=web.Settings;
                settings.AreDevToolsEnabled=false;
                settings.AreHostObjectsAllowed=false;
                settings.AreBrowserAcceleratorKeysEnabled=false;
                settings.AreDefaultContextMenusEnabled=false;
                settings.IsZoomControlEnabled=false;
                settings.IsStatusBarEnabled=false;
                settings.IsGeneralAutofillEnabled=false;
                settings.IsPasswordAutosaveEnabled=false;
                web.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,
                    CoreWebView2WebResourceRequestSourceKinds.All);
                web.WebResourceRequested+=Resource;
                web.NavigationStarting+=(sender,args)=>args.Cancel=args.Uri!=Home;
                web.NewWindowRequested+=(sender,args)=>args.Handled=true;
                web.PermissionRequested+=(sender,args)=>args.State=CoreWebView2PermissionState.Deny;
                web.DownloadStarting+=(sender,args)=>args.Cancel=true;
                web.WebMessageReceived+=Message;
                web.ContainsFullScreenElementChanged+=(s,a)=>Fullscreen(web.ContainsFullScreenElement);
                web.ProcessFailed+=(s,a)=>{
                    if (a.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                        a.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited)
                        BeginInvoke((Action)ExitStudio);
                };
                web.Navigate(Home);
            }
            catch (Exception ex)
            {
                if (IsDisposed) return;
                StartupError=ex;
                if (testing) return;
                MessageBox.Show(this,"点羽需要 Microsoft Edge WebView2 运行时和可写的本机用户目录。\n\n"+
                    ex.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
                ExitStudio();
            }
        }
        internal void ExitStudio()
        {
            exiting=true;
            Close();
        }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            // Only the user's window close is a hide. Let shutdown, a failed
            // WebView and explicit exit reach Dispose and restore the scheme.
            if (!exiting && e.CloseReason==CloseReason.UserClosing)
            {
                e.Cancel=true;
                HideToTray();
            }
            base.OnFormClosing(e);
        }
        void HideToTray()
        {
            Hide();
            Publish("");
        }
        void Resource(object sender, CoreWebView2WebResourceRequestedEventArgs e)
        {
            string url=e.Request.Uri;
            string key=url.StartsWith(Origin,StringComparison.Ordinal)?url.Substring(Origin.Length):"";
            string type;
            if (e.Request.Method=="GET" && Types.TryGetValue(key,out type))
                e.Response=Browser.Environment.CreateWebResourceResponse(Assets.Open(Path.GetFileName(key)),200,"OK",
                    "Content-Type: "+type+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
            else e.Response=Browser.Environment.CreateWebResourceResponse(null,403,"Forbidden","");
        }
        void Fullscreen(bool value)
        {
            if (value==fullscreen) return;
            fullscreen=value;
            if (value)
            {
                var screen=Screen.FromControl(this);
                previousState=WindowState;
                previousBounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=FormBorderStyle.None;
                Bounds=screen.Bounds;
            }
            else
            {
                FormBorderStyle=FormBorderStyle.Sizable;
                Bounds=previousBounds;
                WindowState=previousState;
            }
        }
        void Message(object sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            if (e.Source!=Home || cleaned) return;
            try
            {
                var req=Assets.Json.Deserialize<Request>(e.WebMessageAsJson);
                switch (req.command)
                {
                    case "ready": ready=true;Publish("");break;
                    case "tray": HideToTray();break;
                    case "restore": Restore("已恢复系统指针");break;
                    case "keep":
                        Publish(session.KeepTrial() ? "已保留当前指针，退出点羽时恢复" : "试用已结束");
                        break;
                    case "trial":
                    case "apply":
                        bool temporary=req.command=="trial";
                        session.Apply(req.config,temporary);
                        Publish(temporary ? "试用已开始，15 秒后自动恢复" :
                            session.Hotkey ? "已应用到桌面，按 Ctrl + Alt + F9 可恢复" :
                            "已应用，可从托盘恢复。快捷键已被占用");
                        break;
                    default: Publish("无法识别该操作");break;
                }
            }
            catch (Exception ex)
            {
                if (session.RecoveryRequired) { RestoreFailed();return; }
                Publish(ex is InvalidOperationException ? ex.Message : "应用失败，请检查指针设置后重试");
            }
        }
        void Publish(string message)
        {
            if (cleaned) return;
            reset.Enabled=session.Active!=null;
            tray.Text="点羽 Plumouse"+(reset.Enabled?" · "+session.Active.Art.name:"");
            tray.Visible=!testing;
            trial.Enabled=session.IsTrial;
            if (!ready) return;
            Browser.PostWebMessageAsJson(Assets.Json.Serialize(new {
                config=session.Active, hotkey=session.Hotkey, trialMs=session.TrialMs,
                recoveryRequired=session.RecoveryRequired,
                version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3), message=message
            }));
        }
        public void BringBack()
        {
            Show();
            if (WindowState==FormWindowState.Minimized) WindowState=FormWindowState.Normal;
            Activate();Publish("");
        }
        public void Restore(string message)
        {
            try { session.Restore(); }
            catch { RestoreFailed();return; }
            Publish(message);
        }
        void RestoreFailed()
        {
            if (!Visible) BringBack();
            Publish("恢复失败，请重试或从 Windows 鼠标设置重新应用方案");
        }
        protected override void Dispose(bool disposing)
        {
            if (disposing && !cleaned)
            {
                cleaned=true;
                trial.Dispose();tray.Visible=false;tray.Dispose();menu.Dispose();
                try { session.Dispose(); }
                catch { /* The guard retries on process exit. */ }
                brand.Dispose();
            }
            base.Dispose(disposing);
        }
    }
}
