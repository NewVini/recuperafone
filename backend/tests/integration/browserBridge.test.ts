import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, Client, type TestCtx } from '../helpers/testApp';
import { runDueJobs } from '../../src/application/jobs/runDueJobs';
import { BridgeHub, BrowserBridgeGateway } from '../../src/infrastructure/whatsapp/BrowserBridge';

const T = 't_aurora';
const INST = 'rf-t_aurora';

/** Faz o papel da extensão no WhatsApp Web: long-poll das ordens e resposta com um id de mensagem. */
function fakeConnector(ctx: TestCtx, token: string) {
  const c = new Client(ctx.base);
  const auth = { authorization: `Bearer ${token}` };
  const received: any[] = [];
  let running = true; let n = 0;
  const loop = (async () => {
    while (running) {
      const r = await c.get('/api/v1/bridge/commands?wait=1', auth);
      if (r.status !== 200) { await new Promise((x) => setTimeout(x, 50)); continue; }
      for (const cmd of r.body.commands) {
        received.push(cmd);
        const data = cmd.type === 'history' ? { messages: [], unread: [] } : cmd.type === 'avatar' ? null : { externalId: `WAWEB${++n}` };
        await c.post('/api/v1/bridge/results', { results: [{ id: cmd.id, ok: true, data }] }, auth);
      }
    }
  })();
  return {
    received, auth, client: c,
    hello: (body: Record<string, unknown>) => c.post('/api/v1/bridge/hello', body, auth),
    events: (events: unknown[]) => c.post('/api/v1/bridge/events', { events }, auth),
    stop: async () => { running = false; await loop; },
  };
}

async function browserTenant() {
  const ctx = await startTestApp({ seed: true });
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
  const mode = await owner.put('/api/v1/whatsapp/mode', { mode: 'browser' });
  assert.equal(mode.status, 200, JSON.stringify(mode.body));
  const pair = await owner.post('/api/v1/whatsapp/bridge/pair', {});
  assert.equal(pair.status, 200);
  assert.match(pair.body.token, /^rfc_[\w-]{20,}$/);
  return { ctx, owner, token: pair.body.token as string, d: ctx.app.deps };
}

test('modo navegador: extensão pareada com código, status vem do WhatsApp Web e a Evolution deixa de falar pela loja', async () => {
  const { ctx, owner, token, d } = await browserTenant();
  const conn = fakeConnector(ctx, token);
  try {
    assert.equal(d.repos.instances.getByTenant(T)!.mode, 'browser');
    assert.equal((await new Client(ctx.base).post('/api/v1/bridge/hello', {}, { authorization: 'Bearer rfc_invalido_invalido_invalido' })).status, 401);
    assert.equal((await new Client(ctx.base).post('/api/v1/bridge/hello', {})).status, 401);

    // WhatsApp Web aberto mostrando o QR: a loja ainda não está conectada
    const h1 = await conn.hello({ waState: 'qr', version: '1.0.0' });
    assert.equal(h1.status, 200); assert.equal(h1.body.active, true);
    assert.equal(d.repos.instances.getByTenant(T)!.status, 'qr_pending');
    // escaneou: conectado, com o número do WhatsApp Web
    await conn.hello({ waState: 'connected', number: '5514982239213', version: '1.0.0' });
    const st = await owner.get('/api/v1/whatsapp/status');
    assert.equal(st.body.status, 'connected');
    assert.equal(st.body.mode, 'browser');
    assert.equal(st.body.number, '+55 14 98223-9213');
    assert.deepEqual({ paired: st.body.connector.paired, online: st.body.connector.online, waState: st.body.connector.waState }, { paired: true, online: true, waState: 'connected' });
    assert.match(st.body.connector.ip, /^127\.0\.x\.x$/, 'IP parcial do último contato');

    // webhook da Evolution para essa loja: ignorado (nada de resposta em dobro)
    const evo = await ctx.fake.receive(INST, '5511900001111', 'oi pela evolution', 'Teste');
    assert.equal(evo.body.ignored, 'browser_mode');
    assert.equal(d.repos.customers.getByPhone(T, '+5511900001111'), null);

    // gerar outro código desconecta a extensão anterior
    await owner.post('/api/v1/whatsapp/bridge/pair', {});
    assert.equal((await conn.hello({ waState: 'connected' })).status, 401);
  } finally { await conn.stop(); (d.bridge as BridgeHub).stop(); await ctx.stop(); }
});

test('modo navegador: mensagem do WhatsApp Web entra no mesmo fluxo e a IA responde por ordens à extensão', async () => {
  const { ctx, token, d } = await browserTenant();
  const conn = fakeConnector(ctx, token);
  try {
    await conn.hello({ waState: 'connected', number: '5514982239213', version: '1.0.0' });
    const now = ctx.clock.now();
    const r = await conn.events([{ kind: 'message', externalId: 'IN1', from: '5511955550000@s.whatsapp.net', remoteJid: '5511955550000@s.whatsapp.net', fromMe: false, at: now, text: 'oi, quero comprar um iphone 13', pushName: 'Ana' }]);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.results[0].kind, 'message');
    assert.equal(r.body.results[0].replied, true);
    const convId = r.body.results[0].conversationId;
    const sent = conn.received.filter((c) => c.type === 'send_text');
    assert.ok(sent.length >= 1);
    assert.equal(sent[0].args.to, '5511955550000');
    const out = d.repos.conversations.messages(T, convId).filter((m) => m.direction === 'out_ai');
    assert.ok(out.length >= 1);
    assert.match(out[0].externalId ?? '', /^WAWEB\d+$/, 'id da mensagem vindo do WhatsApp Web');
    assert.equal(d.repos.conversations.get(T, convId)!.intent, 'comprar_celular');

    // repetida (a extensão reenviou depois de cair): não duplica
    const again = await conn.events([{ kind: 'message', externalId: 'IN1', from: '5511955550000@s.whatsapp.net', fromMe: false, at: now, text: 'oi, quero comprar um iphone 13' }]);
    assert.equal(again.body.results[0].kind, 'duplicate');
    // eventos inválidos são descartados
    const bad = await conn.events([{ kind: 'message', externalId: 'X', from: 'grupo@g.us', fromMe: false, at: now, text: 'oi' }, { kind: 'outra' }]);
    assert.equal(bad.body.processed, 0);
  } finally { await conn.stop(); (d.bridge as BridgeHub).stop(); await ctx.stop(); }
});

test('modo navegador: extensão fechada → loja desconectada e os follow-ups esperam ela voltar', async () => {
  const { ctx, owner, token, d } = await browserTenant();
  const conn = fakeConnector(ctx, token);
  try {
    await conn.hello({ waState: 'connected', number: '5514982239213' });
    const r = await conn.events([{ kind: 'message', externalId: 'IN2', from: '5511955559999@s.whatsapp.net', fromMe: false, at: ctx.clock.now(), text: 'oi' }]);
    const convId = r.body.results[0].conversationId;
    await conn.stop();
    // 1 minuto sem contato: offline
    const hub = d.bridge as BridgeHub;
    (hub as any).opts.now = () => Date.now() + 60_000;
    hub.sweep();
    assert.equal(d.repos.instances.getByTenant(T)!.status, 'disconnected');
    assert.equal((await owner.get('/api/v1/whatsapp/status')).body.connector.online, false);

    // follow-up vencido com a extensão fechada: remarcado, nada enviado nem marcado como falha
    const now = ctx.clock.now();
    d.repos.jobs.insert({ id: 'job_teste', tenantId: T, type: 'queue_step', runAt: now - 1000, payload: { queueKey: 'x', step: 0, action: 'ai_followup', label: 'Follow-up 1', detail: '' }, status: 'pending', attempts: 0, lastError: null, conversationId: convId, createdAt: now });
    const before = d.repos.conversations.messages(T, convId).length;
    const res = await runDueJobs(d);
    assert.equal(res.failed, 0);
    const job = d.repos.jobs.pendingForConversation(T, convId).find((j) => j.id === 'job_teste')!;
    assert.ok(job.runAt > now + 9 * 60_000, 'remarcado para daqui a ~10 min');
    assert.equal(d.repos.conversations.messages(T, convId).length, before);
  } finally { (d.bridge as BridgeHub).stop(); await ctx.stop(); }
});

test('gateway do navegador: só aceita eventos de contato (telefone), limita tamanhos e falha na hora sem extensão', async () => {
  const hub = new BridgeHub();
  const gw = new BrowserBridgeGateway(hub);
  const evs = gw.parseWebhook({ source: 'rf-bridge', instance: 'rf-x', events: [
    { kind: 'message', externalId: 'A', from: '5511999998888@s.whatsapp.net', fromMe: false, at: 1000, text: 'x'.repeat(9000), pushName: 'Bia' },
    { kind: 'message', externalId: 'B', from: '1203630@g.us', fromMe: false, at: 1000, text: 'grupo' },
    { kind: 'message', externalId: '', from: '5511999998888@s.whatsapp.net', fromMe: false, at: 1000, text: 'sem id' },
    { kind: 'message', externalId: 'C', from: '5511999998888@s.whatsapp.net', fromMe: false, at: 1000, image: { mimeType: 'text/html', base64: 'x' } },
  ] });
  assert.equal(evs.length, 2);
  assert.equal((evs[0] as any).text.length, 4096);
  assert.equal((evs[1] as any).image, undefined, 'só imagem de verdade');
  assert.deepEqual(gw.parseWebhook({ instance: 'rf-x', events: [] }), []);
  await assert.rejects(gw.sendText('rf-x', '+5511999998888', 'oi'), /desconectado/);
  hub.stop();
});
