import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, MOBILE, login } from './helpers.mjs';

const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'];
const BIA = ['bia@lojaaurora.com.br', 'Equipe@2026'];
let srv, b;
before(async () => { srv = await startServer(); b = await browser(); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

const png = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAAAgCAYAAACinX6EAAAAQElEQVR42u3OMQ0AAAgDIN8/9K3hHAQ0kLQqKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKbkHFvYBQVXFSRYAAAAASUVORK5CYII=';

test('ficha da conversa: anotações internas, resumo da IA e player de áudio; sininho com aviso de conversa atribuída', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/conversas/c_rafael`);
  const notes = page.getByTestId('notes');
  await notes.getByText(/Nenhuma anotação/).waitFor();
  await notes.getByLabel('Nova anotação interna').fill('Prometi retorno amanhã sobre o azul 42');
  await notes.getByRole('button', { name: 'Anotar' }).click();
  await notes.getByRole('list', { name: 'Anotações internas' }).getByText('Prometi retorno amanhã sobre o azul 42').waitFor();
  const sum = page.getByTestId('ai-summary');
  await sum.getByRole('button', { name: 'Atualizar resumo' }).click();
  await page.getByText('Resumo atualizado').waitFor();
  await sum.locator('.sum-cli').waitFor();
  await page.locator('.cv-side').screenshot({ path: 'e2e/out/ficha-notas-resumo.png' });

  // Bia (outra janela) recebe a conversa: o sininho dela mostra e leva até a conversa
  const ctxB = await b.newContext(DESKTOP); const pb = await ctxB.newPage();
  await login(pb, srv.base, ...BIA); await pb.waitForURL(/#\/painel/);
  await pb.waitForTimeout(2500); // tempo real conectado
  await page.getByRole('button', { name: 'Transferir' }).click();
  await page.getByRole('menu', { name: 'Transferir conversa' }).getByRole('menuitem', { name: /Bia/ }).click();
  await page.getByText(/Conversa transferida/).waitFor();
  const bell = pb.getByRole('button', { name: 'Notificações: 1 nova' });
  await bell.waitFor({ timeout: 15000 });
  await pb.locator('.ntf-card').first().waitFor({ timeout: 5000 }).catch(() => {});
  await bell.click();
  const pop = pb.getByRole('dialog', { name: 'Notificações' });
  await pop.getByText(/Conversa atribuída a você: Rafael/).waitFor();
  await pb.screenshot({ path: 'e2e/out/sininho.png' });
  await pop.getByText(/Conversa atribuída a você: Rafael/).click();
  await pb.waitForURL(/#\/conversas\/c_rafael/);
  await pb.getByRole('button', { name: 'Notificações' }).waitFor({ timeout: 8000 });
  await ctxB.close();
  await ctx.close();
});

test('galeria de mídia no contexto da IA, logo da loja no topo e marca no rodapé', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  // logo da loja: Configuração → Logo da loja
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Logo da loja' }).click();
  const card = page.getByTestId('store-logo');
  await card.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.getByText('Logo atualizada').waitFor();
  await page.locator('.sb-top img.store-logo').waitFor();
  await page.locator('.sb-brand').waitFor();
  await page.screenshot({ path: 'e2e/out/logo-loja.png' });

  // Integrações: Google Agenda e Calendly ficam junto das outras integrações
  await page.getByRole('tab', { name: 'Integrações' }).click();
  const ag = page.getByTestId('int-agenda');
  await ag.getByText('Google Agenda', { exact: false }).first().waitFor();
  await ag.getByText('Calendly', { exact: false }).first().waitFor();
  await page.screenshot({ path: 'e2e/out/integracoes-agenda.png', fullPage: true });

  // galeria: sobe um vídeo com descrição
  const r = await page.evaluate(async () => {
    const bytes = new Uint8Array(3000).fill(7); bytes.set([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70]);
    let s = ''; bytes.forEach((x) => { s += String.fromCharCode(x); });
    return btoa(s);
  });
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Assistente de IA' }).click();
  await page.getByRole('tab', { name: 'Contexto' }).click();
  const lib = page.getByTestId('media-library');
  await lib.locator('input[type=file]').setInputFiles({ name: 'demonstracao.mp4', mimeType: 'video/mp4', buffer: Buffer.from(r, 'base64') });
  const dlg = page.getByRole('dialog', { name: 'Adicionar à galeria' });
  await dlg.getByLabel(/Descrição/).fill('Vídeo mostrando como funciona; enviar quando perguntarem como funciona');
  await dlg.getByRole('button', { name: 'Adicionar' }).click();
  await page.getByText('Mídia adicionada à galeria').waitFor();
  await lib.getByText('demonstracao').waitFor();
  await lib.screenshot({ path: 'e2e/out/galeria.png' });
  await ctx.close();
});

test('Filas e regras → Visualizar funil: colunas por fila, cards dos leads e ficha com ações', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/filas`);
  await page.getByRole('tab', { name: 'Visualizar funil' }).click();
  const board = page.getByTestId('flow-board');
  await board.getByRole('list', { name: 'Clientes por fila' }).waitFor();
  const cards = board.locator('.fbd-card');
  await cards.first().waitFor();
  assert.ok(await cards.count() > 3);
  await page.screenshot({ path: 'e2e/out/funil.png' });
  await board.getByLabel('Buscar lead').fill('Rafael');
  await board.getByRole('button', { name: 'Abrir Rafael Souza' }).click();
  const drawer = page.getByRole('dialog', { name: 'Ficha do lead' });
  await drawer.getByRole('link', { name: 'Conversar' }).waitFor();
  await drawer.getByText('Anotações internas').waitFor();
  await drawer.getByLabel('Nova anotação interna').fill('Ligar na sexta');
  await drawer.getByRole('button', { name: 'Anotar' }).click();
  await drawer.getByText('Ligar na sexta').waitFor();
  await page.screenshot({ path: 'e2e/out/funil-ficha.png' });
  await drawer.getByRole('link', { name: 'Conversar' }).click();
  await page.waitForURL(/#\/conversas\/c_rafael/);
  await ctx.close();

  // celular: as abas e o funil também
  const m = await b.newContext(MOBILE); const mp = await m.newPage();
  await login(mp, srv.base, ...OWNER); await mp.waitForURL(/#\/painel/);
  await mp.goto(`${srv.base}/#/filas`);
  await mp.getByRole('tab', { name: 'Visualizar funil' }).click();
  await mp.getByTestId('flow-board').locator('.fbd-card').first().waitFor();
  await mp.screenshot({ path: 'e2e/out/funil-celular.png' });
  await m.close();
});
