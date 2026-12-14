import type { Router } from '../router';
import { handleLastlinkApiWebhook, handleLastlinkPlatformWebhook } from '../../../application/billing/webhooks';
import type { Deps } from '../../../application/shared';
import { handleWhatsAppWebhook } from '../../../application/whatsapp/handleWebhook';
import { handlePaymentWebhook } from '../../../application/billing/billing';
import { DomainError } from '../../../domain/errors';
import { verifySignature, safeEqualStr, hmacHex } from '../../security/hmac';

/**
 * Webhooks. WhatsApp: URL com a chave secreta da loja + (apikey da instância no corpo OU assinatura HMAC
 * com timestamp no header x-signature). Pagamentos: HMAC-SHA256 + anti-replay obrigatório.
 */
export function webhookRoutes(r: Router, d: Deps, opts: { whatsappWebhookSecret: string }) {
  r.post('/webhooks/whatsapp/:tenantKey', async (ctx) => {
    const tenant = d.repos.tenants.getByKey(ctx.params.tenantKey);
    if (!tenant) throw new DomainError('NOT_FOUND', 'Webhook desconhecido');
    const sig = ctx.headers['x-signature'];
    if (sig) {
      const secret = hmacHex(opts.whatsappWebhookSecret, tenant.tenantKey);
      const { nonce } = verifySignature(secret, ctx.rawBody, sig, d.clock.now(), (n) => d.repos.nonces.seen('whatsapp', n));
      d.repos.nonces.add('whatsapp', nonce, d.clock.now());
    } else {
      // vários chips: o corpo diz de qual instância da Evolution é (cada uma tem a sua chave)
      const named = typeof ctx.body?.instance === 'string' ? d.repos.instances.getByName(ctx.body.instance) : null;
      const inst = named && named.tenantId === tenant.id ? named : d.repos.instances.getByTenant(tenant.id);
      const token = inst?.tokenEnc ? d.cipher.decrypt(inst.tokenEnc) : null;
      const given = typeof ctx.body?.apikey === 'string' ? ctx.body.apikey : ctx.headers.apikey;
      if (!token || !given || !safeEqualStr(given, token)) throw new DomainError('BAD_SIGNATURE', 'Webhook não autenticado');
    }
    return handleWhatsAppWebhook(d, tenant.tenantKey, ctx.body);
  }, { auth: 'none', rateLimit: 'webhook' });

  // Lastlink: API (Pix pago/estornado, HMAC) e painel (checkout/assinatura no cartão, URL secreta)
  r.post('/webhooks/lastlink', (ctx) => handleLastlinkApiWebhook(d, ctx.rawBody, ctx.headers), { auth: 'none', rateLimit: 'webhook' });
  r.post('/webhooks/lastlink/platform/:token', (ctx) => handleLastlinkPlatformWebhook(d, ctx.params.token, ctx.body), { auth: 'none', rateLimit: 'webhook' });
  r.post('/webhooks/payments', (ctx) => handlePaymentWebhook(d, ctx.rawBody, ctx.headers), { auth: 'none', rateLimit: 'webhook' });
}
