import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { tick } from '../../src/application/jobs/runDueJobs';
import { enterQueue } from '../../src/application/conversations/ops';

const INST = 'rf-t_aurora';
const T = 't_aurora';
const OGG = Buffer.from('OggS fake audio').toString('base64');
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9]).toString('base64');

/** IA de mentira que pede uma ferramenta na primeira chamada e responde texto na segunda. */
function scriptedAI(d: any, tool: { name: string; args: Record<string, unknown> } | null, text: string) {
  (d.llm as any).forTenant = () => ({
    name: 'roteiro',
    generate: async (req: any) => (req.tools && tool ? { text: '', toolCalls: [tool], usage: { inputTokens: 1, outputTokens: 1 } } : { text, toolCalls: [], usage: { inputTokens: 1, outputTokens: 1 } }),
  });
}

test('biblioteca de áudios: sobe, lista por categoria e a IA manda "vou conferir no estoque" antes do texto (sem repetir)', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const up = await owner.post('/api/v1/audios', { category: 'conferindo_estoque', name: 'Conferindo', mime: 'audio/ogg', dataBase64: OGG, durationMs: 2500, transcript: 'Vou conferir no estoque' });
    assert.equal(up.status, 201, JSON.stringify(up.body));
    assert.equal((await owner.post('/api/v1/audios', { category: 'inventada', mime: 'audio/ogg', dataBase64: OGG })).status, 400);
    const lib = await owner.get('/api/v1/audios');
    const cat = lib.body.categories.find((c: any) => c.key === 'conferindo_estoque');
    assert.equal(cat.clips.length, 1);
    assert.equal((await fetch(ctx.base + cat.clips[0].url)).status, 200, 'link assinado abre o áudio');

    const sku = d.repos.products.all(T)[0].sku;
    scriptedAI(d, { name: 'check_stock', args: { sku } }, 'Temos sim! Quer que eu separe?\n\nTambém tenho em outra cor.');
    const r = await ctx.fake.receive(INST, '5511911112222', 'tem o tênis?', 'Ana');
    assert.equal(r.body.results[0].replied, true);
    const mine = ctx.fake.sent.filter((s) => s.number === '5511911112222');
    assert.ok(mine[0].audio, 'áudio primeiro');
    assert.deepEqual(mine.slice(1).map((s) => s.text), ['Temos sim! Quer que eu separe?', 'Também tenho em outra cor.'], 'texto em duas mensagens');
    const conv = d.repos.conversations.get(T, r.body.results[0].conversationId)!;
    assert.equal(d.repos.conversations.messages(T, conv.id).filter((m) => m.kind === 'audio').length, 1);

    await ctx.fake.receive(INST, '5511911112222', 'e no 40?', 'Ana');
    assert.equal(ctx.fake.sent.filter((s) => s.number === '5511911112222' && s.audio).length, 1, 'mesma categoria não repete na conversa');

    const det = await owner.get(`/api/v1/conversations/${conv.id}`);
    assert.ok(det.body.messages.find((m: any) => m.kind === 'audio').audioUrl, 'painel recebe link para ouvir');
  } finally { await ctx.stop(); }
});

test('foto do produto: a IA pede e a foto vai depois do texto, com nome e preço', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const p = d.repos.products.all(T)[0];
    const up = await owner.post(`/api/v1/products/${p.id}/image`, { mime: 'image/jpeg', dataBase64: JPG });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    assert.ok((await owner.get('/api/v1/products?limit=200')).body.items.find((x: any) => x.id === p.id).image);
    scriptedAI(d, { name: 'send_product_photo', args: { sku: p.sku } }, 'Claro! Olha ele aqui.');
    const r = await ctx.fake.receive(INST, '5511933334444', 'manda foto', 'Bia');
    const mine = ctx.fake.sent.filter((s) => s.number === '5511933334444');
    assert.equal(mine[mine.length - 2].text, 'Claro! Olha ele aqui.');
    assert.equal(mine[mine.length - 1].media, JPG);
    assert.match(mine[mine.length - 1].caption!, new RegExp(p.name.replace(/[()]/g, '.')));
    const msgs = d.repos.conversations.messages(T, r.body.results[0].conversationId);
    assert.ok(msgs.some((m) => m.kind === 'image' && m.meta.productId === p.id));
  } finally { await ctx.stop(); }
});

test('foto do produto: vale para as outras numerações da mesma cor (não para outra cor) e pode ser removida', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const [a, b, c] = d.repos.products.all(T);
    d.repos.products.update({ ...a, name: 'Tênis Teste preto 38', model: 'Tênis Teste' });
    d.repos.products.update({ ...b, name: 'Tênis Teste preto 39', model: 'Tênis Teste' });
    d.repos.products.update({ ...c, name: 'Tênis Teste azul 38', model: 'Tênis Teste' });
    const list = async () => (await owner.get('/api/v1/products?limit=200')).body.items;
    const ga = (await list()).find((x: any) => x.id === a.id).photoGroup;
    assert.deepEqual(ga, { label: 'Tênis Teste preto', otherSizes: ['39'] }, 'só a outra numeração da mesma cor');
    // foto só da cor azul
    await owner.post(`/api/v1/products/${c.id}/image`, { mime: 'image/png', dataBase64: JPG });
    // preto 38 → também no preto 39
    const up = await owner.post(`/api/v1/products/${a.id}/image`, { mime: 'image/jpeg', dataBase64: JPG, applyToSizes: true });
    assert.equal(up.status, 200, JSON.stringify(up.body)); assert.equal(up.body.applied, 2);
    let items = await list();
    assert.ok(items.find((x: any) => x.id === b.id).image, 'a outra numeração ganhou a foto');
    assert.equal(d.repos.media.getProductImage(T, c.id)!.mime, 'image/png', 'a outra cor não muda');
    // formato errado e remoção
    assert.equal((await owner.post(`/api/v1/products/${a.id}/image`, { mime: 'image/gif', dataBase64: JPG })).status, 400);
    assert.equal((await owner.del(`/api/v1/products/${b.id}/image`)).status, 200);
    items = await list();
    assert.equal(items.find((x: any) => x.id === b.id).image, null);
    assert.ok(items.find((x: any) => x.id === a.id).image, 'remover de uma numeração não tira das outras');
  } finally { await ctx.stop(); }
});

test('fluxo: etapa "Enviar áudio" sorteia um áudio da categoria', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    await owner.post('/api/v1/audios', { category: 'follow_up', name: 'Oi de novo', mime: 'audio/ogg', dataBase64: OGG, durationMs: 3000 });
    const r = await ctx.fake.receive(INST, '5511955556666', 'oi', 'Caio');
    const before = ctx.fake.sent.filter((s) => s.audio).length;
    d.uow.transaction(() => {
      const c = d.repos.conversations.get(T, r.body.results[0].conversationId)!;
      enterQueue(d, c, { id: 'q_x', tenantId: T, key: 'x', name: 'X', color: 'var(--or)', summary: '', position: 9, active: true, marksRecovery: false, conditions: [{ join: 'SE', field: 'any', op: 'exists', value: '' }], steps: [{ when: 'Na hora', action: 'send_audio', what: 'Áudio', detail: 'follow_up' }] });
    });
    await tick(d);
    assert.equal(ctx.fake.sent.filter((s) => s.audio).length, before + 1);
  } finally { await ctx.stop(); }
});

test('etiquetas: cria com nome e cor, marca a conversa e aparece na lista', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const t1 = await owner.post('/api/v1/tags', { name: 'Cliente quente', color: 'var(--or)' });
    assert.equal(t1.status, 201);
    assert.equal((await owner.post('/api/v1/tags', { name: 'cliente QUENTE' })).status, 409, 'nome único');
    const conv = (await owner.get('/api/v1/conversations')).body.items[0];
    const set = await owner.put(`/api/v1/conversations/${conv.id}/tags`, { tagIds: [t1.body.id, 'tag_inexistente'] });
    assert.deepEqual(set.body.tags.map((t: any) => [t.name, t.color]), [['Cliente quente', 'var(--or)']]);
    const list = (await owner.get('/api/v1/conversations')).body.items.find((x: any) => x.id === conv.id);
    assert.deepEqual(list.tags.map((t: any) => t.name), ['Cliente quente']);
    assert.equal((await owner.get(`/api/v1/conversations/${conv.id}`)).body.tags.length, 1);
    await owner.del(`/api/v1/tags/${t1.body.id}`);
    assert.equal((await owner.get(`/api/v1/conversations/${conv.id}`)).body.tags.length, 0);
  } finally { await ctx.stop(); }
});
