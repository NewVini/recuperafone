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
  // o aviso some em 3 s; a prova é a anotação de sistema na conversa
  await page.getByText(/transferiu a conversa para Bia/).first().waitFor();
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
  // a IA → Contexto leva para a tela da galeria
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Assistente de IA' }).click();
  await page.getByRole('tab', { name: 'Contexto' }).click();
  await page.getByTestId('media-library-link').getByRole('link', { name: 'Abrir a galeria' }).click();
  await page.waitForURL(/#\/galeria/);
  await page.getByRole('heading', { name: 'Galeria de mídia' }).waitFor();
  const lib = page.getByTestId('media-library');
  await lib.getByLabel('Escolher arquivo para a galeria').setInputFiles({ name: 'demonstracao.mp4', mimeType: 'video/mp4', buffer: Buffer.from(r, 'base64') });
  const dlg = page.getByRole('dialog', { name: 'Salvar na galeria' });
  await dlg.getByLabel('Nome').fill('Demonstração do rastreador');
  await dlg.getByLabel(/Descrição/).fill('Vídeo mostrando como funciona; enviar quando perguntarem como funciona');
  await dlg.getByRole('button', { name: 'Salvar' }).click();
  await page.getByText('Mídia salva na galeria').waitFor();
  await page.screenshot({ path: 'e2e/out/galeria-tela.png' });
  // no fluxograma, a etapa "Enviar mídia da galeria" oferece a mídia salva
  await page.goto(`${srv.base}/#/filas`);
  await page.getByRole('tab', { name: 'Fluxograma' }).click();
  const act = page.locator('.fb-node').filter({ has: page.getByRole('combobox', { name: 'Ação', exact: true }) }).first();
  // no quadro os blocos podem se sobrepor: abre o seletor pelo teclado (não depende de onde o clique cai)
  await act.getByRole('combobox', { name: 'Ação', exact: true }).focus();
  await page.keyboard.press('ArrowDown');
  await page.getByRole('listbox', { name: 'Ação', exact: true }).getByRole('option', { name: 'Enviar mídia da galeria' }).click();
  await act.getByRole('combobox', { name: 'Mídia da galeria' }).waitFor();
  assert.match(await act.getByRole('combobox', { name: 'Mídia da galeria' }).textContent(), /Vídeo: Demonstração do rastreador/);
  await act.getByLabel('Mensagem que vai junto').fill('Olha como funciona');
  await page.screenshot({ path: 'e2e/out/galeria-fluxo.png' });
  await page.goto(`${srv.base}/#/galeria`);
  await lib.getByText('Demonstração do rastreador').waitFor();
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

test('campos: seletor no estilo Material funciona com mouse e teclado (setas, Enter, Esc, letra) e o Esc não fecha a janela de trás', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/config`);
  await page.getByRole('tab', { name: 'Integrações' }).click();
  const sel = page.getByTestId('int-agenda').getByRole('combobox', { name: 'Antecedência mínima' });
  assert.equal(await sel.textContent(), '2 horas');
  // teclado: seta abre, seta desce, Enter escolhe
  await sel.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await sel.getAttribute('aria-expanded'), 'true');
  const list = page.getByRole('listbox', { name: 'Antecedência mínima' });
  await list.getByRole('option', { name: '2 horas', selected: true }).waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await sel.getAttribute('aria-expanded'), 'false');
  assert.equal(await sel.textContent(), '4 horas');
  // Esc fecha sem escolher; letra escolhe direto (como no select do sistema)
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Escape');
  assert.equal(await sel.textContent(), '4 horas');
  await page.keyboard.press('1');
  assert.equal(await sel.textContent(), '1 dia', 'a próxima opção com "1" depois de 4 horas');
  await page.keyboard.press('1');
  assert.equal(await sel.textContent(), '1 hora', 'repetir a letra passa para a seguinte');
  // mouse
  await sel.click(); await page.getByRole('option', { name: '1 dia' }).click();
  assert.equal(await sel.textContent(), '1 dia');
  // dentro de uma janela: Esc fecha só o menu
  await page.goto(`${srv.base}/#/conversas/c_rafael`);
  await page.getByRole('button', { name: 'Marcar venda recuperada feita' }).click();
  const dlg = page.getByRole('dialog', { name: 'Marcar venda recuperada' });
  await dlg.getByRole('combobox', { name: 'Produto' }).click();
  await page.getByRole('listbox').waitFor();
  await page.screenshot({ path: 'e2e/out/campos-modal.png' });
  await page.keyboard.press('Escape');
  await page.getByRole('listbox').waitFor({ state: 'detached' });
  await dlg.waitFor();
  assert.equal(await dlg.isVisible(), true, 'a janela continua aberta');
  await ctx.close();
});
