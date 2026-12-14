// Entrada do Recuperafone para Windows. Uma instância só; "--bandeja" abre escondido (início com o Windows);
// "--desinstalar" remove tudo o que o instalador colocou.
using System;
using System.Diagnostics;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("Recuperafone")]
[assembly: AssemblyProduct("Recuperafone")]
[assembly: AssemblyDescription("Recuperafone para Windows: a IA atende o WhatsApp da loja pela internet da loja")]
[assembly: AssemblyCompany("Recuperafone")]
[assembly: AssemblyCopyright("© 2026 Recuperafone")]
[assembly: AssemblyVersion(Recuperafone.BuildInfo.Version + ".0")]
[assembly: AssemblyFileVersion(Recuperafone.BuildInfo.Version + ".0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.7.2", FrameworkDisplayName = ".NET Framework 4.7.2")]
[assembly: ComVisible(false)]

namespace Recuperafone
{
    internal static class Program
    {
        public static bool RestartAfterExit;

        [STAThread]
        static int Main(string[] args)
        {
            if (args.Length > 0 && (args[0] == "--desinstalar" || args[0] == "--desinstalar-agora")) return Uninstall.Run(args);

            bool hidden = Array.IndexOf(args, "--bandeja") >= 0;
            bool created;
            using (var mutex = new Mutex(true, App.MutexName, out created))
            {
                if (!created)
                {
                    if (!hidden) { Win32.AllowSetForegroundWindow(-1); App.Broadcast(App.MsgShow); }
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
                Application.ThreadException += (s, e) => Log.Write("erro: " + e.Exception);
                AppDomain.CurrentDomain.UnhandledException += (s, e) => Log.Write("erro fatal: " + e.ExceptionObject);
                RunWindow(hidden);
                try { mutex.ReleaseMutex(); } catch { }
            }
            if (RestartAfterExit) Process.Start(Application.ExecutablePath, "--bandeja");
            return 0;
        }

        // em método próprio: o desinstalador não carrega as DLLs do WebView2
        [MethodImpl(MethodImplOptions.NoInlining)]
        static void RunWindow(bool hidden) { Application.Run(new MainForm(App.PanelOrigin, hidden)); }

    }
}
