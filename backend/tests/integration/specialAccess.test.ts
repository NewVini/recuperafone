import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from '../helpers/testApp';
import { runBilling } from '../../src/application/billing/engine';
import { LIFETIME_END } from '../../src/domain/billing';

const DAY = 86_400_000;

/** fetch falso que guarda as chamadas (Gemini responde texto fixo). */
function geminiFetch() {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const f = (async (url: any, init: any) => {
    calls.push({ url: String(url), headers: init?.headers ?? {} });
    const body = String(url).includes('generativelanguage') ? { candidates: [{ content: { parts: [{ text: 'DESCRICAO: foto\nTEXTO: ok' }] } }] } : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return { f, calls };
}

test('chave própria do Google: interruptor liga/desliga entre a chave da loja e a do sistema (texto e imagem)', async () => {
  const m = geminiFetch();
  const t = await startTestApp({ seed: true, env: { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'AIza-sistema-0001' }, fetchImpl: m.f });
  try {
    const o = t.client(); await o.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const key = async () => { await o.post('/api/v1/ai/test', { message: 'Oi, tudo bem?' }); return m.calls.filter((c) => c.url.includes('generativelanguage')).at(-1)!.headers['x-goog-api-key']; };
    const d = t.app.deps;

    // começa desligado: IA do sistema
    let g = await o.get('/api/v1/ai/providers');
    assert.equal(g.body.useOwnKey, false); assert.equal(g.body.hasKey, false);
    assert.equal(await key(), 'AIza-sistema-0001');

    // ligar sem chave salva não vale
    const semChave = await o.put('/api/v1/ai/providers', { useOwnKey: true });
    assert.equal(semChave.status, 400, JSON.stringify(semChave.body));

    // colar a chave liga sozinho e passa a usar a da loja (Gemini)
    const r = await o.put('/api/v1/ai/providers', { apiKey: 'AIza-da-loja-9876', useOwnKey: true });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.useOwnKey, true); assert.equal(r.body.apiKey, '****9876'); assert.equal(r.body.effectiveProvider, 'gemini');
    assert.ok(!JSON.stringify(r.body).includes('AIza-da-loja'), 'a chave nunca volta para a tela');
    assert.equal(await key(), 'AIza-da-loja-9876');
    const vis = await d.vision.forTenant('t_aurora', 'gemini_vision').extract({ mimeType: 'image/jpeg', base64: 'Zm90bw==' });
    assert.equal(vis.provider, 'gemini_vision');
    assert.equal(m.calls.at(-1)!.headers['x-goog-api-key'], 'AIza-da-loja-9876', 'leitura de imagem também usa a chave da loja');

    // desligar: volta para o sistema mesmo com a chave salva
    const off = await o.put('/api/v1/ai/providers', { useOwnKey: false });
    assert.equal(off.body.useOwnKey, false); assert.equal(off.body.hasKey, true);
    assert.equal(await key(), 'AIza-sistema-0001');
    await d.vision.forTenant('t_aurora', 'gemini_vision').extract({ mimeType: 'image/jpeg', base64: 'Zm90bw==' });
    assert.equal(m.calls.at(-1)!.headers['x-goog-api-key'], 'AIza-sistema-0001');

    // liga de novo (chave já salva) e depois remove a chave: desliga junto
    assert.equal((await o.put('/api/v1/ai/providers', { useOwnKey: true })).body.useOwnKey, true);
    assert.equal(await key(), 'AIza-da-loja-9876');
    const rm = await o.put('/api/v1/ai/providers', { apiKey: null });
    assert.equal(rm.body.useOwnKey, false); assert.equal(rm.body.hasKey, false);
    assert.equal(await key(), 'AIza-sistema-0001');

    // atendente não mexe
    const bia = t.client(); await bia.login('bia@lojaaurora.com.br', 'Equipe@2026');
    assert.equal((await bia.put('/api/v1/ai/providers', { useOwnKey: false })).status, 403);
  } finally { await t.stop(); }
});

test('admin: acesso vitalício gratuito, preço personalizado e fatura avulsa por loja', async () => {
  const t = await startTestApp({ seed: true });
  try {
    const d = t.app.deps;
    const admin = t.client(); await admin.login('admin@recuperafone.com', 'Admin@2026');
    const dona = t.client(); await dona.login('larissa@lojaaurora.com.br', 'Recupera@2026');
    const act = (body: any) => admin.post('/api/v1/admin/subscriptions/t_aurora', body);

    // libera o vitalício
    const g = await act({ action: 'grant_lifetime', note: 'Cliente fundador' });
    assert.equal(g.status, 200, JSON.stringify(g.body));
    assert.equal(g.body.lifetime, true); assert.equal(g.body.mrrCents, 0); assert.equal(g.body.nextDue, 'Vitalício'); assert.equal(g.body.lifetimeNote, 'Cliente fundador');
    assert.equal(d.repos.subscriptions.get('t_aurora')!.periodEnd, LIFETIME_END);
    assert.equal(d.repos.subscriptions.get('t_aurora')!.status, 'active');

    // a loja vê o acesso vitalício e não consegue pagar nada
    let st = (await dona.get('/api/v1/billing/subscription')).body.billing;
    assert.equal(st.lifetime, true); assert.equal(st.statusLabel, 'Acesso vitalício'); assert.equal(st.alert, null);
    const ck = await dona.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'pix', document: '52998224725' });
    assert.equal(ck.status, 409); assert.match(ck.body.error.message, /vitalício/);

    // o motor de cobrança não mexe, nem anos depois
    t.clock.set(Date.UTC(2031, 0, 1));
    await runBilling(d);
    assert.equal(d.repos.subscriptions.get('t_aurora')!.status, 'active');
    assert.equal(d.repos.tenants.get('t_aurora')!.status, 'active');
    // as sessões venceram com o salto no tempo
    await admin.login('admin@recuperafone.com', 'Admin@2026'); await dona.login('larissa@lojaaurora.com.br', 'Recupera@2026');

    // admin não cobra loja vitalícia sem revogar antes
    assert.equal((await act({ action: 'issue_invoice', amount: '100,00' })).status, 400);
    // filtros e métricas
    assert.ok((await admin.get('/api/v1/admin/subscriptions?status=vitalicias')).body.items.some((x: any) => x.tenantId === 't_aurora'));
    assert.ok((await admin.get('/api/v1/admin/billing/metrics')).body.lifetime >= 1);

    // revoga: a loja ganha dias para escolher um plano; depois entra em atraso
    const rv = await act({ action: 'revoke_lifetime', days: 5 });
    assert.equal(rv.status, 200, JSON.stringify(rv.body)); assert.equal(rv.body.lifetime, false); assert.equal(rv.body.status, 'trialing');
    t.clock.advance(6 * DAY);
    await runBilling(d);
    assert.equal(d.repos.subscriptions.get('t_aurora')!.status, 'past_due');

    // preço personalizado (acima do plano): cobrança combinada
    await act({ action: 'extend', days: 30 });
    const sp = await act({ action: 'set_price', price: '349,90' });
    assert.equal(sp.status, 200, JSON.stringify(sp.body));
    assert.equal(sp.body.customPriceCents, 34990); assert.equal(sp.body.method, 'manual'); assert.equal(sp.body.mrrCents, 34990);
    st = (await dona.get('/api/v1/billing/subscription')).body.billing;
    assert.equal(st.customPrice, 'R$ 349,90'); assert.equal(st.methodLabel, 'Valor combinado');
    assert.equal((await dona.post('/api/v1/billing/checkout', { planId: 'cresc', months: 1, method: 'pix', document: '52998224725' })).status, 409);
    assert.equal((await act({ action: 'set_method', method: 'pix' })).status, 400, 'Pix da Lastlink não cobra preço combinado');

    // a fatura do ciclo aparece sozinha alguns dias antes do vencimento, com o valor combinado
    const sub = d.repos.subscriptions.get('t_aurora')!;
    t.clock.set(sub.periodEnd - 2 * DAY);
    await runBilling(d);
    st = (await dona.get('/api/v1/billing/subscription')).body.billing;
    assert.equal(st.openInvoice.amountCents, 34990); assert.equal(st.openInvoice.method, 'manual'); assert.equal(st.openInvoice.pix, null);
    assert.equal((await dona.post(`/api/v1/billing/invoices/${st.openInvoice.id}/pix`, {})).status, 409, 'sem Pix da Lastlink para valor combinado');

    // admin dá a baixa: período renovado a partir do vencimento
    const paid = await act({ action: 'mark_paid' });
    assert.equal(paid.status, 200, JSON.stringify(paid.body));
    assert.ok(d.repos.subscriptions.get('t_aurora')!.periodEnd > sub.periodEnd + 25 * DAY);
    assert.equal(paid.body.openInvoice, null);

    // fatura avulsa com valor livre e anulação
    const av = await act({ action: 'issue_invoice', amount: '120,00', description: 'Setup do chip' });
    assert.equal(av.status, 200, JSON.stringify(av.body)); assert.equal(av.body.openInvoice.amountCents, 12000);
    assert.ok((await dona.get('/api/v1/billing/invoices')).body.items.some((i: any) => i.plan === 'Setup do chip' && i.amount === 'R$ 120,00'));
    const vd = await act({ action: 'void_invoice' });
    assert.equal(vd.body.openInvoice, null);

    // volta ao preço do plano
    const back = await act({ action: 'set_price', price: null });
    assert.equal(back.body.customPriceCents, null);
  } finally { await t.stop(); }
});
