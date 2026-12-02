import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GeminiProvider } from '../../src/infrastructure/ai/GeminiProvider';
import { OpenAICompatibleProvider } from '../../src/infrastructure/ai/OpenAICompatibleProvider';
import { GoogleVisionOcrProvider, GeminiVisionProvider } from '../../src/infrastructure/vision/providers';
import { EvolutionApiGateway, parseEvolutionWebhook } from '../../src/infrastructure/whatsapp/EvolutionApiGateway';
import { FakeEvolutionApiServer } from '../../src/infrastructure/whatsapp/FakeEvolutionApiServer';
import { startTestApp } from '../helpers/testApp';

/** fetch mockado que grava as chamadas e devolve respostas no formato real das APIs. */
function mockFetch(responder: (url: string, init: any) => unknown, status = 200) {
  const calls: { url: string; init: any; body: any }[] = [];
  const f = (async (url: any, init: any) => { calls.push({ url: String(url), init, body: init?.body ? JSON.parse(init.body) : null }); return new Response(JSON.stringify(responder(String(url), init)), { status, headers: { 'content-type': 'application/json' } }); }) as typeof fetch;
  return { f, calls };
}

test('GeminiProvider: REST generateContent com x-goog-api-key, system separado, tools e imagem inline', async () => {
  const m = mockFetch(() => ({ candidates: [{ content: { parts: [{ text: 'Olá!' }, { functionCall: { name: 'send_pix', args: {} } }] } }], usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 8 } }));
  const g = new GeminiProvider('AIza-test', 'gemini-2.5-flash', m.f);
  const r = await g.generate({ system: 'SISTEMA', messages: [{ role: 'user', content: 'oi' }, { role: 'assistant', content: 'olá' }, { role: 'user', content: 'pix?' }], tools: [{ name: 'send_pix', description: 'x', parameters: { type: 'object', properties: {} } }], images: [{ mimeType: 'image/png', base64: 'AAAA' }], temperature: 0.2 });
  assert.equal(m.calls[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent');
  assert.equal(m.calls[0].init.headers['x-goog-api-key'], 'AIza-test');
  assert.equal(m.calls[0].body.systemInstruction.parts[0].text, 'SISTEMA');
  assert.deepEqual(m.calls[0].body.contents.map((c: any) => c.role), ['user', 'model', 'user']);
  assert.deepEqual(m.calls[0].body.contents[2].parts[1], { inlineData: { mimeType: 'image/png', data: 'AAAA' } });
  assert.equal(m.calls[0].body.tools[0].functionDeclarations[0].name, 'send_pix');
  assert.equal(m.calls[0].body.generationConfig.temperature, 0.2);
  assert.equal(r.text, 'Olá!'); assert.equal(r.toolCalls![0].name, 'send_pix'); assert.equal(r.usage.inputTokens, 120);
  const err = new GeminiProvider('AIza-test', 'x', mockFetch(() => ({ error: { message: 'API key not valid' } }), 400).f);
  await assert.rejects(err.generate({ system: 's', messages: [{ role: 'user', content: 'x' }] }), (e: any) => e.code === 'UPSTREAM' && !/AIza-test/.test(e.message));
});

test('GeminiProvider: modelo sobrecarregado (503) ou sem cota (429) → tenta outro modelo com a mesma chave', async () => {
  const calls: string[] = [];
  const f = (async (url: any) => {
    const u = String(url); calls.push(u.split('/models/')[1].split(':')[0]);
    const ok = u.includes('gemini-3.5-flash-lite');
    return new Response(JSON.stringify(ok ? { candidates: [{ content: { parts: [{ text: 'Oi! Procurando algum celular?' }] } }] } : { error: { message: 'high demand' } }), { status: ok ? 200 : 503, headers: { 'content-type': 'application/json' } });
  }) as any;
  const g = new GeminiProvider('AIza-test', 'gemini-3.1-flash-lite', f, 'https://generativelanguage.googleapis.com', 0);
  const r = await g.generate({ system: 's', messages: [{ role: 'user', content: 'oi' }] });
  assert.equal(r.text, 'Oi! Procurando algum celular?');
  assert.deepEqual(calls, ['gemini-3.1-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'], 'uma nova tentativa no modelo escolhido, depois o reserva');
  // modelo travado (sem resposta no prazo): cancela e vai para o reserva, sem esperar de novo no mesmo modelo
  const hung: string[] = [];
  const slow = (async (url: any, init: any) => {
    const m = String(url).split('/models/')[1].split(':')[0]; hung.push(m);
    if (m === 'gemini-3.5-flash-lite') return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('This operation was aborted'))));
  }) as any;
  const r2 = await new GeminiProvider('k', 'gemini-3.1-flash-lite', slow, 'https://x', 0, 50).generate({ system: 's', messages: [{ role: 'user', content: 'oi' }] });
  assert.equal(r2.text, 'ok');
  assert.deepEqual(hung, ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite']);
  // tudo fora do ar: no máximo 4 modelos e desiste (a conversa não espera a lista inteira)
  const all: string[] = [];
  const down = (async (url: any) => { all.push(String(url)); return new Response(JSON.stringify({ error: { message: 'high demand' } }), { status: 503, headers: { 'content-type': 'application/json' } }); }) as any;
  await assert.rejects(new GeminiProvider('k', 'gemini-3.5-flash', down, 'https://x', 0).generate({ system: 's', messages: [{ role: 'user', content: 'oi' }] }));
  assert.equal(new Set(all.map((u) => u.split('/models/')[1].split(':')[0])).size, 4);
  // modelo que recusa thinkingBudget (ex.: gemini-3.5-flash-lite): mesmo modelo, outro jeito de desligar o raciocínio
  const sent: any[] = [];
  const picky = (async (_url: any, init: any) => {
    const b = JSON.parse(init.body); sent.push(b.generationConfig.thinkingConfig ?? null);
    const bad = b.generationConfig.thinkingConfig?.thinkingBudget !== undefined;
    return new Response(JSON.stringify(bad ? { error: { message: 'Request contains an invalid argument.' } } : { candidates: [{ content: { parts: [{ text: 'Oi!' }] } }] }), { status: bad ? 400 : 200, headers: { 'content-type': 'application/json' } });
  }) as any;
  const r3 = await new GeminiProvider('k', 'gemini-3.5-flash-lite', picky, 'https://x', 0).generate({ system: 's', messages: [{ role: 'user', content: 'oi' }] });
  assert.equal(r3.text, 'Oi!');
  assert.deepEqual(sent, [{ thinkingBudget: 0 }, { thinkingLevel: 'minimal' }]);
  // erro que não é de carga (ex.: chave inválida) não troca de modelo
  const bad = (async () => new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400, headers: { 'content-type': 'application/json' } })) as any;
  await assert.rejects(new GeminiProvider('k', 'gemini-3.1-flash-lite', bad, 'https://x', 0).generate({ system: 's', messages: [{ role: 'user', content: 'oi' }] }), (e: any) => /400/.test(e.message));
});

test('OpenAICompatibleProvider: base URL configurável, Bearer e tool_calls', async () => {
  const m = mockFetch(() => ({ choices: [{ message: { content: 'Oi!', tool_calls: [{ function: { name: 'transfer_to_human', arguments: '{"reason":"pediu"}' } }] } }], usage: { prompt_tokens: 50, completion_tokens: 3 } }));
  const p = new OpenAICompatibleProvider('sk-test', 'llama-3.1-70b', 'https://api.groq.com/openai/v1', m.f);
  const r = await p.generate({ system: 'S', messages: [{ role: 'user', content: 'oi' }] });
  assert.equal(m.calls[0].url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(m.calls[0].init.headers.authorization, 'Bearer sk-test');
  assert.deepEqual(m.calls[0].body.messages[0], { role: 'system', content: 'S' });
  assert.equal(m.calls[0].body.model, 'llama-3.1-70b');
  assert.deepEqual(r.toolCalls, [{ name: 'transfer_to_human', args: { reason: 'pediu' } }]);
});

test('GoogleVisionOcrProvider: images:annotate com TEXT_DETECTION e LABEL_DETECTION', async () => {
  const m = mockFetch(() => ({ responses: [{ fullTextAnnotation: { text: 'Pix enviado\nR$ 349,90' }, labelAnnotations: [{ description: 'Receipt' }, { description: 'Text' }] }] }));
  const v = new GoogleVisionOcrProvider('vision-key', m.f);
  const r = await v.extract({ mimeType: 'image/png', base64: 'QUJD' });
  assert.equal(m.calls[0].url, 'https://vision.googleapis.com/v1/images:annotate');
  assert.deepEqual(m.calls[0].body.requests[0].features.map((f: any) => f.type), ['TEXT_DETECTION', 'LABEL_DETECTION']);
  assert.equal(m.calls[0].body.requests[0].image.content, 'QUJD');
  assert.equal(r.text, 'Pix enviado\nR$ 349,90'); assert.deepEqual(r.labels, ['Receipt', 'Text']);
});

test('GeminiVisionProvider: imagem inline e parse de DESCRICAO/TEXTO', async () => {
  const m = mockFetch(() => ({ candidates: [{ content: { parts: [{ text: 'DESCRICAO: foto de um tênis preto\nTEXTO: RUNNER PRO' }] } }] }));
  const v = new GeminiVisionProvider('AIza', 'gemini-2.5-flash', m.f);
  const r = await v.extract({ mimeType: 'image/jpeg', base64: 'Zm90bw==' });
  assert.equal(m.calls[0].body.contents[0].parts[1].inlineData.mimeType, 'image/jpeg');
  assert.equal(r.description, 'foto de um tênis preto'); assert.equal(r.text, 'RUNNER PRO');
});

test('factory: AI_PROVIDER do env, sobrescrita por loja e chave cifrada da loja', async () => {
  const m = mockFetch((url) => (url.includes('generativelanguage') ? { candidates: [{ content: { parts: [{ text: 'resposta do gemini' }] } }] } : { choices: [{ message: { content: 'resposta openai' } }] }));
  const t = await startTestApp({ seed: true, env: { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'AIza-env-key' }, fetchImpl: m.f });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const r1 = await o.post('/api/v1/ai/test', { message: 'Oi, tudo bem?' });
    assert.equal(r1.body.provider, 'gemini'); assert.equal(r1.body.reply, 'resposta do gemini');
    assert.equal(m.calls.at(-1)!.init.headers['x-goog-api-key'], 'AIza-env-key');
    // por loja: OpenAI-compatible com chave própria
    await o.put('/api/v1/ai/providers', { provider: 'openai_compatible', model: 'gpt-4o-mini', apiKey: 'sk-loja-9876', baseUrl: 'https://llm.example.com/v1' });
    const r2 = await o.post('/api/v1/ai/test', { message: 'Oi, tudo bem?' });
    assert.equal(r2.body.provider, 'openai_compatible');
    assert.equal(m.calls.at(-1)!.url, 'https://llm.example.com/v1/chat/completions');
    assert.equal(m.calls.at(-1)!.init.headers.authorization, 'Bearer sk-loja-9876');
    // a saída do modelo passa pelo validador (preço divergente é bloqueado)
    const bad = mockFetch(() => ({ candidates: [{ content: { parts: [{ text: 'O Runner Pro preto 38 sai por R$ 99,90 hoje!' }] } }] }));
    const t2 = await startTestApp({ seed: true, env: { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k'.repeat(20) }, fetchImpl: bad.f });
    try {
      const o2 = t2.client(); await o2.login('larissa@lojaaurora.com.br', 'Recupera@2026');
      const r3 = await o2.post('/api/v1/ai/test', { message: 'Quanto está o Runner Pro preto 38?' });
      assert.equal(r3.body.blocked, true); assert.match(r3.body.violations[0], /diverge/);
      assert.match(r3.body.reply, /confirmar essa informação/);
      // prompt de sistema separado do texto do cliente
      const call = bad.calls.at(-1)!.body;
      assert.ok(!call.systemInstruction.parts[0].text.includes('Quanto está o Runner Pro preto 38?'));
      assert.equal(call.contents.at(-1).parts[0].text, 'Quanto está o Runner Pro preto 38?');
    } finally { await t2.stop(); }
  } finally { await t.stop(); }
});

test('EvolutionApiGateway contra o FakeEvolutionApiServer (endpoints v2 e header apikey)', async () => {
  const fake = await new FakeEvolutionApiServer('global-key').start();
  try {
    const gw = new EvolutionApiGateway(fake.url, 'global-key');
    const c = await gw.createInstance('rf-x', 'http://127.0.0.1:1/hook');
    assert.ok(c.token && c.qr);
    assert.equal(await gw.getStatus('rf-x'), 'connecting');
    fake.instances.get('rf-x')!.state = 'open';
    assert.equal(await gw.getStatus('rf-x'), 'open');
    const s = await gw.sendText('rf-x', '+5585988124471', 'oi');
    assert.ok(s.externalId); assert.equal(fake.sent[0].number, '5585988124471');
    await gw.disconnect('rf-x');
    assert.equal(await gw.getStatus('rf-x'), 'close');
    assert.deepEqual(fake.requests.map((r) => r.path), ['/instance/create', '/instance/connectionState/rf-x', '/instance/connectionState/rf-x', '/message/sendText/rf-x', '/instance/logout/rf-x', '/instance/connectionState/rf-x']);
    assert.ok(fake.requests.every((r) => r.apikey === 'global-key'));
    await assert.rejects(new EvolutionApiGateway(fake.url, 'errada').getStatus('rf-x'), /401/);
    // parse dos eventos do webhook
    const evs = parseEvolutionWebhook({ event: 'messages.upsert', instance: 'rf-x', data: { key: { remoteJid: '120363@g.us', id: 'G' }, message: { conversation: 'grupo' } } });
    assert.equal(evs.length, 0, 'mensagens de grupo são ignoradas');
    assert.equal(parseEvolutionWebhook({ event: 'CONNECTION_UPDATE', instance: 'rf-x', data: { state: 'open' } })[0].kind, 'connection');
    assert.equal(parseEvolutionWebhook({ event: 'qrcode.updated', instance: 'rf-x', data: { qrcode: { base64: 'data:x' } } })[0].kind, 'qr');
  } finally { await fake.stop(); }
});
