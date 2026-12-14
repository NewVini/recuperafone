// Desinstalar (Configurações do Windows → Aplicativos). O programa se copia para a pasta temporária e, de lá, remove só
// os arquivos que o instalador listou em arquivos.txt. Os dados (sessão do WhatsApp) saem também, se a pessoa quiser.
using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Recuperafone
{
    internal static class Uninstall
    {
        public const string ManifestName = "arquivos.txt";

        public static int Run(string[] args)
        {
            bool quiet = Array.IndexOf(args, "--silencioso") >= 0;
            if (args[0] == "--desinstalar")
            {
                if (!quiet && MessageBox.Show("Desinstalar o Recuperafone deste computador?\n\nA IA para de atender por aqui. Seus dados no painel continuam guardados.", App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return 1;
                bool data = quiet || MessageBox.Show("Apagar também a conexão do WhatsApp guardada neste computador?\n\nSe for instalar de novo, escolha Não e o WhatsApp continua conectado.", App.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button1) == DialogResult.Yes;
                var tmp = Path.Combine(Path.GetTempPath(), "recuperafone-desinstalar-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(tmp);
                var copy = Path.Combine(tmp, App.Exe);
                File.Copy(Application.ExecutablePath, copy);
                Process.Start(new ProcessStartInfo(copy, "--desinstalar-agora" + (data ? " --dados" : "") + (quiet ? " --silencioso" : "")) { UseShellExecute = false, WorkingDirectory = tmp });
                return 0;
            }

            App.CloseRunning(15000);
            Thread.Sleep(800);
            try { App.Autostart = false; } catch { }
            TryDelete(App.StartMenuLink); TryDelete(App.DesktopLink);
            RemoveFiles();
            if (Array.IndexOf(args, "--dados") >= 0) RemoveData();
            try { Registry.CurrentUser.DeleteSubKeyTree(App.UninstallKey, false); } catch { }
            if (!quiet) MessageBox.Show("O Recuperafone foi desinstalado.", App.Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }

        static void RemoveFiles()
        {
            var root = Path.GetFullPath(App.InstallDir).TrimEnd('\\') + "\\";
            var list = Path.Combine(root, ManifestName);
            if (!File.Exists(list)) return;
            foreach (var line in File.ReadAllLines(list, Encoding.UTF8))
            {
                if (line.Trim().Length == 0) continue;
                var f = Path.GetFullPath(Path.Combine(root, line.Trim()));
                if (f.StartsWith(root, StringComparison.OrdinalIgnoreCase)) TryDelete(f); // nunca fora da pasta do programa
            }
            TryDelete(list);
            RemoveEmpty(root.TrimEnd('\\'));
        }
        static void RemoveEmpty(string dir)
        {
            if (!Directory.Exists(dir)) return;
            foreach (var d in Directory.GetDirectories(dir)) RemoveEmpty(d);
            try { if (Directory.GetFileSystemEntries(dir).Length == 0) Directory.Delete(dir); } catch { }
        }
        static void RemoveData()
        {
            for (int i = 0; i < 10 && Directory.Exists(App.DataDir); i++)
            {
                try { Directory.Delete(App.DataDir, true); return; } catch { Thread.Sleep(700); } // o WebView2 ainda soltando arquivos
            }
        }
        static void TryDelete(string f)
        {
            for (int i = 0; i < 10; i++)
            {
                try { if (File.Exists(f)) File.Delete(f); return; } catch { Thread.Sleep(400); }
            }
        }
    }
}
