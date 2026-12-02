// Recuperafone Conector — service worker. Fala com o servidor do Recuperafone (ordens, resultados, mensagens) usando o
// código de conexão da loja. Só uma aba do WhatsApp Web atende por vez (a que está logada).
const VERSION = chrome.runtime.getManifest().version;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let status = { online: false, lastOkAt: 0, lastError: null, waState: null, number: null, active: null, store: null, message: null };
let activeTab = null;

async function cfg() { const c = await chrome.storage.local.get(['apiBase', 'token']); return { apiBase: c.apiBase || '', token: c.token || '' }; }

function badge() {
  const on = status.online && status.waState === 'connected' && status.active !== false;
  chrome.action.setBadgeText({ text: on ? 'ON' : status.online ? '…' : 'OFF' });
  chrome.action.setBadgeBackgroundColor({ color: on ? '#16a34a' : status.online ? '#d97706' : '#6b7280' });
}

async function api(path, opts = {}) {
  const { apiBase, token } = await cfg();
  if (!apiBase || !token) { status.online = false; status.lastError = 'Extensão ainda não conectada a uma loja'; badge(); return { ok: false, status: 0, error: status.lastError }; }
  try {
    const res = await fetch(apiBase.replace(/\/+$/, '') + '/api/v1' + path, { ...opts, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      status.lastError = (body && body.error && body.error.message) || `Servidor respondeu ${res.status}`;
      if (res.status === 401) status.online = false;
      badge();
      return { ok: false, status: res.status, error: status.lastError };
    }
    status.online = true; status.lastOkAt = Date.now(); status.lastError = null; badge();
    return { ok: true, status: res.status, body };
  } catch {
    status.online = false; status.lastError = 'Sem conexão com o servidor do Recuperafone'; badge();
    return { ok: false, status: 0, error: status.lastError };
  }
}

async function tabAlive(id) { try { await chrome.tabs.get(id); return true; } catch { return false; } }

/** Baixa uma imagem do WhatsApp (foto de perfil) como base64. Só domínios do WhatsApp. */
async function fetchB64(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !/(^|\.)whatsapp\.net$/.test(u.hostname)) return { ok: false };
    const res = await fetch(url);
    if (!res.ok) return { ok: false };
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length > 2_000_000) return { ok: false };
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return { ok: true, mime: (res.headers.get('content-type') || 'image/jpeg').split(';')[0], base64: btoa(bin) };
  } catch { return { ok: false }; }
}

async function openWhatsApp() {
  const tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  if (tabs[0]) { await chrome.tabs.update(tabs[0].id, { active: true }); await chrome.windows.update(tabs[0].windowId, { focused: true }); }
  else await chrome.tabs.create({ url: 'https://web.whatsapp.com/', pinned: true });
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    switch (msg && msg.type) {
      case 'hello': {
        const s = msg.state || {};
        status.waState = s.waState || null; status.number = s.number || null;
        if (s.waState === 'connected' && sender.tab) activeTab = sender.tab.id;
        const r = await api('/bridge/hello', { method: 'POST', body: JSON.stringify({ waState: s.waState, number: s.number, version: VERSION }) });
        if (r.ok) { status.active = r.body.active; status.store = r.body.store; status.message = r.body.message; }
        badge();
        return reply(r);
      }
      case 'poll': {
        // outra aba do WhatsApp Web (não logada) fica em espera
        if (activeTab != null && sender.tab && sender.tab.id !== activeTab && await tabAlive(activeTab)) { await sleep(10_000); return reply({ ok: true, commands: [] }); }
        const r = await api('/bridge/commands?wait=25');
        if (r.ok) status.active = r.body.active;
        return reply(r.ok ? { ok: true, commands: r.body.commands || [] } : r);
      }
      case 'results': return reply(await api('/bridge/results', { method: 'POST', body: JSON.stringify({ results: msg.results || [] }) }));
      case 'events': return reply(await api('/bridge/events', { method: 'POST', body: JSON.stringify({ events: msg.events || [] }) }));
      case 'fetchB64': return reply(await fetchB64(String(msg.url || '')));
      case 'config:get': { const c = await cfg(); return reply({ apiBase: c.apiBase, paired: !!c.token, status, version: VERSION }); }
      case 'config:set': {
        if (!/^rfc_[\w-]{20,}$/.test(String(msg.token || '')) || !/^https?:\/\/[^/]+/.test(String(msg.apiBase || ''))) return reply({ ok: false, error: 'Código ou endereço inválido' });
        await chrome.storage.local.set({ apiBase: String(msg.apiBase).replace(/\/+$/, ''), token: String(msg.token) });
        status = { ...status, lastError: null, active: null };
        badge();
        return reply({ ok: true });
      }
      case 'config:clear': { await chrome.storage.local.remove(['token']); status.online = false; badge(); return reply({ ok: true }); }
      case 'open-wa': { await openWhatsApp(); return reply({ ok: true }); }
      default: return reply({ ok: false, error: 'mensagem desconhecida' });
    }
  })();
  return true; // resposta assíncrona
});

chrome.runtime.onInstalled.addListener(() => badge());
chrome.runtime.onStartup.addListener(() => badge());
