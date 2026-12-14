// Recuperafone para Windows (desktop/): o programa de verdade, com o painel local, o motor de verdade com uma conexão de
// WhatsApp simulada (desktop/engine/tests/motor-falso.mjs) e um cofre de mentira. Nenhum chip, nada sai para o WhatsApp.
// Só roda no Windows, depois de `node desktop/build.mjs`. Prints em RF_SHOTS=<pasta>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startServer, chromium } from './helpers.mjs';
// versão do programa que o build gerou (sem rodar o build ao importar)
const APP_VERSION = /export const VERSION = '([^']+)'/.exec(readFileSync(new URL('../desktop/build.mjs', import.meta.url), 'utf8'))[1];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXE = process.env.RF_EXE ?? join(root, 'desktop/.cache/obj/app/Recuperafone.exe');
const DATA = join(process.env.LOCALAPPDATA ?? '', 'Recuperafone-teste');
const skip = process.platform !== 'win32' ? 'só no Windows' : !existsSync(EXE) ? 'rode node desktop/build.mjs' : false;
const OWNER = 'larissa@lojaaurora.com.br', PASS = 'Recupera@2026', CHIP = '5514982239213';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms, what) => { const end = Date.now() + ms; let last; for (;;) { try { const v = await fn(); if (v) return v; } catch (e) { last = e; } if (Date.now() > end) throw new Error(`tempo esgotado: ${what}${last ? ` (${last.message})` : ''}`); await sleep(200); } };
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));
const body = async (q) => { let b = ''; for await (const c of q) b += c; return b ? JSON.parse(b) : null; };
const json = (r, o, code = 200) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };

const ENGINE = join(root, 'desktop/.cache/motor-testes/motor-falso.mjs');
let evolutionSession;
async function buildEngine() {
  if (evolutionSession) return;
  const { bundle } = await import(pathToFileURL(join(root, 'desktop/engine/bundle.mjs')).href);
  await bundle(join(root, 'desktop/engine/tests/motor-falso.mjs'), ENGINE);
  ({ evolutionSession } = await import(pathToFileURL(ENGINE).href));
}

/**
 * Canal com os motores simulados (um por chip): o que cada um fez e o que o teste manda acontecer "no WhatsApp".
 * `seen`/`acts` = o último motor que falou (um chip só); `by[arquivo]`/`to[arquivo]` = o motor do cofre daquele chip.
 */
async function control() {
  const c = { seen: null, acts: [], by: {}, to: {} };
  const s = http.createServer(async (q, r) => {
    const got = await body(q).catch(() => null);
    if (got) { c.seen = got; if (got.file) c.by[got.file] = got; }
    const mine = got?.file ? (c.to[got.file] ??= []) : [];
    const end = Date.now() + 300;
    while (!mine.length && !c.acts.length && Date.now() < end) await sleep(20);
    json(r, { act: mine.length ? mine.shift() : c.acts.shift() });
  });
  c.url = `http://127.0.0.1:${await listen(s)}/`;
  c.stop = () => { s.closeAllConnections(); s.close(); };
  return c;
}
/** Cofre de mentira: guarda a sessão da loja "no servidor". */
async function fakeVault(session) {
  const v = { here: session, copy: null, calls: [], token: 't'.repeat(40), failRestore: null };
  const s = http.createServer(async (q, r) => {
    const b = await body(q);
    if (q.headers.authorization !== `Bearer ${v.token}`) return json(r, { error: 'não autorizado' }, 401);
    v.calls.push(`${q.url} ${b.instance}`);
    if (q.url === '/release') { const out = v.here ?? v.copy; v.copy = out; v.here = null; return json(r, { session: out }); }
    if (q.url === '/confirm') { v.copy = null; return json(r, { ok: true }); }
    if (q.url === '/where') return json(r, { here: !!v.here });
    if (v.failRestore) return json(r, { error: v.failRestore }, 409);
    v.here = b.session; return json(r, { ok: true, open: true });
  });
  v.url = `http://127.0.0.1:${await listen(s)}`;
  v.stop = () => { s.closeAllConnections(); s.close(); };
  return v;
}

const kill = async (p) => { if (p.exitCode === null) { spawnSync('taskkill', ['/pid', String(p.pid), '/T', '/F']); await p.exited; } };
const ps = (cmd) => spawnSync('powershell', ['-NoProfile', '-Command', cmd], { encoding: 'utf8', input: '' }).stdout.trim();
const WIN = `Add-Type -Namespace T -Name W -MemberDefinition '[DllImport("user32.dll")] public static extern bool EnumWindows(E f, IntPtr l); public delegate bool E(IntPtr h, IntPtr l); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);';`;
/** Aperta um botão de uma caixa de mensagem do próprio programa (1 = OK, 2 = Cancelar, 6 = Sim). */
const answer = (p, id) => until(() => ps(`${WIN} $script:n = 0; [void][T.W]::EnumWindows({ param($h, $l) $q = [uint32]0; [void][T.W]::GetWindowThreadProcessId($h, [ref]$q); if ($q -eq ${p.pid} -and [T.W]::IsWindowVisible($h)) { $s = New-Object System.Text.StringBuilder 64; [void][T.W]::GetClassName($h, $s, 64); if ($s.ToString() -eq '#32770') { [void][T.W]::PostMessage($h, 0x111, [IntPtr]${id}, [IntPtr]::Zero); $script:n++ } }; $true }, [IntPtr]::Zero); $script:n`) !== '0', 15000, 'caixa de mensagem');
const windowOf = (p) => Number(ps(`(Get-Process -Id ${p.pid}).MainWindowHandle`));
/** Processos do programa (ele e os filhos) e se algum escuta na rede. */
const children = (p) => ps(`$all = Get-CimInstance Win32_Process; $ids = @(${p.pid}); do { $c = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId }).ProcessId | Select-Object -Unique) } while ($ids.Count -gt $c); ($all | Where-Object { $ids -contains $_.ProcessId } | ForEach-Object { $_.Name + ' ' + $_.ProcessId }) -join ';'`).split(';').map((x) => { const [name, pid] = x.trim().split(' '); return { name, pid: Number(pid) }; });

/** Servidor, cofre, motor e programa; `h` = a tela de início. */
async function rig({ session, vault = true, link = null, args = [] } = {}) {
  await buildEngine();
  rmSync(DATA, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 });
  const x = { ctl: await control(), vault: await fakeVault(session ?? null), cdp: 9300 + Math.floor(Math.random() * 600) };
  x.srv = await startServer(vault ? { SESSION_VAULT_URL: x.vault.url, SESSION_VAULT_TOKEN: x.vault.token } : {});
  x.base = link ? await link(x.srv.base) : x.srv.base;
  x.launch = (a = [], cdp = x.cdp) => {
    const p = spawn(EXE, a, { stdio: 'ignore', env: { ...process.env, RF_PANEL: x.base, RF_MOTOR: ENGINE, RF_MOTOR_CTL: x.ctl.url, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${cdp}` } });
    p.exited = new Promise((r) => p.once('exit', r));
    return p;
  };
  x.api = async (method, path, b, token = x.token) => { const r = await fetch(x.srv.base + '/api/v1' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
  x.token = (await x.api('POST', '/auth/login', { email: OWNER, password: PASS }, null)).body.accessToken;
  x.status = async () => (await x.api('GET', '/whatsapp/status')).body;
  x.connect = async () => {
    x.b = await until(() => chromium.connectOverCDP(`http://127.0.0.1:${x.cdp}`).catch(() => null), 40000, 'WebView2');
    x.h = await x.page('https://recuperafone.example/');
  };
  x.page = (prefix) => until(() => x.b.contexts().flatMap((c) => c.pages()).find((p) => p.url().startsWith(prefix)), 30000, 'página ' + prefix);
  x.pages = () => x.b.contexts().flatMap((c) => c.pages()).map((p) => p.url());
  x.title = () => x.h.locator('#title').textContent();
  x.seeTitle = (t, ms = 20000) => until(async () => (await x.title()) === t, ms, `título "${t}"`).catch(async (e) => { throw new Error(`${e.message}; na tela: "${await x.title()}" ${await x.h.locator('#detail').textContent()}`); });
  x.shot = async (name, page = x.h) => { if (process.env.RF_SHOTS) await page.screenshot({ path: join(process.env.RF_SHOTS, name + '.png'), timeout: 5000 }).catch(() => {}); };
  x.login = async (pass = PASS) => { await x.h.locator('#email').fill(OWNER); await x.h.locator('#password').fill(pass); await x.h.locator('#loginBtn').click(); };
  x.claim = async () => { await x.login(); await until(() => x.h.locator('#confirm').isVisible(), 15000, 'escolher os chips'); await x.h.locator('#claim').click(); };
  x.convOf = async (re) => until(async () => (await x.api('GET', '/conversations')).body.items.find((c) => re.test(JSON.stringify(c))), 10000, 'conversa no painel');
  x.reply = (phone, ms = 40000) => until(() => x.ctl.seen?.sent.find((y) => y.jid === `${phone}@s.whatsapp.net` && y.text), ms, 'resposta da IA para ' + phone);
  x.files = () => readdirSync(DATA).filter((f) => /^whatsapp.*\.db|config\.json|\.log$/.test(f)).map((f) => readFileSync(join(DATA, f), 'latin1')).join('\n');
  x.vaults = () => readdirSync(DATA).filter((f) => /^whatsapp.*\.db$/.test(f)).sort();
  x.chips = async () => (await x.api('GET', '/whatsapp/chips')).body;
  /** Item do chip na tela de início do programa. */
  x.chip = (label) => x.h.locator('#chipList li.chip').filter({ has: x.h.locator('.label', { hasText: label }) });
  x.stop = async () => {
    if (x.b) await x.b.close().catch(() => {});
    if (x.proc) await kill(x.proc);
    await x.srv.stop(); x.ctl.stop(); x.vault.stop(); await sleep(800);
    if (!process.env.RF_KEEP) try { rmSync(DATA, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }); } catch { /* o WebView2 ainda soltando arquivos */ }
  };
  x.proc = x.launch(args);
  try { await x.connect(); } catch (e) { await x.stop(); throw e; }
  return x;
}

test('programa do Windows: traz a sessão do servidor sem QR, a IA atende pelo motor local e a sessão volta', { skip, timeout: 300000 }, async (t) => {
  await buildEngine();
  const session = evolutionSession(CHIP);
  const secret = JSON.parse(session.creds).noiseKey.private.data;
  const x = await rig({ session });
  try {
    await x.seeTitle('Entre com a conta da loja');
    await until(() => x.h.locator('#loginForm').isVisible(), 5000, 'formulário de entrada');
    await x.shot('1-entrar');
    await x.login('senha-errada');
    await until(async () => /incorretos/.test(await x.h.locator('#loginMsg').innerText()), 15000, 'senha errada avisada');
    assert.equal(await x.h.locator('#password').inputValue(), '');
    assert.equal((await x.status()).mode, 'server', 'nada mudou');

    await x.login();
    await until(() => x.h.locator('#confirm').isVisible(), 15000, 'escolher os chips');
    const pick = x.h.locator('#cList .pick');
    await until(async () => (await pick.count()) === 1, 5000, 'o chip da loja na lista');
    assert.match(await pick.innerText(), /No servidor, conectado\. Vem com a conexão, sem QR code/);
    assert.equal(await pick.locator('input').isChecked(), true, 'o único chip já vem marcado');
    assert.ok((await x.h.locator('#devName').inputValue()).length > 0, 'nome do computador sugerido');
    await x.h.locator('#devName').fill('Caixa da loja');
    await x.shot('2-conferir');
    assert.deepEqual(x.vault.calls, [], 'só leva depois de confirmar');
    await x.h.locator('#claim').click();
    await x.seeTitle('Atendendo', 40000);
    await x.shot('3-atendendo');
    const st = await until(async () => { const s = await x.status(); return s.status === 'connected' ? s : null; }, 15000, 'loja conectada');
    assert.deepEqual({ mode: st.mode, online: st.connector.online, wa: st.connector.waState, version: st.connector.version }, { mode: 'browser', online: true, wa: 'connected', version: `${APP_VERSION} Windows` });
    const reg = await x.chips();
    assert.deepEqual(reg.devices.map((d) => [d.name, d.online, d.chips.length]), [['Caixa da loja', true, 1]], 'computador na lista da loja');
    assert.deepEqual([reg.chips[0].runner, reg.chips[0].deviceName], ['device', 'Caixa da loja']);
    x.device = reg.devices[0].id; x.primary = reg.chips[0].id;
    assert.deepEqual(x.vaults(), [`whatsapp-${x.primary}.db`], 'cofre do chip');
    await until(() => x.ctl.seen?.number === CHIP, 5000, 'a mesma sessão'); assert.equal(x.ctl.seen.opened, 1);
    assert.equal(await x.h.locator('#qrCard').isVisible(), false, 'sem QR');
    await until(() => x.vault.calls.includes('/confirm rf-t_aurora') && !x.vault.copy, 5000, 'entrega confirmada');
    assert.equal(x.vault.here, null);

    await t.test('nenhum WhatsApp Web aberto, nenhuma porta escutando, nada de navegador com a conta', () => {
      assert.ok(x.pages().every((u) => u.startsWith('https://recuperafone.example/') || u.startsWith(x.srv.base) || u === 'about:blank'), x.pages().join(' '));
      const kids = children(x.proc); const motor = kids.filter((k) => k.name === 'recuperafone-motor.exe');
      assert.equal(motor.length, 1, kids.map((k) => k.name).join(' '));
      const ports = ps(`(Get-NetTCPConnection -State Listen -OwningProcess ${motor[0].pid},${x.proc.pid} -ErrorAction SilentlyContinue | Measure-Object).Count`);
      assert.equal(ports, '0');
    });

    await t.test('senha, código e sessão não ficam legíveis no disco', () => {
      const disk = x.files();
      for (const s of [PASS, 'rfc_', 'rfd_', 'noiseKey', CHIP, secret]) assert.ok(!disk.includes(s), 'em texto puro');
      assert.ok(disk.length > 1000);
    });

    await t.test('mensagem do cliente chega e a IA responde pelo motor', async () => {
      x.ctl.acts.push(['msg', '5511955550000', 'Oi, quero comprar um iPhone 13', 'IN1']);
      const reply = await x.reply('5511955550000');
      const conv = await x.convOf(/95555.?0000/);
      const det = await until(async () => { const d = (await x.api('GET', '/conversations/' + conv.id)).body; return d.messages.some((m) => m.direction === 'out_ai' && m.text === reply.text) ? d : null; }, 10000, 'resposta registrada');
      assert.ok(det.messages.some((m) => m.direction === 'in' && m.text.includes('iPhone 13')));
    });

    await t.test('motor que cai volta sozinho e reconecta com a mesma sessão', async () => {
      const pid = x.ctl.seen.pid;
      x.ctl.acts.push(['die']);
      await until(() => x.ctl.seen.pid !== pid && x.ctl.seen.number === CHIP, 30000, 'outro motor');
      await x.seeTitle('Atendendo');
      assert.equal(children(x.proc).filter((k) => k.name === 'recuperafone-motor.exe').length, 1);
    });

    await t.test('outro lugar assumiu a conexão: este para e não disputa', async () => {
      x.ctl.acts.push(['close', 440]);
      await x.seeTitle('O WhatsApp abriu em outro lugar');
      const n = x.ctl.seen.opened; await sleep(4000); assert.equal(x.ctl.seen.opened, n, 'não tentou de novo sozinho');
      await x.shot('4-outro-lugar');
      await x.h.locator('#main').click();
      await x.seeTitle('Atendendo');
    });

    await t.test('o painel abre na aba e não sai do endereço', async () => {
      await x.h.locator('#goPanel').click();
      const app = await x.page(x.srv.base);
      await app.getByLabel('E-mail').waitFor();
      await app.evaluate(() => { const w = window.open('https://example.com/', '_blank'); if (w) w.close(); location.href = 'https://example.com/'; });
      await sleep(1200);
      await app.getByLabel('E-mail').fill(OWNER); await app.locator('input[type=password]').fill(PASS);
      await app.getByRole('button', { name: 'Entrar', exact: true }).click();
      await app.waitForURL(/#\/(painel|config)/);
      await app.goto(x.srv.base + '/app#/config');
      const chip = app.locator(`li.chm-chip[data-chip="${x.primary}"]`);
      await until(async () => (await chip.getByRole('radio', { name: 'Caixa da loja' }).getAttribute('aria-checked')) === 'true', 10000, 'painel mostra o chip neste computador');
      await until(async () => /Ligado/.test(await app.locator('li.chm-dev').innerText()), 10000, 'painel mostra o computador ligado');
      assert.equal(await app.locator('.chm-more').count(), 0, 'dentro do programa não se fala em extensão');
      assert.equal(await app.getByRole('link', { name: /Baixar o programa/ }).count(), 0, 'nem em baixar o programa');
      await x.shot('3b-painel', app);
      assert.ok(app.url().startsWith(x.srv.base)); assert.ok(!x.pages().some((u) => u.includes('example.com')));
    });

    await t.test('segunda abertura não cria outro programa', async () => {
      const p2 = x.launch([], x.cdp + 1);
      await Promise.race([p2.exited, sleep(8000)]);
      assert.equal(p2.exitCode, 0);
    });

    await t.test('fechou à força: o motor fecha junto; na bandeja, volta a atender sozinho', async () => {
      const motor = x.ctl.seen.pid;
      await x.b.close().catch(() => {}); x.b = null;
      spawnSync('taskkill', ['/pid', String(x.proc.pid), '/F']); await x.proc.exited; // só o programa, sem a árvore
      await until(() => ps(`(Get-Process -Id ${motor} -ErrorAction SilentlyContinue | Measure-Object).Count`) === '0', 10000, 'motor encerrado junto');
      await sleep(1500);
      x.proc = x.launch(['--bandeja']);
      await until(async () => { const s = await x.status(); return x.ctl.seen.pid !== motor && s.status === 'connected' && s.connector.online; }, 60000, 'reconectou sozinho');
      assert.equal(windowOf(x.proc), 0, 'nenhuma janela na tela');
      x.ctl.acts.push(['msg', '5511944440000', 'Bom dia, tem capinha?', 'IN2']);
      await x.reply('5511944440000');
      await x.launch([], x.cdp + 2).exited; // abrir de novo traz a janela que está na bandeja
      await until(() => windowOf(x.proc) !== 0, 10000, 'janela na tela');
      await x.connect();
    });

    await t.test('devolver: o servidor recusa e nada se perde; depois aceita e a sessão sai do computador', async () => {
      await x.seeTitle('Atendendo');
      const back = () => x.h.evaluate(() => document.querySelector('#chipList .back').click());
      await until(() => x.h.locator('#chipList .back').isVisible(), 10000, 'botão de devolver');
      await back();
      x.vault.failRestore = 'a Evolution está conectando esta loja; tente de novo em alguns minutos';
      await answer(x.proc, 1); // confirma
      await until(() => x.vault.calls.some((c) => c.startsWith('/restore')), 15000, 'pedido de devolução');
      await answer(x.proc, 1); // aviso de que não deu
      await x.seeTitle('Atendendo');
      assert.equal((await x.status()).mode, 'browser');

      x.vault.failRestore = null;
      await back();
      await answer(x.proc, 1);
      await x.seeTitle('Nenhum chip neste computador');
      await x.shot('5-devolvido');
      const s = await x.status();
      assert.deepEqual([s.mode, s.status, s.connector.paired], ['server', 'connected', false]);
      await until(() => x.vaults().length === 0, 10000, 'cofre do chip apagado');
      assert.equal(await x.h.locator('#main').innerText(), 'Escolher chips no painel');
      assert.deepEqual(JSON.parse(x.vault.here.creds).noiseKey, JSON.parse(session.creds).noiseKey);
      assert.deepEqual(Object.keys(x.vault.here.keys).sort(), Object.keys(session.keys).sort());
    });

    await t.test('e a dona leva de novo pelo painel, sem entrar no programa', async () => {
      const r = await x.api('POST', `/whatsapp/chips/${x.primary}/place`, { runner: x.device });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      await x.seeTitle('Atendendo', 40000);
      await until(() => x.ctl.seen?.number === CHIP, 5000, 'a mesma sessão');
    });

    await t.test('computador desligado da loja no painel: o programa para, apaga a conexão e pede a conta', async () => {
      assert.equal((await x.api('DELETE', `/devices/${x.device}?force=1`)).status, 200);
      await x.seeTitle('Entre de novo com a conta da loja', 30000);
      await until(() => x.h.locator('#loginForm').isVisible(), 5000, 'formulário');
      await until(() => x.vaults().length === 0, 10000, 'cofre apagado');
      assert.equal((await x.status()).mode, 'server');
    });
  } finally { await x.stop(); }
});

test('programa do Windows: loja sem sessão lê o QR no programa; 2 etapas; aparelho removido no celular', { skip, timeout: 200000 }, async () => {
  const x = await rig({ session: null });
  try {
    // conta com verificação em 2 etapas
    const setup = (await x.api('POST', '/me/mfa/setup', {})).body;
    const { createHmac } = await import('node:crypto');
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; const bits = [...setup.secret.replace(/ /g, '')].map((c) => A.indexOf(c).toString(2).padStart(5, '0')).join('');
    const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
    const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(Date.parse('2026-11-20T14:05:00-03:00') / 30000)));
    const mac = createHmac('sha1', key).update(ctr).digest(); const o = mac[19] & 15;
    const code = String((mac.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
    const conf = await x.api('POST', '/me/mfa/confirm', { code });
    assert.equal(conf.status, 200, JSON.stringify(conf.body));
    const recovery = conf.body.recoveryCodes ?? conf.body.recovery;

    await x.seeTitle('Entre com a conta da loja');
    await x.login();
    await until(() => x.h.locator('#mfaForm').isVisible(), 15000, 'pede o código');
    await x.shot('6-duas-etapas');
    await x.h.locator('#mfa').fill('000000'); await x.h.locator('#mfaForm .pri').click();
    await until(async () => (await x.h.locator('#mfaMsg').innerText()).length > 3, 15000, 'código errado avisado');
    await x.h.locator('#mfa').fill(recovery[0]); await x.h.locator('#mfaForm .pri').click();
    await until(() => x.h.locator('#confirm').isVisible(), 15000, 'escolher os chips');
    await x.h.locator('#claim').click();
    await x.seeTitle('Leia o QR code', 40000);
    await until(() => x.h.locator('#chipList .qr').isVisible(), 5000, 'QR na tela');
    const px = await x.h.evaluate(() => { const c = document.querySelector('#chipList .qr canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === 0) n++; return n / (d.length / 4); });
    assert.ok(px > 0.2 && px < 0.6, 'QR desenhado ' + px);
    await x.shot('7-qr');
    x.ctl.acts.push(['pair', '5511900001111']);
    await x.seeTitle('Atendendo', 30000);
    assert.equal(await x.h.locator('#chipList .qr').isVisible(), false);
    await until(async () => (await x.status()).status === 'connected', 10000, 'loja conectada');
    x.ctl.acts.push(['msg', '5511922220000', 'Oi, vocês consertam tela?', 'QR1']);
    await x.reply('5511922220000');

    x.ctl.acts.push(['close', 401]);
    await x.seeTitle('O WhatsApp foi desconectado no celular');
    await until(async () => (await x.status()).status !== 'connected', 10000, 'loja desconectada no painel');
    await x.shot('8-removido');
    await x.h.locator('#main').click();
    await x.seeTitle('Leia o QR code', 30000);
  } finally { await x.stop(); }
});

test('programa do Windows: código colado à mão e queda de internet (nenhuma mensagem se perde)', { skip, timeout: 200000 }, async () => {
  // "a internet da loja": um repasse que dá para cortar
  const socks = new Set(); let up = true, relay;
  const link = async (base) => {
    relay = net.createServer((c) => { if (!up) return c.destroy(); const o = net.connect(Number(new URL(base).port), '127.0.0.1'); socks.add(c).add(o); c.pipe(o).pipe(c); for (const k of [c, o]) { k.on('error', () => {}); k.on('close', () => { c.destroy(); o.destroy(); }); } });
    return `http://127.0.0.1:${await listen(relay)}`;
  };
  const x = await rig({ vault: false, link });
  try {
    await x.seeTitle('Entre com a conta da loja');
    await x.api('PUT', '/whatsapp/mode', { mode: 'browser' });
    const code = (await x.api('POST', '/whatsapp/bridge/pair', {})).body.token;
    await x.h.locator('#codeBox summary').click();
    await x.h.locator('#code').fill('rfc_curto'); await x.h.locator('#codeForm button').click();
    await until(async () => (await x.h.locator('#codeMsg').innerText()).startsWith('Código inválido'), 5000, 'código errado recusado');
    await x.h.locator('#code').fill(code); await x.h.locator('#codeForm button').click();
    await x.seeTitle('Leia o QR code', 30000);
    x.ctl.acts.push(['pair', '5511900002222']);
    await x.seeTitle('Atendendo', 30000);
    assert.equal(await x.h.locator('#code').inputValue(), '', 'o código não fica na tela');
    assert.equal(await x.h.locator('#chipList .back').isVisible(), false, 'sem cofre, não dá para devolver');
    // o código antigo (de um chip) virou computador da loja, com o mesmo chip e o mesmo cofre
    const reg = await until(async () => { const c = await x.chips(); return c.devices.length ? c : null; }, 15000, 'computador na lista');
    assert.equal(reg.chips[0].runner, 'device'); assert.equal(reg.devices[0].online, true);
    assert.deepEqual(x.vaults(), ['whatsapp.db']);
    assert.ok(!x.files().includes('rfc_') && !x.files().includes('rfd_'));

    up = false; for (const s of socks) s.destroy(); socks.clear();
    await x.seeTitle('Sem contato com o Recuperafone', 40000);
    x.ctl.acts.push(['msg', '5511933330000', 'Vocês abrem amanhã?', 'QUEDA1'], ['msg', '5511933330000', 'Quero passar aí', 'QUEDA2']);
    await sleep(6000);
    up = true;
    await x.seeTitle('Atendendo', 40000);
    await x.reply('5511933330000', 60000);
    const conv = await x.convOf(/93333.?0000/);
    const texts = await until(async () => { const m = (await x.api('GET', '/conversations/' + conv.id)).body.messages.filter((y) => y.direction === 'in').map((y) => y.text); return m.length >= 2 ? m : null; }, 20000, 'as duas mensagens');
    assert.deepEqual(texts, ['Vocês abrem amanhã?', 'Quero passar aí'], 'na ordem e sem repetir');
  } finally { up = true; relay?.close(); for (const s of socks) s.destroy(); await x.stop(); }
});

test('programa do Windows: dois chips no mesmo computador; um volta para o servidor e o outro segue atendendo', { skip, timeout: 300000 }, async () => {
  await buildEngine();
  const session = evolutionSession(CHIP);
  const x = await rig({ session });
  const motors = () => children(x.proc).filter((k) => k.name === 'recuperafone-motor.exe').length;
  try {
    await x.seeTitle('Entre com a conta da loja');
    await x.login();
    await until(() => x.h.locator('#confirm').isVisible(), 15000, 'escolher os chips');
    await until(async () => (await x.h.locator('#cList .pick').count()) === 1, 5000, 'chips da loja');
    await x.h.locator('#cChips input[value=novo]').check();
    await x.shot('9-escolher-chips');
    await x.h.locator('#claim').click();

    // o principal vem do servidor sem QR; o novo nasce neste computador e pede o QR aqui
    const reg = await until(async () => { const c = await x.chips(); return c.chips.length === 2 && c.devices.length === 1 && c.devices[0].chips.length === 2 ? c : null; }, 20000, 'dois chips no computador');
    const [main, novo] = reg.chips;
    assert.deepEqual([main.label, novo.label, novo.runner], ['Chip principal', 'Chip 2', 'device']);
    const fMain = `whatsapp-${main.id}.db`, fNew = `whatsapp-${novo.id}.db`;
    await until(() => x.chip('Chip 2').locator('.qr').isVisible(), 40000, 'QR do chip novo');
    await until(async () => (await x.chip('Chip principal').locator('.t').innerText()) === 'Atendendo', 40000, 'principal atendendo');
    await x.seeTitle('Leia o QR code');
    assert.match(await x.h.locator('#detail').innerText(), /^Chip 2: /);
    assert.equal(await x.chip('Chip principal').locator('.qr').isVisible(), false);
    await until(() => x.ctl.by[fMain]?.number === CHIP, 5000, 'a mesma sessão do servidor');
    await x.shot('10-dois-chips');
    (x.ctl.to[fNew] ??= []).push(['pair', '5511977770000']);
    await x.seeTitle('Atendendo', 30000);
    assert.match(await x.h.locator('#detail').innerText(), /2 chips atendendo/);
    assert.equal(motors(), 2, 'um motor por chip');
    assert.deepEqual(x.vaults(), [fMain, fNew].sort());
    await x.shot('11-dois-atendendo');

    // mensagem no chip novo: a resposta sai por ele, não pelo principal
    x.ctl.to[fNew].push(['msg', '5511966660000', 'Oi, vocês têm película?', 'C2IN1']);
    await until(() => x.ctl.by[fNew]?.sent.find((y) => y.jid === '5511966660000@s.whatsapp.net' && y.text), 40000, 'resposta pelo chip 2');
    assert.ok(!x.ctl.by[fMain].sent.some((y) => y.jid === '5511966660000@s.whatsapp.net'), 'nada pelo principal');
    assert.equal((await x.convOf(/96666.?0000/)).chip, 'Chip 2');

    // a dona manda o principal de volta para o servidor: o programa entrega a sessão; o chip 2 segue aqui
    assert.equal((await x.api('POST', `/whatsapp/chips/${main.id}/place`, { runner: 'server' })).status, 200);
    await until(async () => { const s = await x.status(); return s.mode === 'server' && s.status === 'connected' ? s : null; }, 40000, 'principal de volta no servidor');
    assert.deepEqual(JSON.parse(x.vault.here.creds).noiseKey, JSON.parse(session.creds).noiseKey, 'a mesma sessão voltou');
    await until(() => x.vaults().length === 1, 15000, 'cofre do principal apagado');
    assert.deepEqual(x.vaults(), [fNew]);
    await until(async () => (await x.h.locator('#chipList li.chip').count()) === 1, 10000, 'só o chip 2 na tela');
    await until(() => motors() === 1, 15000, 'motor do principal encerrado');
    await x.seeTitle('Atendendo');
    x.ctl.to[fNew].push(['msg', '5511955551111', 'Ainda estão abertos?', 'C2IN2']);
    await until(() => x.ctl.by[fNew].sent.find((y) => y.jid === '5511955551111@s.whatsapp.net' && y.text), 40000, 'chip 2 segue atendendo');

    // fechou e abriu: o chip 2 volta sozinho, sem entrar com a conta
    const pid = x.ctl.by[fNew].pid;
    await x.b.close().catch(() => {}); x.b = null;
    await kill(x.proc);
    x.proc = x.launch(['--bandeja']);
    await until(async () => x.ctl.by[fNew].pid !== pid && (await x.chips()).chips[1].status === 'connected', 60000, 'chip 2 reconectou sozinho');
    await x.launch([], x.cdp + 2).exited;
    await x.connect();
    await x.seeTitle('Atendendo', 20000);

    // desligar o computador pelo programa: o chip 2 (que nunca esteve no servidor) volta para lá pedindo QR
    await x.h.locator('#unpair').click();
    await answer(x.proc, 1);
    await x.seeTitle('Entre com a conta da loja', 30000);
    const after = await x.chips();
    assert.deepEqual(after.devices, []);
    assert.deepEqual([after.chips[1].runner, after.chips[1].status], ['server', 'disconnected']);
    assert.deepEqual(x.vaults(), []);
    assert.equal(motors(), 0);
  } finally { await x.stop(); }
});
