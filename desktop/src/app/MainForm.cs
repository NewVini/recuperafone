// Janela do Recuperafone para Windows: Início (entrar com a conta, chips deste computador, QR se precisar) e Painel. O
// WhatsApp roda no motor (Engine.cs), um processo por chip, sem janela. Fechar a janela deixa o programa na bandeja,
// atendendo. Só o painel e a página inicial abrem aqui dentro; qualquer outro link vai para o navegador do computador.
//
// Este computador entra na lista de computadores da loja (código rfd_). A dona escolhe no painel quais chips rodam em
// cada computador (ou no servidor); o programa pergunta a cada 10 s o que rodar, recebe os chips que vêm para cá (com a
// conexão, sem QR, quando ela já existia) e entrega os que a dona mandou para outro lugar. A versão de um chip só
// (código rfc_) vira computador da loja sozinha, com o mesmo chip e a mesma conexão.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace Recuperafone
{
    internal enum View { Home, Panel }

    internal sealed class MainForm : Form
    {
        const string HomeHost = "recuperafone.example"; // endereço interno (pasta do programa), não existe na internet
        readonly string panelOrigin;
        readonly Settings settings;
        readonly Account account;
        readonly List<Chip> chips = new List<Chip>();
        /// <summary>Chips vindo para cá, esperando o computador onde estão entregar.</summary>
        readonly List<Dictionary<string, object>> coming = new List<Dictionary<string, object>>();
        readonly Header header;
        readonly Panel body;
        readonly NotifyIcon tray;
        readonly Timer watch = new Timer { Interval = 30000 };
        readonly Timer homeTick = new Timer { Interval = 1000 };
        readonly bool startHidden;
        ToolStripMenuItem miAuto, miAwake, miUnpair, miAgain, miStatus;
        CoreWebView2Environment env;
        WebView2 home, panel;
        Task panelInit;
        View view = View.Home;
        bool quitting, shownOnce, homeReady, homeDirty;
        string newVersion;
        // entrar com a conta: 'login' -> 'mfa' (se a conta usa) -> 'confirm' (escolher os chips) -> 'busy'
        string step = "login", stepError;
        /// <summary>Computador ligado à loja (null = ainda não, ou versão antiga de um chip só).</summary>
        Device device;
        bool deviceOnline, leaving, registering;
        int deviceStatus;
        string deviceError, dropped;
        DateTime? deviceOk;
        DateTime upgradeAt = DateTime.MinValue;
        TaskCompletionSource<bool> kick = new TaskCompletionSource<bool>();

        public MainForm(string panelOrigin, bool startHidden)
        {
            this.panelOrigin = panelOrigin; this.startHidden = startHidden;
            settings = Settings.Load();
            account = new Account(panelOrigin);

            Text = App.Name; BackColor = Theme.Bg; ForeColor = Theme.Text;
            Font = new Font("Segoe UI", 9.5f);
            AutoScaleMode = AutoScaleMode.None; StartPosition = FormStartPosition.CenterScreen;
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            var area = Screen.PrimaryScreen.WorkingArea;
            ClientSize = new Size(Math.Min(S(1240), area.Width - S(60)), Math.Min(S(800), area.Height - S(80)));
            MinimumSize = new Size(Math.Min(S(820), area.Width), Math.Min(S(560), area.Height));

            header = new Header(); header.Pick += v => Go(v);
            body = new Panel { BackColor = Theme.Bg };
            Controls.Add(body); Controls.Add(header);

            tray = new NotifyIcon { Icon = Icon, Text = App.Name, Visible = true, ContextMenuStrip = TrayMenu() };
            tray.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Reveal(); };
            tray.BalloonTipClicked += (s, e) => Reveal();

            watch.Tick += (s, e) => Watchdog();
            homeTick.Tick += (s, e) => { if (Visible && view == View.Home) PushHome(); else if (homeDirty && Visible) PushHome(); };
            SystemEvents.PowerModeChanged += OnPower;
            Relayout();
        }

        int S(int v) { return (int)Math.Round(v * DeviceDpi / 96.0); }
        void Relayout()
        {
            if (header == null) return;
            int h = S(56);
            header.SetBounds(0, 0, ClientSize.Width, h);
            body.SetBounds(0, h, ClientSize.Width, Math.Max(0, ClientSize.Height - h));
        }
        protected override void OnClientSizeChanged(EventArgs e) { base.OnClientSizeChanged(e); Relayout(); }
        protected override void OnDpiChanged(DpiChangedEventArgs e) { base.OnDpiChanged(e); Relayout(); header.Invalidate(); }

        // iniciado com o Windows: nasce na bandeja, sem piscar a janela
        protected override void SetVisibleCore(bool value)
        {
            if (startHidden && !shownOnce && value) { shownOnce = true; if (!IsHandleCreated) CreateHandle(); base.SetVisibleCore(false); return; }
            shownOnce = true;
            base.SetVisibleCore(value);
        }
        bool booted;
        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            Theme.DarkTitle(this);
            if (!booted) { booted = true; BeginInvoke(new Action(async () => await Boot())); }
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == App.MsgShow && App.MsgShow != 0) { Reveal(); return; }
            if (m.Msg == App.MsgQuit && App.MsgQuit != 0) { Quit(); return; }
            base.WndProc(ref m);
        }
        void Reveal()
        {
            if (!Visible) Show();
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Win32.SetForegroundWindow(Handle); Activate();
            PushHome();
        }
        void Quit()
        {
            if (quitting) return;
            quitting = true;
            Log.Write("encerrado");
            Close();
        }
        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!quitting && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true; Hide();
                if (!settings.TrayHintShown)
                {
                    settings.TrayHintShown = true; SaveSettings();
                    tray.ShowBalloonTip(6000, "O Recuperafone continua aberto", "Ele segue atendendo aqui na bandeja. Para fechar de vez: botão direito no ícone, Sair.", ToolTipIcon.None);
                }
                return;
            }
            quitting = true;
            base.OnFormClosing(e);
        }
        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            watch.Stop(); homeTick.Stop();
            SystemEvents.PowerModeChanged -= OnPower;
            Win32.SetThreadExecutionState(0x80000000);
            tray.Visible = false; tray.Dispose();
            foreach (var c in chips) c.Dispose();
            if (device != null) device.Dispose();
            account.Dispose();
            if (panel != null) panel.Dispose(); if (home != null) home.Dispose();
            base.OnFormClosed(e);
        }

        // ---------- início ----------
        async Task Boot()
        {
            Log.Write("iniciado " + App.Version + " · Windows " + Environment.OSVersion.Version);
            // o WhatsApp não depende da janela: os motores e as pontes sobem antes
            if (settings.DeviceToken != null) StartDevice();
            else if (settings.Token != null) AddChip(null, null, settings.Token, Engine.LegacyVault);
            OnChanged();
            var loop = DeviceLoop();
            watch.Start(); homeTick.Start();
            var upd = CheckUpdates();
            try
            {
                // versões antigas abriam o WhatsApp Web aqui dentro: a sessão dele não serve para nada e sai do disco
                var old = Path.Combine(App.DataDir, "WebView", "EBWebView", "whatsapp");
                if (Directory.Exists(old)) await Task.Run(() => { try { Directory.Delete(old, true); } catch { } });
                var opt = new CoreWebView2EnvironmentOptions();
                opt.Language = "pt-BR";
                env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(App.DataDir, "WebView"), opt);
                home = NewView();
                await InitHome();
            }
            catch (Exception e)
            {
                if (quitting) return;
                Log.Write("WebView2: " + e.GetType().Name + " " + e.Message);
                var r = MessageBox.Show(this, "Este computador está sem o componente que mostra as telas (Microsoft Edge WebView2).\n\nAbrir a página da Microsoft para instalar? Depois é só abrir o Recuperafone de novo.", App.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Warning);
                if (r == DialogResult.Yes) App.OpenExternal(Runtime.BootstrapperUrl);
                if (!Paired) Quit(); // ligado a uma loja, segue atendendo na bandeja
                return;
            }
            Go(view);
        }
        WebView2 NewView()
        {
            var w = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Theme.Bg, Visible = false };
            body.Controls.Add(w);
            return w;
        }
        async Task InitView(WebView2 w, string profile)
        {
            var o = env.CreateCoreWebView2ControllerOptions();
            o.ProfileName = profile;
            await w.EnsureCoreWebView2Async(env, o);
            var s = w.CoreWebView2.Settings;
            s.AreDevToolsEnabled = false; s.AreHostObjectsAllowed = false; s.IsStatusBarEnabled = false; s.IsSwipeNavigationEnabled = false; s.IsPasswordAutosaveEnabled = false;
            // link que abriria outra janela vai para o navegador do computador
            w.CoreWebView2.ProcessFailed += (x, e) => { Log.Write("WebView: " + e.ProcessFailedKind); if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Restart(); };
            w.CoreWebView2.NewWindowRequested += (x, e) => { e.Handled = true; if (e.IsUserInitiated) App.OpenExternal(e.Uri); };
        }
        static bool SameOrigin(string uri, string origin)
        {
            Uri u, o;
            return Uri.TryCreate(uri, UriKind.Absolute, out u) && Uri.TryCreate(origin, UriKind.Absolute, out o) && u.Scheme == o.Scheme && u.Host == o.Host && u.Port == o.Port;
        }
        static string Web(string name) { return File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "web", name), Encoding.UTF8); }

        void Restart()
        {
            if (quitting) return;
            Log.Write("reiniciando");
            Program.RestartAfterExit = true;
            Quit();
        }

        // ---------- chips deste computador ----------
        bool Paired { get { return device != null || settings.Token != null; } }
        Chip Legacy { get { return chips.Find(c => c.Id == null); } }
        Chip Find(string id) { return chips.Find(c => c.Id == id); }
        bool AnyMoving { get { return leaving || chips.Exists(c => c.Moving); } }
        string VaultFor(string id) { return id != null && id == settings.LegacyChip ? Engine.LegacyVault : Engine.VaultOf(id); }

        Chip AddChip(string id, string label, string token, string vault)
        {
            var c = new Chip(id, label, panelOrigin, token, vault, settings.VaultKey);
            c.Engine.Changed += OnChanged; c.Bridge.Changed += OnChanged;
            chips.Add(c);
            c.Start();
            return c;
        }
        /// <summary>O chip sai deste computador; com forget, a conexão guardada dele sai do disco.</summary>
        async Task RemoveChip(Chip c, bool forget)
        {
            if (!chips.Remove(c)) return;
            c.Engine.Changed -= OnChanged; c.Bridge.Changed -= OnChanged;
            await c.Stop();
            if (forget)
            {
                Engine.DeleteVault(c.Engine.VaultFile);
                if (c.Id != null && c.Id == settings.LegacyChip) settings.LegacyChip = null;
            }
            Log.Write("chip saiu deste computador" + (forget ? "" : " (conexão guardada)"));
            RememberChips();
            OnChanged();
        }
        void RememberChips()
        {
            if (device == null) return;
            var list = new List<KeyValuePair<string, string>>();
            foreach (var c in chips) if (c.Id != null) list.Add(new KeyValuePair<string, string>(c.Id, c.Label));
            bool same = list.Count == settings.Chips.Count;
            for (int i = 0; same && i < list.Count; i++) same = list[i].Key == settings.Chips[i].Key && list[i].Value == settings.Chips[i].Value;
            if (same) return;
            settings.Chips = list;
            SaveSettings();
        }

        void StartDevice()
        {
            device = new Device(panelOrigin, settings.DeviceToken);
            // os chips da última vez sobem já; o servidor confirma cada um antes de o motor conectar
            foreach (var c in settings.Chips) if (Find(c.Key) == null) AddChip(c.Key, c.Value, settings.DeviceToken, VaultFor(c.Key));
            Kick();
        }
        void Kick() { kick.TrySetResult(true); }

        /// <summary>A cada 10 s: o que rodar aqui. Na versão antiga, tenta virar computador da loja.</summary>
        async Task DeviceLoop()
        {
            while (!quitting)
            {
                var k = kick = new TaskCompletionSource<bool>(); // um pedido durante a volta já vale para a próxima
                try
                {
                    if (device != null && !leaving) await Poll();
                    else if (device == null && Legacy != null && settings.Token != null && !registering && DateTime.UtcNow >= upgradeAt) await Upgrade();
                }
                catch (Exception e) { Log.Write("computador: " + e.GetType().Name); }
                await Task.WhenAny(k.Task, Task.Delay(device != null ? 10000 : 5000));
            }
        }

        async Task Poll()
        {
            var dev = device;
            var r = await dev.State();
            if (dev != device || quitting || leaving) return;
            if (r.Status == 401) { await DropDevice(r.Error ?? "Este computador foi desligado da loja."); return; }
            if (!r.Ok)
            {
                if (deviceError != r.Error) Log.Write("servidor (computador): " + (r.Status == 0 ? "" : r.Status + " ") + r.Error);
                deviceOnline = false; deviceError = r.Error; deviceStatus = r.Status; OnChanged();
                return;
            }
            deviceOnline = true; deviceError = null; deviceStatus = r.Status; deviceOk = DateTime.Now;
            var d = r["device"] as Dictionary<string, object>; var st = r["store"] as Dictionary<string, object>;
            string dn = d == null ? null : Get(d, "name") as string, sn = st == null ? null : Get(st, "name") as string;
            if (dn != settings.DeviceName || sn != settings.StoreName) { settings.DeviceName = dn; settings.StoreName = sn; SaveSettings(); }

            var seen = new HashSet<string>();
            coming.Clear();
            var list = r["chips"] as IEnumerable;
            if (list != null)
                foreach (var o in list)
                {
                    var x = o as Dictionary<string, object>;
                    var id = x == null ? null : Get(x, "id") as string;
                    if (id == null) continue;
                    seen.Add(id);
                    bool run = Equals(Get(x, "run"), true), take = Equals(Get(x, "take"), true), wait = Equals(Get(x, "waiting"), true);
                    var release = Get(x, "release") as string;
                    var c = Find(id);
                    if (wait)
                    {
                        // o chip está em outro computador, que ainda vai entregar: a cópia daqui (se houver) já não vale
                        if (c != null && !c.Moving) await RemoveChip(c, true);
                        coming.Add(x);
                        continue;
                    }
                    if (c == null && !run && !take && release == null) continue;
                    if (c == null) c = AddChip(id, Get(x, "label") as string, dev.Token, VaultFor(id));
                    c.Label = Get(x, "label") as string ?? c.Label; c.Number = Get(x, "number") as string; c.Primary = Equals(Get(x, "primary"), true);
                    if (take) c.NeedTake = true;
                    c.Release = release;
                    if (c.Moving) continue;
                    if (c.NeedTake) { var t = Take(c); }
                    else if (release != null && DateTime.UtcNow >= c.RetryAt) { var t = Hand(c, release); }
                }
            // chips que não são mais deste computador (removidos, ou o computador forçado a soltar): a cópia sai daqui
            foreach (var c in chips.ToArray()) if (c.Id != null && !seen.Contains(c.Id) && !c.Moving) await RemoveChip(c, true);
            RememberChips();
            OnChanged();
        }
        static object Get(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) ? v : null; }

        async Task<bool> EngineReady(Chip c)
        {
            for (int i = 0; i < 60 && !c.Engine.Ready && c.Engine.Fatal == null && !quitting; i++) await Task.Delay(250);
            return c.Engine.Ready;
        }

        /// <summary>Recebe o chip que a dona colocou aqui: a conexão vem do servidor ou do outro computador (sem QR).</summary>
        async Task Take(Chip c)
        {
            if (c.Moving || device == null) return;
            c.Moving = true; OnChanged();
            try
            {
                if (!await EngineReady(c)) return;
                var r = await device.Take(c.Id);
                if (!r.Ok) { Log.Write("receber chip: " + (r.Status == 0 ? "" : r.Status + " ") + r.Error); return; }
                var session = r["session"];
                if (session != null)
                {
                    var err = await c.Engine.Import(session);
                    if (err != null) { Log.Write("sessão: " + err); return; } // na próxima volta, pede de novo
                }
                c.NeedTake = false;
                Log.Write("chip recebido " + (session != null ? "com a conexão" : "(QR aqui)"));
            }
            finally { c.Moving = false; c.Bridge.Recheck(); OnChanged(); }
        }

        /// <summary>A dona mudou o chip de lugar: entrega a conexão (para o servidor ou outro computador) e esquece aqui.</summary>
        async Task Hand(Chip c, string to)
        {
            if (c.Moving) return;
            c.Moving = true; OnChanged();
            string err = null;
            try
            {
                if (!await EngineReady(c)) err = "o motor do WhatsApp não abriu";
                else if (c.Engine.HasSession)
                {
                    var s = await c.Engine.Export();
                    err = s == null ? "o motor não entregou a conexão" : await c.Bridge.Return(s);
                }
                else err = await c.Bridge.ReturnEmpty();
            }
            catch (Exception e) { err = e.GetType().Name; }
            c.Moving = false;
            if (err == null)
            {
                Log.Write("chip entregue (" + (to == "server" ? "servidor" : "outro computador") + ")");
                await RemoveChip(c, true);
                Kick();
                return;
            }
            Log.Write("entregar chip: " + err);
            c.RetryAt = DateTime.UtcNow.AddMinutes(1);
            c.Bridge.Recheck(); // segue atendendo aqui até a entrega dar certo
            OnChanged();
        }

        /// <summary>O computador foi desligado da loja no painel: os chips saem daqui e a pessoa entra de novo.</summary>
        async Task DropDevice(string why)
        {
            Log.Write("computador desligado da loja");
            foreach (var c in chips.ToArray()) await RemoveChip(c, true);
            ClearDevice();
            dropped = why;
            Show("login", null);
        }
        void ClearDevice()
        {
            if (device != null) device.Dispose();
            device = null; deviceOnline = false; deviceError = null; deviceStatus = 0; deviceOk = null; coming.Clear();
            settings.DeviceToken = settings.DeviceId = settings.DeviceName = settings.StoreName = settings.LegacyChip = null; settings.Chips.Clear();
            SaveSettings();
        }

        /// <summary>Versão antiga (código de um chip): vira computador da loja, com o mesmo chip, a mesma conexão e sem QR.</summary>
        async Task Upgrade()
        {
            var c = Legacy; var old = settings.Token;
            if (c == null || old == null || c.Moving) return;
            var r = await Device.Upgrade(panelOrigin, old, Environment.MachineName);
            if (quitting || settings.Token != old || Legacy != c) return;
            var chip = r["chip"] as Dictionary<string, object>; var dev = r["device"] as Dictionary<string, object>;
            var token = r.Text("token"); var id = Get(chip, "id") as string;
            if (!r.Ok || !Settings.ValidDeviceToken(token) || id == null)
            {
                // sem internet: tenta logo; loja no servidor ou código trocado: o painel resolve, tenta bem depois
                upgradeAt = DateTime.UtcNow.AddMinutes(r.Status == 0 || r.Status >= 500 ? 1 : 30);
                if (r.Status != 409 && r.Status != 401) Log.Write("atualizar código: " + (r.Status == 0 ? "" : r.Status + " ") + r.Error);
                return;
            }
            settings.DeviceToken = token; settings.DeviceId = Get(dev, "id") as string; settings.DeviceName = Get(dev, "name") as string; settings.StoreName = r.Text("store");
            settings.LegacyChip = id; settings.Token = null;
            c.Id = id; c.Label = Get(chip, "label") as string;
            settings.Chips = new List<KeyValuePair<string, string>> { new KeyValuePair<string, string>(id, c.Label) };
            if (!SaveSettings()) Log.Write("código do computador não pôde ser guardado");
            c.Bridge.SwitchAuth(token, id);
            device = new Device(panelOrigin, token);
            Log.Write("este computador agora é da lista de computadores da loja");
            Kick();
        }

        /// <summary>O motor dá sinal de vida a cada 20 s. Sem sinal por 3 minutos: abre outro.</summary>
        void Watchdog()
        {
            foreach (var c in chips)
            {
                if (quitting || !c.Engine.Ready) { c.LastState = DateTime.UtcNow; continue; }
                if ((DateTime.UtcNow - c.LastState).TotalMinutes > 3) { c.LastState = DateTime.UtcNow; c.Engine.Kill(); }
            }
        }
        void OnPower(object s, PowerModeChangedEventArgs e)
        {
            if (e.Mode != PowerModes.Resume) return;
            try { BeginInvoke(new Action(() => { foreach (var c in chips) { c.LastState = DateTime.UtcNow; c.Bridge.AskState(); } Kick(); })); } catch { /* fechando */ }
        }

        // ---------- painel ----------
        Task EnsurePanel()
        {
            if (panelInit == null) panelInit = InitPanel();
            return panelInit;
        }
        async Task InitPanel()
        {
            panel = NewView();
            await InitView(panel, "painel");
            var core = panel.CoreWebView2;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(Web("panel-shim.js").Replace("__PANEL__", panelOrigin).Replace("__VERSION__", App.Version + " para Windows"));
            core.NavigationStarting += (s, e) => { if (!SameOrigin(e.Uri, panelOrigin)) { e.Cancel = true; App.OpenExternal(e.Uri); } };
            core.WebMessageReceived += (s, e) =>
            {
                if (!SameOrigin(e.Source, panelOrigin)) return;
                string t, json; if (!Parse(e, out t, out json)) return;
                if (t == "pair") core.PostWebMessageAsJson(PairByCode(json) ? "{\"type\":\"paired\"}" : "{\"type\":\"pair-failed\"}");
                else if (t == "open-wa") Go(View.Home);
            };
            core.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) try { core.Reload(); } catch { } };
            core.Navigate(panelOrigin + "/app");
        }
        async void OpenPanel(string hash)
        {
            Go(View.Panel);
            try { await EnsurePanel(); if (hash != null) panel.CoreWebView2.Navigate(panelOrigin + "/app" + hash); }
            catch (Exception e) { Log.Write("painel: " + e.GetType().Name); }
        }
        static bool Parse(CoreWebView2WebMessageReceivedEventArgs e, out string t, out string json)
        {
            t = null; json = null;
            try
            {
                var d = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 }.DeserializeObject(e.WebMessageAsJson) as Dictionary<string, object>;
                if (d == null) return false;
                object a, b;
                t = d.TryGetValue("t", out a) ? a as string : null; json = d.TryGetValue("json", out b) ? b as string : null;
                return t != null;
            }
            catch { return false; }
        }

        // ---------- loja ----------
        void Show(string newStep, string error) { step = newStep; stepError = error; PushHome(); }

        async void DoLogin(string email, string password)
        {
            if (step == "busy") return;
            Show("busy", null);
            var e = await account.Login(email, password);
            if (quitting) return;
            if (e == null && account.Chips == null) { await account.End(); e = "O servidor do Recuperafone ainda não aceita esta versão do programa. Tente de novo em alguns minutos."; }
            Show(e == null ? "confirm" : e == "mfa" ? "mfa" : "login", e == "mfa" ? null : e);
        }
        async void DoMfa(string code)
        {
            if (step == "busy") return;
            Show("busy", null);
            var e = await account.Mfa(code);
            if (quitting) return;
            if (e == null && account.Chips == null) { await account.End(); Show("login", "O servidor do Recuperafone ainda não aceita esta versão do programa. Tente de novo em alguns minutos."); return; }
            Show(e == null ? "confirm" : "mfa", e);
        }

        /// <summary>Liga este computador à loja com os chips escolhidos (e um chip novo, se pediu). A conexão de cada um vem
        /// do servidor ou do outro computador, sem QR, quando já existia.</summary>
        async void DoRegister(string json)
        {
            if (step != "confirm" || !account.LoggedIn || AnyMoving || device != null || registering) return;
            var a = new JavaScriptSerializer().DeserializeObject(json) as Dictionary<string, object>;
            var name = (Get(a, "name") as string ?? "").Trim();
            if (name.Length == 0) name = Environment.MachineName;
            if (name.Length > 60) name = name.Substring(0, 60);
            var ids = new List<string>(); bool fresh = false;
            var picked = Get(a, "chips") as IEnumerable;
            if (picked != null) foreach (var o in picked) { var id = o as string; if (id == "novo") fresh = true; else if (id != null && account.Chips.Exists(c => Get(c, "id") as string == id)) ids.Add(id); }
            registering = true;
            try { await Register(name, ids, fresh); }
            finally { registering = false; PushHome(); }
        }
        async Task Register(string name, List<string> ids, bool fresh)
        {
            Show("busy", null);
            // a versão antiga ainda rodando (código recusado): solta o cofre dela antes
            var legacy = Legacy;
            if (legacy != null) await RemoveChip(legacy, false);
            var r = await account.Register(name, ids);
            if (quitting) return;
            var token = r.Text("token");
            if (!r.Ok || !Settings.ValidDeviceToken(token))
            {
                if (legacy != null && settings.Token != null) AddChip(null, null, settings.Token, Engine.LegacyVault);
                Show("confirm", r.Error ?? "O servidor não respondeu como esperado.");
                return;
            }
            var devId = r.Text("id");
            string warn = null;
            if (fresh) { var n = await account.NewChip(devId); if (!n.Ok) warn = "O computador foi ligado, mas o chip novo não pôde ser criado: " + n.Error + ". Crie pelo painel."; }
            // a conexão guardada pela versão de um chip só é a do chip principal desta loja: segue com ele, sem QR
            if (File.Exists(Engine.LegacyVault) && settings.LegacyChip == null)
            {
                var primary = account.Chips.Find(c => Equals(Get(c, "primary"), true));
                var pid = primary == null ? null : Get(primary, "id") as string;
                if (settings.StoreId == account.StoreId && pid != null && ids.Contains(pid)) settings.LegacyChip = pid;
                else if (settings.StoreId != null && settings.StoreId != account.StoreId) Engine.DeleteVault(Engine.LegacyVault);
            }
            settings.Token = null; settings.DeviceToken = token; settings.DeviceId = devId; settings.DeviceName = r.Text("name"); settings.StoreName = r.Text("store");
            settings.StoreId = account.StoreId; settings.Chips.Clear();
            if (!SaveSettings()) { Show("confirm", "Não foi possível guardar o código deste computador."); return; }
            await account.End();
            dropped = null;
            Log.Write("computador ligado à loja (" + ids.Count + (fresh ? " + 1 novo" : "") + " chip)");
            StartDevice();
            registering = false;
            Show("login", null);
            if (warn != null) MessageBox.Show(this, warn, App.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }

        /// <summary>Código vindo do painel (ou colado): versão antiga, de um chip só. Vira computador da loja em seguida.</summary>
        bool PairByCode(string token)
        {
            if (!Settings.ValidToken(token) || device != null || AnyMoving) return false;
            if (token != settings.Token && (Legacy != null || File.Exists(Engine.LegacyVault)) && MessageBox.Show(this, "Este computador já guarda a conexão de um WhatsApp. Usar esse mesmo WhatsApp com a loja deste código?", App.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return false;
            settings.StoreId = null; settings.Token = token;
            if (!SaveSettings()) { settings.Token = null; return false; }
            Log.Write("conectado a uma loja");
            var c = Legacy;
            if (c != null) c.Bridge.SetToken(token, null); else AddChip(null, null, token, Engine.LegacyVault);
            upgradeAt = DateTime.MinValue; dropped = null;
            Kick(); OnChanged();
            return true;
        }

        /// <summary>Tira este computador da loja. Os chips voltam para o servidor (sem QR quando ele já teve a conexão).</summary>
        async void LeaveStore()
        {
            if (AnyMoving) return;
            if (device == null) { Unpair(); return; }
            int n = chips.Count;
            var what = n == 0 ? "Ele sai da lista de computadores da loja." : (n == 1 ? "O chip que roda aqui volta" : "Os " + n + " chips que rodam aqui voltam") + " para o servidor. Se o servidor já teve a conexão, volta sem ler o QR code; senão, o QR code vai ser pedido no painel.";
            if (MessageBox.Show(this, "Desligar este computador da loja?\n\n" + what, App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            leaving = true; OnChanged();
            try
            {
                foreach (var c in chips.ToArray())
                {
                    c.Moving = true; OnChanged();
                    if (!c.Engine.Ready || !c.Engine.HasSession || !c.Bridge.CanReturn) continue;
                    var s = await c.Engine.Export();
                    var err = s == null ? "o motor não entregou a conexão" : await c.Bridge.Return(s);
                    if (err != null) Log.Write("devolver chip: " + err);
                }
                var r = await device.Leave();
                if (!r.Ok && r.Status != 401)
                {
                    foreach (var c in chips) { c.Moving = false; c.Bridge.Recheck(); }
                    MessageBox.Show(this, "Não foi possível desligar: " + r.Error + ".", App.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                foreach (var c in chips.ToArray()) { c.Moving = false; await RemoveChip(c, true); }
                ClearDevice();
                Log.Write("computador saiu da loja");
            }
            finally { leaving = false; Show("login", null); Kick(); }
        }

        /// <summary>Versão antiga: para de atender por aqui; a conexão continua guardada.</summary>
        void Unpair()
        {
            var c = Legacy;
            if (settings.Token == null || AnyMoving) return;
            if (MessageBox.Show(this, "Desconectar este computador da loja?\n\nA IA para de responder por aqui. A conexão do WhatsApp continua guardada neste computador, e você volta entrando de novo.", App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            settings.Token = null; SaveSettings();
            if (c != null) { var t = RemoveChip(c, false); }
            Log.Write("desconectado da loja");
            Show("login", null);
        }

        /// <summary>Devolve a conexão de um chip ao servidor, que volta a atender por lá sem ler QR.</summary>
        async void DoReturn(Chip c)
        {
            if (c == null || c.Moving || leaving || !c.Bridge.CanReturn || !c.Engine.HasSession) return;
            var who = chips.Count > 1 ? " (" + (c.Label ?? "chip") + ")" : "";
            if (MessageBox.Show(this, "Devolver o WhatsApp" + who + " para o servidor?\n\nEle volta a atender por lá, mesmo com este computador desligado. Não precisa ler o QR code.", App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return;
            c.Moving = true; PushHome();
            string err = "o motor não respondeu";
            try
            {
                var s = await c.Engine.Export();
                if (s != null) err = await c.Bridge.Return(s);
            }
            catch (Exception e) { err = e.GetType().Name; }
            c.Moving = false;
            if (err == null)
            {
                Log.Write("WhatsApp devolvido ao servidor");
                if (c.Id == null) { settings.Token = null; SaveSettings(); Show("login", null); }
                await RemoveChip(c, true);
                Kick();
                return;
            }
            c.Bridge.Recheck(); // só volta a conectar depois de o servidor confirmar que o chip continua aqui
            OnChanged();
            if (!quitting) MessageBox.Show(this, "Não foi possível devolver: " + err + ".\n\nO WhatsApp continua neste computador.", App.Name, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        bool SaveSettings()
        {
            try { settings.Save(); return true; } catch (Exception e) { Log.Write("salvar: " + e.GetType().Name); return false; }
        }

        // ---------- situação ----------
        internal struct Status { public Color Color; public string Kind, Title, Detail; public Chip Chip; }
        static Status St(Color c, string k, string t, string d) { return new Status { Color = c, Kind = k, Title = t, Detail = d }; }
        static int Rank(string kind) { return kind == "err" ? 0 : kind == "warn" ? 1 : kind == "load" ? 2 : 3; }

        Status ChipNow(Chip c)
        {
            var b = c.Bridge; var ph = c.Engine.Phase;
            var s = Raw(c, b, ph); s.Chip = c;
            return s;
        }
        Status Raw(Chip c, Bridge b, string ph)
        {
            if (c.Broken) return St(Theme.Red, "err", "A conexão guardada não abre neste Windows", "Isso acontece quando a senha do Windows é redefinida. Comece de novo: o QR code vai aparecer aqui.");
            if (c.Moving) return St(Theme.Muted, "load", c.Release != null || leaving ? "Saindo deste computador" : c.NeedTake ? "Chegando neste computador" : "Mudando o WhatsApp de lugar", "Leva alguns segundos. Não feche o programa.");
            if (c.NeedTake) return St(Theme.Muted, "load", "Chegando neste computador", "Recebendo a conexão. Tentando de novo sozinho.");
            if (b.LastError != null && !b.Online)
                return b.LastStatus == 401 ? St(Theme.Red, "err", "Entre de novo com a conta da loja", b.LastError) : St(Theme.Red, "err", "Sem contato com o Recuperafone", b.LastError + ". Tentando de novo sozinho.");
            if (b.LastStatus == 403) return c.Id != null ? St(Theme.Amber, "warn", "Em espera", b.LastError ?? "Este chip não roda mais neste computador.") : St(Theme.Red, "err", "Loja sem acesso", b.LastError ?? "");
            if (b.Active == false) return St(Theme.Amber, "warn", "Em espera", c.Id != null ? (b.ServerMessage ?? "O chip está rodando em outro lugar.") : "A loja está usando o WhatsApp no servidor. Entre com a conta para trazer para este computador.");
            if (!c.Engine.Ready) return St(Theme.Muted, "load", "Abrindo o motor do WhatsApp", "Leva alguns segundos.");
            switch (ph)
            {
                case "open": return St(Theme.Green, "ok", "Atendendo", "A IA responde por este computador, com a internet da loja. Pode fechar a janela: ele fica na bandeja.");
                case "qr": return St(Theme.Amber, "warn", "Leia o QR code", "No celular do chip: WhatsApp, Aparelhos conectados, Conectar um aparelho.");
                case "qr-paused": return St(Theme.Amber, "warn", "O QR code expirou", "Gere outro quando estiver com o celular do chip na mão.");
                case "loggedout": return St(Theme.Red, "err", "O WhatsApp foi desconectado no celular", "Este computador saiu de Aparelhos conectados. Gere um QR code para conectar de novo.");
                case "replaced": return St(Theme.Amber, "warn", "O WhatsApp abriu em outro lugar", "A mesma conexão foi usada em outro computador ou no servidor. Para não derrubar as duas, este parou.");
                case "blocked": return St(Theme.Red, "err", "O WhatsApp recusou a conexão", "Abra o WhatsApp no celular do chip e veja se há algum aviso antes de tentar de novo.");
            }
            return St(Theme.Muted, "load", "Conectando ao WhatsApp", "Leva alguns segundos.");
        }

        /// <summary>A situação do computador inteiro: a pior entre os chips (ou o que falta para começar).</summary>
        Status Now()
        {
            if (leaving) return St(Theme.Muted, "load", "Desligando este computador da loja", "Devolvendo os chips. Não feche o programa.");
            if (registering) return St(Theme.Muted, "load", "Ligando este computador à loja", "Leva alguns segundos.");
            if (!Paired)
            {
                if (step == "confirm") return St(Theme.Amber, "warn", "Escolha os chips deste computador", "Falta só escolher quais chips do WhatsApp rodam aqui.");
                if (step == "mfa") return St(Theme.Amber, "warn", "Confirme que é você", "A conta usa verificação em 2 etapas.");
                if (dropped != null) return St(Theme.Red, "err", "Entre de novo com a conta da loja", dropped);
                return St(Theme.Amber, "warn", "Entre com a conta da loja", "Os chips do WhatsApp da loja passam a rodar neste computador, com a internet da loja.");
            }
            if (chips.Count == 0)
            {
                if (device != null && !deviceOnline && deviceError != null) return St(Theme.Red, "err", deviceStatus == 403 ? "Loja sem acesso" : "Sem contato com o Recuperafone", deviceError + (deviceStatus == 403 ? "" : ". Tentando de novo sozinho."));
                if (coming.Count > 0) return St(Theme.Muted, "load", "Esperando o chip chegar", "O computador onde ele está precisa estar ligado para entregar.");
                return St(Theme.Amber, "warn", "Nenhum chip neste computador", "Escolha no painel, em Configuração, quais chips rodam aqui. Este computador já aparece na lista.");
            }
            Status worst = default(Status); bool first = true;
            foreach (var c in chips) { var s = ChipNow(c); if (first || Rank(s.Kind) < Rank(worst.Kind)) { worst = s; first = false; } }
            if (worst.Kind == "ok")
                return chips.Count == 1 ? worst : St(Theme.Green, "ok", "Atendendo", chips.Count + " chips atendendo por este computador, com a internet da loja. Pode fechar a janela: ele fica na bandeja.");
            if (chips.Count > 1 && worst.Chip != null) worst.Detail = (worst.Chip.Label ?? "Chip") + ": " + worst.Detail;
            return worst;
        }
        bool Attending { get { return chips.Exists(c => c.Attending); } }

        void OnChanged()
        {
            if (quitting || tray == null) return;
            var s = Now();
            var store = settings.StoreName ?? (Legacy != null ? Legacy.Bridge.StoreName : null);
            header.SetStatus(s.Color, Attending && store != null ? s.Title + " · " + store : s.Title);
            var tip = App.Name + " · " + s.Title;
            tray.Text = tip.Length > 63 ? tip.Substring(0, 63) : tip;
            Win32.SetThreadExecutionState(settings.KeepAwake && Attending ? 0x80000001 : 0x80000000);
            homeDirty = true;
            foreach (var c in chips) c.Sync();
        }

        // ---------- página inicial ----------
        async Task InitHome()
        {
            await InitView(home, "inicio");
            var core = home.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false; core.Settings.IsZoomControlEnabled = false;
            core.SetVirtualHostNameToFolderMapping(HomeHost, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (s, e) => { if (!SameOrigin(e.Uri, "https://" + HomeHost)) { e.Cancel = true; App.OpenExternal(e.Uri); } };
            core.WebMessageReceived += (s, e) =>
            {
                if (!SameOrigin(e.Source, "https://" + HomeHost)) return;
                string t, json; if (!Parse(e, out t, out json)) return;
                OnHome(t, json ?? "");
            };
            core.Navigate("https://" + HomeHost + "/inicio.html");
        }
        /// <summary>O chip de que a tela fala ("" = o da versão antiga).</summary>
        Chip ChipOf(string id) { return chips.Find(c => (c.Id ?? "") == id); }
        void OnHome(string t, string arg)
        {
            Chip c;
            switch (t)
            {
                case "ready": homeReady = true; PushHome(); break;
                case "panel": OpenPanel(arg == "config" ? "#/config" : null); break;
                case "login":
                    var l = new JavaScriptSerializer().DeserializeObject(arg) as Dictionary<string, object>;
                    if (l != null) DoLogin(Get(l, "email") as string ?? "", Get(l, "password") as string ?? "");
                    break;
                case "mfa": DoMfa(arg.Trim()); break;
                case "claim": try { DoRegister(arg); } catch (Exception e) { Log.Write("ligar: " + e.GetType().Name); } break;
                case "cancel": if (step != "busy") { var x = account.End(); Show("login", null); } break;
                case "again":
                    c = ChipOf(arg);
                    if (c != null && !c.Moving) c.Engine.Send("again");
                    break;
                case "reset":
                    c = ChipOf(arg);
                    if (c != null && c.Broken && MessageBox.Show(this, "Apagar a conexão do WhatsApp" + (chips.Count > 1 ? " (" + (c.Label ?? "chip") + ")" : "") + " guardada neste computador e começar de novo?", App.Name, MessageBoxButtons.OKCancel, MessageBoxIcon.Warning) == DialogResult.OK) { var done = c.Engine.ResetVault(); }
                    break;
                case "return": DoReturn(ChipOf(arg)); break;
                case "code":
                    var ok = PairByCode(arg.Trim());
                    home.CoreWebView2.PostWebMessageAsJson("{\"t\":\"code\",\"ok\":" + (ok ? "true" : "false") + "}");
                    break;
                case "site": App.OpenExternal(App.Site + "/#precos"); break;
                case "unpair": LeaveStore(); break;
                case "autostart": SetAutostart(arg == "1"); break;
                case "awake": settings.KeepAwake = arg == "1"; SaveSettings(); OnChanged(); break;
                case "update": App.OpenExternal(App.Site + "/#baixar"); break;
            }
            PushHome();
        }

        static readonly Dictionary<string, string[]> Actions = new Dictionary<string, string[]>
        {
            { "qr-paused", new[] { "Gerar QR code", "again" } }, { "loggedout", new[] { "Gerar QR code", "again" } },
            { "replaced", new[] { "Usar aqui", "again" } }, { "blocked", new[] { "Tentar de novo", "again" } },
        };
        /// <summary>O botão de cada chip (null = nenhum).</summary>
        string[] ActionOf(Chip c)
        {
            if (c.Broken) return new[] { "Começar de novo", "reset" };
            if (c.Moving || c.NeedTake || !c.Bridge.Paired || c.Bridge.Active != true || c.Engine.Phase == null) return null;
            string[] a; return Actions.TryGetValue(c.Engine.Phase, out a) ? a : null;
        }

        void PushHome()
        {
            homeDirty = false;
            if (!homeReady || quitting || home == null || home.CoreWebView2 == null) return;
            var js = new JavaScriptSerializer { MaxJsonLength = 4 * 1024 * 1024 };
            var s = Now();
            var d = new Dictionary<string, object>();
            d["t"] = "state"; d["version"] = App.Version; d["kind"] = s.Kind; d["title"] = s.Title; d["detail"] = s.Detail;
            d["paired"] = Paired; d["device"] = device != null; d["moving"] = AnyMoving;
            var legacy = Legacy;
            d["store"] = settings.StoreName ?? (legacy != null ? legacy.Bridge.StoreName : null);
            d["deviceName"] = device != null ? settings.DeviceName : null;
            DateTime? last = device != null ? deviceOk : legacy != null ? legacy.Bridge.LastOk : null;
            d["lastOk"] = last == null ? (object)null : (int)(DateTime.Now - last.Value).TotalSeconds;
            var main = s.Chip != null ? ActionOf(s.Chip) : null;
            if (main == null && chips.Count == 0 && device != null && deviceOnline && coming.Count == 0) main = new[] { "Escolher chips no painel", "chips" };
            d["main"] = main == null ? null : new Dictionary<string, object> { { "label", main[0] }, { "cmd", main[1] }, { "chip", s.Chip != null ? s.Chip.Id ?? "" : "" } };

            var list = new List<object>();
            foreach (var c in chips)
            {
                var cs = ChipNow(c); var act = ActionOf(c);
                var o = new Dictionary<string, object>();
                o["id"] = c.Id ?? ""; o["label"] = c.Label ?? (c.Id == null ? "WhatsApp da loja" : "Chip"); o["number"] = c.Bridge.Number ?? c.Number; o["primary"] = c.Primary;
                o["kind"] = cs.Kind; o["title"] = cs.Title; o["detail"] = cs.Kind == "ok" && chips.Count > 1 ? "A IA responde por este chip, com a internet da loja." : cs.Detail;
                o["qr"] = c.Engine.Phase == "qr" && c.Engine.QrJson != null && !c.Moving ? js.DeserializeObject(c.Engine.QrJson) : null;
                o["action"] = act == null ? null : new Dictionary<string, object> { { "label", act[0] }, { "cmd", act[1] } };
                o["canReturn"] = c.Bridge.CanReturn && c.Engine.HasSession && c.Bridge.Active == true && !c.Moving && !leaving && c.Release == null;
                list.Add(o);
            }
            d["chips"] = list;
            var wait = new List<object>();
            foreach (var x in coming) wait.Add(new Dictionary<string, object> { { "id", Get(x, "id") }, { "label", Get(x, "label") }, { "number", Get(x, "number") } });
            d["coming"] = wait;

            bool ask = registering || !AnyMoving && (!Paired || (device == null && legacy != null && (legacy.Bridge.Active == false || (legacy.Bridge.LastStatus == 401 && !legacy.Bridge.Online))));
            d["step"] = ask ? step : null; d["stepError"] = stepError;
            if (ask && step == "confirm" && account.Chips != null)
            {
                var opts = new List<object>();
                foreach (var c in account.Chips)
                {
                    var runner = Get(c, "runner") as string; var dn = Get(c, "deviceName") as string; var connected = Get(c, "status") as string == "connected";
                    var where = runner == "server" ? (connected ? "No servidor, conectado" : "No servidor, sem conexão") : runner == "device" ? "No computador " + (dn ?? "da loja") : runner == "legacy" ? "Num computador com a versão antiga" : "Ainda sem lugar";
                    var o = new Dictionary<string, object>();
                    o["id"] = Get(c, "id"); o["label"] = Get(c, "label"); o["number"] = Get(c, "number"); o["where"] = where;
                    // já vem com a conexão (sem QR): do servidor conectado ou de outro computador
                    o["noQr"] = (runner == "server" && connected && Equals(Get(c, "serverSession"), true)) || runner == "device" || runner == "legacy";
                    o["checked"] = account.Chips.Count == 1 && runner != "device";
                    opts.Add(o);
                }
                d["register"] = new Dictionary<string, object> { { "store", account.Store }, { "name", settings.DeviceName ?? Environment.MachineName }, { "chips", opts } };
            }
            d["autostart"] = App.Autostart; d["awake"] = settings.KeepAwake; d["update"] = newVersion;
            try { home.CoreWebView2.PostWebMessageAsJson(js.Serialize(d)); } catch { /* recarregando */ }
        }

        // ---------- navegação e bandeja ----------
        void Go(View v)
        {
            view = v; header.SetView(v);
            if (v == View.Panel && panelInit == null) { var t = OpenPanelQuiet(); }
            if (home != null) home.Visible = v == View.Home;
            if (panel != null) panel.Visible = v == View.Panel;
            if (v == View.Home) PushHome();
        }
        async Task OpenPanelQuiet()
        {
            try { await EnsurePanel(); } catch (Exception e) { Log.Write("painel: " + e.GetType().Name); panelInit = null; return; }
            Go(view);
        }
        void SetAutostart(bool on) { try { App.Autostart = on; } catch (Exception e) { Log.Write("iniciar com o Windows: " + e.GetType().Name); } }

        ContextMenuStrip TrayMenu()
        {
            var m = new ContextMenuStrip();
            miStatus = new ToolStripMenuItem("Recuperafone") { Enabled = false };
            miAuto = new ToolStripMenuItem("Iniciar com o Windows", null, (s, e) => { SetAutostart(!App.Autostart); PushHome(); });
            miAwake = new ToolStripMenuItem("Manter o computador acordado", null, (s, e) => { settings.KeepAwake = !settings.KeepAwake; SaveSettings(); OnChanged(); PushHome(); });
            miUnpair = new ToolStripMenuItem("Desligar este computador da loja…", null, (s, e) => { Reveal(); LeaveStore(); });
            m.Items.Add(miStatus);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add("Abrir", null, (s, e) => Reveal());
            m.Items.Add("Painel", null, (s, e) => { Go(View.Panel); Reveal(); });
            miAgain = new ToolStripMenuItem("Reconectar o WhatsApp", null, (s, e) => { foreach (var c in chips) if (c.Bridge.Paired && c.Bridge.Active == true && !c.Moving) c.Engine.Send("again"); });
            m.Items.Add(miAgain);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add(miAuto); m.Items.Add(miAwake); m.Items.Add(miUnpair);
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add("Sair", null, (s, e) => Quit());
            m.Opening += (s, e) =>
            {
                miStatus.Text = Now().Title; miAuto.Checked = App.Autostart; miAwake.Checked = settings.KeepAwake;
                miUnpair.Text = device != null ? "Desligar este computador da loja…" : "Desconectar desta loja…";
                miUnpair.Enabled = Paired && !AnyMoving; miAgain.Enabled = chips.Exists(c => c.Bridge.Active == true) && !AnyMoving;
            };
            return m;
        }

        // ---------- versão nova (só avisa: quem baixa é a pessoa, pela página oficial) ----------
        async Task CheckUpdates()
        {
            while (!quitting)
            {
                try
                {
                    using (var h = new HttpClient { Timeout = TimeSpan.FromSeconds(20) })
                    {
                        var txt = await h.GetStringAsync(App.Site + "/downloads/versao.json");
                        var d = new JavaScriptSerializer().DeserializeObject(txt) as Dictionary<string, object>;
                        object v; System.Version a, b;
                        if (d != null && d.TryGetValue("versao", out v) && System.Version.TryParse(v as string, out a) && System.Version.TryParse(App.Version, out b) && a > b && newVersion != a.ToString())
                        {
                            newVersion = a.ToString(); homeDirty = true;
                            tray.ShowBalloonTip(8000, "Nova versão do Recuperafone", "A versão " + newVersion + " está na página de download.", ToolTipIcon.None);
                        }
                    }
                }
                catch { /* sem internet ou página fora: tenta de novo depois */ }
                await Task.Delay(TimeSpan.FromHours(12));
            }
        }
    }

    /// <summary>Faixa de cima: marca, abas e situação. Plana, sem efeitos.</summary>
    internal sealed class Header : Control
    {
        readonly Image logo = Theme.Resource("logo.png");
        readonly string[] names = { "Início", "Painel" };
        readonly Rectangle[] rects = new Rectangle[2];
        int hover = -1, focus = -1; View current = View.Home;
        Color statusColor = Theme.Muted; string status = "";
        public event Action<View> Pick;
        public Header()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw | ControlStyles.Selectable, true);
            BackColor = Theme.Bg; TabStop = true; AccessibleRole = AccessibleRole.PageTabList; AccessibleName = "Início e Painel";
        }
        public void SetView(View v) { current = v; Invalidate(); }
        public void SetStatus(Color c, string text) { if (text == status && c == statusColor) return; statusColor = c; status = text; AccessibleDescription = text; Invalidate(); }
        int S(float v) { return (int)Math.Round(v * DeviceDpi / 96.0); }
        int Hit(Point p) { for (int i = 0; i < names.Length; i++) if (rects[i].Contains(p)) return i; return -1; }
        void Choose(int i) { if (i >= 0 && Pick != null) Pick((View)i); }
        protected override void OnMouseMove(MouseEventArgs e) { int h = Hit(e.Location); if (h != hover) { hover = h; Cursor = h >= 0 ? Cursors.Hand : Cursors.Default; Invalidate(); } base.OnMouseMove(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = -1; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseClick(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { int i = Hit(e.Location); if (i >= 0) focus = i; Choose(i); } base.OnMouseClick(e); }
        protected override void OnGotFocus(EventArgs e) { focus = (int)current; Invalidate(); base.OnGotFocus(e); }
        protected override void OnLostFocus(EventArgs e) { focus = -1; Invalidate(); base.OnLostFocus(e); }
        protected override bool IsInputKey(Keys k) { return k == Keys.Left || k == Keys.Right || k == Keys.Enter || base.IsInputKey(k); }
        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Left) focus = Math.Max(0, focus - 1);
            else if (e.KeyCode == Keys.Right) focus = Math.Min(names.Length - 1, focus + 1);
            else if (e.KeyCode == Keys.Enter || e.KeyCode == Keys.Space) Choose(focus);
            else { base.OnKeyDown(e); return; }
            e.Handled = true; Invalidate();
        }
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics; g.SmoothingMode = SmoothingMode.AntiAlias; g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.Clear(Theme.Bg);
            int x = S(18);
            if (logo != null) { int h = S(36), w = h * logo.Width / logo.Height; g.DrawImage(logo, new Rectangle(x, (Height - h) / 2, w, h)); x += w + S(26); }
            using (var f = new Font("Segoe UI Semibold", 10f))
            {
                var flags = TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.NoPrefix;
                for (int i = 0; i < names.Length; i++)
                {
                    int w = TextRenderer.MeasureText(g, names[i], f).Width + S(20);
                    rects[i] = new Rectangle(x, S(10), w, Height - S(21));
                    bool on = (int)current == i;
                    if (on || hover == i || (focus == i && ShowFocusCues))
                        using (var p = Theme.Round(new RectangleF(rects[i].X, rects[i].Y, rects[i].Width - 1, rects[i].Height - 1), S(9)))
                        {
                            if (on || hover == i) using (var b = new SolidBrush(on ? Theme.Raise : Theme.Panel)) g.FillPath(b, p);
                            if (focus == i && Focused && ShowFocusCues) using (var pen = new Pen(Theme.Green, S(1.5f))) g.DrawPath(pen, p);
                        }
                    TextRenderer.DrawText(g, names[i], f, rects[i], on ? Theme.Text : Theme.Muted, flags);
                    x += w + S(4);
                }
                if (status.Length > 0)
                {
                    int max = Math.Max(0, Width - x - S(60));
                    int tw = Math.Min(TextRenderer.MeasureText(g, status, f).Width + S(4), max);
                    if (tw > S(30))
                    {
                        var r = new Rectangle(Width - S(18) - tw, 0, tw, Height);
                        TextRenderer.DrawText(g, status, f, r, Theme.Text, TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix);
                        int d = S(9);
                        using (var b = new SolidBrush(statusColor)) g.FillEllipse(b, r.X - d - S(7), (Height - d) / 2f, d, d);
                    }
                }
            }
            using (var pen = new Pen(Theme.Line)) g.DrawLine(pen, 0, Height - 1, Width, Height - 1);
        }
        protected override void Dispose(bool d) { if (d && logo != null) logo.Dispose(); base.Dispose(d); }
    }
}
