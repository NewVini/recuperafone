import type { Deps } from '../shared';
import { today, thisMonth, phoneHash, audit } from '../shared';
import type * as E from '../../domain/entities';
import type { WhatsAppEvent } from '../../domain/events';
import { DomainError } from '../../domain/errors';
import { normalizeE164, formatIntl } from '../../domain/phone';
import { decideLead, invoiceAmount } from '../../domain/leadMeter';
import { addMessage, sendOutbound, enterQueue, classifyNew, assignToAgent, requeueForIntent, chipOf } from '../conversations/ops';
import { generateReply, loadProfile, detectProduct } from '../ai/replyEngine';
import { readPauseMs, STALE_INBOUND_MS } from '../../domain/humanize';
import { mirrorMessages } from './mirror';
import { scheduleHistorySync } from './syncHistory';
import { queueAvatarRefresh } from './avatars';
import { detectIntent } from '../../domain/intent';
import { splitBubbles } from '../../domain/media';
import { sendAudioCategory, sendProductPhoto } from '../media/media';
import { handleOptOutReply } from '../campaigns/campaigns';
import { sendLibraryMedia } from '../media/library';
import { fillMissingMedia, storeEventMedia, saveSharedContacts, contactsText, mirrorContent, applyRevoke } from '../conversations/messageMedia';

/**
 * POST /webhooks/whatsapp/:tenantKey — eventos da Evolution API.
 * Fluxo: mensagem → cliente identificado/criado → lead contado → conversa/fila → imagem→texto → IA responde → envio.
 * O que aconteceu fora do sistema (celular da loja, mensagem atrasada, contato fora da lista de teste) só é espelhado.
 */
export async function handleWhatsAppWebhook(d: Deps, tenantKey: string, raw: unknown) {
  const tenant = d.repos.tenants.getByKey(tenantKey);
  if (!tenant) throw new DomainError('NOT_FOUND', 'Loja não encontrada');
  const events = d.whatsapp.parseWebhook(raw);
  // vários chips por loja: o evento diz de qual instância da Evolution veio
  const named = events[0]?.instance ? d.repos.instances.getByName(events[0].instance) : null;
  const inst = named && named.tenantId === tenant.id ? named : d.repos.instances.getByTenant(tenant.id);
  // chip que roda num computador da loja: uma sessão antiga da Evolution não fala por ele (nada de resposta em dobro)
  if (inst?.mode === 'browser') { d.logger.info('evolution webhook ignored: chip runs on a store computer', { tenantId: tenant.id }); return { processed: 0, results: [], ignored: 'browser_mode' }; }
  return handleWhatsAppEvents(d, tenant, inst, events);
}

/** Eventos já normalizados (webhook da Evolution ou extensão do navegador) → mesmo fluxo de atendimento. */
export async function handleWhatsAppEvents(d: Deps, tenant: E.Tenant, inst: E.WhatsAppInstance | null, events: WhatsAppEvent[]) {
  const results: { kind: string; conversationId?: string; replied?: boolean; scheduled?: boolean }[] = [];
  for (const ev of events) {
    if (!inst || ev.instance !== inst.instanceName) { d.logger.warn('webhook for unknown instance', { tenantId: tenant.id }); continue; }
    d.repos.instances.touchSync(inst.id, d.clock.now());
    if (ev.kind === 'connection') {
      const status: E.InstanceStatus = ev.state === 'open' ? 'connected' : ev.state === 'connecting' ? 'qr_pending' : 'disconnected';
      const wasConnected = (d.repos.instances.get(inst.id) ?? inst).status === 'connected';
      d.repos.instances.upsert({ ...inst, status, statusSince: d.clock.now(), number: ev.number ? normalizeE164(ev.number) ?? inst.number : inst.number, qr: status === 'connected' ? null : inst.qr });
      d.events.publish({ type: 'InstanceStatusChanged', tenantId: tenant.id, instanceId: inst.id, status, at: d.clock.now() });
      audit(d, null, `whatsapp.${status}`, inst.id, {}, tenant.id);
      // chip acabou de conectar: traz as conversas que ele já tinha no WhatsApp
      if (status === 'connected' && !wasConnected) scheduleHistorySync(d, tenant.id, inst.id);
      results.push({ kind: 'connection' });
    } else if (ev.kind === 'qr') {
      d.repos.instances.upsert({ ...inst, qr: ev.qr, status: 'qr_pending' });
      d.events.publish({ type: 'QrUpdated', tenantId: tenant.id, at: d.clock.now() });
      results.push({ kind: 'qr' });
    } else if (ev.kind === 'revoke') {
      results.push(applyRevoke(d, tenant.id, ev));
    } else if (ev.kind === 'message' && !ev.fromMe) {
      results.push(await processInbound(d, tenant, ev, inst));
    } else if (ev.kind === 'message' && ev.fromMe) {
      if (d.config.humanize) {
        // o que o próprio sistema envia também volta como "fromMe": espera o envio gravar o id antes de comparar
        void sleep(8000).then(() => mirrorFromPhone(d, tenant, ev, inst)).catch((e) => d.logger.error('mirror from phone failed', { tenantId: tenant.id, err: String(e) }));
        results.push({ kind: 'scheduled' });
      } else results.push(await mirrorFromPhone(d, tenant, ev, inst));
    }
  }
  return { processed: results.length, results };
}

async function processInbound(d: Deps, tenant: E.Tenant, ev: Extract<WhatsAppEvent, { kind: 'message' }>, inst: E.WhatsAppInstance) {
  const phone = normalizeE164(ev.from);
  if (!phone) return { kind: 'ignored' };
  if (d.repos.conversations.messageByExternalId(tenant.id, ev.externalId)) return { kind: 'duplicate' };
  // webhook sem o arquivo (base64 desligado ou grande demais): baixa o áudio/foto pelo chip
  await fillMissingMedia(d, inst, ev);
  if (d.repos.conversations.messageByExternalId(tenant.id, ev.externalId)) return { kind: 'duplicate' };
  const now = d.clock.now();
  // ao reconectar o chip a Evolution entrega o acumulado: responder conversas velhas em massa é padrão de robô
  if (d.config.humanize && ev.at < now - STALE_INBOUND_MS) {
    d.logger.info('stale inbound mirrored without reply', { tenantId: tenant.id, ageMin: Math.round((now - ev.at) / 60_000) });
    return { ...mirrorInbound(d, tenant, ev, phone, inst), kind: 'stale' };
  }
  // contato fora da lista de teste: aparece no painel, mas ninguém responde
  if (ev.mirrorOnly) return mirrorInbound(d, tenant, ev, phone, inst);
  const month = thisMonth(d);

  // 1) cliente, lead e conversa (transação)
  const { customer, conv, isNewConv, aiAllowed } = d.uow.transaction(() => {
    let customer = d.repos.customers.getByPhone(tenant.id, phone);
    if (!customer) {
      customer = { id: d.ids.next('cus'), tenantId: tenant.id, phone, name: ev.pushName?.trim().slice(0, 80) || formatIntl(phone), email: null, city: null, tags: [], aiSummary: null, totalSpentCents: 0, ordersCount: 0, firstSeenAt: now, lastInteractionAt: now, lastTopic: null, segment: 'sem', queueKey: null, preferences: null, seq: d.repos.customers.nextSeq(tenant.id), aiSuggestion: null, source: 'WhatsApp', waJid: ev.remoteJid ?? null };
      d.repos.customers.insert(customer);
    } else if (ev.remoteJid?.endsWith('@lid') && customer.waJid !== ev.remoteJid) {
      customer = { ...customer, waJid: ev.remoteJid };
      d.repos.customers.update(customer);
    }
    // LeadMeter
    const h = phoneHash(d, tenant.id, phone);
    const sub = d.repos.subscriptions.get(tenant.id);
    const plan = sub ? d.repos.plans.get(sub.planId) : null;
    const already = d.repos.stats.leadSeen(tenant.id, month, h);
    const used = d.repos.stats.leadCount(tenant.id, month);
    const dec = decideLead({ alreadyCountedThisMonth: already, usedThisMonth: used, cap: plan?.leadCap ?? null, policy: sub?.overagePolicy ?? 'charge_extra', extraCents: plan?.extraCents ?? 0 });
    if (dec.countAsNewLead) {
      d.repos.stats.addLead(tenant.id, month, h, now);
      if (plan && sub) {
        const inv = d.repos.invoices.findByPeriod(tenant.id, month);
        if (inv) d.repos.invoices.update({ ...inv, leads: dec.usedAfter, amountCents: inv.status === 'paid' ? inv.amountCents : invoiceAmount(plan.priceCents ?? 0, dec.usedAfter, plan.leadCap, plan.extraCents, sub.overagePolicy) });
      }
      d.events.publish({ type: 'LeadCounted', tenantId: tenant.id, phoneHash: h, month, usedAfter: dec.usedAfter, overCap: dec.overCap, at: now });
    }
    let conv = d.repos.conversations.openByCustomer(tenant.id, customer.id);
    let isNewConv = false;
    if (!conv) {
      conv = { id: d.ids.next('c'), tenantId: tenant.id, customerId: customer.id, queueKey: null, assignedTo: 'ai', recoveryStatus: 'none', everInRecovery: false, unread: 0, lastMessageAt: now, lastInboundAt: now, lastInboundText: null, closedAt: null, productId: null, createdAt: now, statusNote: null, topic: null, outcome: null, queueEnteredAt: null, recoveryStartedAt: null, instanceId: inst.id };
      d.repos.conversations.insert(conv);
      d.repos.stats.bump(tenant.id, today(d), { conversations: 1 });
      isNewConv = true;
    } else if (conv.recoveryStatus === 'in_recovery') {
      // cliente voltou a responder durante a recuperação
      d.repos.stats.bump(tenant.id, today(d), { engaged: 1 });
    }
    return { customer, conv, isNewConv, aiAllowed: dec.aiAllowed };
  });

  // 2) imagem → texto e áudio → texto (Google), fora da transação
  const profile = loadProfile(d, tenant.id);
  let text = ev.text ?? ev.image?.caption ?? '';
  const meta: Record<string, unknown> = {};
  let kind: E.Message['kind'] = ev.image ? 'image' : 'text';
  let images: { mimeType: string; base64: string }[] | undefined;
  if (ev.image) {
    meta.image = { mimeType: ev.image.mimeType };
    if (profile.imageToText.enabled && ev.image.base64) {
      try {
        const prov = d.repos.ai.getProvider(tenant.id);
        const vision = d.vision.forTenant(tenant.id, prov?.visionProvider ?? profile.imageToText.provider);
        const r = await vision.extract({ mimeType: ev.image.mimeType, base64: ev.image.base64 });
        const parts = [r.description, r.text ? `Texto: ${r.text}` : ''].filter(Boolean).join(' · ');
        text = `Imagem: ${parts}${ev.image.caption ? `\n${ev.image.caption}` : ''}`;
        meta.vision = { provider: r.provider, labels: r.labels };
      } catch (e) { d.logger.warn('vision failed', { err: String(e) }); text = `Imagem recebida${ev.image.caption ? `: ${ev.image.caption}` : ''}`; }
    } else {
      text = `Imagem recebida${ev.image.caption ? `: ${ev.image.caption}` : ''}`;
      if (ev.image.base64) images = [{ mimeType: ev.image.mimeType, base64: ev.image.base64 }];
    }
  } else if (ev.audio) {
    // mensagem de voz: a IA "ouve" (transcrição) e responde ao que o cliente falou; a loja ouve no painel
    kind = 'audio';
    const audio: Record<string, unknown> = { mimeType: ev.audio.mimeType, seconds: ev.audio.seconds ?? null, ptt: !!ev.audio.ptt, transcribed: false };
    meta.audio = audio;
    if (profile.audioToText?.enabled !== false && ev.audio.base64) {
      try {
        const r = await d.vision.audioForTenant(tenant.id).transcribe({ mimeType: ev.audio.mimeType, base64: ev.audio.base64 });
        if (r.text.trim()) { text = r.text.trim(); audio.transcribed = true; audio.provider = r.provider; }
      } catch (e) { d.logger.warn('audio transcription failed', { tenantId: tenant.id, err: String(e) }); }
    }
    if (!audio.transcribed) text = '[Áudio sem transcrição]';
  } else if (ev.video) {
    // vídeo: fica para ver no painel (baixado quando abrirem); a IA sabe que chegou um vídeo e a legenda
    kind = 'video';
    meta.video = { mimeType: ev.video.mimeType, seconds: ev.video.seconds ?? null };
    text = `[Vídeo]${ev.video.caption ? ` ${ev.video.caption}` : ''}`;
  } else if (ev.contacts?.length) {
    kind = 'contact';
  } else if (ev.sticker) {
    // figurinha: aparece como imagem na conversa; a IA só sabe que chegou uma figurinha
    kind = 'sticker';
    meta.sticker = { animated: !!ev.sticker.animated };
    text = '[Figurinha]';
  }

  // 3) grava a mensagem e classifica (transação)
  const inbound = d.uow.transaction(() => {
    const c = d.repos.conversations.get(tenant.id, conv.id)!;
    if (kind === 'contact' && ev.contacts) {
      // contato compartilhado: cada número vira cliente (para abrir a conversa com um clique)
      const saved = saveSharedContacts(d, tenant.id, ev.contacts, customer.name);
      meta.contacts = saved;
      text = contactsText(saved);
    }
    const m = addMessage(d, c, 'in', kind, text.slice(0, 4000), meta, { externalId: ev.externalId, at: now, instanceId: inst.id });
    c.lastInboundAt = now; c.lastInboundText = (kind === 'audio' ? `🎤 ${text}` : text).slice(0, 200); c.lastMessageAt = now; c.unread += 1;
    c.importedAt = null; // o cliente escreveu: conversa importada volta ao fluxo normal (IA, filas)
    c.instanceId = inst.id; // a resposta sai pelo chip em que o cliente falou
    const prod = detectProduct(d, tenant.id, text);
    if (prod) { c.productId = prod.id; c.topic = c.topic ?? prod.name; }
    // intenção (ex.: quer comprar celular): o flow builder usa para levar a conversa à fila certa
    // produto do próprio estoque citado também é interesse de compra (numa loja de celular, são os celulares)
    const intent = detectIntent(text) ?? (prod ? { intent: 'comprar_celular' as const, label: prod.name } : null);
    const intentChanged = !!intent && c.intent !== intent.intent && !(c.intent === 'comprar_celular' && intent.intent === 'assistencia');
    if (intent && intentChanged) c.intent = intent.intent;
    if (intent?.label && (!c.topic || c.topic === 'Celular')) c.topic = intent.label;
    d.repos.conversations.update(c);
    d.repos.conversations.bump(tenant.id, c.id);
    // novo contato: cancela follow-ups pendentes (o cliente respondeu)
    if (!isNewConv) d.repos.jobs.cancelForConversation(tenant.id, c.id);
    const cu = d.repos.customers.get(tenant.id, customer.id)!;
    cu.lastInteractionAt = now; if (prod) cu.lastTopic = prod.name;
    d.repos.customers.update(cu);
    d.repos.stats.bump(tenant.id, today(d), { messages: 1 });
    // conversa nova, ou que existia antes do fluxo (sem fila): entra na fila que bater
    if (isNewConv || !c.queueKey) { const q = classifyNew(d, cu, c); if (q) enterQueue(d, c, q, { skipImmediateAiReply: true }); }
    else if (intentChanged && c.recoveryStatus !== 'recovered') {
      // a intenção apareceu no meio da conversa: reavalia as filas (as de "sem resposta" ficam para a varredura)
      requeueForIntent(d, c, cu, 'Interesse em comprar celular');
    }
    d.repos.tenants.update({ ...d.repos.tenants.get(tenant.id)!, lastActivityAt: now });
    return m;
  });
  // o áudio e a foto do cliente ficam guardados para ouvir/ver no painel
  storeEventMedia(d, tenant.id, inbound.id, ev, now);
  d.events.publish({ type: 'MessageReceived', tenantId: tenant.id, conversationId: conv.id, customerId: customer.id, messageId: inbound.id, at: now });
  queueAvatarRefresh(d, tenant.id, [customer.id]); // foto de perfil (se nunca buscou ou faz mais de uma semana)

  // respondeu SAIR a um disparo: sai da lista e recebe uma confirmação curta (a IA não entra nessa)
  if (!ev.image && await handleOptOutReply(d, tenant.id, conv.id, customer.id, text)) return { kind: 'message', conversationId: conv.id, replied: false, optOut: true };

  // 4) resposta da IA — respeita os toggles do chip (receptiva pra nova conversa, ongoing pra continuação)
  const canReply = () => {
    const c = d.repos.conversations.get(tenant.id, conv.id)!;
    if (c.assignedTo !== 'ai' || !aiAllowed || !profile.limits.autoReply) return false;
    if (d.repos.tenants.get(tenant.id)!.status !== 'active') return false;
    const chip = inst ?? null;
    if (chip) {
      if (isNewConv && chip.aiInbound === false) return false;
      if (!isNewConv && chip.aiOngoing === false) return false;
    }
    return true;
  };
  if (!canReply()) return { kind: 'message', conversationId: conv.id, replied: false };
  const reply = () => replyWithAI(d, tenant, conv.id, customer.id, inbound.id, text, images, profile, isNewConv, now, ev);
  if (d.config.humanize) {
    // responde fora do webhook, no ritmo de uma pessoa (a Evolution não espera a resposta)
    void reply().catch((e) => d.logger.error('ai reply failed', { tenantId: tenant.id, err: String(e) }));
    return { kind: 'message', conversationId: conv.id, replied: false, scheduled: true };
  }
  return { kind: 'message', conversationId: conv.id, replied: await reply() };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tipo, texto e meta de uma mensagem espelhada; contatos compartilhados viram clientes. */
function mirrorItem(d: Deps, tenantId: string, ev: Extract<WhatsAppEvent, { kind: 'message' }>, sharedBy: string) {
  const c = mirrorContent(ev);
  if (ev.contacts?.length) {
    const saved = saveSharedContacts(d, tenantId, ev.contacts, sharedBy);
    return { kind: 'contact' as const, text: contactsText(saved), meta: { contacts: saved } };
  }
  return c;
}
/** Depois de espelhar: guarda o áudio/foto que veio junto. */
function storeMirroredMedia(d: Deps, tenantId: string, ev: Extract<WhatsAppEvent, { kind: 'message' }>) {
  const m = d.repos.conversations.messageByExternalId(tenantId, ev.externalId);
  if (m) storeEventMedia(d, tenantId, m.id, ev, d.clock.now());
}

/** Recebida que só aparece no painel: sem IA, sem lead, sem fila, sem tique azul. */
function mirrorInbound(d: Deps, tenant: E.Tenant, ev: Extract<WhatsAppEvent, { kind: 'message' }>, phone: string, inst: E.WhatsAppInstance) {
  const it = mirrorItem(d, tenant.id, ev, ev.pushName?.trim() || formatIntl(phone));
  if (!it.text.trim()) return { kind: 'ignored' };
  const r = mirrorMessages(d, tenant.id, [{ externalId: ev.externalId, phone, fromMe: false, at: ev.at, text: it.text, kind: it.kind, meta: it.meta, pushName: ev.pushName, jid: ev.remoteJid }], { countUnread: true, instanceId: inst.id });
  const t = r.touched[0];
  if (!t) return { kind: 'duplicate' };
  storeMirroredMedia(d, tenant.id, ev);
  d.events.publish({ type: 'MessageReceived', tenantId: tenant.id, conversationId: t.conversationId, customerId: t.customerId, messageId: t.lastMessageId, at: d.clock.now() });
  queueAvatarRefresh(d, tenant.id, [t.customerId]);
  return { kind: 'mirrored', conversationId: t.conversationId };
}

/**
 * Mensagem enviada pelo celular da loja (fora do painel): aparece na conversa e a IA sai dela, para o cliente não
 * receber resposta dupla. O que o sistema enviou já está gravado com o mesmo id e é ignorado.
 */
async function mirrorFromPhone(d: Deps, tenant: E.Tenant, ev: Extract<WhatsAppEvent, { kind: 'message' }>, inst: E.WhatsAppInstance) {
  const phone = normalizeE164(ev.from);
  if (!phone) return { kind: 'ignored' };
  if (d.repos.conversations.messageByExternalId(tenant.id, ev.externalId)) return { kind: 'own' };
  // áudio gravado no celular da loja: baixa para tocar no painel
  await fillMissingMedia(d, inst, ev);
  if (d.repos.conversations.messageByExternalId(tenant.id, ev.externalId)) return { kind: 'own' };
  const it = mirrorItem(d, tenant.id, ev, 'a loja');
  if (!it.text.trim()) return { kind: 'ignored' };
  const r = mirrorMessages(d, tenant.id, [{ externalId: ev.externalId, phone, fromMe: true, at: ev.at, text: it.text, kind: it.kind, meta: it.meta, jid: ev.remoteJid }], { instanceId: inst.id });
  const t = r.touched[0];
  if (!t) return { kind: 'duplicate' };
  storeMirroredMedia(d, tenant.id, ev);
  d.uow.transaction(() => {
    const c = d.repos.conversations.get(tenant.id, t.conversationId)!;
    if (c.assignedTo === 'ai') { d.repos.jobs.cancelForConversation(tenant.id, c.id); assignToAgent(d, c, null, 'Respondida pelo celular da loja'); }
  });
  d.events.publish({ type: 'MessageSent', tenantId: tenant.id, conversationId: t.conversationId, messageId: t.lastMessageId, by: 'agent', at: d.clock.now() });
  return { kind: 'mirrored', conversationId: t.conversationId };
}

/** Gera e envia a resposta da IA. No modo humano: pausa de leitura → tique azul → só responde a última mensagem da rajada. */
async function replyWithAI(d: Deps, tenant: E.Tenant, convId: string, customerId: string, inboundId: string, text: string, images: { mimeType: string; base64: string }[] | undefined, profile: ReturnType<typeof loadProfile>, isNewConv: boolean, now: number, ev: Extract<WhatsAppEvent, { kind: 'message' }>): Promise<boolean> {
  const stillLatest = () => {
    const c = d.repos.conversations.get(tenant.id, convId)!;
    if (c.assignedTo !== 'ai') return false; // um atendente assumiu durante a pausa
    const last = d.repos.conversations.messages(tenant.id, convId).filter((m) => m.direction === 'in').pop();
    return last?.id === inboundId; // chegou outra mensagem: a resposta sai uma vez só, para a última
  };
  if (d.config.humanize) {
    await sleep(readPauseMs());
    if (!stillLatest()) return false;
    const inst = chipOf(d, tenant.id, d.repos.conversations.get(tenant.id, convId)?.instanceId);
    if (inst && d.whatsapp.markRead) await d.whatsapp.markRead(inst.instanceName, ev.remoteJid ?? ev.from, ev.externalId).catch((e) => d.logger.warn('mark read failed', { err: String(e) }));
  }
  const current = d.repos.conversations.get(tenant.id, convId)!;
  const history = d.repos.conversations.messages(tenant.id, convId);
  let reply: Awaited<ReturnType<typeof generateReply>>;
  try {
    try {
      reply = await generateReply(d, tenant.id, { history, userText: text, customer: d.repos.customers.get(tenant.id, customerId), productId: current.productId, images, profile, conversationId: convId });
    } catch (first) {
      // instabilidade do provedor costuma passar em segundos: tenta de novo antes de chamar a equipe
      d.logger.warn('ai provider failed, retrying', { tenantId: tenant.id, err: String(first) });
      await sleep(d.config.aiRetryDelayMs ?? 0);
      if (d.config.humanize && !stillLatest()) return false;
      reply = await generateReply(d, tenant.id, { history: d.repos.conversations.messages(tenant.id, convId), userText: text, customer: d.repos.customers.get(tenant.id, customerId), productId: current.productId, images, profile, conversationId: convId });
    }
  } catch (e) {
    // provedor de IA fora do ar mesmo depois de tentar de novo: nada de mensagem genérica de robô — a conversa vai para a equipe
    d.logger.error('ai provider failed, handing off', { tenantId: tenant.id, err: String(e) });
    d.uow.transaction(() => { const c = d.repos.conversations.get(tenant.id, convId)!; d.repos.jobs.cancelForConversation(tenant.id, c.id); assignToAgent(d, c, null, 'IA indisponível no momento'); });
    d.events.publish({ type: 'HumanHandoffRequested', tenantId: tenant.id, conversationId: convId, reason: 'IA indisponível no momento', at: d.clock.now() });
    return false;
  }
  if (d.config.humanize && !stillLatest()) return false;
  const conv = { id: convId };
  // como uma vendedora no WhatsApp: áudio curto quando faz sentido, texto em até 3 mensagens, depois a foto
  const used = new Set(reply.toolsUsed);
  if (!reply.blocked) {
    if (isNewConv) await sendAudioCategory(d, tenant.id, convId, 'saudacao');
    if (used.has('check_stock') || reply.photos.length) await sendAudioCategory(d, tenant.id, convId, 'conferindo_estoque');
    if (used.has('reserve_product') || used.has('send_pix')) await sendAudioCategory(d, tenant.id, convId, 'fechamento');
    if (reply.transfer) await sendAudioCategory(d, tenant.id, convId, 'chamando_equipe');
  }
  const bubbles = reply.blocked ? [reply.text] : splitBubbles(reply.text);
  for (const [i, part] of bubbles.entries()) {
    if (i > 0 && d.config.humanize) await sleep(600 + Math.random() * 900);
    await sendOutbound(d, d.repos.conversations.get(tenant.id, convId)!, part, 'ai', i === 0 ? { sources: reply.sources, ...(reply.blocked ? { blocked: true } : {}) } : {});
  }
  if (reply.photos.length) {
    await sendAudioCategory(d, tenant.id, convId, 'enviando_foto');
    for (const pid of reply.photos) await sendProductPhoto(d, tenant.id, convId, pid);
  }
  // vídeo/foto/documento da galeria que a IA escolheu pela descrição
  for (const m of reply.media ?? []) {
    if (d.config.humanize) await sleep(1200 + Math.random() * 1500);
    await sendLibraryMedia(d, tenant.id, convId, m.id, m.caption, { direction: 'out_ai' });
  }
  if (isNewConv) d.repos.stats.bump(tenant.id, today(d), { firstResponses: 1, firstResponseMsTotal: Math.max(0, d.clock.now() - now) });
  // a IA consultou o estoque, mandou foto ou reservou: é interesse de compra, mesmo que o cliente não tenha escrito
  // "celular" ("Quais você tem?", "Foto"). Sem isso a conversa não entra na recuperação se o cliente sumir.
  if (!reply.blocked && (used.has('check_stock') || used.has('reserve_product') || used.has('send_pix') || reply.photos.length)) {
    d.uow.transaction(() => {
      const c = d.repos.conversations.get(tenant.id, convId)!;
      if (c.intent === 'comprar_celular' || c.recoveryStatus === 'recovered' || c.closedAt) return;
      c.intent = 'comprar_celular';
      if (!c.topic) c.topic = 'Celular';
      d.repos.conversations.update(c);
      requeueForIntent(d, c, d.repos.customers.get(tenant.id, customerId)!, 'Interesse em comprar celular');
    });
  }
  if (reply.transfer) {
    d.uow.transaction(() => {
      const c = d.repos.conversations.get(tenant.id, conv.id)!;
      d.repos.jobs.cancelForConversation(tenant.id, c.id);
      assignToAgent(d, c, null, reply.transfer!.reason);
      d.repos.stats.bump(tenant.id, today(d), { handoffs: 1 });
    });
    d.events.publish({ type: 'HumanHandoffRequested', tenantId: tenant.id, conversationId: conv.id, reason: reply.transfer.reason, at: d.clock.now() });
  }
  return true;
}
