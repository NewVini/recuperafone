// O que fica guardado neste computador: o código do computador (ou, na versão antiga, o da loja) e a chave do cofre
// (criptografados com a conta do Windows), os chips que ele roda, as preferências e o registro de funcionamento. A
// conexão de cada chip fica no cofre dele (whatsapp-<chip>.db; o chip que veio da versão 2.0 segue em whatsapp.db). Nenhuma mensagem de
// cliente é gravada; só as que este computador enviou, cifradas, por 7 dias (o celular do cliente pode pedir reenvio).
using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Recuperafone
{
    internal sealed class Settings
    {
        static readonly byte[] Entropy = Encoding.UTF8.GetBytes("recuperafone.desktop.v1");
        static string FilePath { get { return Path.Combine(App.DataDir, "config.json"); } }

        /// <summary>Código antigo, de um chip só (rfc_). Vira código do computador assim que o servidor aceita.</summary>
        public string Token;
        /// <summary>Código deste computador na loja (rfd_): roda os chips que a dona colocar nele.</summary>
        public string DeviceToken, DeviceId, DeviceName, StoreName;
        /// <summary>O chip que já estava neste computador na versão de um chip só (o cofre dele é whatsapp.db).</summary>
        public string LegacyChip;
        /// <summary>Chips que rodam aqui (id, nome), para subir antes de falar com o servidor.</summary>
        public List<KeyValuePair<string, string>> Chips = new List<KeyValuePair<string, string>>();
        /// <summary>De qual loja é a conexão guardada (para não usar o WhatsApp de uma loja em outra).</summary>
        public string StoreId;
        byte[] vaultKey;
        public bool KeepAwake = true;
        public bool TrayHintShown;

        public static bool ValidToken(string t) { return t != null && t.Length <= 200 && Regex.IsMatch(t, "^rfc_[\\w-]{20,}\\z", RegexOptions.ECMAScript); }
        public static bool ValidDeviceToken(string t) { return t != null && t.Length <= 200 && Regex.IsMatch(t, "^rfd_[\\w-]{20,}\\z", RegexOptions.ECMAScript); }
        static string Clean(object v, int max)
        {
            var t = v as string;
            if (t == null) return null;
            t = Regex.Replace(t, "[\\u0000-\\u001f]", "").Trim();
            return t.Length == 0 ? null : t.Length > max ? t.Substring(0, max) : t;
        }

        public static Settings Load()
        {
            var s = new Settings();
            try
            {
                if (!File.Exists(FilePath)) return s;
                var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(FilePath, Encoding.UTF8));
                object v;
                if (d.TryGetValue("manterAcordado", out v) && v is bool) s.KeepAwake = (bool)v;
                if (d.TryGetValue("avisoBandeja", out v) && v is bool) s.TrayHintShown = (bool)v;
                if (d.TryGetValue("loja", out v)) s.StoreId = v as string;
                if (d.TryGetValue("codigo", out v) && v is string) { var raw = Open((string)v); var t = raw == null ? null : Encoding.UTF8.GetString(raw); if (ValidToken(t)) s.Token = t; }
                if (d.TryGetValue("cofre", out v) && v is string) { var raw = Open((string)v); if (raw != null && raw.Length == 32) s.vaultKey = raw; }
                if (d.TryGetValue("computador", out v) && v is string) { var raw = Open((string)v); var t = raw == null ? null : Encoding.UTF8.GetString(raw); if (ValidDeviceToken(t)) s.DeviceToken = t; }
                if (d.TryGetValue("computadorId", out v)) s.DeviceId = Clean(v, 60);
                if (d.TryGetValue("computadorNome", out v)) s.DeviceName = Clean(v, 60);
                if (d.TryGetValue("lojaNome", out v)) s.StoreName = Clean(v, 120);
                if (d.TryGetValue("chipAntigo", out v)) s.LegacyChip = Clean(v, 60);
                object[] list = d.TryGetValue("chips", out v) ? v as object[] : null;
                if (list == null && v is System.Collections.ArrayList) list = ((System.Collections.ArrayList)v).ToArray();
                if (list != null)
                    foreach (var o in list)
                    {
                        var c = o as Dictionary<string, object>; object id, label;
                        if (c != null && c.TryGetValue("id", out id) && Clean(id, 60) != null) s.Chips.Add(new KeyValuePair<string, string>(Clean(id, 60), c.TryGetValue("nome", out label) ? Clean(label, 40) : null));
                    }
            }
            catch (Exception e) { Log.Write("configuração ilegível: " + e.GetType().Name); }
            return s;
        }

        static byte[] Open(string b64)
        {
            try { return ProtectedData.Unprotect(Convert.FromBase64String(b64), Entropy, DataProtectionScope.CurrentUser); }
            catch (Exception e) { Log.Write("dado protegido ilegível: " + e.GetType().Name); return null; }
        }
        static string Seal(byte[] b) { return Convert.ToBase64String(ProtectedData.Protect(b, Entropy, DataProtectionScope.CurrentUser)); }

        /// <summary>Chave do cofre da conexão do WhatsApp (criada na primeira vez).</summary>
        public byte[] VaultKey()
        {
            if (vaultKey == null)
            {
                var k = new byte[32];
                using (var r = RandomNumberGenerator.Create()) r.GetBytes(k);
                vaultKey = k;
                Save(); // só usa a chave depois de guardada
            }
            return vaultKey;
        }

        public void Save()
        {
            var d = new Dictionary<string, object>();
            d["manterAcordado"] = KeepAwake;
            d["avisoBandeja"] = TrayHintShown;
            if (StoreId != null) d["loja"] = StoreId;
            if (Token != null) d["codigo"] = Seal(Encoding.UTF8.GetBytes(Token));
            if (vaultKey != null) d["cofre"] = Seal(vaultKey);
            if (DeviceToken != null) d["computador"] = Seal(Encoding.UTF8.GetBytes(DeviceToken));
            if (DeviceId != null) d["computadorId"] = DeviceId;
            if (DeviceName != null) d["computadorNome"] = DeviceName;
            if (StoreName != null) d["lojaNome"] = StoreName;
            if (LegacyChip != null) d["chipAntigo"] = LegacyChip;
            var chips = new List<object>();
            foreach (var c in Chips) { var o = new Dictionary<string, object>(); o["id"] = c.Key; if (c.Value != null) o["nome"] = c.Value; chips.Add(o); }
            if (chips.Count > 0) d["chips"] = chips;
            Directory.CreateDirectory(App.DataDir);
            var tmp = FilePath + ".novo";
            File.WriteAllText(tmp, new JavaScriptSerializer().Serialize(d), new UTF8Encoding(false));
            if (File.Exists(FilePath)) File.Replace(tmp, FilePath, null); else File.Move(tmp, FilePath);
        }
    }

    internal static class Log
    {
        static readonly object Gate = new object();
        static string FilePath { get { return Path.Combine(App.DataDir, "recuperafone.log"); } }
        public static void Write(string line)
        {
            lock (Gate)
            {
                try
                {
                    Directory.CreateDirectory(App.DataDir);
                    var f = new FileInfo(FilePath);
                    if (f.Exists && f.Length > 512 * 1024) { var old = FilePath + ".1"; File.Delete(old); File.Move(FilePath, old); }
                    File.AppendAllText(FilePath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + line + Environment.NewLine, new UTF8Encoding(false));
                }
                catch { /* sem espaço ou sem permissão: o programa segue funcionando */ }
            }
        }
    }
}
