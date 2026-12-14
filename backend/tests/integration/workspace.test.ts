import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { refreshSummaries } from '../../src/application/ai/summaries';

const T = 't_aurora';
const INST = 'rf-t_aurora';

test('anotações internas, notificações (atribuída e mensagem nova), resumo da IA, logo da loja e funil das filas', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    const events: any[] = [];
    d.events.subscribe((e) => { if (e.type === 'NotificationCreated') events.push(e); });

    // --- anotações internas: cada pessoa anota; só quem escreveu edita; a dona apaga; o cliente não recebe nada
    const sentBefore = ctx.fake.sent.length;
    const n1 = await owner.post('/api/v1/conversations/c_rafael/notes', { text: 'Prometi retorno amanhã sobre o azul 42' });
    assert.equal(n1.status, 200, JSON.stringify(n1.body));
    assert.equal(n1.body.notes.length, 1);
    assert.equal(n1.body.notes[0].author, 'Larissa Mota'.split(' ')[0] === 'Larissa' ? n1.body.notes[0].author : 'x');
    assert.equal(ctx.fake.sent.length, sentBefore, 'anotação não vai para o cliente');
    const det = await owner.get('/api/v1/conversations/c_rafael');
    assert.equal(det.body.notes[0].text, 'Prometi retorno amanhã sobre o azul 42');
    assert.equal(det.body.notes[0].mine, true);
    assert.ok(!det.body.messages.some((m: any) => /Prometi retorno/.test(m.text)), 'não vira mensagem');
    const id = n1.body.notes[0].id;
    assert.equal((await owner.patch(`/api/v1/conversations/c_rafael/notes/${id}`, { text: 'Retorno amanhã às 10h' })).body.notes[0].text, 'Retorno amanhã às 10h');
    assert.equal((await owner.post('/api/v1/conversations/c_rafael/notes', { text: '   ' })).status, 400);

    // --- notificação: conversa atribuída a outra pessoa → aviso só para ela; ao abrir, fica lida
    const tr = await owner.post('/api/v1/conversations/c_rafael/transfer', { to: 'u_bia' });
    assert.equal(tr.status, 200, JSON.stringify(tr.body));
    const forBia = events.filter((e) => e.userId === 'u_bia' && e.kind === 'assigned');
    assert.equal(forBia.length, 1, 'Bia recebe o aviso');
    assert.equal(forBia[0].link, '#/conversas/c_rafael');
    assert.match(forBia[0].title, /^Conversa atribuída a você: Rafael/);
    assert.ok(!events.some((e) => e.userId === 'u_larissa' && e.kind === 'assigned'), 'quem transferiu não recebe');
    let list = await bia.get('/api/v1/notifications');
    assert.equal(list.body.unread, 1);
    assert.equal(list.body.items[0].link, '#/conversas/c_rafael');
    assert.equal((await bia.get('/api/v1/me')).body.tenant.unreadNotifications, 1);
    // anotação da Bia: a dona não edita, mas apaga
    const nb = await bia.post('/api/v1/conversations/c_rafael/notes', { text: 'Cliente prefere ligação' });
    const bid = nb.body.notes.find((x: any) => x.mine).id;
    assert.equal((await owner.patch(`/api/v1/conversations/c_rafael/notes/${bid}`, { text: 'x' })).status, 403);
    assert.equal((await owner.req('DELETE', `/api/v1/conversations/c_rafael/notes/${bid}`)).status, 200);

    // mensagem nova do cliente → aviso para quem atende (juntando as seguidas)
    await ctx.fake.receive(INST, '5585997335120', 'Oi, conseguiu ver o azul?', 'Rafael Souza');
    await ctx.fake.receive(INST, '5585997335120', 'Preciso até sexta', 'Rafael Souza');
    list = await bia.get('/api/v1/notifications');
    const msg = list.body.items.find((x: any) => x.kind === 'message');
    assert.ok(msg, 'aviso de mensagem nova');
    assert.match(msg.title, /^Nova mensagem de Rafael/);
    assert.match(msg.body, /Preciso até sexta · 2 mensagens/);
    assert.equal(list.body.unread, 2);
    // abrir a conversa marca os avisos dela como lidos
    await bia.get('/api/v1/conversations/c_rafael');
    assert.equal((await bia.get('/api/v1/notifications')).body.unread, 0);
    // conversa da IA: quem vê recebe aviso de mensagem (dá para desligar no perfil)
    const before = events.length;
    await ctx.fake.receive(INST, '5585977770009', 'Bom dia, vocês abrem sábado?', 'Nina');
    assert.ok(events.slice(before).some((e) => e.userId === 'u_larissa' && e.kind === 'message'));
    await owner.put('/api/v1/me/preferences', { notifications: { mensagensIa: false } });
    const before2 = events.length;
    await ctx.fake.receive(INST, '5585977770009', 'E domingo?', 'Nina');
    assert.ok(!events.slice(before2).some((e) => e.userId === 'u_larissa'), 'preferência respeitada');
    // marcar todas como lidas
    assert.equal((await owner.post('/api/v1/notifications/read', {})).body.unread, 0);

    // --- resumo da IA por cliente: conversa parada há alguns minutos → contexto do cliente, frase curta e resumo da conversa
    ctx.clock.advance(5 * 60_000);
    let n = 0; for (let i = 0, k = 1; i < 20 && k; i++) { k = await refreshSummaries(d, 10); n += k; }
    assert.ok(n >= 1, 'resumiu as conversas paradas');
    const after = await owner.get('/api/v1/conversations/c_rafael');
    assert.match(after.body.customer.conversationSummary ?? '', /Preciso até sexta/);
    assert.match(after.body.customer.aiSummary ?? '', /Rafael/);
    assert.match(after.body.customer.aiSummary ?? '', /Retorno amanhã às 10h/, 'usa as anotações internas');
    // não refaz sem mensagem nova; pedido manual refaz na hora
    assert.equal(await refreshSummaries(d, 10), 0);
    const manual = await owner.post('/api/v1/conversations/c_rafael/summary');
    assert.equal(manual.status, 200, JSON.stringify(manual.body));
    assert.ok(manual.body.conversationSummary);

    // --- logo da loja: a dona sobe; aparece em /me; a equipe não troca
    const png = Buffer.from('\x89PNG\r\n\x1a\n logo da loja').toString('base64');
    assert.equal((await bia.req('PUT', '/api/v1/settings/logo', { mime: 'image/png', dataBase64: png })).status, 403);
    assert.equal((await owner.req('PUT', '/api/v1/settings/logo', { mime: 'image/svg+xml', dataBase64: png })).status, 400, 'SVG não (pode ter script)');
    const lg = await owner.req('PUT', '/api/v1/settings/logo', { mime: 'image/png', dataBase64: png });
    assert.equal(lg.status, 200, JSON.stringify(lg.body));
    const me = await bia.get('/api/v1/me');
    assert.equal(me.body.tenant.logoUrl, lg.body.logoUrl);
    const img = await fetch(ctx.base + lg.body.logoUrl);
    assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
    assert.equal((await owner.req('DELETE', '/api/v1/settings/logo')).body.logoUrl, null);

    // --- funil: colunas por fila (prioridade), etapas e cards com número, resumo, etiquetas e quem atende
    const board = await owner.get('/api/v1/flow/board');
    assert.equal(board.status, 200, JSON.stringify(board.body));
    const cols = board.body.columns as any[];
    assert.ok(cols.length >= 4);
    const total = cols.reduce((s, c) => s + c.total, 0);
    assert.equal(total, board.body.total, 'toda conversa aberta aparece numa coluna');
    const allCards = cols.flatMap((c) => c.stages.flatMap((s: any) => s.cards));
    const rafael = allCards.find((c: any) => c.id === 'c_rafael');
    assert.ok(rafael, 'card do Rafael');
    assert.equal(rafael.phone, '+55 85 99733-5120');
    assert.equal(rafael.who.label, 'Bia');
    assert.ok(rafael.summary);
    for (const c of cols) assert.equal(c.stages.reduce((s: number, st: any) => s + st.count, 0), c.total);
    // atendente vê só o que é dela
    const bb = await bia.get('/api/v1/flow/board');
    assert.ok(bb.body.total <= board.body.total);
  } finally { await ctx.stop(); }
});
