// Este computador na loja (código rfd_, criptografado em config.json): pergunta ao servidor quais chips rodar aqui,
// recebe os que a dona colocou nele e se desliga da loja. Cada chip fala com o servidor pela ponte dele (Bridge.cs),
// com o mesmo código e o chip no cabeçalho x-rf-chip.
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Recuperafone
{
    internal sealed class Device : IDisposable
    {
        readonly string apiBase;
        readonly HttpClient http;
        public readonly string Token;

        public Device(string apiBase, string token)
        {
            this.apiBase = apiBase.TrimEnd('/'); Token = token;
            http = NewClient();
        }
        static HttpClient NewClient()
        {
            var h = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = Timeout.InfiniteTimeSpan };
            h.DefaultRequestHeaders.UserAgent.ParseAdd("RecuperafoneDesktop/" + App.Version);
            return h;
        }

        static async Task<Reply> Call(HttpClient http, string url, HttpMethod method, string token, string chip, string json, int timeoutMs)
        {
            var r = new Reply();
            try
            {
                using (var cts = new CancellationTokenSource(timeoutMs))
                using (var q = new HttpRequestMessage(method, url))
                {
                    q.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                    if (chip != null) q.Headers.TryAddWithoutValidation("x-rf-chip", chip);
                    if (json != null) q.Content = new StringContent(json, new UTF8Encoding(false), "application/json");
                    using (var s = await http.SendAsync(q, HttpCompletionOption.ResponseContentRead, cts.Token))
                    {
                        r.Status = (int)s.StatusCode;
                        try { r.Body = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024, RecursionLimit = 64 }.DeserializeObject(await s.Content.ReadAsStringAsync()) as Dictionary<string, object>; } catch { /* não é JSON */ }
                        if (!r.Ok)
                        {
                            var e = r["error"] as Dictionary<string, object>; object m = null;
                            if (e != null) e.TryGetValue("message", out m);
                            r.Error = m as string ?? "O servidor respondeu " + r.Status;
                        }
                    }
                }
            }
            catch { r.Status = 0; r.Error = "Sem conexão com o servidor do Recuperafone"; }
            return r;
        }
        Task<Reply> Call(HttpMethod method, string path, string chip, string json, int timeoutMs) { return Call(http, apiBase + "/api/v1" + path, method, Token, chip, json, timeoutMs); }

        /// <summary>O que rodar aqui: chips deste computador, os que estão vindo e os que a dona mandou para outro lugar.</summary>
        public Task<Reply> State() { return Call(HttpMethod.Get, "/bridge/device?version=" + Uri.EscapeDataString(App.Version + " Windows"), null, null, 20000); }
        /// <summary>Recebe o chip colocado aqui: a conexão vem junto (null = ler o QR aqui).</summary>
        public Task<Reply> Take(string chip) { return Call(HttpMethod.Post, "/bridge/take", chip, "{}", 90000); }
        public Task<Reply> Leave() { return Call(HttpMethod.Post, "/bridge/device/leave", null, "{}", 30000); }

        /// <summary>O programa da versão de um chip só (código rfc_) vira computador da loja, com o mesmo chip.</summary>
        public static async Task<Reply> Upgrade(string apiBase, string oldToken, string name)
        {
            var b = new Dictionary<string, object>(); b["name"] = name; b["version"] = App.Version + " Windows";
            using (var h = NewClient()) return await Call(h, apiBase.TrimEnd('/') + "/api/v1/bridge/upgrade", HttpMethod.Post, oldToken, null, new JavaScriptSerializer().Serialize(b), 30000);
        }

        public void Dispose() { http.Dispose(); }
    }

    /// <summary>Um chip rodando neste computador: o motor do WhatsApp dele (cofre próprio) e a ponte com o servidor.</summary>
    internal sealed class Chip : IDisposable
    {
        /// <summary>null = código antigo, de um chip só.</summary>
        public string Id;
        public string Label, Number;
        public bool Primary;
        public readonly Engine Engine;
        public readonly Bridge Bridge;
        /// <summary>Conexão entrando ou saindo deste computador: o motor não conecta.</summary>
        public bool Moving;
        /// <summary>Falta receber (de novo) a conexão do servidor antes de conectar.</summary>
        public bool NeedTake;
        /// <summary>A dona mudou o chip de lugar: 'server' ou 'device'.</summary>
        public string Release;
        public DateTime RetryAt = DateTime.MinValue;
        public DateTime LastState = DateTime.UtcNow;

        public Chip(string id, string label, string apiBase, string token, string vault, Func<byte[]> key)
        {
            Id = id; Label = label;
            Engine = new Engine(key, vault);
            Bridge = new Bridge(apiBase, token, id);
            Engine.Gone += Bridge.EngineGone;
            Engine.Message += (t, json) => { if (t == "state") LastState = DateTime.UtcNow; Bridge.OnEngine(t, json); };
            Bridge.PostToEngine = Engine.Post;
        }
        public void Start() { Engine.Start(); var loop = Bridge.Run(); }

        /// <summary>O motor só conecta quando o servidor confirma que este chip roda aqui.</summary>
        public void Sync()
        {
            if (Moving || !Engine.Ready || Engine.Phase == null) return;
            bool on = Bridge.Paired && Bridge.Active == true && !NeedTake;
            if (on && Engine.Phase == "idle") Engine.Send("connect");
            else if (!on && Engine.Phase != "idle" && Engine.Phase != "error") Engine.Send("disconnect");
        }
        public bool Attending { get { return Bridge.Attending && !Moving; } }
        public bool Broken { get { return Engine.Fatal != null || Engine.Phase == "error"; } }

        public async Task Stop() { Bridge.Dispose(); await Engine.Stop(); }
        public void Dispose() { Bridge.Dispose(); Engine.Dispose(); }
    }
}
