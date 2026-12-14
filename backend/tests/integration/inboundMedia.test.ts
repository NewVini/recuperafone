import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { GeminiAudioProvider } from '../../src/infrastructure/vision/providers';
import { parseEvolutionWebhook } from '../../src/infrastructure/whatsapp/EvolutionApiGateway';

const INST = 'rf-t_aurora';
const PASS = 'Recupera@2026';
/** "áudio" de teste: o simulador ouve o que vem depois de FALA: */
const voice = (fala: string) => Buffer.from(`OggS\u0000fake-opus\nFALA: ${fala}\n`).toString('base64');

test('áudio do cliente: a IA ouve (transcrição), responde ao que foi falado e a loja ouve no painel', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    const before = t.fake.sent.length;
    const r = await t.fake.receiveAudio(INST, '5585977776666', { base64: voice('Oi, vocês têm o iPhone 13 de 128 giga?'), seconds: 5 }, 'Paulo Henrique');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const convId = r.body.results[0].conversationId;
    const c = await o.get(`/api/v1/conversations/${convId}`);
    const m = c.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m.kind, 'audio');
    assert.equal(m.text, 'Oi, vocês têm o iPhone 13 de 128 giga?', 'a transcrição vira o texto da mensagem');
    assert.equal(m.label, 'Áudio transcrito');
    assert.equal(m.meta.audio.seconds, 5);
    assert.ok(m.audioUrl, 'link para ouvir no painel');
    // o link assinado toca o arquivo (sem token: é a assinatura que vale)
    const f = await fetch(t.base + m.audioUrl);
    assert.equal(f.status, 200);
    assert.equal(f.headers.get('content-type'), 'audio/ogg');
    assert.match(Buffer.from(await f.arrayBuffer()).toString('utf8'), /FALA: Oi, vocês/);
    assert.equal((await fetch(t.base + m.audioUrl.replace(/s=[0-9a-f]+/, 's=' + '0'.repeat(32)))).status, 404, 'assinatura errada não abre');
    // a IA respondeu (ao texto falado) e a lista mostra o que foi dito
    assert.ok(t.fake.sent.length > before, 'a IA respondeu o áudio');
    assert.match(t.app.deps.repos.conversations.get('t_aurora', convId)!.lastInboundText ?? '', /^🎤 Oi, vocês têm o iPhone 13/, 'prévia da última fala do cliente');

    // áudio sem fala: não inventa, marca como sem transcrição
    const r2 = await t.fake.receiveAudio(INST, '5585977775555', { base64: Buffer.from('OggS só ruído').toString('base64') }, 'Rui');
    const c2 = await o.get(`/api/v1/conversations/${r2.body.results[0].conversationId}`);
    const m2 = c2.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m2.text, '[Áudio sem transcrição]'); assert.equal(m2.label, 'Áudio');

    // a loja desliga "ouvir áudios": o áudio chega, fica para ouvir, mas não é transcrito
    assert.equal((await o.put('/api/v1/ai/profile', { audioToText: { enabled: false } })).status, 200);
    const r3 = await t.fake.receiveAudio(INST, '5585977774444', { base64: voice('quero trocar a tela') }, 'Ana');
    const m3 = (await o.get(`/api/v1/conversations/${r3.body.results[0].conversationId}`)).body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m3.text, '[Áudio sem transcrição]'); assert.ok(m3.audioUrl);
    assert.equal((await o.get('/api/v1/ai/profile')).body.audioToText.enabled, false);
  } finally { await t.stop(); }
});

test('foto do cliente: a IA entende o que é e a loja vê a foto no painel', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', PASS);
    const png = Buffer.from('\x89PNG fake comprovante PIX R$ 150,00').toString('base64');
    const r = await t.fake.receive(INST, '5585977773333', '', 'Bruna', { base64: png, mimetype: 'image/png' });
    const c = await o.get(`/api/v1/conversations/${r.body.results[0].conversationId}`);
    const m = c.body.messages.find((x: any) => x.direction === 'in');
    assert.equal(m.kind, 'image');
    assert.match(m.text, /comprovante de pagamento pix/);
    assert.ok(m.imageUrl);
    const f = await fetch(t.base + m.imageUrl);
    assert.equal(f.status, 200); assert.equal(f.headers.get('content-type'), 'image/png');
  } finally { await t.stop(); }
});

test('Gemini ouve o áudio: arquivo inline, sem "codecs" no tipo, e "[sem fala]" vira vazio', async () => {
  const calls: any[] = [];
  const reply = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  let next = 'Tem capinha para o A54?';
  const f = (async (url: any, init: any) => { calls.push({ url: String(url), body: JSON.parse(init.body), headers: init.headers }); return reply(next); }) as typeof fetch;
  const g = new GeminiAudioProvider('k-123', 'gemini-2.5-flash', f);
  const r = await g.transcribe({ mimeType: 'audio/ogg; codecs=opus', base64: 'AAAA' });
  assert.equal(r.text, 'Tem capinha para o A54?');
  assert.match(calls[0].url, /models\/gemini-2\.5-flash:generateContent$/);
  assert.equal(calls[0].headers['x-goog-api-key'], 'k-123');
  const part = calls[0].body.contents[0].parts[1].inlineData;
  assert.deepEqual(part, { mimeType: 'audio/ogg', data: 'AAAA' });
  next = '[sem fala]';
  assert.equal((await g.transcribe({ mimeType: 'audio/ogg', base64: 'AAAA' })).text, '');

  // modelo que não aceita orçamento de raciocínio 0 ("invalid argument"): tenta nível mínimo e, depois, sem configurar
  const seen: any[] = [];
  const picky = (async (_url: any, init: any) => {
    const b = JSON.parse(init.body); seen.push(b.generationConfig.thinkingConfig ?? null);
    if (b.generationConfig.thinkingConfig) return new Response(JSON.stringify({ error: { code: 400, message: 'Request contains an invalid argument.' } }), { status: 400, headers: { 'content-type': 'application/json' } });
    return reply('Vocês abrem domingo?');
  }) as typeof fetch;
  const r2 = await new GeminiAudioProvider('k', 'gemini-3.5-flash', picky).transcribe({ mimeType: 'audio/ogg', base64: 'AAAA' });
  assert.equal(r2.text, 'Vocês abrem domingo?');
  assert.deepEqual(seen, [{ thinkingBudget: 0 }, { thinkingLevel: 'minimal' }, null]);

  // modelo ocupado (503): tenta outro modelo com a mesma chave
  const urls: string[] = [];
  const busy = (async (url: any) => {
    urls.push(String(url));
    if (/gemini-3\.5-flash:/.test(String(url))) return new Response(JSON.stringify({ error: { code: 503, message: 'high demand' } }), { status: 503, headers: { 'content-type': 'application/json' } });
    return reply('Tem película 3D?');
  }) as typeof fetch;
  const r3 = await new GeminiAudioProvider('k', 'gemini-3.5-flash', busy).transcribe({ mimeType: 'audio/ogg', base64: 'AAAA' });
  assert.equal(r3.text, 'Tem película 3D?');
  assert.match(urls[0]!, /gemini-3\.5-flash:/); assert.match(urls[urls.length - 1]!, /gemini-3\.5-flash-lite:/);
});

test('webhook da Evolution: mensagem de voz chega com o arquivo e a duração', () => {
  const [ev] = parseEvolutionWebhook({ event: 'messages.upsert', instance: 'x', data: { key: { remoteJid: '5585911112222@s.whatsapp.net', id: 'A1', fromMe: false }, message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', seconds: 7, ptt: true }, base64: 'T2dnUw==' }, messageTimestamp: 1 } }) as any[];
  assert.equal(ev.text, '[Áudio]');
  assert.deepEqual(ev.audio, { mimeType: 'audio/ogg; codecs=opus', seconds: 7, ptt: true, base64: 'T2dnUw==' });
});
