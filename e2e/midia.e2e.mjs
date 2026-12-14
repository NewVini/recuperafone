import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, MOBILE, login } from './helpers.mjs';

const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'];
let srv, b;
// sem chave do Gemini: o servidor usa o "ouvido" e o "olho" simulados (determinísticos)
before(async () => { srv = await startServer({ GEMINI_API_KEY: '', GOOGLE_VISION_API_KEY: '' }); b = await browser(); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

/** Mensagem do cliente chegando pelo webhook da Evolution (como o WhatsApp do servidor entrega). */
async function inbound(id, phone, name, message) {
  const r = await fetch(`${srv.base}/api/v1/webhooks/whatsapp/a0r0r4d3m0k3y000000000aa`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'messages.upsert', instance: 'rf-t_aurora', apikey: 'evo-token-t_aurora', data: { key: { remoteJid: `${phone}@s.whatsapp.net`, fromMe: false, id }, pushName: name, message, messageTimestamp: Math.floor(Date.now() / 1000) } }) });
  const body = await r.json();
  assert.equal(r.status, 200, JSON.stringify(body));
  return body.results[0].conversationId;
}

test('áudio e foto do cliente: a conversa mostra o que foi falado (com o áudio para ouvir) e a foto com o que ela é', async () => {
  const voice = Buffer.from('OggS fake\nFALA: Boa tarde, vocês consertam tela de Galaxy S23?\n').toString('base64');
  const conv = await inbound('E2E-AUD-1', '5585966660001', 'Rogério Nunes', { audioMessage: { mimetype: 'audio/ogg; codecs=opus', seconds: 6, ptt: true }, base64: voice });
  const photo = Buffer.from('\x89PNG comprovante PIX R$ 89,90').toString('base64');
  await inbound('E2E-IMG-1', '5585966660001', 'Rogério Nunes', { imageMessage: { mimetype: 'image/png' }, base64: photo });

  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/conversas/${conv}`);
  const audio = page.locator('[data-audio]').first();
  await audio.getByText('Áudio · transcrito · 0:06').waitFor();
  await audio.getByText('Boa tarde, vocês consertam tela de Galaxy S23?').waitFor();
  const src = await audio.locator('audio').getAttribute('src');
  assert.ok(src && src.includes('/api/v1/media/messages/'), 'player do áudio do cliente');
  const f = await page.request.get(srv.base + src);
  assert.equal(f.status(), 200); assert.equal(f.headers()['content-type'], 'audio/ogg');
  // a foto aparece na conversa com o que ela é
  const img = page.getByRole('img', { name: 'Foto enviada pelo cliente' });
  await img.waitFor();
  await page.getByText(/comprovante de pagamento pix/).first().waitFor();
  await page.screenshot({ path: 'e2e/out/conversa-audio-foto.png' });
  await ctx.close();

  // celular: mesmo balão
  const c2 = await b.newContext(MOBILE); const m = await c2.newPage();
  await login(m, srv.base, ...OWNER); await m.waitForURL(/#\/painel/);
  await m.goto(`${srv.base}/#/conversas/${conv}`);
  await m.locator('[data-audio]').first().getByText('Boa tarde, vocês consertam tela de Galaxy S23?').waitFor();
  await m.screenshot({ path: 'e2e/out/conversa-audio-celular.png' });
  await c2.close();
});

test('configuração da IA: a dona liga e desliga "ouvir os áudios do cliente"', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Assistente de IA' }).click();
  const ai = page.getByTestId('ai-config');
  await ai.getByRole('tab', { name: 'Imagem e áudio' }).click();
  const sw = ai.getByRole('switch', { name: 'Ouvir os áudios do cliente' });
  await sw.waitFor();
  assert.equal(await sw.getAttribute('aria-checked'), 'true');
  await sw.click();
  assert.equal(await sw.getAttribute('aria-checked'), 'false');
  await ai.getByRole('switch', { name: 'Entender imagens enviadas pelo cliente' }).waitFor();
  await ai.getByRole('button', { name: 'Salvar ajustes da IA' }).click();
  await page.getByText('Configuração da IA salva').waitFor();
  const tok = (await (await fetch(srv.base + '/api/v1/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER[0], password: OWNER[1] }) })).json()).accessToken;
  const prof = await (await fetch(srv.base + '/api/v1/ai/profile', { headers: { authorization: `Bearer ${tok}` } })).json();
  assert.equal(prof.audioToText.enabled, false, 'salvou: não transcreve mais');
  await page.screenshot({ path: 'e2e/out/config-audio.png' });
  await ctx.close();
});
