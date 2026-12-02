import { createServer, type Server } from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';

/**
 * Lastlink de mentira (testes e desenvolvimento): token OAuth, produtos, ofertas com planos, cupons, cobranças Pix
 * (com QR), reembolso e webhooks assinados como a de verdade (X-Lastlink-Signature: t=…,v1=HMAC-SHA256("t.corpo")).
 * `pay(chargeId)` simula o pagamento do Pix; `platform(url, payload)` simula os webhooks do painel (cartão).
 */
export class FakeLastlinkServer {
  server: Server | null = null;
  url = '';
  clientId = 'creator-test';
  clientSecret = 'segredo-de-teste';
  requests: { method: string; path: string; body: any; idem?: string }[] = [];
  products: any[] = [];
  offers: any[] = [];
  coupons: any[] = [];
  charges: any[] = [];
  webhooks: any[] = [];
  private idem = new Map<string, any>();
  private tokens = new Set<string>();
  /** relógio usado na assinatura dos webhooks (segundos) */
  now: () => number = () => Math.floor(Date.now() / 1000);

  async start() {
    this.server = createServer(async (req, res) => {
      const u = new URL(req.url ?? '/', 'http://x');
      let raw = ''; for await (const c of req) raw += c;
      const ctype = String(req.headers['content-type'] ?? '');
      const body = raw ? (ctype.includes('json') ? JSON.parse(raw) : ctype.includes('x-www-form-urlencoded') ? Object.fromEntries(new URLSearchParams(raw)) : undefined) : undefined;
      const idem = req.headers['idempotency-key'] as string | undefined;
      this.requests.push({ method: req.method ?? 'GET', path: u.pathname + u.search, body, idem });
      const send = (status: number, data?: unknown) => { res.writeHead(status, { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }); res.end(data === undefined ? '' : JSON.stringify(data)); };
      const problem = (status: number, code: string, detail: string) => send(status, { type: `https://api.lastlink.com/errors/${code}`, title: code, status, code, detail, traceId: '00-fake' });
      try {
        // QR do Pix (a Lastlink serve PNG; aqui um desenho de QR em SVG, marcado como simulado)
        const qr = /^\/v1\/pix\/([\w-]+)\.png$/.exec(u.pathname);
        if (qr) {
          const h = createHmac('sha256', 'qr').update(qr[1]).digest(); let cells = '';
          for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) { const finder = (x < 7 && y < 7) || (x > 17 && y < 7) || (x < 7 && y > 17); const on = finder ? (x % 6 === 0 || y % 6 === 0 || (x % 6 >= 2 && x % 6 <= 4 && y % 6 >= 2 && y % 6 <= 4) || x === 24 || y === 24) : (h[(x * 25 + y) % 32] >> ((x + y) % 8)) & 1; if (on) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }
          res.writeHead(200, { 'content-type': 'image/svg+xml' });
          return res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 29 29" width="240" height="240"><rect x="-2" y="-2" width="29" height="29" fill="#fff"/><g fill="#111">${cells}</g></svg>`);
        }
        if (u.pathname === '/oauth/token' && req.method === 'POST') {
          if (body?.client_id !== this.clientId || body?.client_secret !== this.clientSecret) return send(401, { error: 'invalid_client' });
          const t = `tok_${randomUUID()}`; this.tokens.add(t);
          return send(200, { access_token: t, expires_in: 300, token_type: 'Bearer' });
        }
        const auth = String(req.headers.authorization ?? '').replace(/^Bearer\s+/, '');
        if (!this.tokens.has(auth)) return problem(401, 'unauthorized', 'Token inválido');
        const key = idem ? `${req.method} ${u.pathname} ${idem}` : null;
        if (key && this.idem.has(key)) return send(200, this.idem.get(key));
        const created = (data: any) => { if (key) this.idem.set(key, data); send(201, data); };
        const m = (re: RegExp) => re.exec(u.pathname);
        let x: RegExpExecArray | null;
        if (u.pathname === '/v1/products' && req.method === 'GET') return send(200, { data: this.products, hasMore: false, nextCursor: null });
        if (u.pathname === '/v1/products' && req.method === 'POST') { const p = { productId: randomUUID(), title: body.title, friendlyUrl: `fake-${this.products.length + 1}`, hasImage: false }; this.products.push(p); return created(p); }
        if ((x = m(/^\/v1\/products\/([^/]+)\/image$/)) && req.method === 'PUT') {
          const p = this.products.find((y) => y.productId === x![1]);
          if (!p) return problem(404, 'not_found', 'Produto não encontrado');
          p.hasImage = true;
          return send(200, p);
        }
        if (u.pathname === '/v1/wallets' && req.method === 'GET') return send(200, { data: [{ walletId: 'wallet-fake' }] });
        if (u.pathname === '/v1/offers' && req.method === 'GET') return send(200, { data: this.offers.filter((o) => !u.searchParams.get('code') || o.code === u.searchParams.get('code')).map((o) => this.summary(o)), hasMore: false, nextCursor: null });
        if (u.pathname === '/v1/offers' && req.method === 'POST') {
          const o = { offerId: randomUUID(), code: `OF${this.offers.length + 1}`, productId: body.productId, name: body.name, billingType: body.billingType, pixEnabled: !!body.pixEnabled, plans: (body.plans ?? []).map((p: any) => ({ ...p, planId: randomUUID(), active: true })) };
          this.offers.push(o);
          return created({ offerId: o.offerId, code: o.code, planIds: o.plans.map((p: any) => p.planId) });
        }
        if ((x = m(/^\/v1\/offers\/([^/]+)$/))) { const o = this.offers.find((y) => y.offerId === x![1]); if (!o) return problem(404, 'offer_not_found', 'Oferta não encontrada'); if (req.method === 'PATCH') Object.assign(o, body); return send(200, this.summary(o)); }
        if ((x = m(/^\/v1\/offers\/([^/]+)\/plans$/)) && req.method === 'POST') {
          const o = this.offers.find((y) => y.offerId === x![1]); if (!o) return problem(404, 'offer_not_found', 'Oferta não encontrada');
          const clash = o.billingType === 'ONE_TIME' ? o.plans.find((p: any) => p.active) : o.plans.find((p: any) => p.active && p.recurrenceMonths === body.recurrenceMonths);
          if (clash && !body.replacePricing) return problem(409, 'plan_already_active', `A oferta já tem um plano ativo de ${o.billingType === 'ONE_TIME' ? 'pagamento único' : 'mesma periodicidade'} (${clash.planId}).`);
          if (body.replacePricing) for (const p of o.plans) p.active = false;
          const p = { ...body, planId: randomUUID(), active: true }; o.plans.push(p);
          return created({ planId: p.planId });
        }
        if ((x = m(/^\/v1\/offers\/([^/]+)\/plans\/([^/]+)\/deactivate$/))) { const o = this.offers.find((y) => y.offerId === x![1]); const p = o?.plans.find((y: any) => y.planId === x![2]); if (!p) return problem(404, 'offer_not_found', 'Plano não encontrado'); p.active = false; return send(200, { planId: p.planId, deactivated: true, activePlanCount: o.plans.filter((y: any) => y.active).length }); }
        if (u.pathname === '/v1/coupons' && req.method === 'GET') return send(200, this.coupons.filter((c) => c.offerId === u.searchParams.get('offerId') && !c.deleted));
        if (u.pathname === '/v1/coupons' && req.method === 'POST') {
          if (this.coupons.some((c) => c.offerId === body.offerId && c.code === body.code && !c.deleted)) return problem(409, 'coupon_code_conflict', 'Código já usado nesta oferta');
          const c = { couponId: randomUUID(), offerId: body.offerId, code: body.code, couponTypeId: body.couponTypeId, amount: body.amount, isEnabled: true, startAt: body.startAt ?? null, endAt: body.endAt ?? null, isLifetime: !!body.lifetime, recurrent: !!body.recurrent, recurrencyMonths: body.recurrencyMonths ?? null };
          this.coupons.push(c); return send(201, c);
        }
        if ((x = m(/^\/v1\/coupons\/([^/]+)$/))) { const c = this.coupons.find((y) => y.couponId === x![1] && !y.deleted); if (!c) return problem(404, 'coupon_not_found', 'Cupom não encontrado'); if (req.method === 'DELETE') { c.deleted = true; return send(204); } if (req.method === 'PATCH') Object.assign(c, body); return send(200, c); }
        if (u.pathname === '/v1/charges' && req.method === 'POST') {
          if (!idem) return problem(400, 'invalid_request', 'Idempotency-Key obrigatório');
          if (body.type !== 'pix') return problem(422, 'unsupported_payment_type', 'Tipo de pagamento não suportado.');
          const o = this.offers.find((y) => y.offerId === body.offerId); const p = o?.plans.find((y: any) => y.planId === body.planId && y.active);
          if (!o || !p) return problem(404, 'offer_not_found', 'Oferta ou plano não encontrado');
          if (!/^\d{11}$|^\d{14}$/.test(String(body.buyer?.document ?? ''))) return problem(400, 'invalid_request', 'buyer.document obrigatório');
          let amount = p.amount;
          if (body.couponCode || body.couponId) { const c = this.coupons.find((y) => y.offerId === o.offerId && (y.couponId === body.couponId || y.code === body.couponCode) && !y.deleted); if (!c) return problem(422, 'coupon_not_found', 'Cupom não encontrado'); amount = c.couponTypeId === 2 ? Math.round(amount * (1 - c.amount / 100)) : Math.round(amount - c.amount * 100); amount = Math.max(500, amount); }
          const id = randomUUID();
          const ch = { chargeId: id, status: 'PENDING', type: 'pix', amount, offerId: o.offerId, planId: p.planId, buyer: body.buyer, couponCode: body.couponCode ?? null, affiliateId: body.affiliateId ?? null, externalReference: body.externalReference ?? null, metadata: body.metadata ?? null, paidAt: null, createdAt: new Date().toISOString(), pix: { qrCode: `${this.url}/v1/pix/${id}.png`, emv: `00020101021226850014br.gov.bcb.pix2563fake/${id}5204000053039865406${(amount / 100).toFixed(2)}5802BR`, expiresAt: new Date(Date.now() + 3600_000).toISOString() } };
          this.charges.push(ch);
          return created({ chargeId: id, status: ch.status, type: 'pix', externalReference: ch.externalReference, pix: ch.pix });
        }
        if ((x = m(/^\/v1\/charges\/([^/]+)$/))) { const ch = this.charges.find((y) => y.chargeId === x![1]); if (!ch) return problem(404, 'charge_not_found', 'Cobrança não encontrada'); return send(200, { chargeId: ch.chargeId, status: ch.status, type: 'pix', paidAt: ch.paidAt, externalReference: ch.externalReference, metadata: ch.metadata, pix: ch.status === 'PENDING' ? ch.pix : { ...ch.pix, qrCode: null } }); }
        if ((x = m(/^\/v1\/charges\/([^/]+)\/cancel$/))) { const ch = this.charges.find((y) => y.chargeId === x![1]); if (!ch) return problem(404, 'charge_not_found', 'Cobrança não encontrada'); if (ch.status === 'PAID') return problem(409, 'charge_already_paid', 'Cobrança já paga'); ch.status = 'CANCELLED'; return send(200, { chargeId: ch.chargeId, status: ch.status, type: 'pix' }); }
        if ((x = m(/^\/v1\/charges\/([^/]+)\/refund$/))) { const ch = this.charges.find((y) => y.chargeId === x![1]); if (!ch || ch.status !== 'PAID') return problem(404, 'charge_not_found', 'Só cobrança paga'); ch.refund = ch.refund ?? { refundId: randomUUID(), chargeId: ch.chargeId, status: body?.autoApprove ? 'PROCESSING' : 'UNDER_REVIEW', amount: ch.amount, createdAt: new Date().toISOString(), refundedAt: null }; return send(201, ch.refund); }
        if (u.pathname === '/v1/webhooks' && req.method === 'GET') return send(200, this.webhooks.map(({ secret, ...w }) => w));
        if (u.pathname === '/v1/webhooks' && req.method === 'POST') { const w = { id: randomUUID(), url: body.url, events: body.events, active: true, createdAt: new Date().toISOString(), secret: `whsec_${randomUUID().replace(/-/g, '')}` }; this.webhooks.push(w); return send(201, { ...w, message: 'Guarde o secret' }); }
        if ((x = m(/^\/v1\/webhooks\/([^/]+)$/)) && req.method === 'DELETE') { this.webhooks = this.webhooks.filter((w) => w.id !== x![1]); return send(204); }
        return problem(404, 'not_found', `Rota ${req.method} ${u.pathname} não existe no simulador`);
      } catch (e) { return problem(500, 'fake_error', String(e)); }
    });
    await new Promise<void>((r) => this.server!.listen(0, '127.0.0.1', () => r()));
    this.url = `http://127.0.0.1:${(this.server.address() as any).port}`;
    return this;
  }
  async stop() { await new Promise<void>((r) => (this.server ? this.server.close(() => r()) : r())); }

  private summary(o: any) {
    const plans = o.plans.filter((p: any) => p.active).sort((a: any, b: any) => a.amount - b.amount).map((p: any) => ({ planId: p.planId, amount: p.amount, membershipFee: p.membershipFee ?? 0, billingType: o.billingType, recurrenceMonths: o.billingType === 'SUBSCRIPTION' ? p.recurrenceMonths : null }));
    return { offerId: o.offerId, code: o.code, title: o.name, name: o.name, checkoutUrl: `https://lastlink.com/p/${o.code}`, billingType: o.billingType, sellable: true, activePlanCount: plans.length, pixEnabled: o.pixEnabled, productId: o.productId, walletId: 'wallet-fake', plans };
  }

  /** Simula o pagamento do Pix: marca paga e entrega `pix.paid` assinado para os webhooks cadastrados. */
  async pay(chargeId: string) {
    const ch = this.charges.find((c) => c.chargeId === chargeId);
    if (!ch) throw new Error('cobrança inexistente');
    if (ch.status !== 'PAID') { ch.status = 'PAID'; ch.paidAt = new Date().toISOString(); }
    const out = [];
    for (const w of this.webhooks.filter((x) => x.active && x.events.includes('pix.paid'))) out.push(await this.deliver(w, 'pix.paid', { chargeId, status: 'PAID', paidAt: ch.paidAt, gatewayTransactionId: `E${chargeId.slice(0, 8)}`, externalReference: ch.externalReference }));
    return out;
  }
  /** Entrega um evento da API com a assinatura da Lastlink (ou uma assinatura errada, para testar a recusa). */
  async deliver(w: { url: string; secret: string }, type: string, data: unknown, opts: { badSignature?: boolean } = {}) {
    // id determinístico por (cobrança, evento), como a Lastlink: reentrega tem o mesmo id
    const raw = JSON.stringify({ id: createHmac('sha256', 'id').update(`${type}:${(data as any)?.chargeId ?? JSON.stringify(data)}`).digest('hex').slice(0, 32), type, createdAt: new Date().toISOString(), data });
    const t = this.now();
    const sig = createHmac('sha256', opts.badSignature ? 'errado' : w.secret).update(`${t}.${raw}`).digest('hex');
    const res = await fetch(w.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-lastlink-signature': `t=${t},v1=${sig}`, 'x-lastlink-timestamp': String(t), 'x-lastlink-event': type }, body: raw });
    return { status: res.status, body: await res.json().catch(() => null) };
  }
  /** Webhook do painel da Lastlink (checkout/assinatura no cartão): sem assinatura, autenticado pela URL secreta. */
  async platform(url: string, payload: unknown) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    return { status: res.status, body: await res.json().catch(() => null) };
  }
}
