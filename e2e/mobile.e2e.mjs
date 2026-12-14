import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, browser, MOBILE, login } from './helpers.mjs';

let srv, b;
before(async () => { srv = await startServer(); b = await browser(); });
after(async () => { await b?.close(); await srv?.stop(); });

test('mobile: cadastro → onboarding (plano, chip por QR, IA, estoque, pronto) → painel', async () => {
  const ctx = await b.newContext(MOBILE);
  const page = await ctx.newPage();
  await page.goto(`${srv.base}/#/cadastro`);
  await page.getByLabel('Seu nome').fill('Marina Teste');
  await page.getByLabel('Nome da loja').fill('Loja Marina');
  await page.getByLabel('WhatsApp para contato').fill('(85) 99876-5432');
  await page.getByLabel('E-mail').fill('marina@teste.com.br');
  await page.getByLabel('Senha').fill('Marina@2026');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/#\/onboarding\/plano/);
  await page.getByRole('radio', { name: /Start/ }).click();
  await page.getByRole('button', { name: /Continuar com Start/ }).click();
  await page.waitForURL(/#\/onboarding\/chip/);
  // QR da Evolution API (fake): a leitura é simulada pelo botão que só existe com o servidor fake
  await page.getByAltText('QR code para conectar o WhatsApp').waitFor();
  await page.getByRole('button', { name: 'Simular leitura do QR code' }).click();
  await page.getByText('Chip conectado').waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/#\/onboarding\/ia/);
  await page.getByRole('radio', { name: 'Formal' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/#\/onboarding\/estoque/);
  await page.getByRole('radio', { name: 'Depois' }).click();
  await page.getByRole('button', { name: 'Pular por agora' }).click();
  await page.waitForURL(/#\/onboarding\/pronto/);
  await page.getByText('Tudo pronto, Marina!').waitFor();
  await page.getByRole('button', { name: 'Ir para o painel' }).click();
  await page.waitForURL(/#\/painel/);
  await page.getByText('Olá, Loja Marina').waitFor();
  await ctx.close();
});

test('mobile: conversas com filtros de status, chat em tempo real, marcar em recuperação e venda recuperada', async () => {
  const ctx = await b.newContext(MOBILE);
  const page = await ctx.newPage();
  await login(page, srv.base, 'larissa@lojaaurora.com.br', 'Recupera@2026');
  await page.waitForURL(/#\/painel/);
  await page.getByRole('link', { name: 'Conversas' }).click();
  await page.getByText('Carla Mendes').first().waitFor();
  await page.getByRole('tab', { name: /Recuperadas/ }).click();
  await page.getByText('Rafael Souza').waitFor({ state: 'detached' });
  await page.getByText('Diego Alves').waitFor();
  assert.equal(await page.getByText('Juliana Prado').count(), 0);
  await page.getByRole('tab', { name: /^Em recuperação(?! \(fila\))/ }).click(); // a aba de status (a fila homônima vira "(fila)")
  await page.getByText('Diego Alves').waitFor({ state: 'detached' });
  await page.getByText('Juliana Prado').waitFor();
  await page.getByRole('tab', { name: /Todas/ }).click();
  await page.getByText('Marcos Lima').click();
  await page.waitForURL(/#\/conversas\/c_marcos/);
  await page.getByText('Qual o prazo de entrega para Fortaleza?').waitFor();
  await page.waitForTimeout(2500);
  // mensagem do cliente chegando pelo webhook da Evolution API aparece sozinha (SSE)
  const r = await fetch(`${srv.base}/api/v1/webhooks/whatsapp/a0r0r4d3m0k3y000000000aa`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ event: 'messages.upsert', instance: 'rf-t_aurora', apikey: 'evo-token-t_aurora', data: { key: { remoteJid: '5585984557702@s.whatsapp.net', fromMe: false, id: 'E2E-1' }, pushName: 'Marcos Lima', message: { conversation: 'Consigo receber amanhã?' } } }) });
  assert.equal(r.status, 200);
  await page.getByText('Consigo receber amanhã?').waitFor({ timeout: 10000 });
  // status no cabeçalho do chat: Em recuperação → venda recuperada
  await page.getByRole('radio', { name: 'Em recuperação' }).click();
  await page.locator('[role=radio][aria-checked=true]', { hasText: 'Em recuperação' }).waitFor();
  await page.getByRole('button', { name: 'Marcar venda recuperada feita' }).click();
  const dlg = page.getByRole('dialog', { name: 'Marcar venda recuperada' });
  await dlg.getByRole('combobox', { name: 'Produto' }).click();
  await page.getByRole('option', { name: 'Slide Comfort preto 39 · R$ 119,90 · 4 un.' }).click();
  await dlg.getByRole('button', { name: 'Confirmar venda' }).click();
  await page.getByText('Venda recuperada · R$ 119,90').waitFor();
  await page.getByText('Pagamento confirmado · venda recuperada').waitFor();
  // ficha do cliente mostra o status
  await page.getByRole('link', { name: 'Ficha do cliente' }).click();
  await page.getByText('Ficha do cliente').first().waitFor();
  await page.getByText('Marcos Lima').first().waitFor();
  await ctx.close();
});

test('mobile: tema por ?tema= e estoque', async () => {
  const ctx = await b.newContext(MOBILE);
  const page = await ctx.newPage();
  await page.goto(`${srv.base}/?tema=claro&qa_login=owner#/estoque`);
  await page.getByText('Runner Pro preto 38').first().waitFor();
  assert.ok(await page.locator('.rf.claro').count() > 0);
  // configuração da IA no mobile: abas + imagem → texto + sandbox
  await page.getByRole('link', { name: 'Config.' }).click();
  const ai = page.getByTestId('ai-config');
  await ai.getByRole('tab', { name: 'Imagem e áudio' }).click();
  const sw = ai.getByRole('switch', { name: 'Entender imagens enviadas pelo cliente' });
  assert.equal(await sw.getAttribute('aria-checked'), 'true');
  await sw.click();
  await ai.getByRole('button', { name: 'Salvar ajustes da IA' }).click();
  await page.getByText('Configuração da IA salva').waitFor();
  const prof = await page.evaluate(async () => (await fetch('/api/v1/ai/profile', { headers: { authorization: 'Bearer ' + (await (await fetch('/api/v1/auth/qa-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"role":"owner"}' })).json()).accessToken } })).json());
  assert.equal(prof.imageToText.enabled, false);
  await ai.getByPlaceholder('Escreva como se fosse um cliente…').fill('quero falar com um atendente');
  await ai.getByRole('button', { name: 'Enviar' }).click();
  await ai.getByTestId('ai-sources').getByText(/transferiria para humano/).waitFor();
  await ctx.close();
});
