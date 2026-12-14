// Credenciais do WhatsApp no cofre, no mesmo formato que a Evolution usa em produção (creds + uma entrada por chave,
// "<tipo>-<id>", em BufferJSON): a sessão vem de lá e pode voltar para lá sem ler o QR de novo.
import { BufferJSON, initAuthCreds, proto } from 'baileys';

const NS = 'session', CREDS = 'creds', K = 'k:';
const enc = (v) => JSON.stringify(v, BufferJSON.replacer);
const dec = (s) => JSON.parse(s, BufferJSON.reviver);
const KEY_NAME = /^(pre-key|session|sender-key|sender-key-memory|app-state-sync-key|app-state-sync-version|lid-mapping|device-list|tctoken|identity-key)-.{1,200}$/;

export const hasSession = (vault) => { const c = vault.get(NS, CREDS); return !!c && !!dec(c).me?.id; };
export const sessionNumber = (vault) => { const c = vault.get(NS, CREDS); const id = c && dec(c).me?.id; return id ? id.split('@')[0].split(':')[0] : null; };

export function openAuth(vault) {
  const raw = vault.get(NS, CREDS);
  const creds = raw ? dec(raw) : initAuthCreds();
  const saveCreds = () => vault.set(NS, CREDS, enc(creds));
  if (!raw) saveCreds();
  return {
    creds, saveCreds,
    keys: {
      get: async (type, ids) => {
        const out = {};
        for (const id of ids) {
          const s = vault.get(NS, `${K}${type}-${id}`);
          if (s === undefined) continue;
          let v = dec(s);
          if (type === 'app-state-sync-key' && v) v = proto.Message.AppStateSyncKeyData.create(v);
          out[id] = v;
        }
        return out;
      },
      set: async (data) => vault.tx(() => {
        for (const type of Object.keys(data)) for (const [id, v] of Object.entries(data[type] ?? {})) {
          if (v === null || v === undefined) vault.del(NS, `${K}${type}-${id}`); else vault.set(NS, `${K}${type}-${id}`, enc(v));
        }
      }),
    },
  };
}

/** Sessão vinda do servidor: { creds: <BufferJSON>, keys: { "<tipo>-<id>": <BufferJSON> } }. Troca tudo numa transação. */
export function importSession(vault, s) {
  if (!s || typeof s !== 'object' || typeof s.creds !== 'string' || !s.keys || typeof s.keys !== 'object') throw new Error('sessão em formato inesperado');
  let creds = JSON.parse(s.creds);
  if (typeof creds !== 'string') creds = s.creds; // a Evolution grava o JSON dentro de outro JSON
  creds = dec(creds);
  const pair = (k) => k?.private instanceof Uint8Array && k?.public instanceof Uint8Array;
  if (!creds.me?.id || !creds.account || !Number.isInteger(creds.registrationId) || !pair(creds.noiseKey) || !pair(creds.signedIdentityKey) || !pair(creds.signedPreKey?.keyPair)) throw new Error('sessão incompleta');
  const entries = Object.entries(s.keys);
  for (const [name, v] of entries) {
    if (!KEY_NAME.test(name) || typeof v !== 'string') throw new Error('sessão com chave desconhecida');
    dec(v);
  }
  vault.tx(() => {
    vault.clear(NS); vault.clearSent();
    vault.set(NS, CREDS, enc(creds));
    for (const [name, v] of entries) vault.set(NS, K + name, v);
  });
  return { number: sessionNumber(vault), keys: entries.length };
}

/** A sessão deste computador, para devolver ao servidor. */
export function exportSession(vault) {
  if (!hasSession(vault)) return null;
  const keys = {};
  for (const [n, v] of vault.all(NS)) if (n.startsWith(K)) keys[n.slice(K.length)] = v;
  return { creds: vault.get(NS, CREDS), keys };
}

export const clearSession = (vault) => vault.tx(() => { vault.clear(NS); vault.clearSent(); });
