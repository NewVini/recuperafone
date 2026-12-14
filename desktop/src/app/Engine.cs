// O motor do WhatsApp: um processo escondido (recuperafone-motor.exe, o Node.js oficial, rodando motor\motor.mjs) que
// fala com o programa por linhas JSON na entrada e na saída padrão. Não abre porta nenhuma na rede. Se cair, volta
// sozinho; se o programa fechar (ou travar), o Windows encerra o motor junto.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Recuperafone
{
    internal sealed class Engine : IDisposable
    {
        public const string Exe = "recuperafone-motor.exe";
        readonly Func<byte[]> key;
        readonly IntPtr job;
        readonly SemaphoreSlim gate = new SemaphoreSlim(1, 1);
        readonly Dictionary<string, TaskCompletionSource<Dictionary<string, object>>> waiting = new Dictionary<string, TaskCompletionSource<Dictionary<string, object>>>();
        Process proc;
        StreamWriter input;
        bool stopping, resetting;
        int failures;

        public bool Ready { get; private set; }
        /// <summary>'cofre' (a conexão guardada não pode ser lida) ou 'dados'; null = tudo certo.</summary>
        public string Fatal { get; private set; }
        // situação contada pelo motor
        public string Phase { get; private set; }
        public string Detail { get; private set; }
        public bool HasSession { get; private set; }
        public string QrJson { get; private set; }

        /// <summary>(tipo, json): 'state', 'events' e 'result' vão para a ponte com o servidor.</summary>
        public event Action<string, string> Message;
        public event Action Changed;
        public event Action Gone;

        /// <summary>Cofre da versão de um chip só (2.0): continua sendo o do chip que já estava neste computador.</summary>
        public static string LegacyVault { get { return Path.Combine(App.DataDir, "whatsapp.db"); } }
        /// <summary>Cofre de cada chip (um arquivo por chip, todos com a mesma chave).</summary>
        public static string VaultOf(string chipId) { return Path.Combine(App.DataDir, "whatsapp-" + System.Text.RegularExpressions.Regex.Replace(chipId ?? "", "[^A-Za-z0-9_-]", "") + ".db"); }
        /// <summary>Apaga o cofre de um chip (o motor dele já encerrado).</summary>
        public static void DeleteVault(string file)
        {
            foreach (var s in new[] { "", "-wal", "-shm", "-journal" })
                try { if (File.Exists(file + s)) File.Delete(file + s); } catch (Exception e) { Log.Write("cofre: " + e.GetType().Name); }
        }

        public readonly string VaultFile;

        public Engine(Func<byte[]> key, string vaultFile)
        {
            this.key = key; VaultFile = vaultFile;
            job = Job.CreateKillOnClose();
        }

        static JavaScriptSerializer Json() { return new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024, RecursionLimit = 64 }; }
        static object Get(Dictionary<string, object> d, string k) { object v; return d != null && d.TryGetValue(k, out v) ? v : null; }
        void Raise() { var h = Changed; if (h != null) h(); }

        // ---------- processo ----------
        public async void Start()
        {
            if (stopping || proc != null) return;
            Fatal = null;
            var dir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "motor");
            var script = App.TestEngine ?? Path.Combine(dir, "motor.mjs");
            Process p = null;
            try
            {
                var si = new ProcessStartInfo(Path.Combine(dir, Exe), "--use-system-ca --no-warnings --max-old-space-size=384 \"" + script + "\"");
                si.UseShellExecute = false; si.CreateNoWindow = true; si.WorkingDirectory = dir;
                si.RedirectStandardInput = si.RedirectStandardOutput = si.RedirectStandardError = true;
                foreach (var name in new[] { "NODE_OPTIONS", "NODE_PATH", "NODE_EXTRA_CA_CERTS", "NODE_TLS_REJECT_UNAUTHORIZED", "NODE_DEBUG" }) si.EnvironmentVariables.Remove(name);
                p = Process.Start(si);
                Job.Add(job, p.Handle);
                p.PriorityClass = ProcessPriorityClass.AboveNormal;
            }
            catch (Exception e)
            {
                Log.Write("motor: não abriu (" + e.GetType().Name + (e is Win32Exception ? " " + ((Win32Exception)e).NativeErrorCode : "") + ")");
                if (p != null) { try { p.Kill(); } catch { } p.Dispose(); p = null; }
            }
            if (p == null) { await Again(); return; }
            proc = p;
            input = new StreamWriter(p.StandardInput.BaseStream, new UTF8Encoding(false)) { AutoFlush = true, NewLine = "\n" };
            var drain = Drain(p.StandardError);
            var read = Read(p);
            var init = new Dictionary<string, object>();
            init["type"] = "init"; init["file"] = VaultFile;
            try { Directory.CreateDirectory(App.DataDir); init["key"] = Convert.ToBase64String(key()); }
            catch (Exception e) { Log.Write("chave do cofre: " + e.GetType().Name); Fatal = "dados"; Raise(); return; }
            await Write(init);
        }
        async Task Read(Process p)
        {
            var started = Stopwatch.StartNew();
            try
            {
                using (var r = new StreamReader(p.StandardOutput.BaseStream, new UTF8Encoding(false)))
                    for (string line; (line = await r.ReadLineAsync()) != null;) OnLine(line);
            }
            catch (Exception e) { if (!stopping) Log.Write("motor: " + e.GetType().Name); }
            int code = -1;
            try { p.WaitForExit(2000); code = p.ExitCode; } catch { }
            if (proc == p) { proc = null; input = null; }
            p.Dispose();
            Ready = false; Phase = null; QrJson = null;
            foreach (var w in new List<TaskCompletionSource<Dictionary<string, object>>>(waiting.Values)) w.TrySetResult(null);
            waiting.Clear();
            var g = Gone; if (g != null) g();
            Raise();
            if (stopping || resetting) return;
            Log.Write("motor encerrou (" + code + ")");
            if (Fatal != null) return;
            if (started.Elapsed.TotalMinutes > 5) failures = 0;
            await Again();
        }
        async Task Again()
        {
            int wait = Math.Min(2000 << Math.Min(failures++, 5), 60000);
            await Task.Delay(wait);
            Start();
        }
        static async Task Drain(StreamReader r) { try { var b = new char[4096]; while (await r.ReadAsync(b, 0, b.Length) > 0) { /* descartado: pode trazer dados de conversa */ } } catch { } }

        void OnLine(string line)
        {
            Dictionary<string, object> m;
            try { m = Json().DeserializeObject(line) as Dictionary<string, object>; } catch { return; }
            var t = Get(m, "t") as string; var json = Get(m, "json") as string;
            if (t == null) return;
            switch (t)
            {
                case "log": Log.Write("motor: " + json); return;
                case "fatal": Fatal = json; Log.Write("motor: dados ilegíveis (" + json + ")"); Raise(); return;
                case "ready": Ready = true; Raise(); return;
                case "ui":
                    Dictionary<string, object> u;
                    try { u = Json().DeserializeObject(json) as Dictionary<string, object>; } catch { return; }
                    Phase = Get(u, "phase") as string; Detail = Get(u, "detail") as string; HasSession = Equals(Get(u, "session"), true);
                    var qr = Get(u, "qr") as Dictionary<string, object>;
                    QrJson = qr == null ? null : Json().Serialize(qr);
                    Raise();
                    return;
                case "imported": case "exported": case "forgotten": case "loggedout":
                    TaskCompletionSource<Dictionary<string, object>> w;
                    if (waiting.TryGetValue(t, out w)) { waiting.Remove(t); try { w.TrySetResult(Json().DeserializeObject(json) as Dictionary<string, object>); } catch { w.TrySetResult(null); } }
                    return;
            }
            var h = Message; if (h != null) h(t, json);
        }

        // ---------- ordens ----------
        async Task Write(object o) { await WriteLine(Json().Serialize(o)); }
        async Task WriteLine(string json)
        {
            await gate.WaitAsync();
            try { if (input != null) await input.WriteLineAsync(json); }
            catch (Exception e) { if (!stopping) Log.Write("motor (entrada): " + e.GetType().Name); }
            finally { gate.Release(); }
        }
        /// <summary>Linha pronta (a ponte monta as ordens).</summary>
        public void Post(string json) { var t = WriteLine(json); }
        public void Send(string type) { var t = WriteLine("{\"type\":\"" + type + "\"}"); }

        async Task<Dictionary<string, object>> Ask(object message, string reply, int timeoutMs)
        {
            if (!Ready) return null;
            TaskCompletionSource<Dictionary<string, object>> old;
            if (waiting.TryGetValue(reply, out old)) old.TrySetResult(null);
            var done = new TaskCompletionSource<Dictionary<string, object>>();
            waiting[reply] = done;
            await Write(message);
            var first = await Task.WhenAny(done.Task, Task.Delay(timeoutMs));
            return first == done.Task ? done.Task.Result : null;
        }
        static string Error(Dictionary<string, object> r) { return r == null ? "o motor não respondeu" : Equals(Get(r, "ok"), true) ? null : Get(r, "error") as string ?? "falhou"; }

        /// <summary>Guarda a sessão vinda do servidor. null = deu certo; senão, o motivo.</summary>
        public async Task<string> Import(object session)
        {
            var m = new Dictionary<string, object>(); m["type"] = "import"; m["session"] = session;
            return Error(await Ask(m, "imported", 30000));
        }
        /// <summary>Fecha a conexão e entrega a sessão, para devolver ao servidor (null = não há ou falhou).</summary>
        public async Task<object> Export()
        {
            var r = await Ask(Cmd("export"), "exported", 30000);
            return Error(r) == null ? Get(r, "data") : null;
        }
        public async Task<bool> Forget() { return Error(await Ask(Cmd("forget"), "forgotten", 15000)) == null; }
        /// <summary>Sai também da lista "Aparelhos conectados" do celular.</summary>
        public async Task<bool> Logout() { return Error(await Ask(Cmd("logout"), "loggedout", 25000)) == null; }
        static Dictionary<string, object> Cmd(string type) { var m = new Dictionary<string, object>(); m["type"] = type; return m; }

        /// <summary>Encerra o processo; ele volta sozinho.</summary>
        public void Kill() { var p = proc; if (p != null) { Log.Write("motor sem resposta: abrindo outro"); try { p.Kill(); } catch { } } }

        /// <summary>A conexão guardada não pode ser lida (troca de senha forçada do Windows, por exemplo): começa outra.</summary>
        public async Task ResetVault()
        {
            if (resetting) return;
            resetting = true;
            Kill();
            for (int i = 0; i < 50 && proc != null; i++) await Task.Delay(100);
            DeleteVault(VaultFile);
            Fatal = null; failures = 0; resetting = false;
            Start();
        }

        /// <summary>Encerra o motor sem travar a janela (para apagar o cofre depois).</summary>
        public async Task Stop()
        {
            if (stopping) return;
            stopping = true;
            var p = proc;
            if (p != null)
            {
                try { await WriteLine("{\"type\":\"quit\"}"); } catch { }
                await Task.Run(() => { try { if (!p.WaitForExit(5000)) p.Kill(); p.WaitForExit(3000); } catch { } });
            }
            Job.Close(job);
        }

        public void Dispose()
        {
            if (stopping) return;
            stopping = true;
            var p = proc;
            if (p != null)
            {
                try { input.Write("{\"type\":\"quit\"}\n"); input.Flush(); } catch { }
                try { if (!p.WaitForExit(4000)) p.Kill(); } catch { }
            }
            Job.Close(job);
        }
    }

    /// <summary>Grupo de processos do Windows: fechou o programa, o motor fecha junto, mesmo em queda.</summary>
    internal static class Job
    {
        [StructLayout(LayoutKind.Sequential)]
        struct Basic { public long PerProcess, PerJob; public uint Flags; public UIntPtr Min, Max; public uint Active; public UIntPtr Affinity; public uint Priority, Scheduling; }
        [StructLayout(LayoutKind.Sequential)]
        struct Io { public ulong R, W, O, RB, WB, OB; }
        [StructLayout(LayoutKind.Sequential)]
        struct Extended { public Basic B; public Io I; public UIntPtr ProcessMemory, JobMemory, PeakProcess, PeakJob; }
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string n);
        [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr h, int c, ref Extended i, int len);
        [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr h, IntPtr p);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        public static IntPtr CreateKillOnClose()
        {
            var h = CreateJobObject(IntPtr.Zero, null);
            var e = new Extended(); e.B.Flags = 0x2000;
            if (h != IntPtr.Zero) SetInformationJobObject(h, 9, ref e, Marshal.SizeOf(typeof(Extended)));
            return h;
        }
        public static void Add(IntPtr job, IntPtr process) { if (job != IntPtr.Zero) AssignProcessToJobObject(job, process); }
        public static void Close(IntPtr job) { if (job != IntPtr.Zero) CloseHandle(job); }
    }
}
