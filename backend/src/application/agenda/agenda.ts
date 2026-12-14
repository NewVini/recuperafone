import type { Deps, Actor } from '../shared';
import type { Appointment } from '../../ports';
import { tenantOf, audit, requireFound } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import {
  sanitizeAgenda, freeSlots, pickOffer, slotLabel, slotsForPrompt, durationLabel, isoLocal, parseIsoLocal, localMidnight, dayLabel, timeLabel,
  type AgendaRules, type Interval,
} from '../../domain/agenda';
import { addMessage, applyTagQueues } from '../conversations/ops';

/**
 * Agenda de reuniões: a IA oferece só horários livres de verdade (com a duração definida pela loja) e marca a reunião.
 * Fontes do ocupado: Google Agenda (conta de serviço do Recuperafone ou endereço secreto iCal), Calendly e as reuniões
 * já marcadas aqui. Com o Calendly ligado a um tipo de evento, os horários livres vêm do próprio Calendly.
 */
export interface GoogleConn { mode?: 'service' | 'ics' | null; calendarId?: string | null; icsEnc?: string | null; icsHint?: string | null; status?: 'ok' | 'error' | null; error?: string | null; checkedAt?: number | null }
export interface CalendlyConn {
  tokenEnc?: string | null; last4?: string | null; userUri?: string | null; userName?: string | null; schedulingUrl?: string | null;
  eventTypes?: { uri: string; name: string; durationMin: number; schedulingUrl: string | null }[];
  eventTypeUri?: string | null; status?: 'ok' | 'error' | null; error?: string | null; checkedAt?: number | null;
}
interface Agenda { rules: AgendaRules; google: GoogleConn; calendly: CalendlyConn }

const MIN = 60_000; const DAY = 86_400_000;
const CACHE_MS = 90_000;

export function loadAgenda(d: Deps, tenantId: string): Agenda {
  const r = d.repos.agenda.get(tenantId);
  return { rules: sanitizeAgenda(r?.rules), google: r?.google ?? {}, calendly: r?.calendly ?? {} };
}
function saveAgenda(d: Deps, tenantId: string, a: Agenda) { d.repos.agenda.save(tenantId, a, d.clock.now()); invalidate(d, tenantId); }

const eventTypeOf = (c: CalendlyConn) => (c.tokenEnc && c.eventTypeUri ? c.eventTypes?.find((e) => e.uri === c.eventTypeUri) ?? null : null);

// ---- leitura das agendas externas (com cache curto: uma conversa ativa não consulta o Google a cada mensagem)
interface External { busy: Interval[]; calendly: { start: number; url: string | null }[] | null; errors: string[]; until: number }
const caches = new WeakMap<Deps, Map<string, { at: number; data: External }>>();
function invalidate(d: Deps, tenantId: string) { caches.get(d)?.delete(tenantId); }

async function readExternal(d: Deps, tenantId: string, a: Agenda, from: number, to: number, fresh: boolean): Promise<External> {
  if (!caches.has(d)) caches.set(d, new Map());
  const c = caches.get(d)!.get(tenantId);
  if (!fresh && c && d.clock.now() - c.at < CACHE_MS && c.data.until >= to) return c.data;
  const out: External = { busy: [], calendly: null, errors: [], until: to };
  const tz = d.config.tzOffsetMin;
  const g = a.google;
  try {
    if (g.mode === 'service' && g.calendarId) out.busy.push(...await d.calendar.googleBusy(g.calendarId, from, to));
    else if (g.mode === 'ics' && g.icsEnc) out.busy.push(...await d.calendar.icsBusy(d.cipher.decrypt(g.icsEnc), from, to, tz));
  } catch (e: any) { out.errors.push(`Google Agenda: ${e?.message ?? e}`); }
  const k = a.calendly;
  if (k.tokenEnc) {
    try {
      const token = d.cipher.decrypt(k.tokenEnc);
      const et = eventTypeOf(k);
      if (et) out.calendly = await d.calendar.calendlySlots(token, et.uri, from, to);
      else if (k.userUri) out.busy.push(...await d.calendar.calendlyBusy(token, k.userUri, from, to));
    } catch (e: any) { out.errors.push(`Calendly: ${e?.message ?? e}`); }
  }
  if (out.errors.length) d.logger.warn('agenda read failed', { tenantId, errors: out.errors });
  caches.get(d)!.set(tenantId, { at: d.clock.now(), data: out });
  return out;
}

export interface Availability {
  ok: boolean; error: string | null; rules: AgendaRules; durationMin: number; slots: number[];
  urls: Map<number, string | null>; source: 'calendly' | 'google' | 'ics' | 'local';
}

/** Horários livres agora (null = a loja não marca reuniões pela IA). */
export async function availability(d: Deps, tenantId: string, opts: { fresh?: boolean } = {}): Promise<Availability | null> {
  const a = loadAgenda(d, tenantId);
  if (!a.rules.enabled) return null;
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const to = localMidnight(now, tz, a.rules.horizonDays + 1);
  const ext = await readExternal(d, tenantId, a, now, to, !!opts.fresh);
  const et = eventTypeOf(a.calendly);
  const durationMin = et ? et.durationMin : a.rules.durationMin;
  const source = et ? 'calendly' : a.google.mode === 'service' ? 'google' : a.google.mode === 'ics' ? 'ics' : 'local';
  const base = { rules: a.rules, durationMin, urls: new Map<number, string | null>(), source } as const;
  if (ext.errors.length) return { ...base, ok: false, error: ext.errors.join(' · '), slots: [] };
  const mine: Interval[] = d.repos.agenda.booked(tenantId, now - DAY, to).map((x) => ({ start: x.start, end: x.end, meeting: true }));
  if (ext.calendly) {
    const buf = a.rules.bufferMin * MIN; const dur = durationMin * MIN;
    const busy = [...ext.busy, ...mine];
    const earliest = now + a.rules.minNoticeMin * MIN;
    const slots = ext.calendly.filter((s) => s.start >= earliest && !busy.some((b) => s.start < b.end + buf && s.start + dur > b.start - buf));
    const urls = new Map(slots.map((s) => [s.start, s.url] as [number, string | null]));
    return { ...base, urls, ok: true, error: null, slots: slots.map((s) => s.start) };
  }
  return { ...base, ok: true, error: null, slots: freeSlots({ ...a.rules, durationMin }, [...ext.busy, ...mine], now, tz) };
}

/** Bloco do prompt da IA com os horários livres e as regras (null = não marca reunião). */
export async function agendaPrompt(d: Deps, tenantId: string): Promise<string | null> {
  const av = await availability(d, tenantId).catch((e) => { d.logger.error('agenda prompt failed', { tenantId, err: String(e) }); return null; });
  if (!av) return null;
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const head = `# Agenda de reuniões (fonte da verdade, horário de Brasília)\n- Cada reunião dura ${durationLabel(av.durationMin)}.`;
  if (!av.ok) return `${head}\n- Não foi possível ler a agenda agora. Não ofereça nem confirme horário: diga que vai confirmar o melhor horário com a equipe e use transfer_to_human.`;
  if (!av.slots.length) return `${head}\n- Não há horário livre nos próximos ${av.rules.horizonDays} dias. Não ofereça horário: diga que a equipe vai propor uma data e use transfer_to_human.`;
  const offer = pickOffer(av.slots, av.rules.offer, tz).map((s) => slotLabel(s, now, tz));
  return [
    head,
    '- Horários livres:',
    ...slotsForPrompt(av.slots, now, tz),
    `- Ao propor reunião, ofereça ${av.rules.offer === 1 ? '1 opção' : `${av.rules.offer} opções`} desta lista, sempre com o dia da semana e a data. Sugestão agora: ${offer.join(' ou ')}.`,
    '- Nunca invente horário nem ofereça um que não esteja nesta lista. Se o cliente pedir outro dia ou horário, use check_schedule.',
    `- Quando o cliente escolher, use book_meeting com o início exato (AAAA-MM-DDTHH:MM) e só confirme depois do resultado${av.source === 'calendly' ? '; mande para o cliente o link que voltar, para ele confirmar' : ''}.`,
    av.rules.notes ? `- ${av.rules.notes}` : '',
  ].filter(Boolean).join('\n');
}

// ---- ferramentas da IA
const slotItem = (s: number, now: number, tz: number) => ({ inicio: isoLocal(s, tz), quando: slotLabel(s, now, tz) });

export async function toolCheckSchedule(d: Deps, tenantId: string, args: Record<string, unknown>) {
  const av = await availability(d, tenantId);
  if (!av) return { ok: false, aviso: 'A loja não marca reuniões por aqui: diga que a equipe combina o horário' };
  if (!av.ok) return { ok: false, aviso: 'Agenda indisponível agora: não ofereça horário, diga que a equipe confirma' };
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  const day = parseIsoLocal(`${String(args.dia ?? '').slice(0, 10)}T12:00`, tz);
  const ofDay = day != null ? av.slots.filter((s) => localMidnight(s, tz) === localMidnight(day, tz)) : [];
  const list = ofDay.length ? ofDay : av.slots;
  return {
    ok: true, duracao: durationLabel(av.durationMin),
    ...(day != null && !ofDay.length ? { aviso: `Sem horário livre em ${dayLabel(day, tz)}; estes são os próximos livres` } : {}),
    horarios: list.slice(0, 12).map((s) => slotItem(s, now, tz)),
    sugestao: pickOffer(list, av.rules.offer, tz).map((s) => slotItem(s, now, tz)),
  };
}

export async function toolBookMeeting(d: Deps, tenantId: string, args: Record<string, unknown>, ctx: { conversationId?: string | null }) {
  const tz = d.config.tzOffsetMin; const now = d.clock.now();
  const start = parseIsoLocal(String(args.inicio ?? ''), tz);
  if (start == null) return { ok: false, aviso: 'Informe o início no formato AAAA-MM-DDTHH:MM' };
  const av = await availability(d, tenantId, { fresh: true });
  if (!av) return { ok: false, aviso: 'A loja não marca reuniões por aqui' };
  if (!av.ok) return { ok: false, aviso: 'Agenda indisponível agora: diga que a equipe confirma o horário' };
  if (!av.slots.includes(start)) return { ok: false, aviso: 'Este horário não está livre. Ofereça uma destas opções', alternativas: pickOffer(av.slots, av.rules.offer, tz).map((s) => slotItem(s, now, tz)) };
  const quando = `${slotLabel(start, now, tz)} (${durationLabel(av.durationMin)})`;
  if (!ctx.conversationId) return { ok: true, simulacao: true, quando, aviso: 'Teste: nada foi marcado de verdade' };
  let appt: Appointment;
  try { appt = await bookSlot(d, tenantId, { conversationId: ctx.conversationId, start, durationMin: av.durationMin, url: av.urls.get(start) ?? null, source: 'ai', by: 'IA' }); }
  catch (e: any) { return { ok: false, aviso: `${e?.message ?? 'Não foi possível marcar'}. Ofereça outra opção`, alternativas: pickOffer(av.slots.filter((s) => s !== start), av.rules.offer, tz).map((s) => slotItem(s, now, tz)) }; }
  return {
    ok: true, quando, ...(appt.link ? { link: appt.link } : {}),
    aviso: appt.provider === 'calendly' ? 'Mande o link para o cliente confirmar a reunião no Calendly' : 'Reunião marcada na agenda da loja: confirme o dia e o horário para o cliente',
  };
}

/** Marca a reunião: evento no Google Agenda (se ligado pela conta de serviço), aviso na conversa e etiqueta. */
export async function bookSlot(d: Deps, tenantId: string, i: { conversationId: string; start: number; durationMin: number; url?: string | null; source: 'ai' | 'team'; by: string; byUserId?: string | null }): Promise<Appointment> {
  const a = loadAgenda(d, tenantId);
  const conv = requireFound(d.repos.conversations.get(tenantId, i.conversationId), 'Conversa');
  const cust = d.repos.customers.get(tenantId, conv.customerId);
  const end = i.start + i.durationMin * MIN; const buf = a.rules.bufferMin * MIN;
  // conferência final (duas conversas podem escolher o mesmo horário quase ao mesmo tempo)
  if (d.repos.agenda.booked(tenantId, i.start - buf, end + buf).length) throw new DomainError('CONFLICT', 'Este horário acabou de ser marcado em outra conversa');
  const et = eventTypeOf(a.calendly);
  const title = a.rules.title.replace(/\{nome\}/g, cust?.name ?? 'cliente');
  const appt: Appointment = {
    id: d.ids.next('apt'), tenantId, conversationId: conv.id, customerId: conv.customerId, start: i.start, end, status: 'booked', source: i.source,
    provider: et ? 'calendly' : 'local', externalId: null, link: et ? (i.url ?? a.calendly.schedulingUrl ?? null) : (a.rules.link || null), title,
    createdBy: i.byUserId ?? null, createdAt: d.clock.now(), canceledAt: null,
  };
  let warn = '';
  if (!et && a.google.mode === 'service' && a.google.calendarId) {
    try {
      const phone = cust?.phone ? ` · ${cust.phone}` : '';
      const ev = await d.calendar.googleCreateEvent(a.google.calendarId, { summary: title, description: `Marcada ${i.source === 'ai' ? 'pela IA' : `por ${i.by}`} no Recuperafone${phone}${a.rules.link ? `\nLink: ${a.rules.link}` : ''}`, start: i.start, end });
      appt.provider = 'google'; appt.externalId = ev.id;
    } catch (e: any) { warn = ' · não entrou no Google Agenda, confira'; d.logger.warn('google event failed', { tenantId, err: String(e?.message ?? e) }); }
  }
  const tz = d.config.tzOffsetMin;
  d.uow.transaction(() => {
    if (d.repos.agenda.booked(tenantId, i.start - buf, end + buf).length) throw new DomainError('CONFLICT', 'Este horário acabou de ser marcado em outra conversa');
    d.repos.agenda.insertAppointment(appt);
    const c = d.repos.conversations.get(tenantId, conv.id)!;
    addMessage(d, c, 'system', 'notice', `Reunião marcada ${i.source === 'ai' ? 'pela IA' : `por ${i.by}`}: ${slotLabel(i.start, d.clock.now(), tz)} (${durationLabel(i.durationMin)})${appt.provider === 'google' ? ' · no Google Agenda' : appt.provider === 'calendly' ? ' · link do Calendly para o cliente confirmar' : ''}${warn}`);
    // etiqueta ao marcar (ex.: "reuniao" leva para a fila "Reunião marcada")
    if (a.rules.tagOnBook && d.repos.tags.get(tenantId, a.rules.tagOnBook)) {
      const cur = (d.repos.tags.forConversations(tenantId, [c.id]).get(c.id) ?? []).map((t) => t.id);
      if (!cur.includes(a.rules.tagOnBook)) d.repos.tags.setForConversation(tenantId, c.id, [...cur, a.rules.tagOnBook].slice(0, 10));
      applyTagQueues(d, d.repos.conversations.get(tenantId, c.id)!);
    }
  });
  invalidate(d, tenantId);
  d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: conv.id, assignedTo: d.repos.conversations.get(tenantId, conv.id)!.assignedTo, at: d.clock.now() });
  return appt;
}

export function appointmentDto(d: Deps, x: Appointment) {
  const tz = d.config.tzOffsetMin; const now = d.clock.now();
  return {
    id: x.id, conversationId: x.conversationId, title: x.title, when: slotLabel(x.start, now, tz), day: dayLabel(x.start, tz), time: `${timeLabel(x.start, tz)}–${timeLabel(x.end, tz)}`,
    duration: durationLabel(Math.round((x.end - x.start) / MIN)), status: x.status, provider: x.provider, source: x.source, link: x.link, past: x.end < now,
  };
}

/** DELETE /appointments/:id — cancela a reunião (sai do Google Agenda, se tiver entrado) e libera o horário. */
export async function cancelAppointment(d: Deps, actor: Actor, id: string) {
  const tenantId = tenantOf(actor);
  const x = requireFound(d.repos.agenda.getAppointment(tenantId, id), 'Reunião');
  if (x.status === 'canceled') return appointmentDto(d, x);
  const a = loadAgenda(d, tenantId);
  if (x.provider === 'google' && x.externalId && a.google.calendarId) {
    await d.calendar.googleDeleteEvent(a.google.calendarId, x.externalId).catch((e) => d.logger.warn('google delete failed', { tenantId, err: String(e?.message ?? e) }));
  }
  x.status = 'canceled'; x.canceledAt = d.clock.now();
  d.uow.transaction(() => {
    d.repos.agenda.updateAppointment(x);
    const c = x.conversationId ? d.repos.conversations.get(tenantId, x.conversationId) : null;
    if (c) addMessage(d, c, 'system', 'notice', `${actor.name.split(' ')[0]} cancelou a reunião de ${dayLabel(x.start, d.config.tzOffsetMin)} às ${timeLabel(x.start, d.config.tzOffsetMin)}`);
  });
  invalidate(d, tenantId);
  if (x.conversationId) d.events.publish({ type: 'ConversationAssigned', tenantId, conversationId: x.conversationId, assignedTo: d.repos.conversations.get(tenantId, x.conversationId)?.assignedTo ?? 'ai', at: d.clock.now() });
  audit(d, actor, 'appointment.cancel', id);
  return appointmentDto(d, x);
}

/** POST /conversations/:id/appointments {start} — a equipe marca pela ficha (o horário precisa estar livre). */
export async function bookFromPanel(d: Deps, actor: Actor, conversationId: string, startIso: string) {
  const tenantId = tenantOf(actor);
  const tz = d.config.tzOffsetMin;
  const start = parseIsoLocal(startIso, tz);
  if (start == null) throw invalid('Horário inválido');
  const av = await availability(d, tenantId, { fresh: true });
  if (!av) throw new DomainError('CONFLICT', 'Ligue a agenda de reuniões em Assistente de IA → Agenda e reuniões');
  if (!av.ok) throw new DomainError('CONFLICT', `Não consegui ler a agenda: ${av.error}`);
  if (!av.slots.includes(start)) throw new DomainError('CONFLICT', 'Este horário não está livre');
  const appt = await bookSlot(d, tenantId, { conversationId, start, durationMin: av.durationMin, url: av.urls.get(start) ?? null, source: 'team', by: actor.name.split(' ')[0], byUserId: actor.userId });
  audit(d, actor, 'appointment.book', appt.id, { conversationId });
  return appointmentDto(d, appt);
}

// ---- tela de configuração
function connDto(d: Deps, a: Agenda) {
  const et = eventTypeOf(a.calendly);
  return {
    google: {
      mode: a.google.mode ?? null, calendarId: a.google.calendarId ?? null, ics: a.google.icsEnc ? a.google.icsHint ?? 'endereço salvo' : null,
      status: a.google.status ?? null, error: a.google.error ?? null, serviceEmail: d.calendar.googleServiceEmail(),
    },
    calendly: {
      connected: !!a.calendly.tokenEnc, token: a.calendly.last4 ? `••••${a.calendly.last4}` : null, user: a.calendly.userName ?? null, schedulingUrl: a.calendly.schedulingUrl ?? null,
      eventTypes: (a.calendly.eventTypes ?? []).map((e) => ({ uri: e.uri, name: e.name, duration: durationLabel(e.durationMin) })),
      eventType: et ? { uri: et.uri, name: et.name, duration: durationLabel(et.durationMin) } : null,
      status: a.calendly.status ?? null, error: a.calendly.error ?? null,
    },
  };
}

/** GET /agenda */
export async function getAgenda(d: Deps, actor: Actor) {
  const tenantId = tenantOf(actor);
  const a = loadAgenda(d, tenantId);
  const now = d.clock.now();
  const upcoming = d.repos.agenda.booked(tenantId, now - 2 * 3_600_000, now + 90 * DAY).slice(0, 30).map((x) => {
    const c = x.conversationId ? d.repos.conversations.get(tenantId, x.conversationId) : null;
    const cu = c ? d.repos.customers.get(tenantId, c.customerId) : null;
    return { ...appointmentDto(d, x), customer: cu?.name ?? null };
  });
  return { rules: a.rules, ...connDto(d, a), tags: d.repos.tags.list(tenantId).map((t) => ({ id: t.id, name: t.name, color: t.color })), upcoming, preview: await previewSlots(d, tenantId) };
}

/** Prévia do que a IA vai oferecer (com as regras salvas). */
export async function previewSlots(d: Deps, tenantId: string) {
  const av = await availability(d, tenantId, { fresh: true }).catch((e) => ({ ok: false, error: String(e?.message ?? e) } as any));
  if (!av) return { enabled: false, ok: true, error: null, duration: null, days: [], offer: [] };
  const now = d.clock.now(); const tz = d.config.tzOffsetMin;
  return {
    enabled: true, ok: !!av.ok, error: av.error ?? null, duration: av.durationMin ? durationLabel(av.durationMin) : null, source: av.source ?? null,
    days: av.ok ? slotsForPrompt(av.slots, now, tz, 5, 10).map((x: string) => x.replace(/^- /, '')) : [],
    offer: av.ok ? pickOffer(av.slots, av.rules.offer, tz).map((s: number) => slotLabel(s, now, tz)) : [],
    next: av.ok ? av.slots.slice(0, 40).map((s: number) => ({ start: isoLocal(s, tz), label: slotLabel(s, now, tz) })) : [],
  };
}

/** PUT /agenda {rules} */
export async function updateAgendaRules(d: Deps, actor: Actor, rules: Partial<AgendaRules>) {
  const tenantId = tenantOf(actor);
  const a = loadAgenda(d, tenantId);
  const next = sanitizeAgenda({ ...a.rules, ...rules });
  if (next.tagOnBook && !d.repos.tags.get(tenantId, next.tagOnBook)) next.tagOnBook = null;
  saveAgenda(d, tenantId, { ...a, rules: next });
  audit(d, actor, 'agenda.rules', null, { enabled: next.enabled, durationMin: next.durationMin });
  return getAgenda(d, actor);
}

/** PUT /agenda/google {mode, calendarId?, icsUrl?} — confere a leitura antes de salvar. */
export async function setGoogleCalendar(d: Deps, actor: Actor, i: { mode: 'service' | 'ics' | null; calendarId?: string; icsUrl?: string }) {
  const tenantId = tenantOf(actor);
  const a = loadAgenda(d, tenantId);
  const now = d.clock.now();
  if (!i.mode) { saveAgenda(d, tenantId, { ...a, google: {} }); audit(d, actor, 'agenda.google', null, { mode: null }); return getAgenda(d, actor); }
  let google: GoogleConn;
  if (i.mode === 'service') {
    if (!d.calendar.googleServiceEmail()) throw new DomainError('CONFLICT', 'A conexão direta com o Google ainda não está disponível. Use o endereço secreto da agenda.');
    const id = String(i.calendarId ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)) throw invalid('Informe o e-mail da agenda (ex.: voce@gmail.com)');
    await d.calendar.googleBusy(id, now, now + 7 * DAY);
    google = { mode: 'service', calendarId: id, status: 'ok', error: null, checkedAt: now };
  } else {
    const url = String(i.icsUrl ?? '').trim();
    if (!/^(https|webcal):\/\/\S+$/i.test(url) || url.length > 1000) throw invalid('Cole o endereço secreto no formato iCal (começa com https:// e termina em .ics)');
    await d.calendar.icsBusy(url, now, now + 7 * DAY, d.config.tzOffsetMin);
    const host = (() => { try { return new URL(url.replace(/^webcal:/i, 'https:')).hostname; } catch { return 'agenda'; } })();
    google = { mode: 'ics', icsEnc: d.cipher.encrypt(url), icsHint: `${host} · …${url.slice(-10)}`, status: 'ok', error: null, checkedAt: now };
  }
  // agenda conectada = a IA passa a usar: sem isso ela seguia o contexto e inventava horários ("10h ou 15h")
  const autoEnabled = !a.rules.enabled;
  saveAgenda(d, tenantId, { ...a, google, rules: { ...a.rules, enabled: true } });
  audit(d, actor, 'agenda.google', null, { mode: i.mode, autoEnabled });
  return { ...(await getAgenda(d, actor)), autoEnabled };
}

/** PUT /agenda/calendly {token?, eventType?} — token novo (confere e lista os tipos de evento), troca de tipo ou desliga (token null). */
export async function setCalendly(d: Deps, actor: Actor, i: { token?: string | null; eventType?: string | null }) {
  const tenantId = tenantOf(actor);
  const a = loadAgenda(d, tenantId);
  if (i.token === null) { saveAgenda(d, tenantId, { ...a, calendly: {} }); audit(d, actor, 'agenda.calendly', null, { connected: false }); return getAgenda(d, actor); }
  let k: CalendlyConn = { ...a.calendly };
  if (i.token) {
    const token = i.token.trim();
    if (token.length < 20) throw invalid('Cole o token pessoal completo do Calendly');
    const me = await d.calendar.calendlyMe(token);
    const types = await d.calendar.calendlyEventTypes(token, me.uri);
    k = { tokenEnc: d.cipher.encrypt(token), last4: token.slice(-4), userUri: me.uri, userName: me.name, schedulingUrl: me.schedulingUrl, eventTypes: types, eventTypeUri: types.length === 1 ? types[0].uri : null, status: 'ok', error: null, checkedAt: d.clock.now() };
  } else if (k.tokenEnc && k.userUri) {
    k.eventTypes = await d.calendar.calendlyEventTypes(d.cipher.decrypt(k.tokenEnc), k.userUri);
  }
  if (i.eventType !== undefined) {
    if (!k.tokenEnc) throw new DomainError('CONFLICT', 'Conecte o Calendly primeiro');
    if (i.eventType && !(k.eventTypes ?? []).some((e) => e.uri === i.eventType)) throw invalid('Tipo de evento não encontrado no Calendly');
    k.eventTypeUri = i.eventType || null;
  }
  // token novo conectado: a IA passa a marcar pela agenda (como no Google)
  const autoEnabled = !!i.token && !a.rules.enabled;
  saveAgenda(d, tenantId, { ...a, calendly: k, rules: autoEnabled ? { ...a.rules, enabled: true } : a.rules });
  audit(d, actor, 'agenda.calendly', null, { connected: true, eventType: !!k.eventTypeUri, autoEnabled });
  return { ...(await getAgenda(d, actor)), autoEnabled };
}

/** Reuniões da conversa (ficha). */
export function conversationAppointments(d: Deps, tenantId: string, conversationId: string) {
  const now = d.clock.now();
  return d.repos.agenda.byConversation(tenantId, conversationId).filter((x) => x.status === 'booked' && x.end > now - DAY).map((x) => appointmentDto(d, x));
}
