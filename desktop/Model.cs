using System;
using System.IO;
using System.Reflection;
using System.Web.Script.Serialization;

namespace Plumouse
{
    internal static class Assets
    {
        public static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8192 };
        public static readonly Theme[] Themes = new JavaScriptSerializer().Deserialize<Theme[]>(Text("themes.json"));

        public static Stream Open(string name)
        {
            var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
            if (stream == null) throw new FileNotFoundException("缺少点羽资源", name);
            return stream;
        }

        static string Text(string name)
        {
            using (var reader = new StreamReader(Open(name))) return reader.ReadToEnd();
        }
    }

    public sealed class Theme
    {
        public string name { get; set; }
        public int[] tip { get; set; }
        public int[] pitch { get; set; }
        public string hue { get; set; }
        public string light { get; set; }
        public string a { get; set; }
        public int[][] impacts { get; set; }
        public int[][] charged { get; set; }
        public int[][] chain { get; set; }
    }

    public sealed class Configuration
    {
        public int theme { get; set; }
        public int size { get; set; }
        public int power { get; set; }
        public int length { get; set; }
        public int volume { get; set; }
        public bool effects { get; set; }
        public bool trail { get; set; }
        public bool sound { get; set; }
        public bool calm { get; set; }

        internal Theme Art { get { return Assets.Themes[theme]; } }

        internal void Validate()
        {
            if (theme < 0 || theme >= Assets.Themes.Length || size < 24 || size > 96 ||
                size % 4 != 0 || power < 0 || power > 2 || length < 1 || length > 9 ||
                volume < 1 || volume > 100 || (calm && trail))
                throw new ArgumentException("无效的指针设置");
        }
    }

    public sealed class Request
    {
        public string command { get; set; }
        public Configuration config { get; set; }
    }

    internal interface IDesktop : IDisposable
    {
        bool Hotkey { get; }
        void Apply(Configuration config);
        void Restore();
    }

    internal sealed class Session : IDisposable
    {
        public const int TrialLength = 15000;
        readonly IDesktop desktop;
        readonly Func<long> now;
        long deadline;
        public Configuration Active { get; private set; }
        public bool RecoveryRequired { get; private set; }
        public bool IsTrial { get { return deadline!=0; } }
        public int TrialMs { get { return (int)Math.Max(0, deadline - now()); } }
        public bool Hotkey { get { return desktop.Hotkey; } }

        public Session(IDesktop desktop, Func<long> now)
        {
            this.desktop = desktop;
            this.now = now;
        }

        public void Apply(Configuration config, bool trial)
        {
            if (RecoveryRequired) throw new InvalidOperationException("请先恢复系统指针");
            if (config == null || (trial && Active != null)) throw new ArgumentException();
            config.Validate();
            // The host only announces a change after the native operation succeeds.
            desktop.Apply(config);
            Active = config;
            deadline = trial ? now() + TrialLength : 0;
        }

        public bool KeepTrial()
        {
            // A delayed WebView message must never reactivate an expired trial.
            if (!IsTrial || RecoveryRequired || Expire()) return false;
            deadline = 0;
            return true;
        }

        public bool Expire()
        {
            if (!IsTrial || now() < deadline) return false;
            // Consume the deadline once, even if the OS rejects restoration.
            deadline = 0;
            Restore();
            return true;
        }

        public void Restore()
        {
            if (Active == null) return;
            try { desktop.Restore(); }
            catch { RecoveryRequired = true; throw; }
            RecoveryRequired = false;
            Active = null;
            deadline = 0;
        }

        public void Dispose()
        {
            try { Restore(); }
            finally { desktop.Dispose(); }
        }
    }
}
