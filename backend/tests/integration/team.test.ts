import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp, Client } from '../helpers/testApp';
import { assignToAgent } from '../../src/application/conversations/ops';

const T = 't_aurora';
const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'] as const;
const BIA = ['bia@lojaaurora.com.br', 'Equipe@2026'] as const;
const MIGUEL = { name: 'Miguel Souza', email: 'miguel@lojaaurora.com.br', password: 'Miguel@2026x' };

async function setup() {
  const ctx = await startTestApp({ seed: true });
  const d = ctx.app.deps;
  const owner = ctx.client(); await owner.login(...OWNER);
  const conv = (id: string) => d.repos.conversations.get(T, id)!;
  const ids = async (c: Client, qs = '') => ((await c.get('/api/v1/conversations' + qs)).body.items as any[]).map((x) => x.id as string);
  return { ctx, d, owner, conv, ids };
}

test('equipe: a dona cria a conta de quem atende, com filas; a pessoa entra com o próprio e-mail e senha', async () => {
  const { ctx, d, owner } = await setup();
  try {
    // só a dona cria contas; senha fraca e e-mail repetido são recusados
    const bia = ctx.client(); await bia.login(...BIA);
    assert.equal((await bia.post('/api/v1/team/members', MIGUEL)).status, 403);
    assert.equal((await owner.post('/api/v1/team/members', { ...MIGUEL, password: '123' })).status, 400);
    assert.equal((await owner.post('/api/v1/team/members', { ...MIGUEL, email: 'bia@lojaaurora.com.br' })).status, 409);
    assert.equal((await owner.post('/api/v1/team/members', { ...MIGUEL, perms: { queues: ['nao-existe'] } })).status, 400);

    const r = await owner.post('/api/v1/team/members', { ...MIGUEL, perms: { queues: ['rec'] } });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.role, 'agent'); assert.deepEqual(r.body.perms, { queues: ['rec'], chips: null, seeAll: false });
    assert.ok(!JSON.stringify(r.body).includes('passwordHash'));

    // a equipe aparece para todos (atendente vê, mas não edita)
    const team = await bia.get('/api/v1/team');
    assert.equal(team.status, 200);
    const names = team.body.members.map((m: any) => m.name);
    assert.ok(names.includes('Miguel Souza') && names.includes('Larissa Andrade'));
    assert.ok(team.body.queues.some((q: any) => q.key === 'rec' && q.handoff === 'auto'));
    assert.equal(team.body.chips.length, 1);

    const miguel = ctx.client(); await miguel.login(MIGUEL.email, MIGUEL.password);
    assert.equal((await miguel.get('/api/v1/me')).body.user?.role ?? (await miguel.get('/api/v1/me')).body.role, 'agent');

    // a dona troca a senha: a pessoa sai dos aparelhos e entra com a nova
    assert.equal((await owner.post(`/api/v1/team/members/${r.body.id}/password`, { password: 'Outra@2026xy' })).status, 200);
    const rf = await miguel.raw('POST', '/api/v1/auth/refresh', {}, { 'x-csrf-token': decodeURIComponent(miguel.cookies.rf_csrf ?? '') });
    assert.equal(rf.status, 401, 'a sessão antiga não renova');
    assert.equal((await ctx.client().post('/api/v1/auth/login', { email: MIGUEL.email, password: MIGUEL.password })).status, 401);
    const again = ctx.client(); await again.login(MIGUEL.email, 'Outra@2026xy');

    // não pode desativar a si mesma nem tirar a última dona
    const me = team.body.members.find((m: any) => m.email === OWNER[0]);
    assert.equal((await owner.patch(`/api/v1/team/members/${me.id}`, { active: false })).status, 403);
    assert.equal((await owner.patch(`/api/v1/team/members/${me.id}`, { role: 'agent' })).status, 403);

    // desativar: as conversas da pessoa ficam aguardando alguém puxar, e ela não entra mais
    const marcos = d.repos.conversations.get(T, 'c_marcos')!; assert.equal(marcos.assignedTo, 'u_bia');
    const off = await owner.patch('/api/v1/team/members/u_bia', { active: false });
    assert.equal(off.status, 200, JSON.stringify(off.body)); assert.equal(off.body.active, false);
    assert.equal(d.repos.conversations.get(T, 'c_marcos')!.assignedTo, 'waiting');
    assert.equal((await ctx.client().post('/api/v1/auth/login', { email: BIA[0], password: BIA[1] })).status, 401);
    bia.autoRefresh = false;
    assert.equal((await bia.get('/api/v1/conversations')).status, 401);
    assert.equal((await owner.patch('/api/v1/team/members/u_bia', { active: true })).body.active, true);
  } finally { await ctx.stop(); }
});

test('multiusuário: IA e aguardando aparecem para quem atende a fila; quem puxa fica com a conversa e ela some para os outros', async () => {
  const { ctx, d, owner, conv, ids } = await setup();
  try {
    const created = await owner.post('/api/v1/team/members', { ...MIGUEL, perms: { queues: ['rec'] } });
    const MID = created.body.id as string;
    const miguel = ctx.client(); await miguel.login(MIGUEL.email, MIGUEL.password);
    const bia = ctx.client(); await bia.login(...BIA);

    // Miguel (só a fila "rec"): vê as conversas da fila que estão com a IA, nunca as de outra pessoa nem de outra fila
    const seen = await ids(miguel);
    assert.ok(seen.includes('c_juliana'), 'conversa da fila dele com a IA');
    assert.ok(!seen.includes('c_marcos'), 'conversa da Bia');
    for (const id of seen) { const c = conv(id); assert.equal(c.queueKey, 'rec'); assert.ok(c.assignedTo === 'ai' || c.assignedTo === 'waiting' || c.assignedTo === MID); }
    assert.equal((await miguel.get('/api/v1/conversations/c_marcos')).status, 404);
    assert.equal((await miguel.get('/api/v1/conversations/c_ana')).status, 404, 'outra fila');
    assert.equal((await miguel.post('/api/v1/conversations/c_marcos/assume')).status, 404);
    assert.equal((await miguel.post('/api/v1/conversations/c_marcos/messages', { text: 'oi' })).status, 404);
    assert.equal((await miguel.get('/api/v1/customers/cus_marcos')).status, 404, 'lead de outra pessoa');
    const custs = (await miguel.get('/api/v1/customers')).body.items.map((x: any) => x.id);
    assert.ok(custs.includes('cus_juliana') && !custs.includes('cus_marcos') && !custs.includes('cus_ana'));

    // Bia (todas as filas) vê a da IA também
    assert.ok((await ids(bia)).includes('c_juliana'));

    // Miguel puxa: some para a Bia (nem abrir, nem assumir por cima); a dona continua vendo tudo
    const a = await miguel.post('/api/v1/conversations/c_juliana/assume');
    assert.equal(a.status, 200, JSON.stringify(a.body));
    assert.equal(conv('c_juliana').assignedTo, MID);
    assert.ok(!(await ids(bia)).includes('c_juliana'));
    assert.equal((await bia.get('/api/v1/conversations/c_juliana')).status, 404);
    assert.equal((await bia.post('/api/v1/conversations/c_juliana/assume')).status, 404);
    const own = await owner.get('/api/v1/conversations/c_juliana');
    assert.equal(own.status, 200);
    const item = (await owner.get('/api/v1/conversations')).body.items.find((x: any) => x.id === 'c_juliana');
    assert.equal(item.assignee, 'other'); assert.equal(item.assigneeName, 'Miguel');
    const mine = (await miguel.get('/api/v1/conversations?assigned=me')).body;
    assert.deepEqual(mine.items.map((x: any) => x.id), ['c_juliana']); assert.equal(mine.items[0].assignee, 'me');
    assert.equal(mine.assignment.me, 1); assert.equal(mine.team.multi, true);

    // transferir: Miguel passa para a Bia com um recado; agora é ela quem vê
    const tr = await miguel.post('/api/v1/conversations/c_juliana/transfer', { to: 'u_bia', note: 'cliente quer parcelar' });
    assert.equal(tr.status, 200, JSON.stringify(tr.body));
    assert.equal(conv('c_juliana').assignedTo, 'u_bia');
    assert.equal((await miguel.get('/api/v1/conversations/c_juliana')).status, 404);
    const detail = await bia.get('/api/v1/conversations/c_juliana');
    assert.equal(detail.status, 200);
    assert.ok(JSON.stringify(detail.body).includes('cliente quer parcelar'));
    // atendente não transfere conversa de outra pessoa; para quem não existe também não
    assert.equal((await miguel.post('/api/v1/conversations/c_marcos/transfer', { to: MID })).status, 404);
    assert.equal((await bia.post('/api/v1/conversations/c_juliana/transfer', { to: 'u_ninguem' })).status, 404);

    // Bia devolve para "aguardando": volta a aparecer para o Miguel, que pode puxar
    assert.equal((await bia.post('/api/v1/conversations/c_juliana/transfer', { to: 'waiting' })).status, 200);
    const waiting = (await miguel.get('/api/v1/conversations?assigned=waiting')).body;
    assert.ok(waiting.items.some((x: any) => x.id === 'c_juliana' && x.assignee === 'waiting'));
    // responder uma conversa aguardando já puxa para quem respondeu
    const sent = await miguel.post('/api/v1/conversations/c_juliana/messages', { text: 'Oi Juliana, sou o Miguel!' });
    assert.equal(sent.status, 200, JSON.stringify(sent.body));
    assert.equal(conv('c_juliana').assignedTo, MID);

    // a dona transfere qualquer uma, inclusive de volta para a IA
    assert.equal((await owner.post('/api/v1/conversations/c_juliana/transfer', { to: 'ai' })).status, 200);
    assert.equal(conv('c_juliana').assignedTo, 'ai');

    // "vê tudo": a pessoa enxerga também as conversas dos outros
    await owner.patch(`/api/v1/team/members/${MID}`, { perms: { seeAll: true } });
    assert.equal((await miguel.get('/api/v1/conversations/c_marcos')).status, 200);
  } finally { await ctx.stop(); }
});

test('distribuição: fila "quem puxar primeiro" deixa a conversa aguardando; fila automática entrega para quem atende a fila', async () => {
  const { ctx, d, owner, conv, ids } = await setup();
  try {
    const created = await owner.post('/api/v1/team/members', { ...MIGUEL, perms: { queues: ['rec'] } });
    const MID = created.body.id as string;
    const miguel = ctx.client(); await miguel.login(MIGUEL.email, MIGUEL.password);
    const tiago = ctx.client(); await tiago.login('tiago@lojaaurora.com.br', 'Equipe@2026');
    await owner.patch('/api/v1/team/members/u_bia', { perms: { queues: ['novos'] } });
    await owner.patch('/api/v1/team/members/u_tiago', { perms: { queues: ['antigos'] } });

    // automática: a conversa da fila "rec" vai para o Miguel (único que atende a fila)
    const j = conv('c_juliana');
    const who = assignToAgent(d, j, null, 'pediu atendente');
    assert.equal(who?.id, MID);
    assert.equal(conv('c_juliana').assignedTo, MID);

    // "quem puxar primeiro": fica aguardando e aparece para quem atende a fila
    const q = d.repos.queues.getByKey(T, 'antigos')!; q.handoff = 'pull'; d.repos.queues.update(q);
    const ana = conv('c_ana');
    assert.equal(assignToAgent(d, ana, null, 'pediu atendente'), null);
    assert.equal(conv('c_ana').assignedTo, 'waiting');
    assert.ok((await ids(tiago, '?assigned=waiting')).includes('c_ana'));
    assert.ok(!(await ids(miguel)).includes('c_ana'), 'outra fila');
    const team = (await owner.get('/api/v1/team')).body;
    assert.ok(team.waiting >= 1);
    assert.equal(team.queues.find((x: any) => x.key === 'antigos').handoff, 'pull');

    // o primeiro que puxa fica com ela; o segundo recebe conflito/não encontrado
    assert.equal((await tiago.post('/api/v1/conversations/c_ana/assume')).status, 200);
    assert.equal(conv('c_ana').assignedTo, 'u_tiago');
    const late = await owner.post('/api/v1/team/members', { name: 'Rita', email: 'rita@lojaaurora.com.br', password: 'Rita@2026xyz', perms: { queues: ['antigos'] } });
    const rita = ctx.client(); await rita.login('rita@lojaaurora.com.br', 'Rita@2026xyz');
    assert.equal((await rita.post('/api/v1/conversations/c_ana/assume')).status, 404);
    assert.ok(late.body.id);

    // a distribuição é salva pelo flow builder (campo da fila) e volta no desenho
    const g = (await owner.get('/api/v1/flow')).body.graph;
    const node = g.nodes.find((n: any) => n.type === 'queue');
    node.data.handoff = 'pull';
    const put = await owner.put('/api/v1/flow', { graph: g });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    assert.ok(d.repos.queues.list(T).some((x) => x.handoff === 'pull' && x.name === node.data.name));
    const back = (await owner.get('/api/v1/flow')).body.graph.nodes.find((n: any) => n.id === node.id);
    assert.equal(back.data.handoff, 'pull');
  } finally { await ctx.stop(); }
});

test('SSE: atendente não recebe eventos de conversas fora do alcance dela', async () => {
  const { ctx, d, owner } = await setup();
  try {
    await owner.post('/api/v1/team/members', { ...MIGUEL, perms: { queues: ['rec'] } });
    const miguel = ctx.client(); await miguel.login(MIGUEL.email, MIGUEL.password);
    const ac = new AbortController();
    const res = await fetch(ctx.base + '/api/v1/events', { headers: { authorization: `Bearer ${miguel.token}`, accept: 'text/event-stream' }, signal: ac.signal });
    assert.equal(res.status, 200);
    const reader = res.body!.getReader(); let text = '';
    const read = (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; text += new TextDecoder().decode(value); } } catch { /* abortado */ } })();
    await new Promise((r) => setTimeout(r, 60));
    const now = d.clock.now();
    d.events.publish({ type: 'MessageReceived', tenantId: T, conversationId: 'c_marcos', messageId: 'm_x1', at: now } as any);
    d.events.publish({ type: 'MessageReceived', tenantId: T, conversationId: 'c_juliana', messageId: 'm_x2', at: now } as any);
    await new Promise((r) => setTimeout(r, 120));
    ac.abort(); await read;
    assert.ok(text.includes('c_juliana'), text);
    assert.ok(!text.includes('c_marcos'), 'conversa da Bia não vaza para o Miguel');
  } finally { await ctx.stop(); }
});
