import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { sweepQueues } from '../../src/application/jobs/sweepQueues';
import { matches, type CustomerFacts } from '../../src/domain/queueRules';

const T = 't_aurora';
const HOUR = 3_600_000;

test('etiqueta "contém": parte do nome, sem diferenciar acento nem maiúscula', () => {
  const f: CustomerFacts = { now: 0, totalSpentCents: 0, firstSeenAt: 0, ordersCount: 0, lastCustomerReplyAt: 0, productMentioned: null, tags: ['Reunião marcada', 'SAIR'], recoveryStatus: 'none' };
  assert.equal(matches([{ join: 'SE', field: 'tag', op: 'contains', value: 'reuniao' }], f), true);
  assert.equal(matches([{ join: 'SE', field: 'tag', op: 'contains', value: 'sair' }], f), true);
  assert.equal(matches([{ join: 'SE', field: 'tag', op: 'eq', value: 'reuniao' }], f), false);
  assert.equal(matches([{ join: 'SE', field: 'tag', op: 'eq', value: 'reunião marcada' }], f), true);
  assert.equal(matches([{ join: 'SE', field: 'tag', op: 'contains', value: 'noshow' }], f), false);
});

test('filas por etiqueta (como o fluxo do SDR): a etiqueta leva a conversa na hora e vale mais que as filas de silêncio', async () => {
  const ctx = await startTestApp({ seed: true });
  const d = ctx.app.deps;
  try {
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    const conv = (id: string) => d.repos.conversations.get(T, id)!;
    const pending = (id: string) => d.repos.jobs.pendingForConversation(T, id).filter((j) => j.type === 'queue_step');
    // as filas do exemplo, por prioridade (as do seed ficam desligadas)
    for (const q of d.repos.queues.list(T)) d.repos.queues.update({ ...q, active: false });
    const mk = (key: string, name: string, position: number, conditions: any[], steps: any[]) => d.repos.queues.insert({ id: `q_${key}`, tenantId: T, key, name, color: 'var(--mu)', summary: '', position, active: true, marksRecovery: false, conditions, steps, isDefault: false, detail: null, handoff: 'auto' });
    mk('sair', 'Não contatar', 1, [{ join: 'SE', field: 'tag', op: 'contains', value: 'sair' }], []);
    mk('cli', 'Cliente ativo', 2, [{ join: 'SE', field: 'tag', op: 'contains', value: 'cliente' }], [{ when: 'Na hora', action: 'assign_agent', what: 'Equipe assume', detail: '' }]);
    mk('par', 'Parou no meio', 6, [{ join: 'SE', field: 'last_customer_reply', op: 'more_than_ago', value: '3 horas' }], [{ when: 'Na hora', action: 'ai_followup', what: 'Follow-up 1', detail: '' }, { when: '1 dia', action: 'ai_followup', what: 'Follow-up 2', detail: '' }]);
    mk('ret', 'Retornar depois', 7, [{ join: 'SE', field: 'tag', op: 'contains', value: 'retornar' }], [{ when: '30 dias', action: 'ai_followup', what: 'Retomar', detail: '' }]);
    const tag = async (name: string) => (await owner.post('/api/v1/tags', { name })).body.id as string;
    const SAIR = await tag('Sair'); const RET = await tag('Retornar 30d'); const CLI = await tag('Cliente');

    // pôr a etiqueta "Sair": vai na hora para "Não contatar" e as etapas antigas saem
    const r = await owner.put('/api/v1/conversations/c_rafael/tags', { tagIds: [SAIR] });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.movedTo, { key: 'sair', name: 'Não contatar' });
    assert.equal(conv('c_rafael').queueKey, 'sair');
    assert.equal(pending('c_rafael').length, 0);
    assert.ok(d.repos.conversations.messages(T, 'c_rafael').some((m) => m.text === 'Larissa pôs a etiqueta "sair" · movida para Não contatar'));

    // "Retornar": vai para a fila dela (a de silêncio tem prioridade maior, mas a etiqueta vale mais)
    assert.equal((await owner.put('/api/v1/conversations/c_juliana/tags', { tagIds: [RET] })).body.movedTo.key, 'ret');
    assert.equal(pending('c_juliana').length, 1);

    // "Cliente" na conversa da Bia: vai para "Cliente ativo" e continua com ela (quem atende não muda)
    assert.equal((await bia.put('/api/v1/conversations/c_marcos/tags', { tagIds: [CLI] })).body.movedTo.key, 'cli');
    assert.equal(conv('c_marcos').queueKey, 'cli');
    assert.equal(conv('c_marcos').assignedTo, 'u_bia');

    // etiqueta posta antes da correção (sem passar pela regra): a varredura leva para a fila certa
    d.repos.tags.setForConversation(T, 'c_ana', [SAIR]);
    // horas depois, sem resposta: a varredura não tira ninguém da fila da etiqueta; sem etiqueta, segue o silêncio
    ctx.clock.advance(4 * HOUR);
    const moved = sweepQueues(d, T).moved;
    assert.deepEqual(moved.find((m) => m.conversationId === 'c_ana'), { conversationId: 'c_ana', queue: 'sair' });
    assert.equal(conv('c_ana').queueKey, 'sair');
    assert.equal(conv('c_rafael').queueKey, 'sair');
    assert.equal(conv('c_juliana').queueKey, 'ret');
    assert.equal(conv('c_patricia').queueKey, 'par');
    assert.ok(!moved.some((m) => ['c_rafael', 'c_juliana', 'c_marcos'].includes(m.conversationId)));
    assert.deepEqual(sweepQueues(d, T).moved, [], 'a segunda volta não move nada');

    // conversa nova de um cliente que já tem a etiqueta "Sair" numa conversa: continua em "Não contatar"
    const facts = (await import('../../src/application/conversations/ops')).customerFacts(d, d.repos.customers.get(T, 'cus_rafael')!, null);
    assert.ok(facts.tags.includes('Sair'));

    // tirar a etiqueta: a conversa fica onde está até a varredura achar outra fila (aqui, a de silêncio)
    assert.equal((await owner.put('/api/v1/conversations/c_rafael/tags', { tagIds: [] })).body.movedTo, null);
    sweepQueues(d, T);
    assert.equal(conv('c_rafael').queueKey, 'par');
  } finally { await ctx.stop(); }
});
