import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, Client } from '../helpers/testApp';
import type { SessionVault, WhatsAppSession } from '../../src/ports';
import type { BridgeHub } from '../../src/infrastructure/whatsapp/BrowserBridge';

const T = 't_aurora';
const INST = 'rf-t_aurora';
const PASS = 'Recupera@2026';
const SESSION: WhatsAppSession = { creds: '{"me":{"id":"5514982239213:9@s.whatsapp.net"}}', keys: { 'pre-key-1': '{"a":1}' } };
const NEWER: WhatsAppSession = { creds: SESSION.creds, keys: { 'pre-key-1': '{"a":1}', 'session-x': '{"n":2}' } };
const tick = () => new Promise((r) => setTimeout(r, 20));

/** Cofre de mentira: guarda onde cada sessão está (mesmo contrato do cofre real). */
class FakeVault implements SessionVault {
  here = new Map<string, WhatsAppSession>(); copies = new Map<string, WhatsAppSession>(); calls: string[] = [];
  async release(n: string) { this.calls.push('release ' + n); const s = this.here.get(n); if (!s) return this.copies.get(n) ?? null; this.here.delete(n); this.copies.set(n, s); return s; }
  async confirm(n: string) { this.calls.push('confirm ' + n); this.copies.delete(n); }
  async restore(n: string, s: WhatsAppSession) { this.calls.push('restore ' + n); this.here.set(n, s); return { open: true }; }
}

async function setup() {
  const ctx = await startTestApp({ seed: true });
  const d = ctx.app.deps; const vault = new FakeVault();
  vault.here.set(INST, SESSION); d.sessionVault = vault;
  const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', PASS);
  const primary = d.repos.instances.getByTenant(T)!;
  const chip = (id: string) => d.repos.instances.get(id)!;
  /** O programa do Windows num computador da loja (código rfd_ e o chip no cabeçalho). */
  const device = (token: string) => {
    const c = new Client(ctx.base); const h = (chip?: string) => ({ authorization: `Bearer ${token}`, ...(chip ? { 'x-rf-chip': chip } : {}) });
    return {
      state: () => c.get('/api/v1/bridge/device?version=2.1.0', h()),
      take: (chip: string) => c.post('/api/v1/bridge/take', {}, h(chip)),
      hello: (chip: string, b: any = {}) => c.post('/api/v1/bridge/hello', { waState: 'connected', number: '5514982239213', version: '2.1.0 Windows', ...b }, h(chip)),
      back: (chip: string, session: WhatsAppSession) => c.post('/api/v1/bridge/return', { session }, h(chip)),
      leave: () => c.post('/api/v1/bridge/device/leave', {}, h()),
      raw: c, h,
    };
  };
  const stop = async () => { (d.bridge as BridgeHub).stop(); await ctx.stop(); };
  return { ctx, d, vault, owner, primary, chip, device, stop };
}

test('vários chips: o segundo chip conecta no servidor, a conversa fica no chip por onde chegou e a resposta sai por ele', async () => {
  const { ctx, d, owner, primary, chip, stop } = await setup();
  try {
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    assert.equal((await bia.get('/api/v1/whatsapp/chips')).status, 403, 'só a dona mexe nos chips');

    const r = await owner.post('/api/v1/whatsapp/chips', { label: 'Vendas' });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.chips.length, 2);
    const [p, extra] = r.body.chips;
    assert.equal(p.primary, true); assert.equal(p.id, primary.id); assert.equal(p.runner, 'server');
    assert.equal(extra.label, 'Vendas'); assert.equal(extra.runner, 'server'); assert.equal(extra.status, 'disconnected');
    const name2 = chip(extra.id).instanceName;
    assert.notEqual(name2, INST);

    const q = await owner.post(`/api/v1/whatsapp/chips/${extra.id}/connect`);
    assert.equal(q.status, 200, JSON.stringify(q.body)); assert.equal(q.body.status, 'qr_pending');
    await ctx.fake.connect(name2, '5585991042299');
    assert.equal((await owner.get(`/api/v1/whatsapp/chips/${extra.id}/status`)).body.status, 'connected');
    const after = (await owner.get('/api/v1/whatsapp/chips')).body.chips;
    assert.equal(after[1].status, 'connected'); assert.equal(after[0].status, 'connected', 'o principal continua como estava');

    // mensagem que chega pelo segundo chip: a conversa é dele e a IA responde por ele (não pelo principal)
    const before = ctx.fake.sent.length;
    const w = await ctx.fake.receive(name2, '5585900001111', 'Oi, vocês têm Runner Pro azul?', 'Rita Lopes');
    assert.equal(w.status, 200, JSON.stringify(w.body));
    const conv = d.repos.conversations.allOpen(T).find((c) => d.repos.customers.get(T, c.customerId)?.phone === '+5585900001111')!;
    assert.ok(conv, 'conversa criada');
    assert.equal(conv.instanceId, extra.id);
    const out = ctx.fake.sent.slice(before).filter((s) => s.number === '5585900001111');
    assert.ok(out.length >= 1, 'IA respondeu');
    assert.ok(out.every((s) => s.instance === name2), 'resposta saiu pelo chip da conversa');
    const item = (await owner.get('/api/v1/conversations')).body.items.find((x: any) => x.id === conv.id);
    assert.equal(item.chip, 'Vendas');

    // resposta do atendente também sai pelo chip da conversa
    const n0 = ctx.fake.sent.length;
    assert.equal((await owner.post(`/api/v1/conversations/${conv.id}/messages`, { text: 'Temos sim!' })).status, 200);
    await tick();
    assert.ok(ctx.fake.sent.slice(n0).some((s) => s.instance === name2 && s.text === 'Temos sim!'));

    // atendente só do segundo chip: vê a conversa dele, não as do principal
    const m = await owner.post('/api/v1/team/members', { name: 'Caio', email: 'caio@lojaaurora.com.br', password: 'Caio@2026xyz', perms: { chips: [extra.id] } });
    assert.equal(m.status, 201, JSON.stringify(m.body));
    const caio = ctx.client(); await caio.login('caio@lojaaurora.com.br', 'Caio@2026xyz');
    const seen = (await caio.get('/api/v1/conversations')).body.items.map((x: any) => x.id);
    assert.ok(seen.includes(conv.id)); assert.ok(!seen.includes('c_juliana'));

    // nome e ordem; o principal não sai; o extra sai e a conversa volta a usar o principal
    assert.equal((await owner.patch(`/api/v1/whatsapp/chips/${extra.id}`, { label: 'Vendas 2' })).body.chips[1].label, 'Vendas 2');
    assert.equal((await owner.del(`/api/v1/whatsapp/chips/${primary.id}`)).status, 409);
    const del = await owner.del(`/api/v1/whatsapp/chips/${extra.id}`);
    assert.equal(del.status, 200); assert.equal(del.body.chips.length, 1);
    assert.equal(d.repos.conversations.get(T, conv.id)!.instanceId ?? null, null);
  } finally { await stop(); }
});

test('computadores da loja: o chip vai do servidor para o computador sem QR, passa para outro computador e volta ao servidor', async () => {
  const { ctx, d, vault, owner, primary, chip, device, stop } = await setup();
  try {
    // cadastrar o computador pede a senha de novo
    assert.equal((await owner.post('/api/v1/devices', { password: 'errada', name: 'Caixa' })).status, 401);
    assert.equal(d.repos.devices.listByTenant(T).length, 0);
    const reg = await owner.post('/api/v1/devices', { password: PASS, name: 'Caixa', version: '2.1.0', chips: [primary.id] });
    assert.equal(reg.status, 201, JSON.stringify(reg.body)); assert.match(reg.body.token, /^rfd_/);
    const caixa = device(reg.body.token);

    // o chip continua no servidor até o computador receber
    assert.equal(chip(primary.id).mode, 'server');
    let st = await caixa.state();
    assert.equal(st.status, 200); assert.equal(st.body.device.name, 'Caixa');
    assert.deepEqual(st.body.chips.map((c: any) => [c.id, c.take, c.run]), [[primary.id, true, false]]);
    assert.equal((await caixa.hello(primary.id)).status, 403, 'ainda não é dele');

    const tk = await caixa.take(primary.id);
    assert.equal(tk.status, 200, JSON.stringify(tk.body)); assert.deepEqual(tk.body.session, SESSION);
    assert.equal(chip(primary.id).mode, 'browser'); assert.equal(chip(primary.id).deviceId, reg.body.id);
    // a entrega falhou no meio: pedir de novo traz a mesma sessão
    assert.deepEqual((await caixa.take(primary.id)).body.session, SESSION);
    const h = await caixa.hello(primary.id); await tick();
    assert.equal(h.status, 200); assert.equal(h.body.active, true);
    assert.equal(vault.calls.filter((x) => x.startsWith('confirm')).length, 1);
    let list = (await owner.get('/api/v1/whatsapp/chips')).body;
    assert.equal(list.chips[0].runner, 'device'); assert.equal(list.chips[0].deviceName, 'Caixa'); assert.equal(list.chips[0].status, 'connected');
    assert.equal(list.devices[0].online, true); assert.deepEqual(list.devices[0].chips, [primary.id]);
    st = await caixa.state(); assert.equal(st.body.chips[0].run, true);

    // um segundo computador; a dona passa o chip para ele
    const reg2 = await owner.post('/api/v1/devices', { password: PASS, name: 'Notebook' });
    const note = device(reg2.body.token);
    assert.deepEqual((await note.state()).body.chips, []);
    const pl = await owner.post(`/api/v1/whatsapp/chips/${primary.id}/place`, { runner: reg2.body.id });
    assert.equal(pl.status, 200, JSON.stringify(pl.body));
    assert.equal(pl.body.chips[0].moving.to, 'device'); assert.match(pl.body.chips[0].moving.step, /Caixa/);
    assert.equal((await caixa.state()).body.chips[0].release, 'device');
    const w = (await note.state()).body.chips[0];
    assert.equal(w.waiting, true); assert.equal(w.take, false);
    assert.equal((await note.take(primary.id)).status, 409, 'o Caixa ainda não entregou');

    // o Caixa entrega: a sessão espera cifrada o Notebook receber
    const handed = await caixa.back(primary.id, NEWER);
    assert.equal(handed.status, 200, JSON.stringify(handed.body)); assert.equal(handed.body.handed, true);
    assert.equal(chip(primary.id).deviceId, null); assert.ok(chip(primary.id).handoffEnc);
    assert.ok(!chip(primary.id).handoffEnc!.includes('pre-key'), 'guardada cifrada');
    assert.equal((await caixa.hello(primary.id)).status, 403);
    assert.equal((await owner.post(`/api/v1/whatsapp/chips/${primary.id}/cancel-move`)).status, 409);
    assert.equal((await note.state()).body.chips[0].take, true);
    const tk2 = await note.take(primary.id);
    assert.deepEqual(tk2.body.session, NEWER);
    assert.equal(chip(primary.id).deviceId, reg2.body.id);
    assert.equal((await note.hello(primary.id)).body.active, true);
    assert.equal(chip(primary.id).handoffEnc, null, 'a cópia do caminho some quando o destino conecta');

    // de volta ao servidor: o Notebook devolve pelo cofre
    await owner.post(`/api/v1/whatsapp/chips/${primary.id}/place`, { runner: 'server' });
    assert.equal((await note.state()).body.chips[0].release, 'server');
    const back = await note.back(primary.id, NEWER);
    assert.equal(back.status, 200, JSON.stringify(back.body)); assert.equal(back.body.open, true);
    assert.equal(chip(primary.id).mode, 'server'); assert.equal(chip(primary.id).deviceId, null); assert.equal(chip(primary.id).moveTo, null);
    assert.deepEqual(vault.here.get(INST), NEWER);
    assert.deepEqual((await note.state()).body.chips, []);

    // desligar o computador: o código para de valer
    assert.equal((await owner.patch(`/api/v1/devices/${reg2.body.id}`, { name: 'Notebook da Bia' })).body.devices.find((x: any) => x.id === reg2.body.id).name, 'Notebook da Bia');
    assert.equal((await owner.del(`/api/v1/devices/${reg2.body.id}`)).status, 200);
    assert.equal((await note.state()).status, 401);
    const log = JSON.stringify(d.repos.audit.list({ tenantId: T, limit: 200 } as any));
    assert.ok(log.includes('whatsapp.chip.handed') && log.includes('whatsapp.chip.taken') && log.includes('device.registered'));
    assert.ok(!log.includes('pre-key'), 'nada da sessão na auditoria');
    assert.ok(ctx);
  } finally { await stop(); }
});

test('chip novo direto num computador: conecta pelo QR no programa; desligar o computador com chip exige confirmar', async () => {
  const { d, owner, chip, device, stop } = await setup();
  try {
    const reg = await owner.post('/api/v1/devices', { password: PASS, name: 'Notebook' });
    const note = device(reg.body.token);
    const r = await owner.post('/api/v1/whatsapp/chips', { label: 'Pós-venda', runner: reg.body.id });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const c = r.body.chips[1];
    assert.equal(c.runner, 'device'); assert.equal(c.deviceName, 'Notebook');
    assert.equal((await owner.post(`/api/v1/whatsapp/chips/${c.id}/connect`)).status, 409, 'QR é no computador');
    const st = (await note.state()).body.chips;
    assert.deepEqual(st.map((x: any) => [x.label, x.run, x.primary]), [['Pós-venda', true, false]]);
    assert.equal((await note.hello(c.id, { waState: 'qr', number: null })).body.active, true);
    await note.hello(c.id, { number: '5585991042281' });
    const list = (await owner.get('/api/v1/whatsapp/chips')).body.chips;
    assert.equal(list[1].status, 'connected'); assert.equal(list[0].runner, 'server', 'o principal segue no servidor');

    // chip que nunca rodou no servidor e a dona manda para lá: o servidor vai pedir o QR
    await owner.post(`/api/v1/whatsapp/chips/${c.id}/place`, { runner: 'server' });
    const back = await note.back(c.id, SESSION);
    assert.equal(back.status, 200, JSON.stringify(back.body)); assert.equal(back.body.qr, true);
    assert.equal(chip(c.id).mode, 'server'); assert.equal(chip(c.id).status, 'disconnected');

    // de novo no computador; desligar o computador com chip nele só forçando (o chip volta ao servidor)
    await owner.post(`/api/v1/whatsapp/chips/${c.id}/place`, { runner: reg.body.id });
    assert.equal((await note.take(c.id)).status, 200);

    // chip que ainda não conectou (sem sessão) muda para outro computador: entrega vazia, o destino lê o QR
    const reg3 = await owner.post('/api/v1/devices', { password: PASS, name: 'Balcão' });
    const balcao = device(reg3.body.token);
    const empty = (dev: ReturnType<typeof device>, id: string) => dev.raw.post('/api/v1/bridge/return', { empty: true }, dev.h(id));
    assert.equal((await empty(note, c.id)).status, 409, 'sem mudança pedida, não entrega');
    await owner.post(`/api/v1/whatsapp/chips/${c.id}/place`, { runner: reg3.body.id });
    assert.equal((await note.state()).body.chips[0].release, 'device');
    const handed = await empty(note, c.id);
    assert.equal(handed.status, 200, JSON.stringify(handed.body)); assert.equal(handed.body.qr, true);
    assert.deepEqual((await note.state()).body.chips, [], 'saiu do primeiro');
    assert.equal((await balcao.state()).body.chips[0].take, true);
    const took = await balcao.take(c.id);
    assert.equal(took.status, 200); assert.equal(took.body.session, null, 'QR no destino');
    // e volta vazio para o servidor (QR lá)
    await owner.post(`/api/v1/whatsapp/chips/${c.id}/place`, { runner: 'server' });
    assert.equal((await empty(balcao, c.id)).status, 200);
    assert.equal(chip(c.id).mode, 'server'); assert.equal(chip(c.id).deviceId, null); assert.equal(chip(c.id).moveTo, null);
    assert.equal((await owner.del(`/api/v1/devices/${reg3.body.id}`)).status, 200);
    await owner.post(`/api/v1/whatsapp/chips/${c.id}/place`, { runner: reg.body.id });
    assert.equal((await note.take(c.id)).status, 200);
    const no = await owner.del(`/api/v1/devices/${reg.body.id}`);
    assert.equal(no.status, 409); assert.match(no.body.error.message, /1 chip/);
    assert.equal((await owner.del(`/api/v1/devices/${reg.body.id}?force=1`)).status, 200);
    assert.equal(chip(c.id).mode, 'server'); assert.equal(chip(c.id).deviceId, null);
    assert.equal(d.repos.devices.listByTenant(T).length, 0);

    // o programa também pode se desligar sozinho
    const reg2 = await owner.post('/api/v1/devices', { password: PASS, name: 'Outro' });
    const other = device(reg2.body.token);
    assert.equal((await other.leave()).status, 200);
    assert.equal((await other.state()).status, 401);
  } finally { await stop(); }
});

test('programa antigo (código de um chip) vira computador cadastrado sem perder o chip; outra loja não usa o computador', async () => {
  const { ctx, owner, primary, chip, device, stop } = await setup();
  try {
    const claim = await owner.post('/api/v1/whatsapp/local/claim', { password: PASS, version: '2.0.0' });
    assert.equal(claim.status, 200, JSON.stringify(claim.body));
    const legacy = new Client(ctx.base); const lh = { authorization: `Bearer ${claim.body.token}` };
    assert.equal((await legacy.post('/api/v1/bridge/hello', { waState: 'connected', number: '5514982239213', version: '2.0.0 Windows' }, lh)).body.active, true);

    const up = await legacy.post('/api/v1/bridge/upgrade', { name: 'PC do balcão', version: '2.1.0' }, lh);
    assert.equal(up.status, 200, JSON.stringify(up.body)); assert.match(up.body.token, /^rfd_/);
    assert.equal(up.body.chip.id, primary.id); assert.equal(up.body.chip.label, 'Chip principal');
    assert.equal((await legacy.post('/api/v1/bridge/hello', { waState: 'connected' }, lh)).status, 401, 'o código antigo para de valer');
    const pc = device(up.body.token);
    assert.equal((await pc.hello(primary.id)).body.active, true);
    assert.equal(chip(primary.id).deviceId, up.body.device.id); assert.equal(chip(primary.id).mode, 'browser');
    const list = (await owner.get('/api/v1/whatsapp/chips')).body;
    assert.equal(list.chips[0].runner, 'device'); assert.equal(list.devices[0].name, 'PC do balcão');

    // código de computador não abre chip de outra loja
    const other = ctx.app.deps.repos.instances.getByTenant('t_bella')!;
    assert.equal((await pc.hello(other.id)).status, 404);
    assert.equal((await pc.take(other.id)).status, 404);
  } finally { await stop(); }
});
