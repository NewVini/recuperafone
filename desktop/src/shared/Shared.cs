// Comum ao programa e ao instalador: nomes, pastas, atalhos, registro, cores e a verificação do WebView2.
// C# 5 (compilado com o csc que já vem no Windows): sem interpolação de string, "?." nem "out var".
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Recuperafone
{
    internal static class App
    {
        public const string Name = "Recuperafone";
        public const string Exe = "Recuperafone.exe";
        public const string Version = BuildInfo.Version;
        public const string Site = "https://recuperafone.com";
        /// <summary>O painel é sempre o oficial. Para testes, RF_PANEL aceita só este próprio computador (e usa outra pasta de dados).</summary>
        public static readonly string PanelOrigin = TestPanel() ?? Site;
        static readonly string Suffix = PanelOrigin == Site ? "" : "-teste";
        public static readonly string MutexName = "Local\\Recuperafone.Desktop.1" + Suffix;
        /// <summary>Só nos testes locais: outro script no lugar do motor (conexão simulada).</summary>
        public static readonly string TestEngine = PanelOrigin == Site ? null : Environment.GetEnvironmentVariable("RF_MOTOR");
        static string TestPanel()
        {
            Uri u;
            return Uri.TryCreate(Environment.GetEnvironmentVariable("RF_PANEL"), UriKind.Absolute, out u) && u.Scheme == "http" && u.Host == "127.0.0.1" ? "http://127.0.0.1:" + u.Port : null;
        }
        const string RunKey = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
        public const string UninstallKey = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Recuperafone";

        static string Local { get { return Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData); } }
        /// <summary>Onde o programa fica instalado (por usuário: não pede senha de administrador).</summary>
        public static string InstallDir { get { return Path.Combine(Local, "Programs", Name); } }
        /// <summary>Dados deste computador: código da loja e conexão do WhatsApp (criptografados) e registros.</summary>
        public static string DataDir { get { return Path.Combine(Local, Name + Suffix); } }
        public static string StartMenuLink { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk"); } }
        public static string DesktopLink { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk"); } }

        // ---------- iniciar com o Windows ----------
        public static bool Autostart
        {
            get { using (var k = Registry.CurrentUser.OpenSubKey(RunKey)) return k != null && k.GetValue(Name) != null; }
            set
            {
                using (var k = Registry.CurrentUser.CreateSubKey(RunKey))
                {
                    if (value) k.SetValue(Name, "\"" + Path.Combine(InstallDir, Exe) + "\" --bandeja");
                    else k.DeleteValue(Name, false);
                }
            }
        }

        // ---------- conversa entre processos (uma instância só) ----------
        public static readonly int MsgShow = Win32.RegisterWindowMessage("Recuperafone.Mostrar" + Suffix);
        public static readonly int MsgQuit = Win32.RegisterWindowMessage("Recuperafone.Sair" + Suffix);
        public static void Broadcast(int msg) { Win32.PostMessage(new IntPtr(0xffff), msg, IntPtr.Zero, IntPtr.Zero); }

        public static bool IsRunning()
        {
            Mutex m;
            if (!Mutex.TryOpenExisting(MutexName, out m)) return false;
            m.Dispose();
            return true;
        }
        /// <summary>Pede para o programa aberto fechar e espera (até o limite).</summary>
        public static bool CloseRunning(int timeoutMs)
        {
            var sw = Stopwatch.StartNew();
            while (IsRunning())
            {
                if (sw.ElapsedMilliseconds > timeoutMs) return false;
                Broadcast(MsgQuit);
                Thread.Sleep(300);
            }
            Thread.Sleep(400); // o WebView2 solta os arquivos logo depois
            return true;
        }

        public static void OpenExternal(string url)
        {
            Uri u;
            if (!Uri.TryCreate(url, UriKind.Absolute, out u)) return;
            if (u.Scheme != "https" && u.Scheme != "http" && u.Scheme != "mailto" && u.Scheme != "tel") return;
            try { Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch { /* sem navegador padrão */ }
        }
    }

    // ---------- cores e desenho (padrão do painel: opaco, plano; verde só em ação e status) ----------
    internal static class Theme
    {
        public static readonly Color Bg = Color.FromArgb(0x07, 0x09, 0x08);
        public static readonly Color Panel = Color.FromArgb(0x10, 0x15, 0x12);
        public static readonly Color Raise = Color.FromArgb(0x1d, 0x24, 0x1f);
        public static readonly Color Line = Color.FromArgb(0x22, 0x2a, 0x25);
        public static readonly Color Text = Color.FromArgb(0xf2, 0xf5, 0xf3);
        public static readonly Color Muted = Color.FromArgb(0x9a, 0xa5, 0xa0);
        public static readonly Color Green = Color.FromArgb(0x2b, 0xd9, 0x7c);
        public static readonly Color OnGreen = Color.FromArgb(0x04, 0x14, 0x0a);
        public static readonly Color Amber = Color.FromArgb(0xf5, 0xb5, 0x44);
        public static readonly Color Red = Color.FromArgb(0xff, 0x8a, 0x8a);

        public static GraphicsPath Round(RectangleF r, float radius)
        {
            var p = new GraphicsPath();
            float d = radius * 2;
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }
        public static Image Resource(string name)
        {
            using (var s = typeof(Theme).Assembly.GetManifestResourceStream(name))
            {
                if (s == null) return null;
                using (var i = Image.FromStream(s)) return new Bitmap(i);
            }
        }
        /// <summary>Barra de título escura (Windows 10 2004 em diante; nos antigos fica a padrão).</summary>
        public static void DarkTitle(Form f)
        {
            int on = 1;
            try { if (Win32.DwmSetWindowAttribute(f.Handle, 20, ref on, 4) != 0) Win32.DwmSetWindowAttribute(f.Handle, 19, ref on, 4); } catch { }
        }
    }

    /// <summary>Botão plano com cantos arredondados (o do WinForms não combina com o painel).</summary>
    internal class FlatButton : Control
    {
        public bool Primary { get; set; }
        bool hover, down;
        public FlatButton()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw | ControlStyles.Selectable, true);
            Cursor = Cursors.Hand; TabStop = true; AccessibleRole = AccessibleRole.PushButton;
        }
        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { down = true; Focus(); Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
        protected override void OnGotFocus(EventArgs e) { Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { Invalidate(); base.OnLostFocus(e); }
        protected override void OnEnabledChanged(EventArgs e) { Invalidate(); base.OnEnabledChanged(e); }
        protected override void OnTextChanged(EventArgs e) { AccessibleName = Text; Invalidate(); base.OnTextChanged(e); }
        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Space || e.KeyCode == Keys.Enter) { e.Handled = true; if (Enabled) OnClick(EventArgs.Empty); }
            base.OnKeyDown(e);
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Parent == null ? Theme.Bg : Parent.BackColor);
            float k = DeviceDpi / 96f;
            var r = new RectangleF(1, 1, Width - 3, Height - 3);
            Color fill = Primary ? Theme.Green : Theme.Panel, text = Primary ? Theme.OnGreen : Theme.Text;
            if (!Enabled) { fill = Theme.Panel; text = Theme.Muted; }
            else if (down) fill = Primary ? Color.FromArgb(0x22, 0xb8, 0x68) : Theme.Raise;
            else if (hover) fill = Primary ? Color.FromArgb(0x4c, 0xe4, 0x92) : Theme.Raise;
            using (var p = Theme.Round(r, 10 * k))
            {
                using (var b = new SolidBrush(fill)) g.FillPath(b, p);
                if (!Primary || !Enabled) using (var pen = new Pen(Theme.Line)) g.DrawPath(pen, p);
                if (Focused && Enabled && ShowFocusCues) using (var pen = new Pen(Primary ? Theme.Text : Theme.Green, 1.5f * k)) g.DrawPath(pen, p);
            }
            TextRenderer.DrawText(g, Text, Font, ClientRectangle, text, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix);
        }
    }

    // ---------- WebView2 (o mesmo motor do Edge; já vem no Windows 11 e na maioria dos Windows 10) ----------
    internal static class Runtime
    {
        const string ClientKey = "Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
        public const string BootstrapperUrl = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
        public static string InstalledVersion()
        {
            string[] machine = { "SOFTWARE\\WOW6432Node\\" + ClientKey, "SOFTWARE\\" + ClientKey };
            foreach (var p in machine)
                using (var k = Registry.LocalMachine.OpenSubKey(p)) { var v = k == null ? null : k.GetValue("pv") as string; if (Ok(v)) return v; }
            using (var k = Registry.CurrentUser.OpenSubKey("Software\\" + ClientKey)) { var v = k == null ? null : k.GetValue("pv") as string; if (Ok(v)) return v; }
            return null;
        }
        static bool Ok(string v) { return !string.IsNullOrEmpty(v) && v != "0.0.0.0"; }
    }

    internal static class Shortcut
    {
        [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
        class ShellLink { }
        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        interface IShellLinkW
        {
            void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder f, int cch, IntPtr pfd, int flags);
            void GetIDList(out IntPtr ppidl);
            void SetIDList(IntPtr pidl);
            void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder n, int cch);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string n);
            void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder d, int cch);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string d);
            void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder a, int cch);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string a);
            void GetHotkey(out short h);
            void SetHotkey(short h);
            void GetShowCmd(out int c);
            void SetShowCmd(int c);
            void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder i, int cch, out int idx);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string i, int idx);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string p, int r);
            void Resolve(IntPtr hwnd, int flags);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string f);
        }
        public static void Create(string link, string target, string description)
        {
            var sl = (IShellLinkW)new ShellLink();
            sl.SetPath(target);
            sl.SetWorkingDirectory(Path.GetDirectoryName(target));
            sl.SetDescription(description);
            sl.SetIconLocation(target, 0);
            ((IPersistFile)sl).Save(link, false);
        }
    }

    internal static class Win32
    {
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int RegisterWindowMessage(string s);
        [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
        [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr h, int attr, ref int v, int size);
        [DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);
    }
}
