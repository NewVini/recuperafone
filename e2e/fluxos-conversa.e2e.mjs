import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, MOBILE, login } from './helpers.mjs';

const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'];
let srv, b;
before(async () => { srv = await startServer(); b = await browser(); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

test('transferir para fila: o menu Transferir tem pessoas e filas; a conversa passa a seguir a fila escolhida', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/conversas/c_rafael`);
  await page.getByRole('button', { name: 'Transferir' }).click();
  const menu = page.getByRole('menu', { name: 'Transferir conversa' });
  await menu.getByText('Filas', { exact: true }).waitFor();
  // a fila atual aparece marcada e não dá para escolher
  const atual = menu.getByRole('menuitem', { name: /Clientes novos/ });
  await atual.getByText('Fila atual').waitFor();
  assert.equal(await atual.isDisabled(), true);
  await menu.getByRole('menuitem', { name: /Clientes VIP/ }).getByText('Vai para a equipe').waitFor();
  await page.screenshot({ path: 'e2e/out/transferir-fila.png' });
  await menu.getByPlaceholder(/Recado/).fill('quer o azul no 42');
  await menu.getByRole('menuitem', { name: /Em recuperação/ }).click();
  await page.getByText('Conversa transferida para a fila Em recuperação').waitFor();
  await page.getByText('Larissa transferiu a conversa para a fila Em recuperação · quer o azul no 42').first().waitFor();
  // a ficha mostra o fluxo novo e a próxima etapa
  const flow = page.getByTestId('flow');
  await flow.locator('.fl-cur').getByText('Em recuperação').waitFor();
  await flow.getByText(/Próximo: Follow-up 1/).waitFor();
  await ctx.close();
});

test('ficha: escolher o fluxo da conversa e ver a linha do tempo dos fluxos (web e celular)', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/conversas/c_marcos`);
  const flow = page.getByTestId('flow');
  await flow.locator('.fl-cur').getByText('Clientes novos').waitFor();
  await flow.getByText('Fluxos que passou').waitFor();
  await flow.getByRole('button', { name: 'Enviar para um fluxo' }).click();
  const dlg = page.getByRole('dialog', { name: 'Enviar para um fluxo' });
  const opts = dlg.getByRole('radiogroup', { name: 'Fluxos' });
  // cada fluxo mostra as etapas; o atual vem marcado
  await opts.getByRole('radio', { name: /Em recuperação/ }).getByText('48 h · Follow-up 2 com cupom').waitFor();
  await opts.getByRole('radio', { name: /Clientes novos/ }).getByText('Atual').waitFor();
  await opts.getByRole('radio', { name: /Em recuperação/ }).click();
  assert.equal(await opts.getByRole('radio', { name: /Em recuperação/ }).getAttribute('aria-checked'), 'true');
  await dlg.getByText(/A conversa volta da Bia Castro para a IA/).waitFor();
  await dlg.getByLabel(/Recado na conversa/).fill('volta a falar na sexta');
  await page.screenshot({ path: 'e2e/out/fluxo-escolher.png' });
  await dlg.getByRole('button', { name: 'Enviar para Em recuperação' }).click();
  await page.getByText(/Enviada para o fluxo Em recuperação/).waitFor();
  await dlg.waitFor({ state: 'detached' });
  // ficha atualizada: fluxo atual, próxima etapa e a linha do tempo com o fluxo novo no topo
  await flow.locator('.fl-cur').getByText('Em recuperação').waitFor();
  await flow.getByText(/Próximo: Follow-up 1/).waitFor();
  const tl = flow.getByRole('list', { name: 'Fluxos por onde o cliente passou' });
  const firstItem = tl.getByRole('listitem').first();
  await firstItem.getByText('Em recuperação').waitFor();
  await firstItem.getByText('Atual').waitFor();
  await firstItem.getByText(/enviada por Larissa/).waitFor();
  assert.ok(await tl.getByRole('listitem').count() >= 2, 'o fluxo anterior continua na linha do tempo');
  await page.getByText('Larissa enviou a conversa para o fluxo Em recuperação · volta a falar na sexta').first().waitFor();
  await page.locator('.cv-side').screenshot({ path: 'e2e/out/fluxo-ficha.png' }).catch(() => page.screenshot({ path: 'e2e/out/fluxo-ficha.png' }));
  await ctx.close();

  // celular: a ficha do cliente mostra o mesmo fluxo e a linha do tempo
  const m = await b.newContext(MOBILE); const mp = await m.newPage();
  await login(mp, srv.base, ...OWNER); await mp.waitForURL(/#\/painel/);
  await mp.goto(`${srv.base}/#/clientes/cus_marcos`);
  const mflow = mp.getByTestId('flow');
  await mflow.locator('.fl-cur').getByText('Em recuperação').waitFor();
  await mflow.getByRole('list', { name: 'Fluxos por onde o cliente passou' }).getByRole('listitem').first().getByText('Atual').waitFor();
  await mflow.getByRole('button', { name: 'Enviar para um fluxo' }).waitFor();
  await mflow.scrollIntoViewIfNeeded();
  await mp.screenshot({ path: 'e2e/out/fluxo-ficha-celular.png' });
  await m.close();
});
