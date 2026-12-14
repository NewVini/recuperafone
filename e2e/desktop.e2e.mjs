import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, login } from './helpers.mjs';

let srv, b;
before(async () => { srv = await startServer(); b = await browser(); });
after(async () => { await b?.close(); await srv?.stop(); });

test('desktop: login → painel → conversa → assumir/devolver → marcar venda recuperada → painel atualiza em tempo real', async () => {
  const ctx = await b.newContext(DESKTOP);
  const page = await ctx.newPage();
  await login(page, srv.base, 'larissa@lojaaurora.com.br', 'Recupera@2026');
  await page.waitForURL(/#\/painel/);
  await page.getByText('R$ 18.420').waitFor();
  await page.getByText('87', { exact: true }).first().waitFor();
  // segunda aba no painel (tempo real via SSE)
  const painel = await ctx.newPage();
  await painel.goto(`${srv.base}/#/painel`);
  await painel.getByText('R$ 18.420').waitFor();
  await painel.waitForTimeout(2500); // SSE conecta após 1,5 s
  // conversa da Juliana (Em recuperação)
  await page.goto(`${srv.base}/#/conversas/c_juliana`);
  await page.getByText('Vou pensar e te aviso').first().waitFor();
  const aside = page.getByRole('complementary', { name: 'Ficha do cliente' });
  await aside.getByRole('radio', { name: 'Em recuperação' }).waitFor();
  assert.equal(await aside.getByRole('radio', { name: 'Em recuperação' }).getAttribute('aria-checked'), 'true');
  await page.getByRole('button', { name: 'Assumir conversa' }).click();
  await page.getByRole('button', { name: 'Devolver para IA' }).waitFor();
  await page.getByPlaceholder('Escreva para intervir').fill('Oi Juliana, aqui é a Larissa!');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  // na conversa aberta (a prévia da lista também mostra "Você: …")
  await page.locator('[aria-label^="Conversa com"]').getByText('Oi Juliana, aqui é a Larissa!').waitFor();
  await page.getByRole('button', { name: 'Devolver para IA' }).click();
  await page.getByRole('button', { name: 'Assumir conversa' }).waitFor();
  // marcar venda recuperada
  await aside.getByRole('button', { name: 'Marcar venda recuperada feita' }).click();
  const dlg = page.getByRole('dialog', { name: 'Marcar venda recuperada' });
  await dlg.getByRole('combobox', { name: 'Produto' }).click();
  await page.getByRole('option', { name: 'Runner Pro branco 37 · R$ 349,90 · 5 un.' }).click();
  await dlg.getByLabel('Valor (R$)').fill('349,90');
  await dlg.getByRole('button', { name: 'Confirmar venda' }).click();
  await dlg.waitFor({ state: 'detached' });
  await aside.locator('[role=radio][aria-checked=true]', { hasText: 'Recuperado com sucesso' }).waitFor();
  await page.getByText('Venda recuperada · R$ 349,90').first().waitFor();
  // estoque baixou
  await page.goto(`${srv.base}/#/estoque`);
  const row = page.getByRole('row', { name: /Runner Pro branco 37/ });
  await row.getByText('4', { exact: true }).waitFor();
  // painel da outra aba atualizou sozinho (SaleRecovered via SSE): 87 → 88 vendas
  await painel.getByText('88', { exact: true }).first().waitFor({ timeout: 10000 });
  mkdirSync('e2e/out', { recursive: true }); writeFileSync('e2e/out/.keep', '');
  await painel.screenshot({ path: 'e2e/out/painel-atualizado.png' });
  await ctx.close();
});

test('desktop: estoque por CSV, filas, configuração da IA + sandbox, assinatura', async () => {
  const ctx = await b.newContext(DESKTOP);
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());
  await login(page, srv.base, 'larissa@lojaaurora.com.br', 'Recupera@2026');
  await page.waitForURL(/#\/painel/);
  // CSV
  await page.goto(`${srv.base}/#/estoque`);
  await page.getByText('Runner Pro preto 38').first().waitFor();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importar CSV' }).click();
  await (await chooser).setFiles({ name: 'estoque.csv', mimeType: 'text/csv', buffer: Buffer.from('Produto;Código;Preço;Qtd\nBoné Aurora preto;BN-U-PT;59,90;12\n') });
  await page.getByText('Boné Aurora preto').first().waitFor();
  // filas: flow builder (as filas do seed aparecem desenhadas); nova fila ligada do Início puxando a seta
  await page.goto(`${srv.base}/#/filas`);
  await page.locator('.fb-node.t-queue').first().waitFor();
  await page.getByRole('button', { name: 'Nova fila', exact: true }).click();
  const fila = page.locator('.fb-node.t-queue').last();
  await fila.getByLabel('Nome da fila').fill('Carrinho alto');
  const sp = await page.locator('[data-node="start"] .fb-port.out').boundingBox();
  const nb = await fila.boundingBox();
  await page.mouse.move(sp.x + sp.width / 2, sp.y + sp.height / 2); await page.mouse.down();
  await page.mouse.move(nb.x + nb.width / 2, nb.y + 20, { steps: 10 }); await page.mouse.up();
  await page.getByRole('button', { name: 'Salvar fluxo' }).click();
  await page.getByText(/Fluxo salvo/).waitFor();
  // configuração da IA (abas) + sandbox
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Assistente de IA' }).click();
  const ai = page.getByTestId('ai-config');
  for (const t of ['Identidade e tom', 'Contexto', 'Regras e limites', 'Transferência humana', 'Exemplos', 'Mensagens padrão', 'Imagem e áudio', 'Provedor']) await ai.getByRole('tab', { name: t }).waitFor();
  await ai.getByRole('radio', { name: 'Direto' }).click();
  await ai.getByRole('tab', { name: 'Imagem e áudio' }).click();
  await ai.getByRole('switch', { name: 'Entender imagens enviadas pelo cliente' }).waitFor();
  await ai.getByRole('tab', { name: 'Provedor' }).click();
  await ai.getByLabel(/Chave de API/).fill('AIzaSy-e2e-chave-9876');
  await ai.getByRole('button', { name: 'Salvar ajustes da IA' }).click();
  await page.getByText('Configuração da IA salva').waitFor();
  await page.reload();
  await page.getByRole('tab', { name: 'Assistente de IA' }).click();
  await page.getByTestId('ai-config').getByRole('tab', { name: 'Provedor' }).click();
  await page.getByText('(atual ****9876)').waitFor();
  // volta o provedor para o modo de demonstração (a chave falsa não serve)
  await page.getByTestId('ai-config').getByRole('combobox', { name: 'Provedor de IA' }).click();
  await page.getByRole('option', { name: 'Simulado (testes)' }).click();
  await page.getByTestId('ai-config').getByRole('button', { name: 'Salvar ajustes da IA' }).click();
  await page.getByPlaceholder('Escreva como se fosse um cliente…').last().fill('Tem o Trail X cinza 40?');
  await page.getByRole('button', { name: 'Enviar' }).last().click();
  await page.getByTestId('ai-reply').getByText(/Trail X cinza 40/).waitFor();
  assert.match(await page.getByTestId('ai-sources').innerText(), /estoque \(TX-40-CZ\)/);
  // assinatura: política de excedente
  await page.goto(`${srv.base}/#/assinatura`);
  await page.getByRole('radio', { name: /Pausar a IA/ }).click();
  await page.getByText('Política de excedente salva').waitFor();
  await page.locator('[role=radio][aria-checked=true]', { hasText: 'Pausar a IA' }).waitFor();
  await ctx.close();
});

test('desktop: admin — visão geral, reconectar chip, marcar fatura paga', async () => {
  const ctx = await b.newContext(DESKTOP);
  const page = await ctx.newPage();
  await login(page, srv.base, 'admin@recuperafone.com', 'Admin@2026');
  await page.waitForURL(/#\/admin/);
  await page.getByText('R$ 48.620').waitFor();
  await page.getByRole('cell', { name: /Loja Aurora/ }).waitFor();
  await page.goto(`${srv.base}/#/admin/chips`);
  await page.getByText('231', { exact: true }).waitFor();
  await page.getByRole('row', { name: /Casa & Cozinha Prime/ }).getByRole('button', { name: 'Reconectar' }).click();
  await page.getByText(/Reconectado|Aguardando leitura/).first().waitFor();
  await page.goto(`${srv.base}/#/admin/faturas`);
  const row = page.getByRole('row', { name: /Pet Mais/ });
  await row.getByRole('button', { name: 'Marcar como paga' }).click();
  await row.getByText('Paga', { exact: true }).waitFor();
  await page.goto(`${srv.base}/#/admin/lojas/t_aurora`);
  await page.getByText('srv-wa-03 · #a91f').waitFor();
  await ctx.close();
});
