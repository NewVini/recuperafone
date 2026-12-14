import type { Router } from '../router';
import type { Deps } from '../../../application/shared';
import { returnLocalSession } from '../../../application/whatsapp/localSession';
import { bridgeAuth, deviceOf, bridgeHello, bridgePoll, bridgeResults, bridgeEvents } from '../../../application/whatsapp/bridge';
import { deviceState, deviceTake, upgradeConnector, deviceLeave } from '../../../application/whatsapp/chips';

/**
 * Rotas de quem roda o WhatsApp fora do servidor: a extensão "Recuperafone Conector" e o programa do Windows. Autenticadas
 * pelo código de conexão (Authorization: Bearer rfc_…, um chip) ou pelo código do computador da loja (Bearer rfd_… +
 * cabeçalho x-rf-chip com o chip), não pela sessão do painel.
 */
export function bridgeRoutes(r: Router, d: Deps) {
  const auth = (h: Record<string, any>) => bridgeAuth(d, h.authorization, h['x-rf-chip']);
  const N = { auth: 'none' as const, rateLimit: 'webhook' as const, before: (h: Record<string, any>) => { auth(h); } };
  const D = { auth: 'none' as const, rateLimit: 'webhook' as const, before: (h: Record<string, any>) => { deviceOf(d, h.authorization); } };
  r.post('/bridge/hello', (ctx) => bridgeHello(d, auth(ctx.headers), ctx.body, ctx.ip), N);
  r.get('/bridge/commands', (ctx) => bridgePoll(d, auth(ctx.headers), Number(ctx.query.get('wait') ?? 25) * 1000), N);
  // o histórico (ao conectar) pode ser grande
  r.post('/bridge/results', (ctx) => bridgeResults(d, auth(ctx.headers), ctx.body), { ...N, bodyLimit: 8 * 1024 * 1024 });
  // mensagens podem trazer a foto que o cliente mandou (base64)
  r.post('/bridge/events', (ctx) => bridgeEvents(d, auth(ctx.headers), ctx.body), { ...N, bodyLimit: 8 * 1024 * 1024 });
  // a sessão do WhatsApp sai do computador (para o servidor ou para outro computador; o Caddy libera o corpo maior só aqui)
  r.post('/bridge/return', (ctx) => returnLocalSession(d, auth(ctx.headers), ctx.body), { ...N, bodyLimit: 20 * 1024 * 1024 });
  // computador da loja: o que rodar, receber um chip, deixar a loja
  r.get('/bridge/device', (ctx) => deviceState(d, deviceOf(d, ctx.headers.authorization), ctx.ip, ctx.query.get('version')), D);
  r.post('/bridge/take', (ctx) => deviceTake(d, deviceOf(d, ctx.headers.authorization), String(ctx.headers['x-rf-chip'] ?? '')), D);
  r.post('/bridge/device/leave', (ctx) => deviceLeave(d, deviceOf(d, ctx.headers.authorization)), D);
  // programa antigo (código de um chip) vira computador cadastrado
  r.post('/bridge/upgrade', (ctx) => upgradeConnector(d, ctx.headers.authorization, ctx.body, ctx.ip), { auth: 'none', rateLimit: 'webhook' });
}
