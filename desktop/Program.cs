using System;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("点羽 Plumouse")]
[assembly: AssemblyProduct("点羽 Plumouse")]
[assembly: AssemblyDescription("点羽动态鼠标指针")]
[assembly: AssemblyVersion("1.0.1.0")]
[assembly: AssemblyFileVersion("1.0.1.0")]

namespace Plumouse
{
    internal static class Program
    {
        [STAThread]
        public static int Main(string[] args)
        {
            if (args.Length>0 && args[0]=="--guard")
                return SessionGuard.Watch(args,WindowsDesktop.ReloadScheme);
            bool first;
            using (var show = new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\Plumouse.Show",out first))
            {
                if (!first) { show.Set(); return 0; }
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                try
                {
                    var data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                        "Plumouse","WebView2");
                    using (var form=new Studio(data))
                    {
                        var handle=form.Handle;
                        var activation=ThreadPool.RegisterWaitForSingleObject(show,delegate {
                            try { form.BeginInvoke((Action)form.BringBack); }
                            catch (InvalidOperationException) { }
                        },null,-1,false);
                        try { Application.Run(form); }
                        finally { activation.Unregister(null); }
                    }
                    return 0;
                }
                catch (Exception e)
                {
                    MessageBox.Show("点羽未能继续运行。请检查安装文件和 Microsoft Edge WebView2 运行时。\n\n"+
                        e.Message,"点羽 Plumouse",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                    return 1;
                }
            }
        }
    }
}
