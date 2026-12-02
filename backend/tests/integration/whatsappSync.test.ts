import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { thisMonth } from '../../src/application/shared';
import { sweepQueues } from '../../src/application/jobs/sweepQueues';
import { tick } from '../../src/application/jobs/runDueJobs';
import { TIME } from '../../src/domain/time';

const INST = 'rf-t_aurora';
const T = 't_aurora';
const sec = (ms: number) => Math.floor(ms / 1000);

test('sincronizar: traz as conversas do WhatsApp sem responder, sem lead e sem follow-up', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const now = ctx.clock.now();
    ctx.fake.history = [
      { key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: false, id: 'H1' }, pushName: 'Marina Souza', message: { conversation: 'Oi, a legging G ainda tem?' }, messageTimestamp: sec(now - 3 * TIME.DAY) },
      { key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: true, id: 'H2' }, pushName: 'Você', message: { conversation: 'Tem sim!' }, messageTimestamp: sec(now - 3 * TIME.DAY + 60_000) },
      // "@lid": o telefone vem numa das mensagens e vale para a conversa toda
      { key: { remoteJid: '99887766@lid', remoteJidAlt: '5521988887777@s.whatsapp.net', fromMe: false, id: 'H3' }, pushName: '99887766', message: { audioMessage: {} }, messageTimestamp: sec(now - 2 * TIME.DAY) },
      { key: { remoteJid: '99887766@lid', fromMe: false, id: 'H4' }, message: { conversation: 'mandei um áudio' }, messageTimestamp: sec(now - 2 * TIME.DAY + 1000) },
      { key: { remoteJid: '11112222@lid', fromMe: false, id: 'H5' }, message: { conversation: 'número oculto' }, messageTimestamp: sec(now - TIME.DAY) },
      { key: { remoteJid: '1203630@g.us', fromMe: false, id: 'H6' }, message: { conversation: 'grupo' }, messageTimestamp: sec(now - TIME.DAY) },
      { key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: false, id: 'H7' }, message: { reactionMessage: { text: '👍' } }, messageTimestamp: sec(now - TIME.DAY) },
      { key: { remoteJid: '5531900001111@s.whatsapp.net', fromMe: false, id: 'OLD' }, message: { conversation: 'muito antigo' }, messageTimestamp: sec(now - 200 * TIME.DAY) },
    ];
    ctx.fake.chats = [{ remoteJid: '99887766@lid', unreadCount: 2 }];
    const leadsBefore = d.repos.stats.leadCount(T, thisMonth(d));

    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const r = await owner.post('/api/v1/whatsapp/sync');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body, { conversations: 2, created: 2, messages: 4, hidden: 1 });

    const marina = d.repos.customers.getByPhone(T, '+5511977776666')!;
    assert.equal(marina.name, 'Marina Souza');
    const conv = d.repos.conversations.openByCustomer(T, marina.id)!;
    assert.ok(conv.importedAt, 'conversa importada fica fora das automações');
    const msgs = d.repos.conversations.messages(T, conv.id);
    assert.deepEqual(msgs.map((m) => [m.direction, m.text]), [['in', 'Oi, a legging G ainda tem?'], ['out_agent', 'Tem sim!']]);
    assert.equal(msgs[0].createdAt, sec(now - 3 * TIME.DAY) * 1000, 'mantém o horário original');
    assert.equal(msgs[1].meta.via, 'celular');

    const lid = d.repos.customers.getByPhone(T, '+5521988887777')!;
    assert.ok(lid && !/^\d+$/.test(lid.name), 'dígitos do @lid não viram nome');
    const lidConv = d.repos.conversations.openByCustomer(T, lid.id)!;
    assert.equal(lidConv.unread, 2, 'não lidas iguais ao WhatsApp');
    assert.equal(d.repos.conversations.messages(T, lidConv.id)[0].text, '[Áudio]');

    assert.equal(ctx.fake.sent.length, 0, 'nada é enviado ao sincronizar');
    assert.equal(d.repos.stats.leadCount(T, thisMonth(d)), leadsBefore, 'histórico não conta lead');
    const moved = sweepQueues(d, T).moved.map((m) => m.conversationId);
    assert.ok(!moved.includes(conv.id) && !moved.includes(lidConv.id), 'sem follow-up para conversa antiga');

    const again = await owner.post('/api/v1/whatsapp/sync');
    assert.equal(again.body.messages, 0, 'idempotente');

    // o cliente escreve de novo: conversa volta ao fluxo normal e a IA responde
    const live = await ctx.fake.receive(INST, '5511977776666', 'Ainda tem a legging G?', 'Marina Souza');
    assert.equal(live.body.results[0].conversationId, conv.id);
    assert.equal(d.repos.conversations.get(T, conv.id)!.importedAt, null);
    assert.equal(ctx.fake.sent.length, 1);
  } finally { await ctx.stop(); }
});

test('mensagem enviada pelo celular da loja aparece na conversa e tira a IA (sem resposta dupla)', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const first = await ctx.fake.receive(INST, '5511955554444', 'Oi, vocês têm tênis 38?', 'Paulo');
    const convId = first.body.results[0].conversationId;
    const aiMsg = ctx.fake.sent.at(-1)!;
    // a resposta da IA volta como "fromMe" com o mesmo id: não duplica
    const own = await ctx.fake.sendFromPhone(INST, '5511955554444', aiMsg.text!, aiMsg.id);
    assert.equal(own.body.results[0].kind, 'own');
    const ph = await ctx.fake.sendFromPhone(INST, '5511955554444', 'Oi Paulo, aqui é a Larissa. Temos sim!');
    assert.equal(ph.body.results[0].kind, 'mirrored');
    const conv = d.repos.conversations.get(d.repos.tenants.get(T)!.id, convId)!;
    assert.notEqual(conv.assignedTo, 'ai');
    const msgs = d.repos.conversations.messages(T, convId);
    const fromPhone = msgs.find((m) => m.text === 'Oi Paulo, aqui é a Larissa. Temos sim!')!;
    assert.equal(fromPhone.direction, 'out_agent');
    assert.equal(fromPhone.meta.via, 'celular');
    assert.equal(msgs.filter((m) => m.text === aiMsg.text).length, 1);
    // a próxima mensagem do cliente não recebe resposta da IA
    const sentBefore = ctx.fake.sent.length;
    await ctx.fake.receive(INST, '5511955554444', 'Show, vou passar aí', 'Paulo');
    assert.equal(ctx.fake.sent.length, sentBefore);
  } finally { await ctx.stop(); }
});

test('lista de teste: contato de fora aparece no painel, mas não recebe resposta nem conta lead', async () => {
  const ctx = await startTestApp({ seed: true, env: { WHATSAPP_ALLOWLIST: '5585999990000' } });
  try {
    const d = ctx.app.deps;
    const leadsBefore = d.repos.stats.leadCount(T, thisMonth(d));
    const r = await ctx.fake.receive(INST, '5511944443333', 'oi, tudo bem?', 'Contato Pessoal');
    assert.equal(r.body.results[0].kind, 'mirrored');
    const cu = d.repos.customers.getByPhone(T, '+5511944443333')!;
    const conv = d.repos.conversations.openByCustomer(T, cu.id)!;
    assert.ok(conv.importedAt);
    assert.equal(conv.unread, 1);
    assert.equal(ctx.fake.sent.length, 0);
    assert.equal(d.repos.stats.leadCount(T, thisMonth(d)), leadsBefore);
    const ok = await ctx.fake.receive(INST, '5585999990000', 'Oi, quero ver a jaqueta', 'Teste');
    assert.equal(ok.body.results[0].kind, 'message');
    assert.equal(ctx.fake.sent.length, 1);
  } finally { await ctx.stop(); }
});

const waitFor = async (cond: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!cond()) { if (Date.now() > end) throw new Error('tempo esgotado'); await new Promise((r) => setTimeout(r, 20)); }
};

test('foto de perfil: busca pelo @lid, guarda a imagem e serve só por link assinado', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const now = ctx.clock.now();
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    ctx.fake.pictures.set('99887766@lid', jpeg);
    ctx.fake.history = [
      { key: { remoteJid: '99887766@lid', remoteJidAlt: '5521988887777@s.whatsapp.net', fromMe: false, id: 'P1' }, message: { conversation: 'oi' }, messageTimestamp: sec(now - TIME.DAY) },
      { key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: false, id: 'P2' }, message: { conversation: 'olá' }, messageTimestamp: sec(now - TIME.DAY) },
      { key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: true, id: 'P3' }, message: { conversation: 'Oi! Como posso ajudar?' }, messageTimestamp: sec(now - TIME.DAY + 1000) },
    ];
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    await owner.post('/api/v1/whatsapp/sync');

    const withPic = d.repos.customers.getByPhone(T, '+5521988887777')!;
    const noPic = d.repos.customers.getByPhone(T, '+5511977776666')!;
    assert.equal(withPic.waJid, '99887766@lid', 'guarda o @lid: é por ele que a foto vem');
    await waitFor(() => !!d.repos.customers.get(T, withPic.id)!.avatarAt && !!d.repos.customers.get(T, noPic.id)!.avatarCheckedAt);
    assert.equal(d.repos.customers.get(T, noPic.id)!.avatarAt, null, 'sem foto: fica com as iniciais');

    const list = await owner.get('/api/v1/conversations');
    const item = list.body.items.find((i: any) => i.customerId === withPic.id);
    assert.ok(item.avatar);
    assert.equal(list.body.items.find((i: any) => i.customerId === noPic.id).lastMessage, 'Você: Oi! Como posso ajudar?', 'prévia mostra a última mensagem, de qualquer lado');
    const img = await fetch(ctx.base + item.avatar);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/jpeg');
    assert.deepEqual(Buffer.from(await img.arrayBuffer()), jpeg);
    const forged = await fetch(ctx.base + item.avatar.replace(/s=[0-9a-f]+/, `s=${'0'.repeat(32)}`));
    assert.equal(forged.status, 404, 'sem a assinatura certa não abre');
    const otherTenant = await fetch(ctx.base + item.avatar.replace(/t=[^&]+/, 't=t_outra'));
    assert.equal(otherTenant.status, 404);

    // consultada há menos de uma semana: não pergunta de novo ao WhatsApp
    const asked = () => ctx.fake.requests.filter((r) => r.path.startsWith('/chat/fetchProfilePictureUrl')).length;
    const before = asked();
    await owner.post('/api/v1/whatsapp/sync');
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(asked(), before);
  } finally { await ctx.stop(); }
});

test('flow builder: salvar o desenho troca as filas; conversa nova entra na fila de cima que bater', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const before = await owner.get('/api/v1/flow');
    assert.equal(before.status, 200);
    assert.ok(before.body.graph.nodes.some((n: any) => n.type === 'queue'), 'filas antigas aparecem desenhadas');

    const bad = await owner.put('/api/v1/flow', { graph: { nodes: [{ id: 'start', type: 'start', x: 0, y: 0, data: {} }, { id: 'q', type: 'queue', x: 300, y: 0, data: { name: 'Solta' } }], edges: [] } });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.details.issues[0].nodeId, 'q');

    const tpl = await owner.get('/api/v1/flow/template');
    const saved = await owner.put('/api/v1/flow', { graph: tpl.body.graph });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.deepEqual(d.repos.queues.list(T).map((q) => q.name), ['Recuperação de venda', 'Quer comprar celular', 'Assistência técnica', 'Atendimento']);
    assert.ok(saved.body.saved.removed.length > 0, 'filas antigas saíram');
    assert.equal(d.repos.conversations.allOpen(T).filter((c) => c.queueKey && !d.repos.queues.getByKey(T, c.queueKey)).length, 0, 'nenhuma conversa presa em fila apagada');

    const r = await ctx.fake.receive(INST, '5511933332222', 'Oi, quero saber da legging', 'Nova Cliente');
    const conv = d.repos.conversations.get(T, r.body.results[0].conversationId)!;
    assert.equal(d.repos.queues.getByKey(T, conv.queueKey!)!.name, 'Atendimento');

    const list = await owner.get('/api/v1/conversations');
    assert.deepEqual(list.body.queues.map((q: any) => q.name), ['Recuperação de venda', 'Quer comprar celular', 'Assistência técnica', 'Atendimento']);
    const agent = ctx.client(); await agent.login('bia@lojaaurora.com.br', 'Equipe@2026');
    assert.equal((await agent.put('/api/v1/flow', { graph: tpl.body.graph })).status, 403, 'só a dona edita o fluxo');
  } finally { await ctx.stop(); }
});

test('padrão: IA atende qualquer mensagem; quem quer comprar celular e some entra na recuperação (só com a loja aberta)', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    // a loja usa o fluxo padrão (o mesmo que toda loja nova recebe)
    const tpl = await owner.get('/api/v1/flow/template');
    assert.equal((await owner.put('/api/v1/flow', { graph: tpl.body.graph })).status, 200);

    // 1) "oi": a IA conversa; conversa fica em Atendimento
    const oi = await ctx.fake.receive(INST, '5511922221111', 'oi', 'Bruno');
    const convId = oi.body.results[0].conversationId;
    assert.equal(oi.body.results[0].replied, true, 'IA respondeu o oi');
    const qName = () => d.repos.queues.getByKey(T, d.repos.conversations.get(T, convId)!.queueKey!)?.name;
    assert.equal(qName(), 'Atendimento');

    // 2) fala em comprar celular: vira lead quente
    await ctx.fake.receive(INST, '5511922221111', 'quero comprar um iphone 13, quanto fica?', 'Bruno');
    assert.equal(d.repos.conversations.get(T, convId)!.intent, 'comprar_celular');
    assert.equal(d.repos.conversations.get(T, convId)!.topic, 'iPhone 13');
    assert.equal(qName(), 'Quer comprar celular');

    // 3) some por 3 h (sexta 17:05, loja aberta): entra na recuperação e o follow-up 1 sai na hora
    const sentBefore = ctx.fake.sent.length;
    ctx.clock.advance(3 * TIME.HOUR);
    await tick(d);
    const conv = d.repos.conversations.get(T, convId)!;
    assert.equal(qName(), 'Recuperação de venda');
    assert.equal(conv.recoveryStatus, 'in_recovery');
    assert.equal(ctx.fake.sent.length, sentBefore + 1, 'follow-up enviado');
    assert.ok(d.repos.conversations.messages(T, convId).some((m) => m.meta.followup === 1));

    // 4) o próximo follow-up (1 dia depois) cai de madrugada? espera a loja abrir
    ctx.clock.advance(TIME.DAY - 3 * TIME.HOUR + 6 * TIME.HOUR); // sábado 20:05 → loja fechada (sábado até 14h)
    await tick(d);
    assert.equal(ctx.fake.sent.length, sentBefore + 1, 'nada enviado com a loja fechada');
    const pending = d.repos.jobs.pendingForConversation(T, convId)[0];
    assert.ok(pending.runAt >= Date.parse('2026-11-23T08:05:00-03:00'), 'remarcado para segunda depois das 8h');

    // 5) cliente que só pede conserto não entra na recuperação
    const fix = await ctx.fake.receive(INST, '5511922223333', 'meu iphone quebrou a tela', 'Carla');
    assert.equal(d.repos.conversations.get(T, fix.body.results[0].conversationId)!.intent, 'assistencia');
  } finally { await ctx.stop(); }
});

test('loja nova já nasce com a IA e o fluxo padrão', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const c = ctx.client();
    const r = await c.post('/api/v1/auth/register', { storeName: 'Cell Center', ownerName: 'Paula Lima', email: 'paula@cellcenter.com.br', phone: '+5585999887766', password: 'Senha@Forte2026', acceptTerms: true });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    c.token = r.body.accessToken;
    const flow = await c.get('/api/v1/flow');
    assert.ok(flow.body.updatedAt, 'fluxo salvo');
    assert.deepEqual(flow.body.queues.map((q: any) => q.name), ['Recuperação de venda', 'Quer comprar celular', 'Assistência técnica', 'Atendimento']);
    const ai = await c.get('/api/v1/ai/profile');
    assert.match(ai.body.persona, /loja de celulares/);
    assert.match(ai.body.messages.greeting, /Cell Center/);
  } finally { await ctx.stop(); }
});

test('IA instável: falha uma vez, tenta de novo e responde (não joga o cliente para a equipe)', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const real = d.llm.forTenant.bind(d.llm);
    let fails = 1;
    (d.llm as any).forTenant = (tid: string) => {
      const p = real(tid);
      return { ...p, name: p.name, generate: async (req: any) => { if (fails-- > 0) throw new Error('Falha ao chamar o provedor: This operation was aborted'); return p.generate(req); } };
    };
    const r = await ctx.fake.receive(INST, '5511900007777', 'Quais modelos você tem?', 'Vini');
    const conv = d.repos.conversations.get(T, r.body.results[0].conversationId)!;
    assert.equal(r.body.results[0].replied, true, 'respondeu na segunda tentativa');
    assert.equal(conv.assignedTo, 'ai', 'continua com a IA');
    assert.equal(conv.intent, 'comprar_celular');
  } finally { await ctx.stop(); }
});
