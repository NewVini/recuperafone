import type { LastlinkApi } from '../../ports';

/**
 * Cliente da API pública da Lastlink (https://api.lastlink.com/docs). OAuth2 client_credentials (token de ~5 min,
 * renovado sozinho), Idempotency-Key nas criações, erros RFC 7807 → LastlinkError(status, code). Sem sandbox: em
 * produção tudo é real — por isso o painel só sincroniza o catálogo quando o admin pede.
 */
export class LastlinkError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly traceId?: string) { super(message); this.name = 'LastlinkError'; }
}

export interface LastlinkCreds { baseUrl: string; clientId: string; clientSecret: string; scope?: string }

export class LastlinkClient implements LastlinkApi {
  private token: { value: string; exp: number } | null = null;
  constructor(private readonly c: LastlinkCreds, private readonly fetchImpl: typeof fetch = fetch, private readonly now: () => number = Date.now) {}

  async accessToken(): Promise<string> {
    if (this.token && this.token.exp > this.now() + 20_000) return this.token.value;
    const form = (scope?: string) => { const p = new URLSearchParams({ grant_type: 'client_credentials', client_id: this.c.clientId, client_secret: this.c.clientSecret }); if (scope) p.set('scope', scope); return p.toString(); };
    const ask = (scope?: string) => this.fetchImpl(`${this.c.baseUrl}/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: form(scope) });
    let res = await ask(this.c.scope);
    // credencial sem algum escopo pedido: tenta sem escopo extra (só o padrão da credencial)
    if (res.status === 400 && this.c.scope) { const b = await res.clone().json().catch(() => ({})); if (String(b?.error ?? b?.code ?? '').includes('invalid_scope')) res = await ask(undefined); }
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) throw new LastlinkError(res.status, String(body?.error ?? body?.code ?? 'auth_failed'), res.status === 401 || res.status === 400 ? 'Credenciais da Lastlink recusadas (confira client_id e client_secret)' : `Falha ao autenticar na Lastlink (${res.status})`);
    this.token = { value: body.access_token, exp: this.now() + Math.max(30, Number(body.expires_in) || 300) * 1000 };
    return this.token.value;
  }

  private async call<T = any>(method: string, path: string, body?: unknown, idem?: string, retry = true): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${await this.accessToken()}`, accept: 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (idem) headers['idempotency-key'] = idem.slice(0, 200);
    const res = await this.fetchImpl(`${this.c.baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 401 && retry) { this.token = null; return this.call(method, path, body, idem, false); }
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text.slice(0, 300) }; }
    if (!res.ok) throw new LastlinkError(res.status, String(data?.code ?? data?.title ?? `http_${res.status}`), String(data?.detail ?? data?.title ?? `Lastlink respondeu ${res.status}`), data?.traceId);
    return data as T;
  }
  private q(params: Record<string, string | number | undefined>) { const p = new URLSearchParams(); for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') p.set(k, String(v)); const s = p.toString(); return s ? `?${s}` : ''; }

  // catálogo
  products(cursor?: string) { return this.call('GET', `/v1/products${this.q({ limit: 100, cursor })}`); }
  createProduct(title: string, idem: string) { return this.call('POST', '/v1/products', { title, productType: 'checkout_only' }, idem); }
  async setProductImage(productId: string, bytes: Uint8Array, filename: string, mime = 'image/png', retry = true): Promise<any> {
    const form = new FormData();
    form.append('file', new Blob([bytes as BlobPart], { type: mime }), filename);
    const res = await this.fetchImpl(`${this.c.baseUrl}/v1/products/${encodeURIComponent(productId)}/image`, {
      method: 'PUT',
      headers: { authorization: `Bearer ${await this.accessToken()}`, accept: 'application/json' },
      body: form,
    });
    if (res.status === 401 && retry) { this.token = null; return this.setProductImage(productId, bytes, filename, mime, false); }
    const text = await res.text();
    let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = { detail: text.slice(0, 300) }; }
    if (!res.ok) throw new LastlinkError(res.status, String(data?.code ?? data?.title ?? `http_${res.status}`), String(data?.detail ?? data?.title ?? `Lastlink respondeu ${res.status}`), data?.traceId);
    return data;
  }
  wallets() { return this.call('GET', '/v1/wallets'); }
  offers(code?: string, cursor?: string) { return this.call('GET', `/v1/offers${this.q({ code, limit: 100, cursor })}`); }
  offer(offerId: string) { return this.call('GET', `/v1/offers/${encodeURIComponent(offerId)}`); }
  createOffer(body: Record<string, unknown>, idem: string) { return this.call('POST', '/v1/offers', body, idem); }
  patchOffer(offerId: string, body: Record<string, unknown>) { return this.call('PATCH', `/v1/offers/${encodeURIComponent(offerId)}`, body); }
  addPlan(offerId: string, body: Record<string, unknown>, idem: string) { return this.call('POST', `/v1/offers/${encodeURIComponent(offerId)}/plans`, body, idem); }
  deactivatePlan(offerId: string, planId: string) { return this.call('POST', `/v1/offers/${encodeURIComponent(offerId)}/plans/${encodeURIComponent(planId)}/deactivate`, {}); }
  // cupons
  coupons(offerId: string) { return this.call('GET', `/v1/coupons${this.q({ offerId })}`); }
  createCoupon(body: Record<string, unknown>) { return this.call('POST', '/v1/coupons', body); }
  patchCoupon(couponId: string, body: Record<string, unknown>) { return this.call('PATCH', `/v1/coupons/${encodeURIComponent(couponId)}`, body); }
  deleteCoupon(couponId: string) { return this.call('DELETE', `/v1/coupons/${encodeURIComponent(couponId)}`); }
  // cobranças Pix
  createCharge(body: Record<string, unknown>, idem: string) { return this.call('POST', '/v1/charges', body, idem); }
  charge(chargeId: string) { return this.call('GET', `/v1/charges/${encodeURIComponent(chargeId)}`); }
  cancelCharge(chargeId: string) { return this.call('POST', `/v1/charges/${encodeURIComponent(chargeId)}/cancel`, {}); }
  refundCharge(chargeId: string, autoApprove = false) { return this.call('POST', `/v1/charges/${encodeURIComponent(chargeId)}/refund`, { autoApprove }); }
  // webhooks da API (pix.paid, pix.refunded)
  webhooks() { return this.call('GET', '/v1/webhooks'); }
  createWebhook(url: string, events: string[]) { return this.call('POST', '/v1/webhooks', { url, events }); }
  deleteWebhook(id: string) { return this.call('DELETE', `/v1/webhooks/${encodeURIComponent(id)}`); }
}
