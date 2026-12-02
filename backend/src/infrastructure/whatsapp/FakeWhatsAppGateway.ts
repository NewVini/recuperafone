import type { WhatsAppGateway } from '../../ports';
import { parseEvolutionWebhook } from './EvolutionApiGateway';

/** Gateway em memória (sem HTTP) para testes unitários de casos de uso e demos offline. */
export class FakeWhatsAppGateway implements WhatsAppGateway {
  sent: { instance: string; to: string; text: string }[] = [];
  state: Record<string, 'open' | 'close' | 'connecting'> = {};
  async createInstance(name: string, _webhookUrl?: string, token?: string) { this.state[name] = 'connecting'; return { instanceName: name, token: token ?? 'fake-token-' + name, qr: 'data:image/png;base64,AAAA' }; }
  async getQr(_name: string) { return { qr: 'data:image/png;base64,AAAA', pairingCode: null }; }
  async getStatus(name: string) { return this.state[name] ?? 'close'; }
  async sendText(instance: string, to: string, text: string) { this.sent.push({ instance, to, text }); return { externalId: `fake-${this.sent.length}` }; }
  async sendImage(instance: string, to: string, _m: string, caption?: string) { this.sent.push({ instance, to, text: caption ?? '[imagem]' }); return { externalId: `fake-${this.sent.length}` }; }
  async sendAudio(instance: string, to: string) { this.sent.push({ instance, to, text: '[áudio]' }); return { externalId: `fake-${this.sent.length}` }; }
  async disconnect(name: string) { this.state[name] = 'close'; }
  parseWebhook(raw: unknown) { return parseEvolutionWebhook(raw); }
}
