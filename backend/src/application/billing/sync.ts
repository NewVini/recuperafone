import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Deps, Actor } from '../shared';
import { audit } from '../shared';
import type { LastlinkApi } from '../../ports';
import { lastlinkAmount, PERIOD_LABEL, type Coupon, type PlanBilling } from '../../domain/billing';
import { DomainError } from '../../domain/errors';
import { appUrl, billingSettings, lastlinkCreds, lastlinkState, platformToken, planWithConfig, requireLastlink, saveLastlinkState } from './config';

const errMsg = (e: unknown) => String((e as any)?.message ?? e);

/** POST /admin/billing/lastlink/test — só leitura: autentica e lista as ofertas (não cria nada). */
export async function testLastlink(d: Deps) {
  const api = requireLastlink(d);
  try {
    await api.accessToken();
    const offers = await api.offers();
    const st = saveLastlinkState(d, { lastTestAt: d.clock.now(), lastTestOk: true, lastError: null });
    return { ok: true, offers: (offers?.data ?? []).length, testedAt: st.lastTestAt };
  } catch (e) {
    saveLastlinkState(d, { lastTestAt: d.clock.now(), lastTestOk: false, lastError: errMsg(e) });
    throw new DomainError('UPSTREAM', `Lastlink: ${errMsg(e)}`);
  }
}

/** Planos ativos da oferta (planId por período e valor), lidos da Lastlink. */
async function offerPlans(api: LastlinkApi, offerId: string) {
  const o = await api.offer(offerId);
  return { checkoutUrl: o?.checkoutUrl as string | undefined, plans: (o?.plans ?? []) as { planId: string; amount: number; recurrenceMonths: number | null }[] };
}

/**
 * POST /admin/billing/lastlink/sync — leva o catálogo para a Lastlink (cria/atualiza; nunca apaga dados de vendas):
 * 1) produto "Recuperafone"; 2) por plano, oferta de ASSINATURA (cartão) com um plano por período; 3) uma oferta
 * Pix (avulsa) com o valor de cada plano×período já com o desconto do Pix (a cobrança de cada ciclo é gerada por nós);
 * 4) cupons ativos espelhados nas ofertas; 5) webhook da API (pix.paid/pix.refunded) se o endereço for HTTPS público.
 * Preço mudou: cria o plano novo na oferta e desativa o antigo (a Lastlink não edita preço).
 */
export async function syncLastlink(d: Deps, actor: Actor) {
  const api = requireLastlink(d);
  const s = billingSettings(d);
  const report: string[] = [];
  let st = lastlinkState(d);
  try {
    // 1) produto
    if (!st.productId) {
      const p = await api.createProduct(s.productTitle, `rf-product-${s.productTitle}`);
      st = saveLastlinkState(d, { productId: p.productId }); report.push(`Produto criado: ${s.productTitle}`);
    }
    // imagem/logo do produto no checkout (PNG ≤ 2 MB)
    if (st.productId && !st.productImageSynced) {
      try {
        const logoPath = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'checkout-logo.png');
        const bytes = await readFile(logoPath);
        await api.setProductImage(st.productId, bytes, 'logo-dark.png', 'image/png');
        st = saveLastlinkState(d, { productImageSynced: true });
        report.push('Logo do checkout enviada para a Lastlink');
      } catch (e) {
        report.push(`Aviso: logo do checkout não enviada (${errMsg(e)})`);
      }
    }
    // carteira: obrigatória na primeira oferta do produto
    if (!st.walletId) {
      try { const w = await api.wallets(); const id = w?.data?.[0]?.walletId ?? w?.data?.[0]?.id ?? w?.[0]?.walletId; if (id) st = saveLastlinkState(d, { walletId: String(id) }); }
      catch { /* sem rota de carteiras: a Lastlink usa a carteira padrão ou pede (wallet_required) */ }
    }
    const plans = d.repos.plans.list().map((p) => ({ p, c: planWithConfig(d, p.id)!.cfg })).filter(({ p, c }) => c.active && p.priceCents != null && p.priceCents > 0);
    // 2) cartão: uma oferta de assinatura por plano
    for (const { p, c } of plans) {
      const want = c.periods.map((x) => ({ months: x.months, amount: lastlinkAmount(p.priceCents!, c, x.months, 'card', s) }));
      const cfg: PlanBilling = { ...c, lastlink: { ...c.lastlink } };
      if (!cfg.lastlink.offerId) {
        const body: Record<string, unknown> = { productId: st.productId, name: `${s.productTitle} ${p.name}`, title: `${s.productTitle} · ${p.name}`, description: p.description, billingType: 'SUBSCRIPTION', pixEnabled: false, plans: want.map((w) => ({ amount: w.amount, membershipFee: 0, recurrenceMonths: w.months, maxInstallments: 1, interestRatePayer: 'none' })), ...(st.walletId ? { walletId: st.walletId } : {}) };
        const r = await api.createOffer(body, `rf-offer-card-${p.id}-${want.map((w) => `${w.months}x${w.amount}`).join('-')}`);
        cfg.lastlink.offerId = r.offerId; report.push(`Oferta do cartão criada: ${p.name}`);
      }
      const live = await offerPlans(api, cfg.lastlink.offerId!);
      const plansByMonths: Record<string, string> = {}; const amounts: Record<string, number> = {};
      for (const w of want) {
        const hit = live.plans.find((x) => x.recurrenceMonths === w.months && x.amount === w.amount);
        if (hit) { plansByMonths[String(w.months)] = hit.planId; amounts[String(w.months)] = w.amount; continue; }
        // a Lastlink aceita um só preço ativo por período: desativa o antigo antes (ou troca tudo se a oferta só tem esse período)
        const olds = live.plans.filter((x) => x.recurrenceMonths === w.months);
        const onlyThis = live.plans.every((x) => x.recurrenceMonths === w.months);
        if (!onlyThis) for (const old of olds) { try { await api.deactivatePlan(cfg.lastlink.offerId!, old.planId); } catch (e) { report.push(`Aviso: não desativou o preço antigo (${errMsg(e)})`); } }
        const r = await api.addPlan(cfg.lastlink.offerId!, { amount: w.amount, membershipFee: 0, recurrenceMonths: w.months, maxInstallments: 1, interestRatePayer: 'none', replacePricing: onlyThis && olds.length > 0 }, `rf-plan-card-${p.id}-${w.months}-${w.amount}`);
        plansByMonths[String(w.months)] = r.planId; amounts[String(w.months)] = w.amount;
        report.push(`Preço ${PERIOD_LABEL[w.months]} do ${p.name} no cartão: ${(w.amount / 100).toFixed(2)}`);
      }
      // períodos que saíram do plano
      for (const old of live.plans.filter((x) => x.recurrenceMonths && !want.some((w) => w.months === x.recurrenceMonths))) { try { await api.deactivatePlan(cfg.lastlink.offerId!, old.planId); } catch { /* segue */ } }
      const fresh = await offerPlans(api, cfg.lastlink.offerId!);
      cfg.lastlink.checkoutUrl = fresh.checkoutUrl ?? cfg.lastlink.checkoutUrl; cfg.lastlink.plans = plansByMonths; cfg.lastlink.amounts = amounts;
      d.repos.billing.savePlanConfig(cfg);
    }
    // 3) Pix: uma oferta de pagamento único por plano×período (esse tipo de oferta aceita um só preço ativo);
    //    cada ciclo é uma cobrança Pix gerada pela API, já com o desconto do Pix
    const usedPix = new Set(d.repos.billing.planConfigs().flatMap((x) => Object.values(x.lastlink.pixPlans ?? {}).map((y) => y.offerId).filter(Boolean)));
    for (const { p, c } of plans) {
      const cfg = d.repos.billing.planConfig(p.id) ?? c;
      const prev = cfg.lastlink.pixPlans ?? {};
      const pix: Record<string, { offerId: string; planId: string; amount: number }> = {};
      for (const x of c.periods) {
        const key = String(x.months);
        const amount = lastlinkAmount(p.priceCents!, c, x.months, 'pix', s);
        let offerId = prev[key]?.offerId;
        // a primeira oferta Pix (versão anterior da sincronização) é reaproveitada se tiver este valor
        if (!offerId && st.pixOfferId && !usedPix.has(st.pixOfferId)) { const live = await offerPlans(api, st.pixOfferId); if (live.plans.some((y) => y.amount === amount)) { offerId = st.pixOfferId; usedPix.add(offerId); } }
        if (!offerId) {
          const r = await api.createOffer({ productId: st.productId, name: `${s.productTitle} ${p.name} · Pix ${PERIOD_LABEL[x.months]}`, title: `${s.productTitle} · ${p.name} (${PERIOD_LABEL[x.months]?.toLowerCase()}) no Pix`, billingType: 'ONE_TIME', pixEnabled: true, plans: [{ amount, membershipFee: 0, maxInstallments: 1, interestRatePayer: 'none' }], ...(st.walletId ? { walletId: st.walletId } : {}) }, `rf-offer-pix-${p.id}-${x.months}`);
          offerId = r.offerId as string; usedPix.add(offerId);
          report.push(`Oferta do Pix criada: ${p.name} ${PERIOD_LABEL[x.months]} (${(amount / 100).toFixed(2)})`);
        }
        const live = await offerPlans(api, offerId);
        let hit = live.plans.find((y) => y.amount === amount);
        if (!hit) {
          const r = await api.addPlan(offerId, { amount, membershipFee: 0, maxInstallments: 1, interestRatePayer: 'none', replacePricing: live.plans.length > 0 }, `rf-plan-pix-${p.id}-${x.months}-${amount}`);
          hit = { planId: r.planId, amount, recurrenceMonths: null };
          report.push(`Valor no Pix: ${(amount / 100).toFixed(2)} (${p.name} ${PERIOD_LABEL[x.months]})`);
        }
        pix[key] = { offerId, planId: hit.planId, amount };
      }
      d.repos.billing.savePlanConfig({ ...cfg, lastlink: { ...cfg.lastlink, pixPlans: pix } });
      if (!st.pixOfferId && pix['1']) st = saveLastlinkState(d, { pixOfferId: pix['1'].offerId });
    }
    // 4) cupons
    for (const c of d.repos.billing.coupons()) report.push(...await syncCoupon(d, api, c));
    // 5) webhook da API (Pix pago/estornado): só com endereço HTTPS público
    const base = appUrl(d);
    const hookUrl = `${d.config.publicUrl.replace(/\/+$/, '')}/api/v1/webhooks/lastlink`;
    if (/^https:\/\//.test(hookUrl) && !/localhost|127\.0\.0\.1|host\.docker\.internal/.test(hookUrl)) {
      if (!st.webhookId || st.webhookUrl !== hookUrl) {
        if (st.webhookId) { try { await api.deleteWebhook(st.webhookId); } catch { /* já não existia */ } }
        const w = await api.createWebhook(hookUrl, ['pix.paid', 'pix.refunded']);
        st = saveLastlinkState(d, { webhookId: w.id, webhookSecretEnc: d.cipher.encrypt(String(w.secret)), webhookUrl: hookUrl });
        report.push('Webhook do Pix cadastrado na Lastlink');
      }
    } else report.push(`Webhook do Pix não cadastrado: ${base} não é um endereço HTTPS público. Os pagamentos são confirmados pela conferência automática a cada 2 minutos.`);
    platformToken(d);
    saveLastlinkState(d, { lastSyncAt: d.clock.now(), lastSyncReport: report.slice(0, 80), lastError: null });
    audit(d, actor, 'admin.lastlink.sync', null, { steps: report.length }, null);
    return { ok: true, report };
  } catch (e) {
    saveLastlinkState(d, { lastError: errMsg(e), lastSyncReport: report.slice(0, 80) });
    throw new DomainError('UPSTREAM', `Sincronização parou: ${errMsg(e)}`, { report });
  }
}

/** Espelha um cupom nas ofertas onde ele vale (cartão: ofertas dos planos; Pix: oferta do Pix). Desativado: remove. */
export async function syncCoupon(d: Deps, api: LastlinkApi, c: Coupon): Promise<string[]> {
  const st = lastlinkState(d);
  const out: string[] = [];
  const offers: string[] = [];
  const planIds = c.planIds.length ? c.planIds : d.repos.plans.list().map((p) => p.id);
  if (c.methods !== 'pix') for (const pid of planIds) { const o = d.repos.billing.planConfig(pid)?.lastlink.offerId; if (o) offers.push(o); }
  if (c.methods !== 'card') for (const pid of planIds) for (const x of Object.values(d.repos.billing.planConfig(pid)?.lastlink.pixPlans ?? {})) if (x.offerId) offers.push(x.offerId);
  void st;
  const map = { ...c.lastlink };
  const body = { couponTypeId: c.kind === 'percent' ? 2 : 1, amount: c.kind === 'percent' ? c.value : Math.round(c.value) / 100, recurrent: c.duration !== 'once', ...(c.validFrom || c.validUntil ? { startAt: c.validFrom ? new Date(c.validFrom).toISOString() : undefined, endAt: c.validUntil ? new Date(c.validUntil).toISOString() : undefined } : { lifetime: true }) };
  for (const offerId of new Set(offers)) {
    try {
      if (!c.active) { if (map[offerId]) { await api.deleteCoupon(map[offerId]); delete map[offerId]; out.push(`Cupom ${c.code} removido de uma oferta`); } continue; }
      if (map[offerId]) await api.patchCoupon(map[offerId], body);
      else { const r = await api.createCoupon({ offerId, code: c.code, ...body }); map[offerId] = r.couponId; out.push(`Cupom ${c.code} criado na Lastlink`); }
    } catch (e) { out.push(`Cupom ${c.code}: ${errMsg(e)}`); }
  }
  // ofertas onde ele não vale mais
  for (const [offerId, id] of Object.entries(map)) if (!offers.includes(offerId)) { try { await api.deleteCoupon(id); } catch { /* já removido */ } delete map[offerId]; }
  d.repos.billing.saveCoupon({ ...c, lastlink: map });
  return out;
}

/** Estado da integração para o painel admin (sem expor segredos). */
export function lastlinkStatus(d: Deps) {
  const st = lastlinkState(d);
  const creds = lastlinkCreds(d);
  const base = d.config.publicUrl.replace(/\/+$/, '');
  return {
    configured: !!creds, source: creds?.source ?? null, clientIdHint: creds ? `${creds.clientId.slice(0, 12)}…${creds.clientId.slice(-4)}` : null,
    productId: st.productId ?? null, pixOfferId: st.pixOfferId ?? null, walletId: st.walletId ?? null,
    lastSyncAt: st.lastSyncAt ?? null, lastSyncReport: st.lastSyncReport ?? [], lastError: st.lastError ?? null, lastTestAt: st.lastTestAt ?? null, lastTestOk: st.lastTestOk ?? null,
    apiWebhook: st.webhookId ? { url: st.webhookUrl } : null,
    platformWebhookUrl: `${base}/api/v1/webhooks/lastlink/platform/${platformToken(d)}`,
    platformEvents: ['Purchase_Order_Confirmed', 'Recurrent_Payment', 'Subscription_Canceled', 'Subscription_Expired', 'Payment_Refund', 'Payment_Chargeback'],
    publicHttps: /^https:\/\//.test(base) && !/localhost|127\.0\.0\.1|host\.docker\.internal/.test(base),
    plans: d.repos.plans.list().map((p) => { const c = d.repos.billing.planConfig(p.id); return { id: p.id, name: p.name, offerId: c?.lastlink.offerId ?? null, checkoutUrl: c?.lastlink.checkoutUrl ?? null, pixReady: !!c?.lastlink.pixPlans }; }),
  };
}
