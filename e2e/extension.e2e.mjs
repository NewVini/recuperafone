// Extensão "Recuperafone Conector" (WhatsApp no navegador da loja): Chromium com a extensão instalada, painel real e um
// WhatsApp Web simulado (o window.WPP da wa-js imitado). Pula se não houver um Chromium do Playwright (o Chrome comum
// não carrega extensão por linha de comando). Chromium específico: CHROMIUM_PATH=/caminho/chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// versão da extensão que o build gerou
const EXT_VERSION = /const VERSION = '([^']+)'/.exec(readFileSync(new URL('../extension/wa-page.js', import.meta.url), 'utf8'))[1];
import { mkdtempSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { startServer, chromium } from './helpers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000, what = 'condição') => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`tempo esgotado: ${what}`); await sleep(200); } };

function findChromium() {
  if (process.env.CHROMIUM_PATH && existsSync(process.env.CHROMIUM_PATH)) return process.env.CHROMIUM_PATH;
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? (process.platform === 'win32' ? join(homedir(), 'AppData/Local/ms-playwright') : process.platform === 'darwin' ? join(homedir(), 'Library/Caches/ms-playwright') : join(homedir(), '.cache/ms-playwright'));
  if (!existsSync(base)) return null;
  const dirs = readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  for (const d of dirs) for (const exe of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) { const p = join(base, d, exe); if (existsSync(p)) return p; }
  return null;
}
const CHROMIUM = findChromium();

const FAKE_WA = `<!doctype html><html><head><title>WhatsApp</title></head><body><h1>WhatsApp Web (simulado)</h1><script>
(() => {
  const handlers = {}; const log = []; let n = 0;
  const wid = (s) => ({ _serialized: s, user: s.split('@')[0], server: s.split('@')[1] });
  const WPP = {
    isReady: true,
    on: (ev, cb) => { (handlers[ev] = handlers[ev] || []).push(cb); },
    conn: { isAuthenticated: () => true, isMainReady: () => true, getMyUserId: () => wid('5514999990000@c.us') },
    chat: {
      sendTextMessage: async (chat, text) => { log.push({ t: 'text', chat: String(chat), text }); return { id: 'true_' + chat + '_MOCK' + (++n), ack: 1 }; },
      sendFileMessage: async (chat, content, o) => { log.push({ t: o.type, chat: String(chat), caption: o.caption, size: content.length }); return { id: 'true_' + chat + '_MOCK' + (++n) }; },
      markIsComposing: async (chat, ms) => { log.push({ t: 'composing', chat: String(chat), ms }); },
      markIsRecording: async (chat, ms) => { log.push({ t: 'recording', chat: String(chat), ms }); },
      markIsRead: async (chat) => { log.push({ t: 'read', chat: String(chat) }); return { unreadCount: 0 }; },
      list: async () => [], getMessages: async () => [], downloadMedia: async () => new Blob(['x'], { type: 'image/jpeg' }),
    },
    contact: { queryExists: async (id) => ({ wid: wid(String(id)) }), getPnLidEntry: async () => ({}), getProfilePictureUrl: async () => null },
  };
  Object.defineProperty(window, 'WPP', { get: () => WPP, set: () => {}, configurable: false });
  window.__waLog = log;
  window.__emit = (from, text, id) => { const m = { id: { id, fromMe: false, remote: wid(from + '@c.us'), _serialized: 'false_' + from + '@c.us_' + id }, type: 'chat', body: text, t: Math.floor(Date.now() / 1000), from: wid(from + '@c.us'), to: wid('5514999990000@c.us'), notifyName: 'Cliente Teste', isNewMsg: true }; (handlers['chat.new_message'] || []).forEach((cb) => cb(m)); };
})();
</script></body></html>`;

test('extensão: painel escolhe "no navegador", conecta a extensão e a IA atende pelo WhatsApp Web da loja', { skip: CHROMIUM ? false : 'sem Chromium do Playwright' }, async () => {
  execSync('node extension/build.mjs', { cwd: root, stdio: 'ignore' });
  const srv = await startServer();
  const userDir = mkdtempSync(join(tmpdir(), 'rf-ext-'));
  const extPath = join(root, 'extension/dist');
  const ctx = await chromium.launchPersistentContext(userDir, { executablePath: CHROMIUM, headless: true, args: ['--headless=new', `--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`] });
  try {
    await ctx.route('https://web.whatsapp.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: FAKE_WA }));
    const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    const extensionId = sw.url().split('/')[2];
    const api = async (method, path, body, token) => { const r = await fetch(srv.base + '/api/v1' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
    const tok = (await api('POST', '/auth/login', { email: 'larissa@lojaaurora.com.br', password: 'Recupera@2026' })).body.accessToken;

    // painel: Configuração → WhatsApp → No navegador → Conectar extensão
    const app = await ctx.newPage();
    app.on('dialog', (dlg) => dlg.accept());
    await app.goto(srv.base + '/#/login');
    await app.getByLabel('E-mail').fill('larissa@lojaaurora.com.br');
    await app.locator('input[type=password]').fill('Recupera@2026');
    await app.getByRole('button', { name: 'Entrar', exact: true }).click();
    await app.waitForURL(/#\/painel/);
    await app.goto(srv.base + '/#/config');
    // com vários chips, a extensão é uma das "outras formas" de conectar o chip principal (fechada por padrão)
    await app.getByText('Outras formas de conectar o chip principal').click();
    await app.getByRole('radio', { name: /No navegador da loja/ }).click();
    await until(async () => (await app.getByRole('radio', { name: /No navegador da loja/ }).getAttribute('aria-checked')) === 'true', 8000, 'modo navegador');
    assert.equal((await api('GET', '/whatsapp/status', null, tok)).body.mode, 'browser');
    await until(async () => (await app.locator('.wam-steps li').first().getAttribute('class'))?.includes('done'), 8000, 'extensão detectada no painel');
    await app.getByRole('button', { name: 'Conectar extensão' }).click();
    await until(async () => (await app.locator('.wam-steps li').nth(1).getAttribute('class'))?.includes('done'), 10000, 'extensão conectada à loja');
    // a extensão abre o WhatsApp Web; aqui usamos o simulado
    for (const p of ctx.pages()) if (p.url().startsWith('https://web.whatsapp.com')) await p.close();
    const wa = await ctx.newPage();
    await wa.goto('https://web.whatsapp.com/');
    const st = await until(async () => { const s = (await api('GET', '/whatsapp/status', null, tok)).body; return s.status === 'connected' ? s : null; }, 20000, 'loja conectada pelo navegador');
    assert.deepEqual({ online: st.connector.online, waState: st.connector.waState, version: st.connector.version }, { online: true, waState: 'connected', version: EXT_VERSION });
    assert.equal(st.number, '+55 14 99999-0000');

    // cliente escreve no WhatsApp Web → IA responde pela extensão (digita e envia pelo WhatsApp Web)
    await wa.evaluate(() => window.__emit('5511955550000', 'Oi, quero comprar um iPhone 13', 'INCOMING1'));
    const log = await until(async () => { const l = await wa.evaluate(() => window.__waLog); return l.find((x) => x.t === 'text') ? l : null; }, 20000, 'resposta pelo WhatsApp Web');
    const reply = log.find((x) => x.t === 'text');
    assert.equal(reply.chat, '5511955550000@c.us');
    const conv = (await api('GET', '/conversations', null, tok)).body.items.find((c) => (c.lastMessage ?? '').includes(reply.text.slice(0, 20)) || (c.lastMessage ?? '').includes('iPhone 13'));
    assert.ok(conv, 'conversa no painel');
    const det = (await api('GET', '/conversations/' + conv.id, null, tok)).body;
    assert.ok(det.messages.some((m) => m.direction === 'in' && m.text.includes('iPhone 13')));
    assert.ok(det.messages.some((m) => m.direction === 'out_ai' && m.text === reply.text));
    await until(async () => (await app.locator('.wam-steps li').nth(2).innerText()).includes('Atendendo pelo navegador'), 15000, 'painel mostra atendendo');

    // popup da extensão
    const pop = await ctx.newPage();
    await pop.goto(`chrome-extension://${extensionId}/popup.html`);
    await until(async () => (await pop.locator('#title').innerText()) === 'Atendendo pelo navegador', 8000, 'popup');
  } finally { await ctx.close(); await srv.stop(); rmSync(userDir, { recursive: true, force: true }); }
});
