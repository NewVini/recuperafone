import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, MOBILE, login } from './helpers.mjs';

const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'];
let srv, b;
before(async () => { srv = await startServer(); b = await browser(); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

async function api(path, { token, method = 'GET', body } = {}) {
  const r = await fetch(srv.base + '/api/v1' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}

test('equipe: a dona cria a conta pela tela; a atendente só vê a fila dela, puxa a conversa e a dona transfere', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Equipe' }).click();
  await page.getByRole('heading', { name: 'Equipe', exact: true }).waitFor();
  await page.getByRole('button', { name: '+ Adicionar pessoa' }).click();
  const form = page.getByRole('form', { name: 'Adicionar pessoa' });
  await form.getByLabel('Nome').fill('Miguel Souza');
  await form.getByLabel('E-mail').fill('miguel@lojaaurora.com.br');
  await form.getByLabel('Senha').fill('Miguel@2026x');
  const filas = form.getByRole('group', { name: 'Filas que atende' });
  await filas.getByRole('button', { name: 'Todas as filas' }).click();
  await filas.getByText('Nenhuma escolhida').waitFor();
  await filas.getByRole('button', { name: 'Em recuperação' }).click();
  await form.getByRole('button', { name: 'Criar conta' }).click();
  const card = page.locator('[data-member="miguel@lojaaurora.com.br"]');
  await card.getByText('Em recuperação').waitFor();
  await card.getByText('Atendente', { exact: true }).waitFor();
  await page.screenshot({ path: 'e2e/out/equipe.png', fullPage: true });

  // Miguel entra com a conta dele
  const ctx2 = await b.newContext(DESKTOP); const mig = await ctx2.newPage();
  await login(mig, srv.base, 'miguel@lojaaurora.com.br', 'Miguel@2026x'); await mig.waitForURL(/#\/painel/);
  await mig.goto(`${srv.base}/#/conversas`);
  const list = mig.getByRole('region', { name: 'Fila de atendimento' });
  await list.getByText('Juliana Prado').first().waitFor();
  assert.equal(await list.getByText('Marcos Lima').count(), 0, 'conversa da Bia não aparece');
  assert.equal(await list.getByText('Ana Ribeiro').count(), 0, 'outra fila não aparece');
  await mig.getByRole('tab', { name: /Com a IA/ }).click();
  await list.getByText('Juliana Prado').first().waitFor();
  await mig.goto(`${srv.base}/#/conversas/c_juliana`);
  await mig.getByRole('button', { name: 'Assumir conversa' }).click();
  await mig.getByRole('button', { name: 'Devolver para IA' }).waitFor();
  await mig.getByText('Você está atendendo').waitFor();
  await mig.getByRole('tab', { name: /Minhas/ }).click();
  await list.getByText('Com você').first().waitFor();
  await mig.screenshot({ path: 'e2e/out/conversas-equipe.png' });

  // a dona vê quem está atendendo e transfere para a Bia com um recado
  await page.goto(`${srv.base}/#/conversas/c_juliana`);
  await page.getByText('Miguel Souza atendendo').waitFor();
  await page.getByRole('button', { name: 'Transferir' }).click();
  const menu = page.getByRole('menu', { name: 'Transferir conversa' });
  await menu.getByPlaceholder(/Recado/).fill('quer parcelar em 3x');
  await menu.getByRole('menuitem', { name: /Bia Castro/ }).click();
  await page.getByText('Bia Castro atendendo').waitFor();
  await page.getByText(/quer parcelar em 3x/).first().waitFor();

  // para o Miguel a conversa sumiu
  await mig.goto(`${srv.base}/#/conversas`);
  await mig.reload();
  await mig.getByRole('region', { name: 'Fila de atendimento' }).getByText('Ricardo').or(mig.getByText('Nenhuma conversa encontrada')).or(mig.getByRole('region', { name: 'Fila de atendimento' }).locator('.cv-item').first()).first().waitFor();
  assert.equal(await mig.getByRole('region', { name: 'Fila de atendimento' }).getByText('Juliana Prado').count(), 0);
  await ctx2.close(); await ctx.close();
});

test('chips e computadores: adicionar chip, QR por chip, renomear, computador da loja e mudança de lugar', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/config`);
  const box = page.getByRole('region', { name: 'Chips do WhatsApp' });
  await box.getByText('Chip principal').waitFor();
  await box.getByRole('button', { name: '+ Adicionar chip' }).click();
  await box.getByText('Chip 2').waitFor();
  const chip2 = box.locator('.chm-chip').nth(1);
  await chip2.getByText('Desconectado').waitFor();
  await chip2.getByRole('button', { name: 'Conectar pelo QR code' }).click();
  const dlg = page.getByRole('dialog', { name: 'Conectar Chip 2' });
  await dlg.getByRole('img', { name: /QR code/ }).or(dlg.getByText(/Chip conectado/)).first().waitFor();
  await dlg.getByRole('button', { name: 'Fechar' }).click();
  await chip2.getByRole('button', { name: 'Chip 2' }).click();
  await chip2.getByLabel('Nome do chip').fill('Vendas');
  await chip2.getByLabel('Nome do chip').press('Enter');
  await box.getByText('Vendas', { exact: true }).waitFor();

  // um computador da loja se cadastra pelo programa (aqui pela API, com a senha da dona)
  const tok = (await api('/auth/login', { method: 'POST', body: { email: OWNER[0], password: OWNER[1] } })).body.accessToken;
  const dev = await api('/devices', { token: tok, method: 'POST', body: { password: OWNER[1], name: 'Caixa', version: '2.1.0' } });
  assert.equal(dev.status, 201);
  await page.reload();
  const devs = page.locator('.chm-devs');
  await devs.getByText('Caixa').waitFor();
  await devs.getByText('Ligado').waitFor();
  // a dona coloca o chip principal no Caixa: a mudança fica pendente até o programa receber
  const primary = box.locator('.chm-chip').first();
  await primary.getByRole('radio', { name: 'Caixa' }).click();
  await primary.getByText(/Mudando para Caixa/).waitFor();
  await page.screenshot({ path: 'e2e/out/chips.png', fullPage: true });
  await primary.getByRole('button', { name: 'Cancelar' }).click();
  await primary.getByText(/Mudando para Caixa/).waitFor({ state: 'detached' });

  // remover o chip extra
  await box.locator('.chm-chip').nth(1).getByRole('button', { name: 'Remover chip' }).click();
  await box.getByText('Vendas', { exact: true }).waitFor({ state: 'detached' });
  await ctx.close();
});

test('fluxo: a dona descreve o follow-up para a IA, o desenho aparece no quadro e é salvo', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/filas`);
  await page.getByRole('button', { name: 'Montar com IA' }).click();
  const panel = page.getByRole('complementary', { name: 'Assistente do fluxo' });
  await panel.getByRole('button', { name: /follow-up para quem pediu preço/ }).click();
  await panel.getByText(/Desenho atualizado/).waitFor({ timeout: 20000 });
  const names = async () => page.locator('.fb-name').evaluateAll((els) => els.map((e) => e.value));
  assert.ok((await names()).includes('Follow-up de quem sumiu'), JSON.stringify(await names()));
  // um ajuste pela conversa
  await panel.getByLabel('Como você quer o fluxo').fill('Mantém o follow-up para quem sumiu e cria assistência técnica onde quem puxar primeiro atende');
  await panel.getByRole('button', { name: 'Enviar' }).click();
  await panel.getByText(/Desenho atualizado/).nth(1).waitFor({ timeout: 20000 });
  assert.ok((await names()).includes('Assistência técnica'));
  const pulls = await page.locator('[role=combobox][aria-label="Distribuição para a equipe"]').evaluateAll((els) => els.map((e) => e.dataset.value));
  assert.ok(pulls.includes('pull'));
  await page.screenshot({ path: 'e2e/out/fluxo-ia.png' });
  await page.getByRole('button', { name: 'Salvar fluxo' }).click();
  await page.getByText(/Fluxo salvo/).waitFor();
  await ctx.close();
});

test('celular: equipe e abas de quem atende nas conversas', async () => {
  const ctx = await b.newContext(MOBILE); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/equipe`);
  await page.getByText('Bia Castro').waitFor();
  await page.screenshot({ path: 'e2e/out/equipe-celular.png', fullPage: true });
  await page.goto(`${srv.base}/#/conversas`);
  await page.getByRole('tab', { name: /Aguardando/ }).waitFor();
  await ctx.close();
});
