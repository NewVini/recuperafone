import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { startServer, browser, DESKTOP, MOBILE, login } from './helpers.mjs';

const OWNER = ['larissa@lojaaurora.com.br', 'Recupera@2026'];
const BIA = ['bia@lojaaurora.com.br', 'Equipe@2026'];
let srv, b;
before(async () => { srv = await startServer(); b = await browser(); mkdirSync('e2e/out', { recursive: true }); });
after(async () => { await b?.close(); await srv?.stop(); });

async function api(path, { token, method = 'GET', body } = {}) {
  const r = await fetch(srv.base + '/api/v1' + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const tokenOf = async (email, password) => (await api('/auth/login', { method: 'POST', body: { email, password } })).body.accessToken;
const countOf = async (page) => Number(await page.locator('.dp-count').getAttribute('data-count'));

test('disparos: a dona escreve com versões, escolhe o público e o ritmo, começa, pausa, muda e cancela', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Disparos' }).click();
  await page.getByRole('heading', { name: 'Disparos', exact: true }).waitFor();
  await page.getByRole('region', { name: 'Como o chip fica protegido' }).getByText('SAIR funciona').waitFor();
  await page.getByText('Nenhum disparo ainda').waitFor();

  await page.getByRole('button', { name: '+ Novo disparo' }).click();
  await page.waitForURL(/#\/disparos\/cp/);
  await page.getByLabel('Nome (só a loja vê)').fill('Capinhas de dezembro');
  const txt = page.getByLabel('Texto da mensagem');
  await txt.fill('{Oi|Olá} , chegaram capinhas novas com 20% de desconto até sábado. Quer que eu separe uma?');
  // insere o nome do cliente onde o cursor está (depois do "{Oi|Olá} ")
  await txt.evaluate((el) => { el.focus(); el.setSelectionRange(9, 9); });
  await page.getByRole('button', { name: 'Nome do cliente' }).click();
  assert.match(await txt.inputValue(), /^\{Oi\|Olá\} \{nome\}, chegaram/);
  // segunda versão
  await page.getByRole('button', { name: '+ Outra versão' }).click();
  await page.getByLabel('Versão 2 da mensagem').fill('Oi {nome}, tudo bem? Aqui é da {loja}: chegaram capinhas com 20% de desconto.');
  // prévia: como chega, com nome e o aviso de SAIR
  const samples = page.locator('.dp-samples .dp-bubble');
  await samples.first().waitFor();
  assert.equal(await samples.count(), 3);
  for (const t of await samples.allInnerTexts()) { assert.match(t, /SAIR/); assert.doesNotMatch(t, /[{}]/); }

  // público: contagem ao vivo; filtro por segmento diminui
  const aud = page.getByRole('region', { name: 'Quem recebe' });
  await page.locator('.dp-count[data-count]:not([data-count=""])').waitFor();
  const all = await countOf(page);
  assert.ok(all > 0);
  await aud.getByText('sem conversa com a loja').waitFor();
  await aud.getByRole('group', { name: 'Clientes' }).getByRole('button', { name: 'Recuperado' }).click();
  await page.waitForFunction((n) => Number(document.querySelector('.dp-count')?.getAttribute('data-count')) !== n, all);
  assert.ok((await countOf(page)) < all);
  await aud.getByRole('group', { name: 'Clientes' }).getByRole('button', { name: 'Todos' }).click();
  await page.waitForFunction((n) => Number(document.querySelector('.dp-count')?.getAttribute('data-count')) === n, all);

  // ritmo: calmo e um pouco mais por dia
  const pace = page.getByRole('region', { name: 'Ritmo' });
  await pace.getByRole('radio', { name: /Calmo/ }).click();
  assert.equal(await pace.getByRole('radio', { name: /Calmo/ }).getAttribute('aria-checked'), 'true');
  await pace.getByRole('button', { name: 'Mais' }).click();
  assert.equal(await pace.getByRole('radio', { name: /Calmo/ }).getAttribute('aria-checked'), 'false', 'mudou o limite: não é mais o pronto');
  await pace.getByRole('group', { name: 'Dias' }).getByRole('button', { name: 'Dom' }).click();
  // área visível: o print de página inteira redimensiona a janela por um instante
  await page.screenshot({ path: 'e2e/out/disparos-editor.png' });

  await page.getByRole('button', { name: 'Começar disparo' }).click();
  const detail = page.locator('.dp-detail');
  await detail.getByText('Enviando').waitFor();
  await detail.getByText(`de ${all.toLocaleString('pt-BR')} enviadas`).waitFor();
  await detail.locator('[data-next]').waitFor();
  await page.getByRole('region', { name: 'Mensagem do disparo' }).getByText('Até 25 por dia', { exact: false }).waitFor();
  await page.screenshot({ path: 'e2e/out/disparos-andamento.png', fullPage: true });

  // pausa, muda a mensagem (o público já foi escolhido) e retoma
  await detail.getByRole('button', { name: 'Pausar' }).click();
  await detail.getByText('Pausado').waitFor();
  await detail.getByRole('button', { name: 'Mudar mensagem e ritmo' }).click();
  assert.equal(await page.getByRole('region', { name: 'Quem recebe' }).count(), 0);
  await page.getByLabel('Versão 2 da mensagem').fill('Oi {nome}! Última semana das capinhas com 20% de desconto.');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await page.getByRole('region', { name: 'Mensagem do disparo' }).getByText('Última semana das capinhas').waitFor();
  await page.locator('.dp-detail').getByRole('button', { name: 'Retomar' }).click();
  await page.locator('.dp-detail').getByText('Enviando').waitFor();

  // cancela e volta para a lista
  await page.locator('.dp-detail').getByRole('button', { name: 'Cancelar' }).click();
  await page.locator('.dp-detail').getByText('Cancelado').waitFor();
  await page.getByRole('link', { name: '← Todos os disparos' }).click();
  const item = page.locator('[data-campaign="Capinhas de dezembro"]');
  await item.getByText('Cancelado').waitFor();
  await item.getByRole('button', { name: 'Duplicar' }).click();
  await page.waitForURL(/#\/disparos\/cp/);
  assert.equal(await page.getByLabel('Nome (só a loja vê)').inputValue(), 'Capinhas de dezembro (cópia)');
  await page.getByRole('link', { name: '← Todos os disparos' }).click();
  await page.locator('[data-campaign="Capinhas de dezembro (cópia)"]').getByText('Rascunho').waitFor();
  await page.screenshot({ path: 'e2e/out/disparos.png', fullPage: true });
  await ctx.close();
});

test('disparos: ficha do cliente tira da lista; atendente não vê a tela; celular entra pelo perfil', async () => {
  const ctx = await b.newContext(DESKTOP); const page = await ctx.newPage();
  await login(page, srv.base, ...OWNER); await page.waitForURL(/#\/painel/);
  await page.goto(`${srv.base}/#/clientes/cus_diego`);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  const sw = page.getByRole('switch', { name: 'Recebe disparos' });
  assert.equal(await sw.getAttribute('aria-checked'), 'true');
  await sw.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  const owner = await tokenOf(...OWNER);
  assert.ok((await api('/customers/cus_diego', { token: owner })).body.optOutAt, 'saiu da lista dos disparos');
  await ctx.close();

  // atendente: sem Disparos no menu e a rota volta para o painel
  const c2 = await b.newContext(DESKTOP); const bia = await c2.newPage();
  await login(bia, srv.base, ...BIA); await bia.waitForURL(/#\/painel/);
  assert.equal(await bia.getByRole('navigation', { name: 'Navegação principal' }).getByRole('link', { name: 'Disparos' }).count(), 0);
  await bia.goto(`${srv.base}/#/disparos`);
  await bia.waitForURL(/#\/painel/);
  const biaTok = await tokenOf(...BIA);
  assert.equal((await api('/campaigns', { token: biaTok })).status, 403);
  await c2.close();

  // celular: perfil → Disparos
  const c3 = await b.newContext(MOBILE); const m = await c3.newPage(); m.on('dialog', (d) => d.accept());
  await login(m, srv.base, ...OWNER); await m.waitForURL(/#\/painel/);
  await m.goto(`${srv.base}/#/perfil`);
  await m.getByRole('link', { name: /Disparos/ }).click();
  await m.waitForURL(/#\/disparos/);
  await m.getByRole('button', { name: '+ Novo disparo' }).click();
  await m.waitForURL(/#\/disparos\/cp/);
  await m.getByLabel('Texto da mensagem').fill('Oi {nome}! Teste pelo celular.');
  await m.locator('.dp-samples .dp-bubble').first().waitFor();
  const overflow = await m.evaluate(() => document.querySelector('.sp-mob-main').scrollWidth - document.querySelector('.sp-mob-main').clientWidth);
  assert.ok(overflow <= 1, `sem rolagem lateral no celular (${overflow}px)`);
  await m.screenshot({ path: 'e2e/out/disparos-celular.png', fullPage: true });
  await c3.close();
});
