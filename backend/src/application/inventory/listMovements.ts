import type { Deps, Actor } from '../shared';
import { tenantOf, clampLimit } from '../shared';
import { ddmmyyyy, hhmm, daysBetweenLocal, TIME } from '../../domain/time';

const REASON: Record<string, string> = { sale: 'Venda', adjust: 'Ajuste manual', import: 'Importação CSV', return: 'Devolução', manual: 'Cadastro' };

export function agoLabel(at: number, now: number, tz: number): string {
  const diff = Math.max(0, now - at);
  if (diff < TIME.MIN) return 'agora';
  if (diff < TIME.HOUR) return `há ${Math.floor(diff / TIME.MIN)} min`;
  if (daysBetweenLocal(at, now, tz) === 0) return `há ${Math.floor(diff / TIME.HOUR)} h`;
  if (daysBetweenLocal(at, now, tz) === 1) return 'ontem';
  return ddmmyyyy(at, tz);
}

/** GET /inventory/movements — com descrição legível (quem vendeu, de onde veio). */
export function listMovements(d: Deps, actor: Actor, f: { productId?: string; limit?: number }) {
  const tenantId = tenantOf(actor);
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const products = new Map(d.repos.products.all(tenantId).map((p) => [p.id, p]));
  return {
    items: d.repos.products.movements(tenantId, clampLimit(f.limit, 50, 500), f.productId).map((m) => {
      let description = REASON[m.reason] ?? m.reason; let customer: string | null = null; let itemName: string | null = null;
      if (m.reason === 'sale' && m.ref) {
        const sale = d.repos.sales.byConversation(tenantId, m.ref)[0];
        const conv = d.repos.conversations.get(tenantId, m.ref);
        const cu = conv ? d.repos.customers.get(tenantId, conv.customerId) : null;
        if (cu) { const p = cu.name.split(' '); customer = `${p[0]}${p[1] ? ' ' + p[p.length - 1][0] + '.' : ''}`; }
        // quem vendeu: a IA (recuperada ou não) ou o atendente; o nome do item é o registrado na venda
        description = sale ? (sale.origin === 'ai' ? (sale.recovered ? 'Venda recuperada pela IA' : 'Venda pela IA') : `Venda por ${sale.agentName ?? 'atendente'} (atendente)`) : 'Venda';
        itemName = sale?.items.find((i) => i.productId === m.productId)?.name ?? null;
      }
      const ago = agoLabel(m.createdAt, now, tz);
      return { id: m.id, productId: m.productId, product: itemName ?? products.get(m.productId)?.name ?? '—', sku: products.get(m.productId)?.sku ?? '', delta: m.delta, deltaLabel: m.delta > 0 ? `+${m.delta}` : `−${Math.abs(m.delta)}`, reason: m.reason, reasonLabel: REASON[m.reason] ?? m.reason, description, customer, ago,
        balanceAfter: m.balanceAfter, when: `${ddmmyyyy(m.createdAt, tz)} ${hhmm(m.createdAt, tz)}` };
    }),
  };
}
