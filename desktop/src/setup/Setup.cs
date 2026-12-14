// Instalador do Recuperafone para Windows: um arquivo só, por usuário (sem senha de administrador). Copia o programa,
// cria os atalhos, registra em "Aplicativos" (para desinstalar) e instala o WebView2 da Microsoft se faltar.
// "/silencioso" instala sem janela.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Instalador do Recuperafone")]
[assembly: AssemblyProduct("Recuperafone")]
[assembly: AssemblyDescription("Instalador do Recuperafone para Windows")]
[assembly: AssemblyCompany("Recuperafone")]
[assembly: AssemblyCopyright("© 2026 Recuperafone")]
[assembly: AssemblyVersion(Recuperafone.BuildInfo.Version + ".0")]
[assembly: AssemblyFileVersion(Recuperafone.BuildInfo.Version + ".0")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.7.2", FrameworkDisplayName = ".NET Framework 4.7.2")]
[assembly: ComVisible(false)]

namespace Recuperafone
{
    internal static class SetupProgram
    {
        [STAThread]
        static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            if (Array.IndexOf(args, "/silencioso") >= 0)
            {
                try { Installer.Install(new Options { Autostart = true, Desktop = true }, s => { }); return 0; }
                catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
            }
            Application.Run(new SetupForm());
            return 0;
        }
    }

    internal sealed class Options { public bool Autostart, Desktop; }

    internal static class Installer
    {
        public static void Install(Options o, Action<string> step)
        {
            step("Fechando a versão aberta, se houver");
            if (!App.CloseRunning(15000)) throw new Exception("Feche o Recuperafone (ícone perto do relógio, Sair) e tente de novo.");
            if (Runtime.InstalledVersion() == null) { step("Baixando o componente da Microsoft (WebView2)"); InstallRuntime(step); }
            step("Copiando o programa");
            var files = Extract();
            step("Criando os atalhos");
            var exe = Path.Combine(App.InstallDir, App.Exe);
            Shortcut.Create(App.StartMenuLink, exe, "Recuperafone: a IA atende o WhatsApp da loja");
            if (o.Desktop) Shortcut.Create(App.DesktopLink, exe, "Recuperafone: a IA atende o WhatsApp da loja");
            App.Autostart = o.Autostart;
            Register(exe, files);
        }

        static List<string> Extract()
        {
            var root = Path.GetFullPath(App.InstallDir).TrimEnd('\\') + "\\";
            Directory.CreateDirectory(root);
            var list = new List<string>();
            using (var s = typeof(Installer).Assembly.GetManifestResourceStream("programa.zip"))
            using (var zip = new ZipArchive(s, ZipArchiveMode.Read))
                foreach (var e in zip.Entries)
                {
                    if (e.FullName.EndsWith("/")) continue;
                    var rel = e.FullName.Replace('/', '\\');
                    var dest = Path.GetFullPath(Path.Combine(root, rel));
                    if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase)) throw new Exception("Pacote inválido");
                    Directory.CreateDirectory(Path.GetDirectoryName(dest));
                    Copy(e, dest);
                    list.Add(rel);
                }
            // arquivos de uma versão anterior que não existem mais
            var manifest = Path.Combine(root, "arquivos.txt");
            if (File.Exists(manifest))
                foreach (var old in File.ReadAllLines(manifest, Encoding.UTF8))
                {
                    if (old.Trim().Length == 0 || list.Contains(old.Trim())) continue;
                    var f = Path.GetFullPath(Path.Combine(root, old.Trim()));
                    if (f.StartsWith(root, StringComparison.OrdinalIgnoreCase)) try { File.Delete(f); } catch { }
                }
            File.WriteAllLines(manifest, list, new UTF8Encoding(false));
            return list;
        }

        // logo depois de fechar a versão aberta, o Windows ainda pode segurar um arquivo por um instante
        static void Copy(ZipArchiveEntry e, string dest)
        {
            for (int i = 0; ; i++)
            {
                try { using (var src = e.Open()) using (var f = new FileStream(dest, FileMode.Create, FileAccess.Write)) src.CopyTo(f); return; }
                catch (IOException) { if (i >= 20) throw; System.Threading.Thread.Sleep(500); }
                catch (UnauthorizedAccessException) { if (i >= 20) throw; System.Threading.Thread.Sleep(500); }
            }
        }

        static void Register(string exe, List<string> files)
        {
            long size = 0;
            foreach (var f in files) size += new FileInfo(Path.Combine(App.InstallDir, f)).Length;
            using (var k = Registry.CurrentUser.CreateSubKey(App.UninstallKey))
            {
                k.SetValue("DisplayName", App.Name);
                k.SetValue("DisplayVersion", App.Version);
                k.SetValue("Publisher", "Recuperafone");
                k.SetValue("DisplayIcon", exe);
                k.SetValue("InstallLocation", App.InstallDir);
                k.SetValue("UninstallString", "\"" + exe + "\" --desinstalar");
                k.SetValue("QuietUninstallString", "\"" + exe + "\" --desinstalar --silencioso");
                k.SetValue("URLInfoAbout", App.Site);
                k.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
                k.SetValue("EstimatedSize", (int)(size / 1024), RegistryValueKind.DWord);
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }

        // ---------- WebView2 ----------
        static void InstallRuntime(Action<string> step)
        {
            var dir = Path.Combine(Path.GetTempPath(), "recuperafone-webview2-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(dir);
            var file = Path.Combine(dir, "MicrosoftEdgeWebview2Setup.exe");
            try
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                using (var w = new WebClient()) w.DownloadFile(Runtime.BootstrapperUrl, file);
                if (!Signature.IsMicrosoft(file)) throw new Exception("O componente baixado não tem a assinatura da Microsoft.");
                step("Instalando o componente da Microsoft (WebView2)");
                using (var p = Process.Start(new ProcessStartInfo(file, "/silent /install") { UseShellExecute = false }))
                {
                    if (!p.WaitForExit(10 * 60 * 1000)) throw new Exception("A instalação do WebView2 demorou demais.");
                }
                if (Runtime.InstalledVersion() == null) throw new Exception("Não foi possível instalar o WebView2 da Microsoft.");
            }
            catch (WebException) { throw new Exception("Sem internet para baixar o componente da Microsoft (WebView2). Verifique a conexão e tente de novo."); }
            finally { try { Directory.Delete(dir, true); } catch { } }
        }
    }

    /// <summary>Confere se o arquivo está assinado (Authenticode válido) e se quem assinou foi a Microsoft.</summary>
    internal static class Signature
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct FileInfoW { public int cb; [MarshalAs(UnmanagedType.LPWStr)] public string path; public IntPtr h; public IntPtr subject; }
        [StructLayout(LayoutKind.Sequential)]
        struct TrustData
        {
            public int cb; public IntPtr policy; public IntPtr sip; public int ui; public int revocation; public int union;
            public IntPtr file; public int action; public IntPtr state; public IntPtr url; public int flags; public int context; public IntPtr signature;
        }
        [DllImport("wintrust.dll", ExactSpelling = true)]
        static extern int WinVerifyTrust(IntPtr h, [MarshalAs(UnmanagedType.LPStruct)] Guid action, ref TrustData d);

        public static bool IsMicrosoft(string path)
        {
            var fi = new FileInfoW { cb = Marshal.SizeOf(typeof(FileInfoW)), path = path };
            var p = Marshal.AllocHGlobal(fi.cb);
            try
            {
                Marshal.StructureToPtr(fi, p, false);
                var action = new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE");
                var d = new TrustData { cb = Marshal.SizeOf(typeof(TrustData)), ui = 2, revocation = 0, union = 1, file = p, action = 1, flags = 0x10 }; // sem WTD_SAFER_FLAG: ele exigia que a 2ª assinatura (interna da Microsoft) também tivesse raiz confiável
                int r = WinVerifyTrust(new IntPtr(-1), action, ref d);
                d.action = 2; WinVerifyTrust(new IntPtr(-1), action, ref d);
                if (r != 0) return false;
            }
            finally { Marshal.DestroyStructure(p, typeof(FileInfoW)); Marshal.FreeHGlobal(p); }
            try
            {
                using (var c = new X509Certificate2(X509Certificate.CreateFromSignedFile(path)))
                    return c.GetNameInfo(X509NameType.SimpleName, false) == "Microsoft Corporation" && c.Issuer.Contains("O=Microsoft Corporation");
            }
            catch { return false; }
        }
    }

    internal sealed class SetupForm : Form
    {
        readonly PictureBox logo;
        readonly Label title, text, note;
        readonly CheckBox auto, desktop;
        readonly FlatButton go, cancel;
        bool busy, done;

        public SetupForm()
        {
            Text = "Instalar o Recuperafone";
            BackColor = Theme.Bg; ForeColor = Theme.Text; Font = new Font("Segoe UI", 10f);
            FormBorderStyle = FormBorderStyle.FixedSingle; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.None;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            logo = new PictureBox { Image = Theme.Resource("logo.png"), SizeMode = PictureBoxSizeMode.Zoom };
            title = new Label { Text = "Recuperafone para Windows", Font = new Font("Segoe UI Semibold", 16f), AutoSize = false };
            text = new Label { Text = "O WhatsApp da loja roda neste computador, com a internet da loja. Sem WhatsApp Web e sem extensão no navegador.", ForeColor = Theme.Muted };
            auto = Check("Iniciar com o Windows (recomendado)");
            desktop = Check("Criar atalho na área de trabalho");
            note = new Label { Text = "Instala só para o seu usuário, sem senha de administrador. Para remover: Configurações, Aplicativos.", ForeColor = Theme.Muted, Font = new Font("Segoe UI", 9f) };
            go = new FlatButton { Text = "Instalar", Primary = true, Font = new Font("Segoe UI Semibold", 10f) };
            cancel = new FlatButton { Text = "Cancelar", Font = new Font("Segoe UI Semibold", 10f) };
            go.Click += async (s, e) => await Go();
            cancel.Click += (s, e) => Close();
            Controls.AddRange(new Control[] { logo, title, text, auto, desktop, note, cancel, go });
            auto.TabIndex = 0; desktop.TabIndex = 1; go.TabIndex = 2; cancel.TabIndex = 3;
            Place();
        }
        static CheckBox Check(string t) { return new CheckBox { Text = t, Checked = true, FlatStyle = FlatStyle.Standard, ForeColor = Theme.Text, AutoSize = false }; }
        int S(int v) { return (int)Math.Round(v * DeviceDpi / 96.0); }
        void Place()
        {
            ClientSize = new Size(S(520), S(392));
            int x = S(32), w = ClientSize.Width - S(64);
            logo.SetBounds(x, S(26), S(154), S(56));
            title.SetBounds(x - S(3), S(98), w, S(36));
            text.SetBounds(x, S(138), w, S(48));
            auto.SetBounds(x, S(198), w, S(28));
            desktop.SetBounds(x, S(230), w, S(28));
            note.SetBounds(x, S(272), w, S(40));
            go.SetBounds(ClientSize.Width - S(32) - S(132), S(326), S(132), S(42));
            cancel.SetBounds(go.Left - S(12) - S(112), S(326), S(112), S(42));
        }
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Theme.DarkTitle(this); }
        protected override void OnDpiChanged(DpiChangedEventArgs e) { base.OnDpiChanged(e); Place(); }
        protected override void OnFormClosing(FormClosingEventArgs e) { if (busy) e.Cancel = true; base.OnFormClosing(e); }

        async Task Go()
        {
            if (done) { Launch(); Close(); return; }
            busy = true; go.Enabled = cancel.Enabled = auto.Enabled = desktop.Enabled = false; go.Text = "Instalando…";
            var o = new Options { Autostart = auto.Checked, Desktop = desktop.Checked };
            Exception err = null;
            try { await Task.Run(() => Installer.Install(o, s => BeginInvoke(new Action(() => { note.ForeColor = Theme.Text; note.Text = s + "…"; })))); }
            catch (Exception e) { err = e; }
            busy = false; cancel.Enabled = true; go.Enabled = true;
            if (err != null)
            {
                auto.Enabled = desktop.Enabled = true; go.Text = "Tentar de novo";
                note.ForeColor = Theme.Red; note.Text = err is UnauthorizedAccessException || err is IOException ? "Não foi possível gravar os arquivos: " + err.Message : err.Message;
                return;
            }
            done = true; auto.Visible = desktop.Visible = false;
            title.Text = "Pronto, instalado";
            text.Text = "Agora abra o programa e entre com a conta da loja. Se o WhatsApp já estiver ligado, não precisa ler o QR code de novo.";
            note.Text = ""; go.Text = "Abrir agora"; cancel.Text = "Fechar"; go.Focus();
        }
        static void Launch()
        {
            try { Process.Start(new ProcessStartInfo(Path.Combine(App.InstallDir, App.Exe)) { UseShellExecute = true, WorkingDirectory = App.InstallDir }); } catch { }
        }
    }
}
