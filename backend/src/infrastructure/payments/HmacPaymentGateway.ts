import type { PaymentGateway } from '../../ports';
import { DomainError } from '../../domain/errors';
import { verifySignature, signPayload } from '../security/hmac';

/** Webhook de pagamento (pix/cartão/boleto) assinado com HMAC-SHA256 + timestamp (anti-replay 5 min). */
export class HmacPaymentGateway implements PaymentGateway {
  constructor(private readonly secret: string, private readonly now: () => number) {}
  verifyWebhook(rawBody: string, headers: Record<string, string | undefined>) {
    const { nonce } = verifySignature(this.secret, rawBody, headers['x-signature'], this.now());
    let body: any;
    try { body = JSON.parse(rawBody); } catch { throw new DomainError('VALIDATION', 'JSON inválido'); }
    if (typeof body?.invoiceId !== 'string' || !['paid', 'failed'].includes(body?.status)) throw new DomainError('VALIDATION', 'Payload de pagamento inválido');
    return { invoiceId: body.invoiceId, status: body.status as 'paid' | 'failed', nonce };
  }
}

/** Cliente "fake" de PSP para testes/e2e: assina e envia o webhook como o provedor faria. */
export class FakePayment {
  constructor(private readonly secret: string) {}
  sign(body: object, tsSec = Math.floor(Date.now() / 1000)) { const raw = JSON.stringify(body); return { raw, signature: signPayload(this.secret, raw, tsSec) }; }
}
