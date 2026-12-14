import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { runDueJobs } from '../../src/application/jobs/runDueJobs';

const T = 't_aurora';
const INST = 'rf-t_aurora';
const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42 vídeo de demonstração do rastreador'), Buffer.alloc(4000, 7)]);

test('galeria de mídia: sobe com descrição, a IA envia pelo contexto e a etapa da fila envia com a mensagem escolhida', async () => {
  const ctx = await startTestApp({ seed: true });
  try {
    const d = ctx.app.deps;
    const owner = ctx.client(); await owner.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const bia = ctx.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');

    // sobe o vídeo (só a dona); formato e tamanho conferidos
    assert.equal((await bia.post('/api/v1/media-library', { name: 'x', mime: 'video/mp4', dataBase64: mp4.toString('base64') })).status, 403);
    assert.equal((await owner.post('/api/v1/media-library', { name: 'x', mime: 'application/zip', dataBase64: mp4.toString('base64') })).status, 400);
    const up = await owner.post('/api/v1/media-library', { name: 'Demonstração do rastreador', description: 'Vídeo mostrando como funciona o rastreador no caminhão; enviar quando perguntarem como funciona', mime: 'video/mp4', dataBase64: mp4.toString('base64') });
    assert.equal(up.status, 201, JSON.stringify(up.body));
    assert.equal(up.body.kind, 'video'); assert.equal(up.body.size, mp4.length);
    const list = await bia.get('/api/v1/media-library');
    assert.equal(list.body.items.length, 1, 'a equipe vê a galeria');
    // o link toca o vídeo, inclusive em pedaços (avançar no player)
    const full = await fetch(ctx.base + up.body.url);
    assert.equal(full.status, 200); assert.equal(full.headers.get('content-type'), 'video/mp4');
    const part = await fetch(ctx.base + up.body.url, { headers: { range: 'bytes=0-99' } });
    assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), `bytes 0-99/${mp4.length}`);
    assert.equal(Buffer.from(await part.arrayBuffer()).length, 100);

    // a IA vê a galeria no prompt e envia o vídeo quando o cliente pergunta como funciona
    const before = ctx.fake.sent.length;
    const r = await ctx.fake.receive(INST, '5585977770001', 'Tem algum vídeo mostrando como funciona o rastreador?', 'Caio');
    const convId = r.body.results[0].conversationId;
    const media = ctx.fake.sent.slice(before).find((s) => s.mediatype === 'video');
    assert.ok(media, 'vídeo enviado pelo WhatsApp');
    assert.equal(media!.caption, 'Olha o Demonstração do rastreador');
    assert.equal(Buffer.from(String(media!.media), 'base64').length, mp4.length);
    const det = await owner.get(`/api/v1/conversations/${convId}`);
    const vm = det.body.messages.find((m: any) => m.kind === 'video');
    assert.equal(vm.direction, 'out_ai'); assert.ok(vm.videoUrl, 'o painel mostra o vídeo enviado');
    // não repete a mesma mídia na conversa
    const before2 = ctx.fake.sent.length;
    await ctx.fake.receive(INST, '5585977770001', 'manda o vídeo de novo?', 'Caio');
    assert.equal(ctx.fake.sent.slice(before2).filter((s) => s.mediatype === 'video').length, 0);

    // etapa "Enviar mídia" no fluxo: mídia + mensagem escolhidas
    const flow = await owner.get('/api/v1/flow');
    assert.deepEqual(flow.body.catalog.library, [{ id: up.body.id, name: 'Demonstração do rastreador', kind: 'video' }]);
    const g = flow.body.graph;
    const recQueue = g.nodes.find((n: any) => n.type === 'queue' && /recupera/i.test(n.data.name));
    const firstStep = g.edges.find((e: any) => e.from === recQueue.id);
    let node = g.nodes.find((n: any) => n.id === firstStep.to);
    while (node.type !== 'action') node = g.nodes.find((n: any) => n.id === g.edges.find((e: any) => e.from === node.id).to);
    node.data = { action: 'send_media', label: '', detail: 'Veja como fica o rastreador instalado', mediaId: '' };
    const bad = await owner.put('/api/v1/flow', { graph: g });
    assert.ok(bad.status === 400 || bad.body.issues?.length, 'sem escolher a mídia não salva');
    node.data.mediaId = up.body.id;
    const ok = await owner.put('/api/v1/flow', { graph: g });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const tr = await owner.post('/api/v1/conversations/c_rafael/transfer', { to: `queue:${ok.body.queues.find((q: any) => /recupera/i.test(q.name)).key}` });
    assert.equal(tr.status, 200, JSON.stringify(tr.body));
    const job = d.repos.jobs.pendingForConversation(T, 'c_rafael').find((j) => j.payload.action === 'send_media');
    assert.ok(job, 'etapa de mídia agendada');
    assert.equal(job!.payload.media, up.body.id);
    d.repos.jobs.reschedule(job!.id, ctx.clock.now() - 1000); // a etapa vence agora (loja aberta)
    const before3 = ctx.fake.sent.length;
    await runDueJobs(d);
    const sent = ctx.fake.sent.slice(before3).find((s) => s.mediatype === 'video');
    assert.ok(sent, 'a etapa enviou o vídeo');
    assert.equal(sent!.caption, 'Veja como fica o rastreador instalado');
    assert.equal(sent!.number, '5585997335120');

    // editar e remover
    assert.equal((await owner.patch(`/api/v1/media-library/${up.body.id}`, { aiEnabled: false })).body.aiEnabled, false);
    assert.equal((await owner.req('DELETE', `/api/v1/media-library/${up.body.id}`)).status, 200);
    assert.equal((await owner.get('/api/v1/media-library')).body.items.length, 0);
  } finally { await ctx.stop(); }
});
