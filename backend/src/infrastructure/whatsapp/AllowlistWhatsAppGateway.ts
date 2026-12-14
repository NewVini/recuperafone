import type { WhatsAppGateway, Logger, WaMessageRef } from '../../ports';
import type { WhatsAppEvent } from '../../domain/events';
import { DomainError } from '../../domain/errors';

/**
 * Trava de segurança para testes com um WhatsApp real (env WHATSAPP_ALLOWLIST="5585999990000,5511988887777").
 * - mensagens recebidas de números fora da lista só são espelhadas no painel (a IA não responde, sem lead, sem tique azul);
 * - envios para números fora da lista são recusados antes de chegar à Evolution API.
 * Assim um chip conectado mostra as conversas reais, mas não responde contatos pessoais nem dispara follow-ups.
 */
export class AllowlistWhatsAppGateway implements WhatsAppGateway {
  private readonly allowed: Set<string>;
  constructor(private readonly inner: WhatsAppGateway, numbers: string[], private readonly logger?: Logger) {
    this.allowed = new Set(numbers.map((n) => n.replace(/\D/g, '')).filter((n) => n.length >= 10));
  }
  static parse(list: string | undefined) { return (list ?? '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean); }

  /** Aceita o número com ou sem o 9º dígito (o WhatsApp às vezes entrega celulares BR sem ele). */
  isAllowed(numberOrJid: string) {
    const d = numberOrJid.split('@')[0].replace(/\D/g, '');
    if (this.allowed.has(d)) return true;
    const br = /^55(\d{2})(\d{8,9})$/.exec(d);
    if (!br) return false;
    const [, ddd, rest] = br;
    const alt = rest.length === 9 && rest.startsWith('9') ? `55${ddd}${rest.slice(1)}` : rest.length === 8 ? `55${ddd}9${rest}` : null;
    return !!alt && this.allowed.has(alt);
  }
  private guard(to: string) {
    if (!this.isAllowed(to)) {
      this.logger?.warn('whatsapp send blocked by allowlist', { to: to.replace(/\d(?=\d{4})/g, '•') });
      throw new DomainError('FORBIDDEN', 'Envio bloqueado: número fora da lista de teste (WHATSAPP_ALLOWLIST)');
    }
  }

  createInstance(name: string, webhookUrl: string, token?: string) { return this.inner.createInstance(name, webhookUrl, token); }
  getQr(name: string) { return this.inner.getQr(name); }
  getStatus(name: string) { return this.inner.getStatus(name); }
  disconnect(name: string) { return this.inner.disconnect(name); }
  async sendText(name: string, to: string, text: string, opts?: { typingMs?: number }) { this.guard(to); return this.inner.sendText(name, to, text, opts); }
  async sendImage(name: string, to: string, media: string, caption?: string, mime?: string) { this.guard(to); return this.inner.sendImage(name, to, media, caption, mime); }
  async sendAudio(name: string, to: string, base64: string, opts?: { recordingMs?: number }) {
    this.guard(to);
    if (!this.inner.sendAudio) throw new Error('Envio de áudio indisponível');
    return this.inner.sendAudio(name, to, base64, opts);
  }
  async markRead(name: string, remoteJid: string, messageId: string) { if (this.inner.markRead) await this.inner.markRead(name, remoteJid, messageId); }
  fetchHistory(name: string, opts: { since: number; maxMessages: number }) {
    if (!this.inner.fetchHistory) return Promise.resolve({ messages: [], unread: [] });
    return this.inner.fetchHistory(name, opts); // só leitura: o histórico é espelhado sem resposta
  }
  fetchProfilePicture(name: string, jid: string) {
    return this.inner.fetchProfilePicture ? this.inner.fetchProfilePicture(name, jid) : Promise.resolve(null); // só leitura
  }
  async ensureWebhook(name: string, webhookUrl: string) { if (this.inner.ensureWebhook) await this.inner.ensureWebhook(name, webhookUrl); }
  downloadMedia(name: string, ref: WaMessageRef) { return this.inner.downloadMedia ? this.inner.downloadMedia(name, ref) : Promise.resolve(null); } // só leitura
  async deleteForEveryone(name: string, ref: WaMessageRef) {
    if (!this.inner.deleteForEveryone) throw new Error('Apagar para todos indisponível');
    return this.inner.deleteForEveryone(name, ref);
  }
  async sendMedia(name: string, to: string, m: { kind: 'video' | 'image' | 'document'; base64: string; mime: string; caption?: string; fileName?: string }) {
    this.guard(to);
    if (!this.inner.sendMedia) throw new Error('Envio de vídeo/arquivo indisponível');
    return this.inner.sendMedia(name, to, m);
  }
  parseWebhook(raw: unknown): WhatsAppEvent[] {
    return this.inner.parseWebhook(raw).map((ev) => {
      if (ev.kind !== 'message' || ev.fromMe || this.isAllowed(ev.from)) return ev;
      this.logger?.info('whatsapp inbound mirrored only (allowlist)', { from: ev.from.split('@')[0].replace(/\d(?=\d{4})/g, '•') });
      return { ...ev, mirrorOnly: true };
    });
  }
}
