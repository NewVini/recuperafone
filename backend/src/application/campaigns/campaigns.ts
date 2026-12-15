import type { Deps, Actor } from '../shared';
import { tenantOf, audit } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import type * as E from '../../domain/entities';
import type { CampaignStatus } from '../../domain/campaign';
import type { AudienceRow } from '../../ports';
import {
  type CampaignAudience, type CampaignPace, DEFAULT_AUDIENCE, DEFAULT_PACE, LIMITS, PACE_PRESETS, sanitizeAudience, sanitizePace, composeFor, messageProblems,
  isOptOut, windowGate, dayStart, nextGap, estimateDays,
} from '../../domain/campaign';
import { nextOpening } from '../../domain/businessHours';
import { readPauseMs } from '../../domain/humanize';
import { sendOutbound, addMessage, chipOf } from '../conversations/ops';
import { SEGMENT_LABEL } from '../presenters';
import { parseCsv } from '../../domain/csv';
import { normalizeE164, formatIntl } from '../../domain/phone';
import { LIST_LIMITS, mapContactColumns } from '../../domain/campaign';

/**
 * Disparos: a dona escreve a mensagem (com versões e trechos sorteados), escolhe para quem vai e o ritmo; o worker
 * manda um por vez, no horário escolhido, respeitando o limite diário de cada chip. Regras de proteção do chip em
 * domain/campaign.ts. Quem responde segue o fluxo normal (IA, filas); quem responde SAIR não recebe mais.
 */

const DAY = 86_400_000;
/** quem falou com a loja há menos que isto não recebe disparo agora (está no meio de uma conversa) */
const TALKING_MS = 6 * 3_600_000;
/** SAIR só conta como pedido de sair dos disparos se a pessoa recebeu um nos últimos 30 dias */
const OPT_OUT_WINDOW = 30 * DAY;

const STATUS_LABEL: Record<CampaignStatus, string> = { draft: 'Rascunho', running: 'Enviando', paused: 'Pausado', done: 'Concluído', canceled: 'Cancelado' };
export const SKIP_LABEL: Record<string, string> = {
  optOut: 'Pediu para não receber', imported: 'Só no histórico do celular', recent: 'Recebeu outro disparo há poucos dias',
  noConversation: 'Sem conversa com a loja', talking: 'Estava conversando com a loja', removed: 'Cliente removido', canceled: 'Disparo cancelado',
};
const SEGMENTS: Record<string, string[]> = { rec: ['rec'], comp: ['comp', 'rec'], sem: ['sem', 'emrec'], emrec: ['emrec'] };

// ---------- público ----------
/** Por que este cliente fica de fora (null = recebe). */
function excluded(row: AudienceRow, now: number, pace: CampaignPace): string | null {
  if (row.customer.optOutAt) return 'optOut';
  if (!row.conversationId) return 'noConversation';
  // contato que só veio do histórico do celular (nunca escreveu desde que o chip foi ligado): fora dos disparos
  if (row.importedAt) return 'imported';
  if (pace.skipRecentDays > 0 && row.lastCampaignAt && row.lastCampaignAt > now - pace.skipRecentDays * DAY) return 'recent';
  return null;
}
function matches(row: AudienceRow, a: CampaignAudience, now: number, primary: string | null) {
  const c = row.customer;
  if (a.segments.length && !a.segments.some((s) => SEGMENTS[s]?.includes(c.segment))) return false;
  if (a.queues.length && !(c.queueKey && a.queues.includes(c.queueKey))) return false;
  if (a.tags.length && !c.tags.some((t) => a.tags.includes(t))) return false;
  if (a.chips.length && !a.chips.includes(row.instanceId ?? primary ?? '')) return false;
  if (a.lastContact.kind === 'within' && c.lastInteractionAt < now - a.lastContact.days * DAY) return false;
  if (a.lastContact.kind === 'over' && c.lastInteractionAt >= now - a.lastContact.days * DAY) return false;
  return true;
}
function selectAudience(d: Deps, tenantId: string, a: CampaignAudience, pace: CampaignPace) {
  const now = d.clock.now();
  const primary = d.repos.instances.listByTenant(tenantId)[0]?.id ?? null;
  const ok: AudienceRow[] = []; const out: Record<string, number> = {};
  for (const row of d.repos.campaigns.audience(tenantId)) {
    if (!matches(row, a, now, primary)) continue;
    const why = excluded(row, now, pace);
    if (why) out[why] = (out[why] ?? 0) + 1; else ok.push(row);
  }
  return { ok, out, primary };
}

/** POST /campaigns/audience — quantos recebem (e quantos ficam de fora, por quê) e quanto tempo leva. */
export function previewAudience(d: Deps, actor: Actor, i: { audience?: Partial<CampaignAudience>; pace?: Partial<CampaignPace>; campaignId?: string }) {
  const tenantId = tenantOf(actor);
  const a = sanitizeAudience(i.audience); const pace = sanitizePace(i.pace);
  if (a.source === 'list' && i.campaignId) {
    const c = campaignOf(d, tenantId, i.campaignId);
    const lp = listAudience(d, tenantId, c.id, pace);
    const chips = Math.max(1, d.repos.instances.listByTenant(tenantId).length);
    return {
      count: lp.ok.length, list: true, newContacts: lp.ok.filter((x) => !x.customer).length,
      excluded: Object.entries(lp.out).map(([k, n]) => ({ key: k, label: SKIP_LABEL[k] ?? k, count: n })).sort((x, y) => y.count - x.count),
      sample: lp.ok.slice(0, 6).map((x) => x.customer?.name ?? x.row.name ?? formatIntl(x.row.phone)), chips, estimateDays: estimateDays(lp.ok.length, chips, pace),
    };
  }
  const { ok, out, primary } = selectAudience(d, tenantId, a, pace);
  const chips = new Set(ok.map((r) => r.instanceId ?? primary ?? ''));
  return {
    count: ok.length,
    excluded: Object.entries(out).map(([k, n]) => ({ key: k, label: SKIP_LABEL[k] ?? k, count: n })).sort((x, y) => y.count - x.count),
    sample: ok.slice(0, 6).map((r) => r.customer.name),
    chips: chips.size, estimateDays: estimateDays(ok.length, chips.size, pace),
  };
}

// ---------- lista CSV ----------
/** Contatos da lista que recebem (e os que ficam de fora, por quê). Cliente que ainda não existe é criado ao começar. */
function listAudience(d: Deps, tenantId: string, campaignId: string, pace: CampaignPace) {
  const now = d.clock.now();
  const ok: { row: { phone: string; name: string | null }; customer: E.Customer | null }[] = []; const out: Record<string, number> = {};
  for (const row of d.repos.campaigns.listRows(campaignId)) {
    const cu = d.repos.customers.getByPhone(tenantId, row.phone);
    const last = cu ? d.repos.campaigns.lastSendTo(tenantId, cu.id) : null;
    const why = cu?.optOutAt ? 'optOut' : pace.skipRecentDays > 0 && last && last > now - pace.skipRecentDays * DAY ? 'recent' : null;
    if (why) out[why] = (out[why] ?? 0) + 1; else ok.push({ row, customer: cu });
  }
  return { ok, out };
}

/**
 * POST /campaigns/:id/list — a dona envia uma lista CSV (telefone e nome) para este disparo. Acha as colunas pelo
 * cabeçalho (ou pelo conteúdo), valida os números (DDD do Brasil quando faltar o 55), tira repetidos e conta quem já
 * pediu para sair. A lista troca a anterior; a confirmação de consentimento volta a ser pedida.
 */
export function uploadCampaignList(d: Deps, actor: Actor, id: string, i: { csv: string; fileName?: string }) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  if (c.status !== 'draft') throw new DomainError('CONFLICT', 'A lista só pode ser trocada antes de o disparo começar');
  const rows = parseCsv(String(i.csv ?? ''));
  if (!rows.length) throw invalid('A lista está vazia');
  const map = mapContactColumns(rows);
  const body = map.header ? rows.slice(1) : rows;
  if (body.length > LIST_LIMITS.maxRows) throw invalid(`A lista tem ${body.length} linhas: o máximo por disparo é ${LIST_LIMITS.maxRows}`);
  const seen = new Set<string>(); const valid: { phone: string; name: string | null; line: number }[] = [];
  const invalidRows: { line: number; value: string }[] = []; let duplicates = 0;
  body.forEach((r, k) => {
    const line = k + (map.header ? 2 : 1);
    const raw = String(r[map.phone] ?? '').trim();
    const phone = normalizeE164(raw.replace(/[^\d+]/g, ''));
    if (!phone) { if (raw || r.some((x) => x.trim())) invalidRows.push({ line, value: raw.slice(0, 40) || '(vazio)' }); return; }
    if (seen.has(phone)) { duplicates++; return; }
    seen.add(phone);
    const name = map.name != null ? String(r[map.name] ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80) || null : null;
    valid.push({ phone, name, line });
  });
  if (!valid.length) throw invalid('Nenhum telefone válido na lista. Use uma coluna "telefone" com DDD (ex.: 11 99999-0000).');
  const fileName = String(i.fileName ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120) || 'lista.csv';
  let existing = 0; let optedOut = 0;
  for (const v of valid) { const cu = d.repos.customers.getByPhone(tenantId, v.phone); if (cu) { existing++; if (cu.optOutAt) optedOut++; } }
  d.uow.transaction(() => {
    d.repos.campaigns.replaceList(c.id, tenantId, valid);
    c.audience = { ...c.audience, source: 'list', listName: fileName, listConsent: false };
    // lista com contatos novos começa no ritmo calmo (chip conversando com quem nunca falou com ele é o maior risco)
    if (valid.length - existing > 0 && c.pace.dailyLimit > LIST_LIMITS.maxNewPerDay) c.pace = { ...c.pace, dailyLimit: 20, gapMinS: Math.max(c.pace.gapMinS, 240), gapMaxS: Math.max(c.pace.gapMaxS, 600) };
    save(d, c);
    logEvent(d, c, 'list', `Lista "${fileName}" enviada: ${valid.length} contatos válidos${duplicates ? `, ${duplicates} repetidos` : ''}${invalidRows.length ? `, ${invalidRows.length} inválidos` : ''}`, actor);
  });
  audit(d, actor, 'campaign.list', c.id, { valid: valid.length, invalid: invalidRows.length });
  return {
    ...dto(d, c),
    summary: {
      fileName, rows: body.length, valid: valid.length, existing, newContacts: valid.length - existing, duplicates, optedOut,
      invalid: invalidRows.length, invalidSample: invalidRows.slice(0, 8), columns: { header: map.header, phone: map.phone, name: map.name },
      sample: valid.slice(0, 5).map((v) => ({ name: v.name, phone: formatIntl(v.phone) })),
    },
  };
}

/** DELETE /campaigns/:id/list — volta a usar os filtros da base de clientes. */
export function removeCampaignList(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  if (c.status !== 'draft') throw new DomainError('CONFLICT', 'A lista só pode ser trocada antes de o disparo começar');
  d.uow.transaction(() => {
    d.repos.campaigns.replaceList(c.id, tenantId, []);
    c.audience = { ...c.audience, source: 'base', listName: null, listConsent: false };
    save(d, c);
    logEvent(d, c, 'list', 'Lista removida: o disparo volta a usar os clientes da base', actor);
  });
  return dto(d, c);
}

// ---------- disparos ----------
function campaignOf(d: Deps, tenantId: string, id: string) {
  const c = d.repos.campaigns.get(tenantId, String(id ?? '').slice(0, 60));
  if (!c) throw new DomainError('NOT_FOUND', 'Disparo não encontrado');
  return c;
}
function dto(d: Deps, c: E.Campaign) {
  const stats = d.repos.campaigns.stats(c.id, dayStart(d.clock.now(), d.config.tzOffsetMin));
  return { id: c.id, name: c.name, status: c.status, statusLabel: STATUS_LABEL[c.status], messages: c.messages, optOutHint: c.optOutHint, audience: c.audience, pace: c.pace,
    list: c.audience.source === 'list' ? { name: c.audience.listName, count: d.repos.campaigns.listCount(c.id), consent: c.audience.listConsent } : null,
    createdAt: c.createdAt, updatedAt: c.updatedAt, startedAt: c.startedAt, finishedAt: c.finishedAt, nextAt: c.status === 'running' ? c.nextAt : null, waitReason: c.status === 'running' ? c.waitReason : null, stats };
}
function publish(d: Deps, c: E.Campaign) { d.events.publish({ type: 'CampaignUpdated', tenantId: c.tenantId, campaignId: c.id, status: c.status, at: d.clock.now() }); }
/** Marco da linha do tempo do disparo (começou, pausou, lista enviada…). */
function logEvent(d: Deps, c: E.Campaign, kind: string, text: string, actor?: Actor | null) {
  d.repos.campaigns.addEvent({ id: d.ids.next('cev'), campaignId: c.id, tenantId: c.tenantId, kind, text: text.slice(0, 300), actor: actor?.name ?? null, at: d.clock.now() });
}
function save(d: Deps, c: E.Campaign) { c.updatedAt = d.clock.now(); d.repos.campaigns.update(c); publish(d, c); }

/** GET /campaigns — disparos da loja e o que o editor precisa (filas, etiquetas, chips, ritmos prontos). */
export function listCampaigns(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const chips = d.repos.instances.listByTenant(tenantId);
  const tags = new Set<string>(); for (const c of d.repos.customers.all(tenantId)) for (const t of c.tags) tags.add(t);
  return {
    items: d.repos.campaigns.list(tenantId).map((c) => dto(d, c)),
    options: {
      segments: Object.entries(SEGMENT_LABEL).map(([key, label]) => ({ key, label })),
      queues: d.repos.queues.list(tenantId).filter((q) => q.active !== false).map((q) => ({ key: q.key, name: q.name })),
      tags: [...tags].sort().slice(0, 100),
      chips: chips.map((c, n) => ({ id: c.id, label: c.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`), connected: c.status === 'connected' })),
      presets: PACE_PRESETS, defaults: { pace: DEFAULT_PACE, audience: DEFAULT_AUDIENCE }, limits: LIMITS,
    },
  };
}
export function getCampaign(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  const recent = d.repos.campaigns.recent(c.id, 50).map((t) => {
    const cu = d.repos.customers.get(tenantId, t.customerId);
    return { customerId: t.customerId, name: cu?.name ?? 'Cliente removido', conversationId: t.conversationId, status: t.status, sentAt: t.sentAt, reason: t.reason ? SKIP_LABEL[t.reason] ?? t.reason : null };
  });
  return { ...dto(d, c), recent };
}

/**
 * GET /campaigns/:id/leads — lista completa de leads do disparo: próximos a receber (pending), enviados, pulados,
 * com nome, telefone, status e primeira resposta do cliente. Pagina por offset; filtra por status.
 */
export function getLeads(d: Deps, actor: Actor, id: string, i: { status?: string | null; cursor?: string | null; limit?: number } = {}) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  const limit = Math.min(Math.max(1, Math.round(Number(i.limit) || 50)), 200);
  const offset = Math.max(0, Math.round(Number(i.cursor) || 0));
  const allowed: E.CampaignTargetStatus[] = ['pending', 'sent', 'failed', 'skipped'];
  const status = i.status && (allowed as string[]).includes(i.status) ? i.status as E.CampaignTargetStatus : null;
  const r = d.repos.campaigns.leads(c.id, { status, limit: limit + 1, offset });
  const hasMore = r.items.length > limit;
  const items = r.items.slice(0, limit).map((x) => ({
    position: x.position, customerId: x.customerId, name: x.customerName ?? formatIntl(x.phone), phone: formatIntl(x.phone),
    status: x.status, statusLabel: x.status === 'pending' ? 'Aguardando' : (x.status === 'sent' ? 'Enviada' : (x.status === 'failed' ? 'Não foi' : 'Fora')),
    sentAt: x.sentAt, conversationId: x.conversationId, variant: x.variant, reason: x.reason ? SKIP_LABEL[x.reason] ?? x.reason : null,
    repliedAt: x.repliedAt, optedOut: !!x.optOutAt && !!x.sentAt && x.optOutAt >= x.sentAt,
  }));
  const counts: Record<string, number> = { all: 0, pending: 0, sent: 0, failed: 0, skipped: 0 };
  for (const s of allowed) counts[s] = d.repos.campaigns.leads(c.id, { status: s, limit: 0, offset: 0 }).total;
  counts.all = counts.pending + counts.sent + counts.failed + counts.skipped;
  return { items, total: r.total, counts, nextCursor: hasMore ? String(offset + limit) : null };
}

/**
 * GET /campaigns/:id/timeline — linha do tempo do disparo: os marcos (começou, pausou, lista enviada…) e cada envio
 * (com a primeira resposta do cliente). Pagina do mais recente; `before` é o `at` da última linha já mostrada.
 */
export function getTimeline(d: Deps, actor: Actor, id: string, i: { before?: number | null; limit?: number } = {}) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  const limit = Math.min(Math.max(1, Math.round(Number(i.limit) || 30)), 100);
  const before = Number.isFinite(Number(i.before)) && Number(i.before) > 0 ? Number(i.before) : null;
  const events = before == null ? d.repos.campaigns.events(c.id).map((e) => ({ type: 'event' as const, id: e.id, at: e.at, kind: e.kind, text: e.text, actor: e.actor })) : [];
  const sends = d.repos.campaigns.timeline(c.id, limit + 1, before).map((t) => ({
    type: 'send' as const, id: `${t.campaignId}:${t.customerId}`, at: t.sentAt ?? 0, customerId: t.customerId,
    name: t.customerName ?? 'Cliente removido', conversationId: t.conversationId, status: t.status, source: t.source ?? 'base',
    reason: t.reason ? SKIP_LABEL[t.reason] ?? t.reason : null,
    repliedAt: t.repliedAt, replyText: t.replyText ? t.replyText.slice(0, 200) : null,
    optedOut: !!t.optOutAt && !!t.sentAt && t.optOutAt >= t.sentAt,
  }));
  const hasMore = sends.length > limit;
  const trimmed = hasMore ? sends.slice(0, limit) : sends;
  return { events, sends: trimmed, nextBefore: hasMore ? trimmed[trimmed.length - 1]?.at ?? null : null };
}

type Input = { name?: string; messages?: string[]; optOutHint?: boolean; audience?: Partial<CampaignAudience>; pace?: Partial<CampaignPace> };
const cleanName = (v: unknown) => String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().replace(/\s+/g, ' ').slice(0, 80);
const cleanMessages = (m: string[] | undefined) => (m ?? []).map((x) => String(x).replace(/\r\n/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim()).filter(Boolean).slice(0, LIMITS.maxMessages);

/** POST /campaigns — rascunho. */
export function createCampaign(d: Deps, actor: Actor, i: Input) {
  const tenantId = tenantOf(actor);
  const now = d.clock.now();
  const n = d.repos.campaigns.list(tenantId).length;
  const c: E.Campaign = {
    id: d.ids.next('cp'), tenantId, name: cleanName(i.name) || `Disparo ${n + 1}`, status: 'draft', messages: cleanMessages(i.messages), optOutHint: i.optOutHint ?? true,
    audience: sanitizeAudience(i.audience), pace: sanitizePace(i.pace), createdBy: actor.userId, createdAt: now, updatedAt: now, startedAt: null, finishedAt: null,
    nextAt: null, sentSinceBreak: 0, breakEvery: 10, waitReason: null,
  };
  d.repos.campaigns.insert(c);
  audit(d, actor, 'campaign.created', c.id);
  return dto(d, c);
}

/** PATCH /campaigns/:id — rascunho muda tudo; pausado muda a mensagem e o ritmo (o público já foi escolhido). */
export function updateCampaign(d: Deps, actor: Actor, id: string, i: Input) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  if (c.status !== 'draft' && c.status !== 'paused') throw new DomainError('CONFLICT', c.status === 'running' ? 'Pause o disparo para mudar' : 'Este disparo já terminou: duplique para mandar de novo');
  if (i.name !== undefined) c.name = cleanName(i.name) || c.name;
  if (i.messages !== undefined) c.messages = cleanMessages(i.messages);
  if (i.optOutHint !== undefined) c.optOutHint = i.optOutHint;
  if (i.pace !== undefined) c.pace = sanitizePace({ ...c.pace, ...i.pace });
  if (i.audience !== undefined) {
    if (c.status !== 'draft') throw new DomainError('CONFLICT', 'O público já foi escolhido quando o disparo começou');
    c.audience = sanitizeAudience({ ...c.audience, ...i.audience });
  }
  if (c.status === 'paused') { const p = messageProblems(c.messages); if (p) throw invalid(p); }
  save(d, c);
  audit(d, actor, 'campaign.updated', c.id);
  return dto(d, c);
}

/** POST /campaigns/:id/start — tira a foto do público (em ordem sorteada) e começa a mandar. */
export function startCampaign(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const c = campaignOf(d, tenantId, id);
  if (c.status !== 'draft') throw new DomainError('CONFLICT', 'Este disparo já começou');
  const problem = messageProblems(c.messages);
  if (problem) throw invalid(problem);
  if (!d.repos.instances.listByTenant(tenantId).length) throw new DomainError('CONFLICT', 'Conecte um chip do WhatsApp antes de disparar');
  const primary = d.repos.instances.listByTenant(tenantId)[0]?.id ?? null;
  const now = d.clock.now();
  const targets = c.audience.source === 'list' ? listTargets(d, tenantId, c, primary) : baseTargets(d, tenantId, c);
  if (!targets.length) throw invalid(c.audience.source === 'list' ? 'Nenhum contato da lista recebe (todos saíram ou já receberam recentemente)' : 'Ninguém recebe com esse público: mude os filtros');
  const total = targets.length;
  d.uow.transaction(() => {
    d.repos.campaigns.addTargets(targets);
    c.status = 'running'; c.startedAt = now; c.nextAt = now; c.waitReason = null;
    c.sentSinceBreak = 0; c.breakEvery = LIMITS.breakEvery[0] + Math.floor(Math.random() * (LIMITS.breakEvery[1] - LIMITS.breakEvery[0] + 1));
    save(d, c);
    logEvent(d, c, 'started', c.audience.source === 'list' ? `Disparo começou para ${total} contatos da lista` : `Disparo começou para ${total} clientes`, actor);
  });
  audit(d, actor, 'campaign.started', c.id, { targets: total, source: c.audience.source });
  return dto(d, c);
}

function baseTargets(d: Deps, tenantId: string, c: E.Campaign): E.CampaignTarget[] {
  const { ok, primary } = selectAudience(d, tenantId, c.audience, c.pace);
  const order = ok.map((r) => ({ r, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.r);
  return order.map((r, n) => ({ campaignId: c.id, tenantId, customerId: r.customer.id, conversationId: r.conversationId, instanceId: r.instanceId ?? primary,
    position: n, status: 'pending', sentAt: null, messageId: null, variant: null, reason: null, source: 'base' }));
}
function listTargets(d: Deps, tenantId: string, c: E.Campaign, primary: string | null): E.CampaignTarget[] {
  if (!c.audience.listConsent) throw new DomainError('CONFLICT', 'Confirme que os contatos da lista aceitaram receber mensagens da loja');
  const now = d.clock.now();
  const DAY = 86_400_000;
  const prepared: { customerId: string; conversationId: string | null; instanceId: string | null }[] = [];
  for (const row of d.repos.campaigns.listRows(c.id)) {
    let cu = d.repos.customers.getByPhone(tenantId, row.phone);
    if (!cu) {
      cu = { id: d.ids.next('cus'), tenantId, phone: row.phone, name: row.name?.slice(0, 80) || formatIntl(row.phone), email: null, city: null, tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, firstSeenAt: now, lastInteractionAt: now, lastTopic: null, segment: 'sem', queueKey: null, preferences: null, seq: d.repos.customers.nextSeq(tenantId), aiSuggestion: null, source: `Lista do disparo "${c.name}"`.slice(0, 120), waJid: null };
      d.repos.customers.insert(cu);
    }
    if (cu.optOutAt) continue;
    const last = d.repos.campaigns.lastSendTo(tenantId, cu.id);
    if (c.pace.skipRecentDays > 0 && last && last > now - c.pace.skipRecentDays * DAY) continue;
    const conv = d.repos.conversations.openByCustomer(tenantId, cu.id);
    prepared.push({ customerId: cu.id, conversationId: conv?.id ?? null, instanceId: conv?.instanceId ?? null });
  }
  const order = prepared.map((p) => ({ p, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.p);
  return order.map((p, n) => ({ campaignId: c.id, tenantId, customerId: p.customerId, conversationId: p.conversationId, instanceId: p.instanceId ?? primary,
    position: n, status: 'pending', sentAt: null, messageId: null, variant: null, reason: null, source: 'list' }));
}

export function pauseCampaign(d: Deps, actor: Actor, id: string) {
  const c = campaignOf(d, tenantOf(actor), id);
  if (c.status !== 'running') throw new DomainError('CONFLICT', 'Este disparo não está enviando');
  c.status = 'paused'; c.waitReason = null; save(d, c);
  logEvent(d, c, 'paused', 'Disparo pausado', actor);
  audit(d, actor, 'campaign.paused', c.id);
  return dto(d, c);
}
export function resumeCampaign(d: Deps, actor: Actor, id: string) {
  const c = campaignOf(d, tenantOf(actor), id);
  if (c.status !== 'paused') throw new DomainError('CONFLICT', 'Este disparo não está pausado');
  // volta devagar: o primeiro envio depois da pausa também espera um intervalo
  c.status = 'running'; c.nextAt = d.clock.now() + c.pace.gapMinS * 1000; c.waitReason = null; save(d, c);
  logEvent(d, c, 'resumed', 'Disparo retomado', actor);
  audit(d, actor, 'campaign.resumed', c.id);
  return dto(d, c);
}
export function cancelCampaign(d: Deps, actor: Actor, id: string) {
  const c = campaignOf(d, tenantOf(actor), id);
  if (c.status !== 'running' && c.status !== 'paused') throw new DomainError('CONFLICT', 'Só dá para cancelar um disparo em andamento');
  d.uow.transaction(() => { d.repos.campaigns.skipPending(c.id, 'canceled'); c.status = 'canceled'; c.finishedAt = d.clock.now(); c.nextAt = null; save(d, c); logEvent(d, c, 'canceled', 'Disparo cancelado: quem ainda não recebeu fica de fora', actor); });
  audit(d, actor, 'campaign.canceled', c.id);
  return dto(d, c);
}
export function deleteCampaign(d: Deps, actor: Actor, id: string) {
  const c = campaignOf(d, tenantOf(actor), id);
  if (c.status === 'running' || c.status === 'paused') throw new DomainError('CONFLICT', 'Cancele o disparo antes de apagar');
  d.repos.campaigns.delete(c.tenantId, c.id);
  audit(d, actor, 'campaign.deleted', c.id);
  return { ok: true };
}
/** POST /campaigns/:id/duplicate — novo rascunho com a mesma mensagem, público e ritmo. */
export function duplicateCampaign(d: Deps, actor: Actor, id: string) {
  const c = campaignOf(d, tenantOf(actor), id);
  return createCampaign(d, actor, { name: `${c.name} (cópia)`.slice(0, 80), messages: c.messages, optOutHint: c.optOutHint, audience: c.audience, pace: c.pace });
}

/** POST /campaigns/render — como a mensagem chega para alguns clientes (versões e trechos sorteados). */
export function renderSamples(d: Deps, actor: Actor, i: { messages: string[]; optOutHint?: boolean }) {
  const tenantId = tenantOf(actor);
  const msgs = cleanMessages(i.messages);
  if (!msgs.length) return { samples: [] };
  const store = d.repos.tenants.get(tenantId)?.name ?? null;
  const names = d.repos.customers.all(tenantId).slice(0, 30).map((c) => c.name);
  const pick = (n: number) => names.length ? names[(n * 7) % names.length] : n % 2 ? 'Marina' : null;
  return { samples: [0, 1, 2].map((n) => ({ name: pick(n), ...composeFor(msgs, { name: pick(n), store }, i.optOutHint ?? true) })) };
}

/** PUT /customers/:id/opt-out — a loja tira (ou devolve) o cliente da lista dos disparos. */
export function setCustomerOptOut(d: Deps, actor: Actor, customerId: string, out: boolean) {
  const tenantId = tenantOf(actor);
  const cu = d.repos.customers.get(tenantId, customerId);
  if (!cu) throw new DomainError('NOT_FOUND', 'Cliente não encontrado');
  // voltar a mandar para quem pediu para sair é decisão da dona (consentimento do cliente)
  if (!out && cu.optOutAt && actor.role !== 'owner') throw new DomainError('FORBIDDEN', 'Só a dona da loja pode devolver o cliente aos disparos');
  d.repos.customers.setOptOut(tenantId, cu.id, out ? d.clock.now() : null);
  audit(d, actor, out ? 'customer.opted_out' : 'customer.opted_in', cu.id);
  return { ok: true, optOutAt: out ? d.clock.now() : null };
}

// ---------- envio (worker) ----------
type Sent = 'sent' | 'failed' | 'skipped';
async function sendOne(d: Deps, c: E.Campaign, t: E.CampaignTarget, tenant: E.Tenant): Promise<Sent> {
  const now = d.clock.now();
  const skip = (reason: string) => { d.repos.campaigns.mark(c.id, t.customerId, { status: 'skipped', reason }); return 'skipped' as const; };
  const cu = d.repos.customers.get(c.tenantId, t.customerId);
  if (!cu) return skip('removed');
  if (cu.optOutAt) return skip('optOut');
  // a conversa aberta do cliente (ou a última, reaberta: a resposta dele cai junto do disparo e a IA tem o contexto);
  // lista CSV: se o contato ainda não tem conversa com a loja, a primeira sai abrindo uma conversa nova por este disparo.
  let conv = d.repos.conversations.openByCustomer(c.tenantId, cu.id) ?? (t.conversationId ? d.repos.conversations.get(c.tenantId, t.conversationId) : null);
  let isNewConv = false;
  if (!conv && t.source === 'list') {
    const chip = chipOf(d, c.tenantId, t.instanceId);
    if (!chip) return skip('noConversation');
    // conversa nova aberta pela própria mensagem do disparo: lastMessageAt = 0 para a regra "está conversando" não disparar
    conv = { id: d.ids.next('c'), tenantId: c.tenantId, customerId: cu.id, queueKey: null, assignedTo: 'ai', recoveryStatus: 'none', everInRecovery: false, unread: 0, lastMessageAt: 0, lastInboundAt: null, lastInboundText: null, closedAt: null, productId: null, createdAt: now, statusNote: null, topic: null, outcome: null, queueEnteredAt: null, recoveryStartedAt: null, importedAt: null, instanceId: chip.id };
    d.repos.conversations.insert(conv);
    isNewConv = true;
  }
  if (!conv) return skip('noConversation');
  if (conv.importedAt) return skip('imported');
  if (!isNewConv && conv.lastMessageAt > now - TALKING_MS) return skip('talking');
  const last = d.repos.campaigns.lastSendTo(c.tenantId, cu.id);
  if (c.pace.skipRecentDays > 0 && last && last > now - c.pace.skipRecentDays * DAY) return skip('recent');
  if (conv.closedAt) { conv.closedAt = null; d.repos.conversations.update(conv); }
  const { variant, text } = composeFor(c.messages, { name: cu.name, store: tenant.name }, c.optOutHint);
  const msg = await sendOutbound(d, conv, text, 'ai', { campaign: c.id, campaignName: c.name });
  if (msg.meta.failed) { d.repos.campaigns.mark(c.id, cu.id, { status: 'failed', sentAt: msg.createdAt, messageId: msg.id, variant, reason: 'O WhatsApp não entregou', conversationId: conv.id }); return 'failed'; }
  d.repos.campaigns.mark(c.id, cu.id, { status: 'sent', sentAt: msg.createdAt, messageId: msg.id, variant, conversationId: conv.id });
  return 'sent';
}

function finish(d: Deps, c: E.Campaign) {
  const s = d.repos.campaigns.stats(c.id, dayStart(d.clock.now(), d.config.tzOffsetMin));
  c.status = 'done'; c.finishedAt = d.clock.now(); c.nextAt = null; c.waitReason = null; save(d, c);
  logEvent(d, c, 'done', `Disparo concluído: ${s.sent} enviadas${s.failed ? `, ${s.failed} não foram` : ''}${s.skipped ? `, ${s.skipped} ficaram de fora` : ''}`);
  audit(d, null, 'campaign.done', c.id, {}, c.tenantId);
}
function wait(d: Deps, c: E.Campaign, at: number, reason: string | null) {
  if (c.nextAt === at && c.waitReason === reason) return;
  c.nextAt = at; c.waitReason = reason; save(d, c);
}

/** Uma volta do worker: no máximo uma mensagem por chip, em cada disparo que já pode mandar. */
export async function runCampaigns(d: Deps): Promise<number> {
  const tz = d.config.tzOffsetMin;
  const used = new Set<string>(); // um envio por chip a cada volta (intervalo entre mensagens vale para o chip todo)
  let sent = 0;
  for (const c0 of d.repos.campaigns.running()) {
    const c = d.repos.campaigns.get(c0.tenantId, c0.id);
    if (!c || c.status !== 'running') continue;
    const now = d.clock.now();
    if (c.nextAt && c.nextAt > now) continue;
    const tenant = d.repos.tenants.get(c.tenantId);
    if (!tenant || tenant.status !== 'active') { wait(d, c, now + 30 * 60_000, 'Loja sem acesso ao sistema'); continue; }
    // janela do disparo e loja aberta (mensagem automática de madrugada é padrão de robô)
    const gate = windowGate(now, c.pace, tz);
    if (gate > now) { wait(d, c, gate, 'Fora do horário do disparo'); continue; }
    const open = nextOpening(now, tenant.settings?.hours, tz);
    if (open > now) { wait(d, c, open + Math.round(Math.random() * 20) * 60_000, 'Loja fechada agora'); continue; }

    // chips que não podem mandar agora
    const since = dayStart(now, tz);
    const chips = d.repos.instances.listByTenant(c.tenantId);
    const busy = new Set<string>(); let why: string | null = null; let soonest = now + 10 * 60_000; let soft = false;
    for (const [n, i] of chips.entries()) {
      const label = i.label || (n === 0 ? 'Chip principal' : `Chip ${n + 1}`);
      if (used.has(i.id)) { busy.add(i.id); soft = true; soonest = Math.min(soonest, now + 30_000); }
      else if (i.status !== 'connected') { busy.add(i.id); why ??= `${label} desconectado`; }
      else if (d.repos.campaigns.sentOnChipSince(i.id, since) >= c.pace.dailyLimit) { busy.add(i.id); why ??= `Limite do dia atingido (${c.pace.dailyLimit} por chip): continua no próximo dia`; }
      else {
        // intervalo mínimo entre mensagens vale para o chip todo (outro disparo também conta)
        const last = d.repos.campaigns.lastOnChip(i.id);
        if (last && now - last < c.pace.gapMinS * 1000) { busy.add(i.id); soft = true; soonest = Math.min(soonest, last + c.pace.gapMinS * 1000 + Math.round(Math.random() * 30_000)); }
      }
    }

    for (let k = 0; k < 40; k++) {
      const t = d.repos.campaigns.next(c.id, [...busy]);
      if (!t) {
        if (!d.repos.campaigns.pending(c.id)) finish(d, c);
        else if (soft) wait(d, c, soonest, 'Esperando o intervalo entre mensagens');
        else wait(d, c, now + 10 * 60_000, why ?? 'Esperando um chip livre');
        break;
      }
      // a mensagem sai pelo chip da conversa (o cliente pode ter passado a falar por outro chip da loja)
      const conv = d.repos.conversations.openByCustomer(c.tenantId, t.customerId) ?? (t.conversationId ? d.repos.conversations.get(c.tenantId, t.conversationId) : null);
      const chip = chipOf(d, c.tenantId, conv?.instanceId ?? t.instanceId);
      if (chip && chip.id !== t.instanceId && (busy.has(chip.id) || chip.status !== 'connected')) { wait(d, c, soonest, 'Esperando o chip da conversa'); break; }
      let r: Sent;
      try { r = await sendOne(d, c, t, tenant); }
      catch (e) { d.logger.error('campaign send failed', { campaignId: c.id, err: String(e) }); d.repos.campaigns.mark(c.id, t.customerId, { status: 'failed', reason: 'Erro ao enviar' }); r = 'failed'; }
      if (r === 'skipped') continue;
      if (chip) used.add(chip.id);
      if (t.instanceId) used.add(t.instanceId);
      if (r === 'sent') sent++;
      const fresh = d.repos.campaigns.get(c.tenantId, c.id);
      if (!fresh || fresh.status !== 'running') break; // pausado ou cancelado durante o envio
      const g = nextGap(fresh.pace, fresh.sentSinceBreak + 1, fresh.breakEvery);
      fresh.sentSinceBreak = g.sentSinceBreak; fresh.breakEvery = g.breakEvery;
      if (!d.repos.campaigns.pending(fresh.id)) finish(d, fresh);
      else { fresh.nextAt = d.clock.now() + g.ms; fresh.waitReason = null; save(d, fresh); }
      break;
    }
  }
  return sent;
}

// ---------- SAIR ----------
const CONFIRM = ['Pronto! Você não vai mais receber nossas mensagens de novidades por aqui. Se precisar de algo, é só chamar.', 'Tudo certo, tiramos você da lista de novidades. Qualquer coisa, é só mandar mensagem.'];

/**
 * O cliente respondeu SAIR (ou parecido) depois de um disparo: sai da lista, a conversa registra e ele recebe uma
 * confirmação curta, sem a IA. true = era um pedido de sair (a IA não responde esta mensagem).
 */
export async function handleOptOutReply(d: Deps, tenantId: string, conversationId: string, customerId: string, text: string): Promise<boolean> {
  if (!isOptOut(text)) return false;
  const now = d.clock.now();
  const last = d.repos.campaigns.lastSendTo(tenantId, customerId);
  if (!last || last < now - OPT_OUT_WINDOW) return false;
  const cu = d.repos.customers.get(tenantId, customerId);
  if (!cu || cu.optOutAt) return !!cu?.optOutAt;
  const note = d.uow.transaction(() => {
    d.repos.customers.setOptOut(tenantId, customerId, now);
    const conv = d.repos.conversations.get(tenantId, conversationId)!;
    const m = addMessage(d, conv, 'system', 'notice', 'Pediu para não receber mais disparos', { optOut: true });
    d.repos.conversations.update(conv);
    return m;
  });
  d.events.publish({ type: 'MessageSent', tenantId, conversationId, messageId: note.id, by: 'system', at: now });
  const reply = async () => {
    if (d.config.humanize) await new Promise((r) => setTimeout(r, readPauseMs()));
    const conv = d.repos.conversations.get(tenantId, conversationId);
    if (conv) await sendOutbound(d, conv, CONFIRM[Math.floor(Math.random() * CONFIRM.length)]!, 'ai', { optOut: true });
  };
  if (d.config.humanize) void reply().catch((e) => d.logger.error('opt-out reply failed', { tenantId, err: String(e) }));
  else await reply();
  return true;
}
