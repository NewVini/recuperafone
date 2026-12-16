import type { Deps, Actor } from '../shared';
import { thisMonth, monthStart, requireFound } from '../shared';
import { publicUser } from './session';
import { formatInt } from '../../domain/money';
import { initials } from '../../domain/phone';
import { scopeFor } from '../team/access';
import { logoUrl } from '../settings/logo';
import { LATEST_RELEASE } from '../../domain/release';

/** Dados do usuário + resumo da loja para o cabeçalho/sidebar (leads do mês, chip, conversas). */
export function getMe(d: Deps, actor: Actor) {
  const u = requireFound(d.repos.users.get(actor.userId), 'Usuário');
  const releaseSeen = (u.prefs as any)?.releaseSeen ?? null;
  const base = {
    user: { ...publicUser(u), initials: initials(u.name), phone: u.phone, notifications: u.prefs.notifications, releaseSeen },
    release: { version: LATEST_RELEASE.version, date: LATEST_RELEASE.date, title: LATEST_RELEASE.title, highlights: LATEST_RELEASE.highlights, unseen: releaseSeen !== LATEST_RELEASE.version },
  };
  if (!u.tenantId) return { ...base, tenant: null };
  const t = requireFound(d.repos.tenants.get(u.tenantId), 'Loja');
  const sub = d.repos.subscriptions.get(t.id);
  const plan = sub ? d.repos.plans.get(sub.planId) : null;
  const used = d.repos.stats.leadCount(t.id, thisMonth(d));
  const inst = d.repos.instances.getByTenant(t.id);
  // atendente: o número do menu conta só as conversas ao alcance dela
  const counts = d.repos.conversations.counts(t.id, monthStart(d), scopeFor(d, actor));
  return {
    ...base,
    tenant: {
      id: t.id, name: t.name, onboarding: t.onboarding, status: t.status,
      plan: plan ? { id: plan.id, name: plan.name, cap: plan.leadCap } : null,
      leads: { used, cap: plan?.leadCap ?? null, label: `${formatInt(used)} / ${plan?.leadCap ? formatInt(plan.leadCap) : '∞'}`, pct: plan?.leadCap ? Math.round((used / plan.leadCap) * 100) : 0 },
      chip: { status: inst?.status ?? 'disconnected', number: inst?.number ?? null, mode: inst?.mode ?? 'server' },
      conversations: counts.all ?? 0,
      // logo da loja no topo do painel (null: mostra o nome da loja)
      logoUrl: logoUrl(d, t.id),
      unreadNotifications: d.repos.workspace.unreadCount(u.id),
    },
  };
}
