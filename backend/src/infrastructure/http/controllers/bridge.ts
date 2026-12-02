import type { Router } from '../router';
import type { Deps } from '../../../application/shared';
import { connectorInstance, bridgeHello, bridgePoll, bridgeResults, bridgeEvents } from '../../../application/whatsapp/bridge';

/**
 * Rotas da extensão "Recuperafone Conector" (WhatsApp rodando no navegador da loja). Autenticadas pelo código de
 * conexão da loja (Authorization: Bearer rfc_…), não pela sessão do painel.
 */
export function bridgeRoutes(r: Router, d: Deps) {
  const N = { auth: 'none' as const, rateLimit: 'webhook' as const };
  r.post('/bridge/hello', (ctx) => bridgeHello(d, connectorInstance(d, ctx.headers.authorization), ctx.body, ctx.ip), N);
  r.get('/bridge/commands', (ctx) => bridgePoll(d, connectorInstance(d, ctx.headers.authorization), Number(ctx.query.get('wait') ?? 25) * 1000), N);
  // o histórico (ao conectar) pode ser grande
  r.post('/bridge/results', (ctx) => bridgeResults(d, connectorInstance(d, ctx.headers.authorization), ctx.body), { ...N, bodyLimit: 8 * 1024 * 1024 });
  // mensagens podem trazer a foto que o cliente mandou (base64)
  r.post('/bridge/events', (ctx) => bridgeEvents(d, connectorInstance(d, ctx.headers.authorization), ctx.body), { ...N, bodyLimit: 8 * 1024 * 1024 });
}
