import type { Deps } from '../shared';
import type * as E from '../../domain/entities';
import { TIME } from '../../domain/time';

/** Linha de status da conversa na lista ("IA respondendo…", "Follow-up em 6h", "Atendente: Bia"…). */
export function statusLine(d: Deps, c: E.Conversation, users: Map<string, E.User>): string {
  if (c.recoveryStatus === 'recovered') return '';
  if (c.statusNote) return c.statusNote;
  if (c.assignedTo === 'waiting') return 'Aguardando atendente';
  if (c.assignedTo !== 'ai') { const u = users.get(c.assignedTo); return u ? `Atendente: ${u.name.split(' ')[0]}` : 'Com a equipe'; }
  if (c.importedAt) return 'Do WhatsApp · IA responde a próxima mensagem';
  if (c.unread > 0 && c.lastInboundAt && c.lastInboundAt >= c.lastMessageAt) return 'IA respondendo…';
  const jobs = d.repos.jobs.pendingForConversation(c.tenantId, c.id);
  const next = jobs[0];
  if (next) {
    const action = String(next.payload.action);
    if (action === 'reactivation') return 'Reativação agendada';
    if (action === 'ai_followup' || action === 'offer_coupon') return `Follow-up em ${Math.max(1, Math.round((next.runAt - d.clock.now()) / TIME.HOUR))}h`;
  }
  return '';
}
