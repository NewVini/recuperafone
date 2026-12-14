import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import type { LLMProvider, LLMRequest } from '../../src/ports';

test('assistente do fluxo: a dona descreve o follow-up, recebe o desenho pronto e salva; usa a IA do sistema', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');

    // a chamada usa a chave da plataforma, não a da loja
    const seen: LLMRequest[] = [];
    const platform = d.llm.platform.bind(d.llm);
    d.llm.platform = () => { const p = platform(); return { ...p, generate: (r: LLMRequest) => { seen.push(r); return p.generate(r); } } as LLMProvider; };
    d.llm.forTenant = () => { throw new Error('não deveria usar a IA da loja'); };

    const ex = await owner.get('/api/v1/flow/ai');
    assert.equal(ex.status, 200); assert.ok(ex.body.examples.length >= 3);
    assert.equal((await bia.post('/api/v1/flow/ai', { messages: [{ role: 'user', text: 'oi' }] })).status, 403, 'só a dona');
    assert.equal((await owner.post('/api/v1/flow/ai', { messages: [] })).status, 400);

    const r = await owner.post('/api/v1/flow/ai', { messages: [{ role: 'user', text: 'Quero um follow-up para quem pediu preço de celular e sumiu, e assistência técnica com quem puxar primeiro' }] });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.match(r.body.reply, /Montei o fluxo/);
    assert.deepEqual(r.body.issues, []);
    const names = r.body.queues.map((q: any) => q.name);
    assert.deepEqual(names, ['Follow-up de quem sumiu', 'Assistência técnica', 'Quer comprar celular', 'Atendimento']);
    assert.equal(r.body.queues[1].handoff, 'pull');
    assert.equal(seen.length, 1); assert.equal(seen[0].json, true); assert.match(seen[0].system!, /ASSISTENTE_DO_FLUXO/);
    assert.match(seen[0].system!, /Fluxo atual da loja/, 'manda o fluxo atual para a IA alterar');

    // nada foi salvo ainda: a dona confere e salva pelo editor
    const before = d.repos.queues.list('t_aurora').map((q) => q.name);
    assert.ok(!before.includes('Follow-up de quem sumiu'));
    const put = await owner.put('/api/v1/flow', { graph: r.body.graph });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    assert.deepEqual(d.repos.queues.list('t_aurora').sort((a, b) => a.position - b.position).map((q) => q.name), names);
    assert.equal(d.repos.queues.list('t_aurora').find((q) => q.name === 'Assistência técnica')!.handoff, 'pull');

    // conversa continua: pedir uma mudança mantém a chave das filas que ficaram
    const keyBefore = d.repos.queues.list('t_aurora').find((q) => q.name === 'Atendimento')!.key;
    const r2 = await owner.post('/api/v1/flow/ai', { messages: [{ role: 'user', text: 'follow-up para quem sumiu' }, { role: 'assistant', text: r.body.reply }, { role: 'user', text: 'agora acrescenta uma fila VIP para quem gastou mais e mantém o follow-up para quem sumiu' }] });
    assert.equal(r2.status, 200);
    assert.ok(r2.body.queues.some((q: any) => q.name === 'Clientes VIP'));
    await owner.put('/api/v1/flow', { graph: r2.body.graph });
    assert.equal(d.repos.queues.list('t_aurora').find((q) => q.name === 'Atendimento')!.key, keyBefore);

    // pedido fora do assunto: só a resposta, sem desenho
    d.llm.platform = () => ({ name: 'x', generate: async () => ({ text: '{"resposta":"Posso ajudar só com o fluxo de atendimento.","fluxo":null}', toolCalls: [] }) }) as any;
    const r3 = await owner.post('/api/v1/flow/ai', { messages: [{ role: 'user', text: 'qual a capital da França?' }] });
    assert.equal(r3.status, 200); assert.equal(r3.body.graph, null); assert.match(r3.body.reply, /fluxo de atendimento/);

    // IA fora do ar: erro claro, nada muda
    d.llm.platform = () => ({ name: 'x', generate: async () => { throw new Error('timeout'); } }) as any;
    const r4 = await owner.post('/api/v1/flow/ai', { messages: [{ role: 'user', text: 'follow-up' }] });
    assert.equal(r4.status, 502); assert.match(r4.body.error.message, /assistente não respondeu/);
  } finally { await ctx.stop(); }
});
