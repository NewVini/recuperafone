// Entrar com a conta da loja para ligar este computador. A senha não é guardada: serve só para este pedido. O que fica é
// o código do computador (criptografado), que só dá acesso às ordens dos chips que a dona colocar nele.
using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Recuperafone
{
    internal sealed class Reply
    {
        public int Status; public Dictionary<string, object> Body; public string Error;
        public bool Ok { get { return Status >= 200 && Status < 300 && Body != null; } }
        public object this[string k] { get { object v; return Body != null && Body.TryGetValue(k, out v) ? v : null; } }
        public string Text(string k) { return this[k] as string; }
    }

    internal sealed class Account : IDisposable
    {
        readonly string apiBase;
        readonly HttpClient http;
        string access, mfaToken, password, refresh;

        // a loja encontrada, para a pessoa conferir antes de mudar qualquer coisa
        public string Store, StoreId, Number, Mode, WaStatus;
        /// <summary>Chips da loja (GET /whatsapp/chips); null = servidor antigo, de um chip só.</summary>
        public List<Dictionary<string, object>> Chips;
        public bool LoggedIn { get { return access != null; } }

        public Account(string apiBase)
        {
            this.apiBase = apiBase.TrimEnd('/');
            http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = Timeout.InfiniteTimeSpan };
            http.DefaultRequestHeaders.UserAgent.ParseAdd("RecuperafoneDesktop/" + App.Version);
        }
        public void Clear() { access = mfaToken = password = refresh = Store = StoreId = Number = Mode = WaStatus = null; Chips = null; }

        async Task<Reply> Call(HttpMethod method, string path, object body, int timeoutMs)
        {
            var r = new Reply();
            try
            {
                using (var cts = new CancellationTokenSource(timeoutMs))
                using (var q = new HttpRequestMessage(method, apiBase + "/api/v1" + path))
                {
                    var js = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024, RecursionLimit = 64 };
                    if (refresh != null && path == "/auth/logout") q.Headers.TryAddWithoutValidation("Cookie", "rf_refresh=" + refresh);
                    if (access != null) q.Headers.Authorization = new AuthenticationHeaderValue("Bearer", access);
                    if (body != null) q.Content = new StringContent(js.Serialize(body), new UTF8Encoding(false), "application/json");
                    using (var s = await http.SendAsync(q, HttpCompletionOption.ResponseContentRead, cts.Token))
                    {
                        r.Status = (int)s.StatusCode;
                        IEnumerable<string> cookies;
                        if (s.Headers.TryGetValues("Set-Cookie", out cookies))
                            foreach (var c in cookies) if (c.StartsWith("rf_refresh=")) { var v = c.Substring(11).Split(';')[0]; if (v.Length > 0) refresh = v; }
                        try { r.Body = js.DeserializeObject(await s.Content.ReadAsStringAsync()) as Dictionary<string, object>; } catch { /* não é JSON */ }
                        if (!r.Ok)
                        {
                            var e = r["error"] as Dictionary<string, object>; object m = null;
                            if (e != null) e.TryGetValue("message", out m);
                            r.Error = m as string ?? "O servidor respondeu " + r.Status;
                        }
                    }
                }
            }
            catch { r.Status = 0; r.Error = "Sem conexão com o servidor do Recuperafone."; }
            return r;
        }
        static Dictionary<string, object> Obj(params object[] kv) { var d = new Dictionary<string, object>(); for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1]; return d; }

        /// <summary>null = entrou; "mfa" = falta o código; outro texto = motivo para mostrar.</summary>
        public async Task<string> Login(string email, string pass)
        {
            Clear();
            var r = await Call(HttpMethod.Post, "/auth/login", Obj("email", email, "password", pass), 30000);
            if (!r.Ok && NeedsCaptcha(r))
            {
                var proof = await Captcha();
                if (proof != null) r = await Call(HttpMethod.Post, "/auth/login", Obj("email", email, "password", pass, "captcha", proof), 30000);
            }
            if (!r.Ok) return r.Error;
            password = pass;
            if (Equals(r["mfaRequired"], true)) { mfaToken = r.Text("mfaToken"); return "mfa"; }
            access = r.Text("accessToken");
            return await Load();
        }
        static bool NeedsCaptcha(Reply r)
        {
            var e = r["error"] as Dictionary<string, object>; object d = null, c = null;
            if (e != null) e.TryGetValue("details", out d);
            var dd = d as Dictionary<string, object>;
            return dd != null && dd.TryGetValue("captcha", out c) && Equals(c, true);
        }
        /// <summary>A mesma conta que o painel faz no login depois de senhas erradas (prova de trabalho, sem terceiros).</summary>
        async Task<string> Captcha()
        {
            var r = await Call(HttpMethod.Get, "/auth/captcha?for=login", null, 20000);
            var c = r["challenge"] as Dictionary<string, object>;
            if (!r.Ok || c == null) return null;
            object salt, goal, max, sig, alg;
            if (!c.TryGetValue("salt", out salt) || !c.TryGetValue("challenge", out goal) || !c.TryGetValue("maxnumber", out max) || !c.TryGetValue("signature", out sig) || !c.TryGetValue("algorithm", out alg) || alg as string != "SHA-256") return null;
            int top = Math.Min(Convert.ToInt32(max), 1000000);
            int n = await Task.Run(() =>
            {
                using (var h = SHA256.Create())
                    for (int i = 0; i <= top; i++)
                        if (BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes((string)salt + i))).Replace("-", "").ToLowerInvariant() == (string)goal) return i;
                return -1;
            });
            if (n < 0) return null;
            return Convert.ToBase64String(Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(Obj("algorithm", alg, "challenge", goal, "number", n, "salt", salt, "signature", sig))));
        }
        public async Task<string> Mfa(string code)
        {
            if (mfaToken == null) return "Entre de novo com e-mail e senha.";
            var r = await Call(HttpMethod.Post, "/auth/mfa", Obj("mfaToken", mfaToken, "code", code), 30000);
            if (!r.Ok) return r.Error;
            access = r.Text("accessToken"); mfaToken = null;
            return await Load();
        }
        async Task<string> Load()
        {
            var me = await Call(HttpMethod.Get, "/me", null, 20000);
            var st = await Call(HttpMethod.Get, "/whatsapp/status", null, 20000);
            if (!me.Ok || !st.Ok) { var why = st.Status == 403 ? "Só o dono da loja pode ligar o WhatsApp neste computador." : (me.Ok ? st.Error : me.Error); Clear(); return why; }
            var user = me["user"] as Dictionary<string, object> ?? me.Body; object role = null; user.TryGetValue("role", out role);
            if (role as string != "owner") { Clear(); return "Entre com a conta do dono da loja."; }
            var tenant = me["tenant"] as Dictionary<string, object>; object name = null, id = null;
            if (tenant != null) { tenant.TryGetValue("name", out name); tenant.TryGetValue("id", out id); }
            Store = name as string; StoreId = id as string; Number = st.Text("number"); Mode = st.Text("mode") ?? "server"; WaStatus = st.Text("status");
            var ch = await Call(HttpMethod.Get, "/whatsapp/chips", null, 20000);
            var list = ch.Ok ? ch["chips"] as System.Collections.IEnumerable : null;
            if (list != null) { Chips = new List<Dictionary<string, object>>(); foreach (var o in list) { var c = o as Dictionary<string, object>; if (c != null) Chips.Add(c); } }
            return null;
        }

        /// <summary>Liga este computador à loja (a senha de novo, no servidor) já com os chips escolhidos.</summary>
        public Task<Reply> Register(string name, List<string> chips)
        {
            return Call(HttpMethod.Post, "/devices", Obj("password", password, "name", name, "version", App.Version + " Windows", "platform", "windows", "chips", chips), 60000);
        }
        /// <summary>Chip novo, que já nasce neste computador (o QR aparece aqui).</summary>
        public Task<Reply> NewChip(string deviceId) { return Call(HttpMethod.Post, "/whatsapp/chips", Obj("runner", deviceId), 30000); }

        /// <summary>Encerra a sessão aberta só para este pedido.</summary>
        public async Task End()
        {
            if (refresh != null) await Call(HttpMethod.Post, "/auth/logout", new Dictionary<string, object>(), 10000);
            Clear();
        }

        public void Dispose() { Clear(); http.Dispose(); }
    }
}
