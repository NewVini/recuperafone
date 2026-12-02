import type { Deps } from '../shared';
import { backupIfDue } from '../infra/infra';
import { runBilling } from '../billing/engine';
import type * as E from '../../domain/entities';
import { sendOutbound, assignToAgent } from '../conversations/ops';
import { generateReply, loadProfile } from '../ai/replyEngine';
import { sweepQueues } from './sweepQueues';
import { nextOpening } from '../../domain/businessHours';
import { isAudioCategory } from '../../domain/media';
import { sendAudioCategory } from '../media/media';

/** Worker de follow-up: tabela `jobs` persistida, com retry exponencial (até 3 tentativas). */
export async function runDueJobs(d: Deps, limit = 20): Promise<{ ran: number; skipped: number; failed: number }> {
  let ran = 0, skipped = 0, failed = 0;
  for (const job of d.repos.jobs.due(d.clock.now(), limit)) {
    if (!d.repos.jobs.markRunning(job.id)) continue;
    // mensagem automática só com a loja aberta: de madrugada é padrão de robô (e incomoda o cliente)
    const hours = d.repos.tenants.get(job.tenantId)?.settings?.hours;
    const open = nextOpening(d.clock.now(), hours, d.config.tzOffsetMin);
    if (open > d.clock.now()) {
      // alguns minutos de folga depois da abertura, variando por conversa (não dispara tudo às 8h em ponto)
      const jitter = ((parseInt(job.id.replace(/\W/g, '').slice(-4), 36) || 0) % 40) * 60_000;
      d.repos.jobs.reschedule(job.id, open + 5 * 60_000 + jitter);
      skipped++;
      continue;
    }
    // WhatsApp no navegador e a extensão está fechada: o follow-up espera ela voltar (não vira mensagem com falha)
    const inst = d.repos.instances.getByTenant(job.tenantId);
    if (inst?.mode === 'browser' && inst.status !== 'connected') {
      d.repos.jobs.reschedule(job.id, d.clock.now() + 10 * 60_000);
      skipped++;
      continue;
    }
    try {
      const r = await executeJob(d, job);
      d.repos.jobs.complete(job.id);
      r ? ran++ : skipped++;
    } catch (e) {
      failed++;
      const retryAt = job.attempts + 1 < 3 ? d.clock.now() + 60_000 * 2 ** job.attempts : null;
      d.repos.jobs.fail(job.id, String((e as Error)?.message ?? e), retryAt);
      d.logger.error('job failed', { jobId: job.id, err: String(e) });
    }
  }
  return { ran, skipped, failed };
}

/** Um "tick" do worker: varre filas de todas as lojas ativas e executa os jobs vencidos. */
const billingRuns = new WeakMap<Deps, number>();
export async function tick(d: Deps) {
  for (const t of d.repos.tenants.all()) if (t.status === 'active') sweepQueues(d, t.id);
  // cobrança do SaaS: renovações Pix, vencidas, suspensão e conferência dos Pix pendentes
  const last = billingRuns.get(d) ?? 0;
  if (Date.now() - last >= 60_000) { billingRuns.set(d, Date.now()); try { await runBilling(d); } catch (e) { d.logger.error('billing run failed', { err: String(e) }); } }
  // segurança (regras vencidas, retenção de eventos) a cada 5 min; backup do banco uma vez por dia
  if (d.guard) {
    d.guard.lastTickAt = Date.now();
    const lm = maintRuns.get(d) ?? 0;
    if (Date.now() - lm >= 5 * 60_000) { maintRuns.set(d, Date.now()); try { d.guard.maintain(); await backupIfDue(d); } catch (e) { d.logger.error('maintenance failed', { err: String(e) }); } }
  }
  return runDueJobs(d);
}
const maintRuns = new WeakMap<Deps, number>();

async function executeJob(d: Deps, job: E.Job): Promise<boolean> {
  if (job.type !== 'queue_step' || !job.conversationId) return false;
  const conv = d.repos.conversations.get(job.tenantId, job.conversationId);
  if (!conv || conv.closedAt || conv.recoveryStatus === 'recovered') return false;
  if (conv.queueKey !== job.payload.queueKey) return false;
  // cliente respondeu depois que a etapa foi agendada → etapa perde o sentido
  if (conv.lastInboundAt && conv.lastInboundAt > job.createdAt) return false;
  const action = String(job.payload.action);
  if (action === 'send_audio') {
    // áudio da categoria escolhida no fluxo (ex.: follow-up): só se a IA ainda cuida da conversa
    if (conv.assignedTo !== 'ai' || !isAudioCategory(job.payload.detail)) return false;
    return sendAudioCategory(d, job.tenantId, conv.id, job.payload.detail, { force: true });
  }
  if (action === 'assign_agent') {
    d.uow.transaction(() => { const c = d.repos.conversations.get(job.tenantId, conv.id)!; assignToAgent(d, c, null, String(job.payload.label ?? 'Etapa da fila')); });
    return true;
  }
  if (conv.assignedTo !== 'ai') return false;
  const profile = loadProfile(d, job.tenantId);
  const tenant = d.repos.tenants.get(job.tenantId)!;
  if (action === 'offer_coupon' && (!profile.limits.canOfferCoupon || !tenant.settings.recovery.couponOnSecond)) return false;
  const history = d.repos.conversations.messages(job.tenantId, conv.id);
  const followups = history.filter((m) => m.meta.followup).length;
  const n = Math.min(3, followups + 1);
  const customer = d.repos.customers.get(job.tenantId, conv.customerId);
  const template = action === 'reactivation' ? profile.messages.followup1 : (profile.messages as any)[`followup${n}`] as string;
  const task = action === 'reactivation'
    ? `[REATIVACAO] Escreva uma mensagem curta de reativação para ${customer?.name ?? 'o cliente'}, ligada ao histórico e às novidades do estoque. Modelo: ${template}`
    : `[FOLLOWUP ${n}] O cliente parou de responder. Escreva o follow-up ${n} curto${action === 'offer_coupon' ? `, oferecendo no máximo ${profile.limits.maxDiscountPct}% de desconto ou frete grátis` : ''}. Modelo: ${template}`;
  const reply = await generateReply(d, job.tenantId, { history, userText: conv.lastInboundText ?? '', customer, productId: conv.productId, profile, task });
  await sendOutbound(d, conv, reply.text, 'ai', { followup: action === 'reactivation' ? undefined : n, step: job.payload.label, reactivation: action === 'reactivation' || undefined });
  if (n >= 3 && tenant.settings.recovery.humanAfterThird) d.uow.transaction(() => assignToAgent(d, d.repos.conversations.get(job.tenantId, conv.id)!, null, 'Após o 3º follow-up'));
  return true;
}
