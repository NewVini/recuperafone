// Ponte com o servidor do Recuperafone: os mesmos endereços que a extensão do Chrome usa (/api/v1/bridge/*).
// O servidor decide tudo (IA, filas, ritmo humano) e manda ordens; aqui elas vão para o motor do WhatsApp deste
// computador, uma de cada vez, e o resultado volta. A conexão com o WhatsApp sai da internet da loja.
// Tudo roda na thread da janela (async), então não há corrida entre o motor, a fila e o servidor.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Recuperafone
{
    internal sealed class ApiResult
    {
        public bool Ok; public bool Dropped; public int Status; public string Error; public Dictionary<string, object> Body;
    }

    internal sealed class Bridge : IDisposable
    {
        const int CommandTimeoutMs = 120000;
        readonly string apiBase;
        readonly HttpClient http;
        readonly CancellationTokenSource stop = new CancellationTokenSource();
        readonly Dictionary<string, TaskCompletionSource<string>> pending = new Dictionary<string, TaskCompletionSource<string>>();
        readonly List<KeyValuePair<string, string>> waiting = new List<KeyValuePair<string, string>>();
        bool flushing;
        string token, chip;

        // estado mostrado na tela
        public bool Online { get; private set; }
        public DateTime? LastOk { get; private set; }
        public string LastError { get; private set; }
        public int LastStatus { get; private set; }
        public string WaState { get; private set; }
        public string Number { get; private set; }
        public bool? Active { get; private set; }
        public string StoreName { get; private set; }
        public string ServerMessage { get; private set; }
        public bool EngineReady { get; private set; }

        /// <summary>O servidor sabe receber de volta a sessão deste computador.</summary>
        public bool CanReturn { get; private set; }

        /// <summary>Manda uma linha JSON para o motor do WhatsApp.</summary>
        public Action<string> PostToEngine;
        public event Action Changed;

        /// <summary>chip = null: código antigo de um chip (rfc_); senão o código do computador (rfd_) falando por este chip.</summary>
        public Bridge(string apiBase, string token, string chip)
        {
            this.apiBase = apiBase.TrimEnd('/'); this.token = token; this.chip = chip;
            // o padrão são 2 conexões por servidor: a espera das ordens e um envio travariam o resto
            ServicePointManager.DefaultConnectionLimit = Math.Max(ServicePointManager.DefaultConnectionLimit, 64);
            http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
            http.Timeout = Timeout.InfiniteTimeSpan; // cada chamada tem o seu limite
            http.DefaultRequestHeaders.UserAgent.ParseAdd("RecuperafoneDesktop/" + App.Version);
        }

        public bool Paired { get { return token != null; } }
        public bool Attending { get { return Paired && Online && Active != false && WaState == "connected" && EngineReady; } }

        public string Chip { get { return chip; } }
        /// <summary>Mesmo chip, outro código (a versão antiga virou computador da loja): segue atendendo, sem piscar.</summary>
        public void SwitchAuth(string t, string chipId) { token = t; chip = chipId; }
        public void SetToken(string t) { SetToken(t, chip); }
        public void SetToken(string t, string chipId)
        {
            token = t; chip = chipId; Online = false; LastError = null; LastStatus = 0; Active = null; StoreName = null; ServerMessage = null; CanReturn = false;
            waiting.Clear(); // o que era da loja anterior não vai para a nova
            Raise();
            if (t != null && EngineReady) AskState();
        }

        void Raise() { var h = Changed; if (h != null) h(); }
        static JavaScriptSerializer Json() { return new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024, RecursionLimit = 64 }; }
        static object Get(Dictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) ? v : null; }

        // ---------- servidor ----------
        async Task<ApiResult> Api(HttpMethod method, string path, string json, int timeoutMs)
        {
            var used = token;
            if (used == null) return new ApiResult { Dropped = true, Error = "Este computador ainda não está conectado a uma loja" };
            try
            {
                using (var cts = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
                using (var req = new HttpRequestMessage(method, apiBase + "/api/v1" + path))
                {
                    cts.CancelAfter(timeoutMs);
                    req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", used);
                    if (chip != null) req.Headers.TryAddWithoutValidation("x-rf-chip", chip);
                    if (json != null) req.Content = new StringContent(json, new UTF8Encoding(false), "application/json");
                    using (var res = await http.SendAsync(req, HttpCompletionOption.ResponseContentRead, cts.Token))
                    {
                        var text = await res.Content.ReadAsStringAsync();
                        Dictionary<string, object> body = null;
                        try { body = Json().DeserializeObject(text) as Dictionary<string, object>; } catch { /* resposta que não é JSON */ }
                        if (used != token) return new ApiResult { Dropped = true, Error = "loja trocada" };
                        if (!res.IsSuccessStatusCode || body == null)
                        {
                            string msg = null;
                            var err = body == null ? null : Get(body, "error") as Dictionary<string, object>;
                            if (err != null) msg = Get(err, "message") as string;
                            int status = res.IsSuccessStatusCode ? 502 : (int)res.StatusCode;
                            Fail(msg ?? ("O servidor respondeu " + (int)res.StatusCode), status, status == 401 || status >= 500);
                            return new ApiResult { Status = status, Error = LastError };
                        }
                        Online = true; LastOk = DateTime.Now; LastError = null; LastStatus = (int)res.StatusCode;
                        Raise();
                        return new ApiResult { Ok = true, Status = (int)res.StatusCode, Body = body };
                    }
                }
            }
            catch (Exception e)
            {
                if (stop.IsCancellationRequested || used != token) return new ApiResult { Dropped = true, Error = "encerrado" };
                Fail("Sem conexão com o servidor do Recuperafone", 0, true);
                if (!(e is OperationCanceledException) && !(e is HttpRequestException)) Log.Write("ponte: " + e.GetType().Name);
                return new ApiResult { Error = LastError };
            }
        }
        void Fail(string msg, int status, bool offline)
        {
            if (LastError != msg) Log.Write("servidor: " + (status == 0 ? "" : status + " ") + msg);
            LastError = msg; LastStatus = status;
            if (offline) Online = false;
            Raise();
        }

        // ---------- motor do WhatsApp ----------
        /// <summary>O motor saiu do ar: as ordens em andamento falham e o servidor reage.</summary>
        public void EngineGone()
        {
            EngineReady = false; WaState = null;
            foreach (var p in new List<KeyValuePair<string, TaskCompletionSource<string>>>(pending)) p.Value.TrySetResult(Err(p.Key, "o WhatsApp deste computador reiniciou"));
            pending.Clear();
            Raise();
        }
        /// <summary>Esquece a confirmação do servidor e pergunta de novo se a loja usa este computador.</summary>
        public void Recheck() { Active = null; AskState(); }
        public void AskState() { if (PostToEngine != null) PostToEngine("{\"type\":\"state?\"}"); }

        /// <summary>Mensagem vinda do motor: type = 'state' | 'events' | 'result'; json = o conteúdo.</summary>
        public void OnEngine(string type, string json)
        {
            if (json == null) return;
            if (type == "state")
            {
                Dictionary<string, object> s;
                try { s = Json().DeserializeObject(json) as Dictionary<string, object>; } catch { return; }
                if (s == null) return;
                var wa = Get(s, "waState") as string; var num = Get(s, "number") as string;
                wa = wa == "connected" ? "connected" : wa == "qr" ? "qr" : "loading";
                                EngineReady = true; WaState = wa; Number = num == null ? null : Regex.Replace(num, "\\D", "");
                Raise();
                if (Paired) { var t = Hello(); }
            }
            else if (type == "events") Send("/bridge/events", "{\"events\":" + json + "}");
            else if (type == "result")
            {
                Dictionary<string, object> r;
                try { r = Json().DeserializeObject(json) as Dictionary<string, object>; } catch { return; }
                var id = r == null ? null : Get(r, "id") as string;
                TaskCompletionSource<string> done;
                if (id != null && pending.TryGetValue(id, out done)) { pending.Remove(id); done.TrySetResult(json); }
            }
        }

        async Task Hello()
        {
            var b = new Dictionary<string, object>();
            b["waState"] = WaState; b["number"] = Number; b["version"] = App.Version + " Windows";
            var r = await Api(HttpMethod.Post, "/bridge/hello", Json().Serialize(b), 20000);
            if (!r.Ok) return;
            Active = Get(r.Body, "active") as bool?; StoreName = Get(r.Body, "store") as string; ServerMessage = Get(r.Body, "message") as string; CanReturn = Equals(Get(r.Body, "local"), true);
            Raise();
        }

        // Cada envio é independente: o servidor só responde ao /events depois de atender o cliente, e para isso precisa
        // receber antes o resultado das ordens. Sem internet, o que falhou espera e vai na ordem quando ela voltar (o
        // servidor ignora mensagem repetida pelo identificador do WhatsApp).
        void Send(string path, string json) { if (Paired) { var t = Deliver(new KeyValuePair<string, string>(path, json)); } }
        async Task Deliver(KeyValuePair<string, string> item)
        {
            var r = await Api(HttpMethod.Post, item.Key, item.Value, 300000);
            if (r.Ok || r.Dropped || !Paired) return;
            if (r.Status == 413 && item.Key == "/bridge/events") { var small = WithoutPhotos(item.Value); if (small != null) Send(item.Key, small); return; }
            if (r.Status != 0 && r.Status != 429 && r.Status < 500) return;
            while (waiting.Count >= 500) waiting.RemoveAt(0);
            waiting.Add(item);
            if (!flushing) { var t = Flush(); }
        }
        async Task Flush()
        {
            flushing = true;
            try
            {
                int wait = 3000;
                while (waiting.Count > 0 && !stop.IsCancellationRequested)
                {
                    await Pause(wait);
                    if (!Online) continue; // o laço das ordens avisa quando o contato volta
                    wait = Math.Min(wait * 2, 30000);
                    var batch = waiting.ToArray(); waiting.Clear();
                    foreach (var item in batch) { var t = Deliver(item); await Pause(200); }
                }
            }
            finally { flushing = false; }
        }
        /// <summary>Foto grande demais para o servidor: a mensagem vai só com a legenda (null = não havia foto).</summary>
        static string WithoutPhotos(string json)
        {
            try
            {
                var d = (Dictionary<string, object>)Json().DeserializeObject(json); bool any = false;
                foreach (var o in (IEnumerable)d["events"])
                {
                    var e = o as Dictionary<string, object>; var img = e == null ? null : Get(e, "image") as Dictionary<string, object>;
                    if (img != null && img.Remove("base64")) any = true;
                }
                return any ? Json().Serialize(d) : null;
            }
            catch { return null; }
        }
        async Task Pause(int ms) { try { await Task.Delay(ms, stop.Token); } catch (OperationCanceledException) { /* fechando */ } }

        static string Err(string id, string msg)
        {
            var d = new Dictionary<string, object>(); d["id"] = id; d["ok"] = false; d["error"] = msg;
            return Json().Serialize(d);
        }

        async Task<string> Execute(Dictionary<string, object> cmd, string id)
        {
            if (!EngineReady || PostToEngine == null) return Err(id, "o WhatsApp deste computador não está pronto");
            var done = new TaskCompletionSource<string>();
            pending[id] = done;
            var m = new Dictionary<string, object>(); m["type"] = "command"; m["cmd"] = cmd;
            PostToEngine(Json().Serialize(m));
            var first = await Task.WhenAny(done.Task, Task.Delay(CommandTimeoutMs, stop.Token));
            if (first == done.Task) return done.Task.Result;
            pending.Remove(id);
            return Err(id, "o WhatsApp deste computador não respondeu a tempo");
        }

        /// <summary>Laço principal: busca as ordens e executa uma por vez, na ordem em que o servidor mandou.</summary>
        public async Task Run()
        {
            while (!stop.IsCancellationRequested)
            {
                if (!Paired || !EngineReady) { await Pause(1000); continue; }
                var t0 = Stopwatch.StartNew();
                var r = await Api(HttpMethod.Get, "/bridge/commands?wait=25", null, 45000);
                if (!r.Ok) { await Pause(r.Status == 401 || r.Status == 403 ? 30000 : 5000); continue; }
                var act = Get(r.Body, "active") as bool?;
                if (act != Active) { Active = act; Raise(); var h = Hello(); }
                var list = Get(r.Body, "commands") as IEnumerable;
                bool any = false;
                if (list != null)
                    foreach (var o in list)
                    {
                        var cmd = o as Dictionary<string, object>;
                        var id = cmd == null ? null : Get(cmd, "id") as string;
                        if (id == null) continue;
                        any = true;
                        // histórico e foto de perfil não seguram a fila de respostas
                        var type = Get(cmd, "type") as string;
                        if (type == "history" || type == "avatar") { var side = One(cmd, id, type); }
                        else await One(cmd, id, type);
                    }
                // resposta vazia e imediata (outro aparelho com o mesmo código): não fica martelando o servidor
                if (!any && t0.ElapsedMilliseconds < 1500) await Pause(5000);
            }
        }

        async Task One(Dictionary<string, object> cmd, string id, string type)
        {
            if (type == "send_image") await Task.Run(() => Thumb(Get(cmd, "args") as Dictionary<string, object>));
            var res = await Execute(cmd, id);
            if (type == "avatar") res = await Avatar(id, res);
            Send("/bridge/results", "{\"results\":[" + res + "]}");
        }

        /// <summary>Miniatura e medidas da foto, para ela já aparecer no celular do cliente antes de baixar.</summary>
        static void Thumb(Dictionary<string, object> args)
        {
            try
            {
                var media = Get(args, "media") as string;
                if (media == null) return;
                int comma = media.StartsWith("data:") ? media.IndexOf(',') : -1;
                using (var ms = new MemoryStream(Convert.FromBase64String(media.Substring(comma + 1))))
                using (var img = Image.FromStream(ms, false, false))
                {
                    if (img.Width < 1 || img.Height < 1 || (long)img.Width * img.Height > 60000000) return;
                    args["width"] = img.Width; args["height"] = img.Height;
                    double k = Math.Min(1.0, 72.0 / Math.Max(img.Width, img.Height));
                    using (var t = new Bitmap(Math.Max(1, (int)(img.Width * k)), Math.Max(1, (int)(img.Height * k))))
                    using (var g = Graphics.FromImage(t))
                    using (var o = new MemoryStream())
                    {
                        g.Clear(Color.White); g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.DrawImage(img, 0, 0, t.Width, t.Height);
                        t.Save(o, ImageFormat.Jpeg);
                        args["thumb"] = Convert.ToBase64String(o.ToArray());
                    }
                }
            }
            catch { /* formato que o Windows não abre (webp): vai sem miniatura */ }
        }

        /// <summary>Devolve a sessão ao servidor, que volta a atender por lá. null = deu certo; senão, o motivo.</summary>
        public async Task<string> Return(object session)
        {
            var b = new Dictionary<string, object>(); b["session"] = session;
            var r = await Api(HttpMethod.Post, "/bridge/return", Json().Serialize(b), 90000);
            return r.Ok ? null : r.Error ?? "o servidor não respondeu";
        }

        /// <summary>Entrega sem sessão (o chip nunca conectou aqui): o destino lê o QR. null = deu certo.</summary>
        public async Task<string> ReturnEmpty()
        {
            var r = await Api(HttpMethod.Post, "/bridge/return", "{\"empty\":true}", 60000);
            return r.Ok ? null : r.Error ?? "o servidor não respondeu";
        }

        /// <summary>Foto de perfil: o motor só sabe o link; o programa baixa (só domínios do WhatsApp, até 2 MB).</summary>
        async Task<string> Avatar(string id, string res)
        {
            var o = new Dictionary<string, object>(); o["id"] = id; o["ok"] = true; o["data"] = null;
            try
            {
                var r = Json().DeserializeObject(res) as Dictionary<string, object>;
                var data = r == null ? null : Get(r, "data") as Dictionary<string, object>;
                var url = data == null ? null : Get(data, "url") as string;
                if (url == null) return res;
                Uri u;
                if (Uri.TryCreate(url, UriKind.Absolute, out u) && u.Scheme == "https" && u.IsDefaultPort && Regex.IsMatch(u.Host, "(^|\\.)whatsapp\\.net\\z"))
                    using (var cts = CancellationTokenSource.CreateLinkedTokenSource(stop.Token))
                    {
                        cts.CancelAfter(20000);
                        using (var x = await http.GetAsync(u, HttpCompletionOption.ResponseHeadersRead, cts.Token))
                        {
                            var ct = x.Content.Headers.ContentType;
                            if (x.IsSuccessStatusCode && (ct == null || ct.MediaType.StartsWith("image/")))
                            {
                                await x.Content.LoadIntoBufferAsync(2000000);
                                var f = new Dictionary<string, object>();
                                f["mime"] = ct == null ? "image/jpeg" : ct.MediaType; f["base64"] = Convert.ToBase64String(await x.Content.ReadAsByteArrayAsync());
                                o["data"] = f;
                            }
                        }
                    }
            }
            catch { /* sem foto */ }
            return Json().Serialize(o);
        }

        public void Dispose() { stop.Cancel(); http.Dispose(); }
    }
}
