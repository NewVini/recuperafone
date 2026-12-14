import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, chromium, DESKTOP, MOBILE, login } from './helpers.mjs';

const CHROME = process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
let srv, b;
// microfone de mentira: o Chrome gera um tom no lugar da voz
before(async () => { srv = await startServer(); b = await chromium.launch({ executablePath: CHROME, args: ['--disable-gpu', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

test('conversa: o atendente grava um áudio, descarta, grava de novo e envia; o áudio aparece com o player', async () => {
  const ctx = await b.newContext({ ...DESKTOP, permissions: ['microphone'] }); const page = await ctx.newPage();
  await login(page, srv.base, 'larissa@lojaaurora.com.br', 'Recupera@2026'); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/conversas/c_rafael`);
  // campo vazio: o microfone fica no lugar do enviar; com texto, volta o enviar
  const mic = page.getByRole('button', { name: 'Gravar áudio' });
  await mic.waitFor();
  await page.getByPlaceholder(/Escreva para intervir/).fill('oi');
  await page.getByRole('button', { name: 'Enviar', exact: true }).waitFor();
  await page.getByPlaceholder(/Escreva para intervir/).fill('');
  // gravar e descartar
  await mic.click();
  const bar = page.getByRole('group', { name: 'Gravando áudio' });
  await bar.waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'e2e/out/audio-gravando.png' });
  await bar.getByRole('button', { name: 'Descartar áudio' }).click();
  await bar.waitFor({ state: 'detached' });
  // gravar e enviar
  const before = await page.locator('.msg-out [data-testid="audio-player"]').count();
  await page.getByRole('button', { name: 'Gravar áudio' }).click();
  await bar.waitFor();
  await page.waitForTimeout(1600);
  await bar.getByRole('button', { name: 'Enviar áudio' }).click();
  await bar.waitFor({ state: 'detached', timeout: 15000 });
  await page.waitForFunction((n) => document.querySelectorAll('.msg-out [data-testid="audio-player"]').length > n, before, { timeout: 15000 });
  const last = page.locator('.msg-out').last();
  await last.getByRole('button', { name: /Tocar o áudio enviado/ }).waitFor();
  await page.screenshot({ path: 'e2e/out/audio-enviado.png' });
  // saiu pelo WhatsApp (sem a marca de falha) e o player tem o arquivo gravado
  assert.equal(await last.locator('[title="Não foi possível enviar pelo WhatsApp"]').count(), 0);
  assert.equal(await last.getByText('Você').count() + await last.getByText(/Larissa/).count() > 0, true);
  await ctx.close();
});
