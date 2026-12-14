import type { SessionVault, WhatsAppSession } from '../../ports';
import { DomainError } from '../../domain/errors';

/** Cofre de sessões (infra/evolution/cofre.mjs), por 127.0.0.1 com token próprio. Nunca registra o conteúdo da sessão. */
export class HttpSessionVault implements SessionVault {
  constructor(private readonly url: string, private readonly token: string, private readonly fetchImpl: typeof fetch = fetch, private readonly pauseMs = 3000) {}

  private async call(path: string, body: Record<string, unknown>, timeoutMs: number): Promise<any> {
    let r: Response;
    try {
      r = await this.fetchImpl(this.url.replace(/\/+$/, '') + path, {
        method: 'POST', headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
      });
    } catch { throw new VaultUnknownError(); }
    const j: any = await r.json().catch(() => null);
    if (r.ok && j) return j;
    if (r.ok) throw new VaultUnknownError();
    // o cofre só responde erro quando nada mudou de lugar (500 = falha no meio, sem garantia)
    if (r.status === 500) throw new VaultUnknownError();
    throw new DomainError(r.status === 409 ? 'CONFLICT' : 'UPSTREAM', typeof j?.error === 'string' && r.status !== 401 ? j.error : 'O servidor do WhatsApp recusou o pedido');
  }

  async release(instance: string) {
    const r = await this.call('/release', { instance }, 60_000);
    const s = r.session;
    if (s === null || s === undefined) return null;
    if (typeof s.creds !== 'string' || !s.keys || typeof s.keys !== 'object') throw new VaultUnknownError();
    return { creds: s.creds, keys: s.keys } as WhatsAppSession;
  }
  async confirm(instance: string) { await this.call('/confirm', { instance }, 10_000); }
  async restore(instance: string, session: WhatsAppSession) {
    try { return { open: !!(await this.call('/restore', { instance, session }, 60_000)).open }; }
    catch (e) {
      if (!(e instanceof VaultUnknownError)) throw e;
      // não deu para saber se entrou: pergunta onde a sessão está (só dá erro se nem isso responder)
      for (let i = 0; ; i++) {
        try {
          const w = await this.call('/where', { instance }, 10_000);
          if (w.here) return { open: !!w.open };
          break;
        } catch { if (i >= 4) throw e; await new Promise((r) => setTimeout(r, this.pauseMs)); }
      }
      throw new DomainError('UPSTREAM', 'A sessão não entrou no servidor; nada foi mudado');
    }
  }
}

/** O cofre não respondeu a tempo ou falhou no meio: não dá para saber de que lado a sessão ficou. */
export class VaultUnknownError extends DomainError {
  constructor() { super('UPSTREAM', 'O servidor do WhatsApp não respondeu a tempo. Espere um minuto e tente de novo.', { unknown: true }); }
}
