import { randomBytes } from 'node:crypto';
import type { Deps, Actor } from '../shared';
import { audit, requireFound } from '../shared';
import { DomainError, invalid } from '../../domain/errors';
import { EVENT_LABEL, ipInCidr, normalizeIp, parseCidr, type SecuritySettings } from '../../domain/security';
import { hostStatus, tlsStatus, backupsList } from '../infra/infra';

/**
 * Painel de segurança (admin da plataforma): postura com nota, ataques das últimas 24 h, eventos, firewall da
 * aplicação, proteções (CAPTCHA, modo ataque, bloqueio automático, 2FA obrigatória, painel só por IP liberado),
 * sessões ativas e contas de administrador.
 */
const H = 3_600_000;
const guardOf = (d: Deps) => { if (!d.guard) throw new DomainError('CONFLICT', 'Centro de segurança indisponível'); return d.guard; };
const label = (t: string) => EVENT_LABEL[t] ?? t;
const ATTACK = ['auth.failed', 'auth.mfa_failed', 'captcha.failed', 'firewall.blocked', 'ratelimit.hit', 'scanner.probe', 'firewall.ban', 'session.reuse', 'admin.ip_denied'];

export async function securityOverview(d: Deps) {
  const g = guardOf(d); const now = d.clock.now(); const since = now - 24 * H;
  const s = g.settings();
  const byType = Object.fromEntries(d.repos.security.countByType(since).map((x) => [x.type, x.n]));
  const rules = d.repos.security.listRules();
  const activeBans = rules.filter((r) => r.action === 'block' && (!r.expiresAt || r.expiresAt > now));
  const allAdmins = adminUsers(d);
  const mfaOn = d.repos.security.mfaEnabledUserIds(); const disabled = d.repos.security.disabledUserIds();
  const activeAdmins = allAdmins.filter((u) => !disabled.has(u.id));
  const adminsWithMfa = activeAdmins.filter((u) => mfaOn.has(u.id)).length;
  const host = hostStatus(d); const tls = await tlsStatus(d); const backups = backupsList(d);
  const lastBackup = backups[0]?.at ?? null;
  const https = d.config.publicUrl.startsWith('https://');
  const checks = [
    { key: 'https', label: 'Site só em HTTPS (cadeado)', ok: https, weight: 12, hint: https ? 'Tudo criptografado entre o navegador e o servidor.' : 'Configure um endereço com HTTPS.' },
    { key: 'tls', label: 'Certificado válido', ok: !https || (tls.daysLeft ?? 0) > 14, weight: 8, hint: tls.daysLeft != null ? `Vence em ${tls.daysLeft} dias (renova sozinho).` : 'Sem certificado para conferir.' },
    { key: 'mfa', label: '2FA em todos os administradores', ok: activeAdmins.length > 0 && adminsWithMfa === activeAdmins.length, weight: 14, hint: `${adminsWithMfa} de ${activeAdmins.length} com app autenticador.` },
    { key: 'mfaRequired', label: '2FA obrigatória para administradores', ok: s.requireAdminMfa, weight: 6, hint: s.requireAdminMfa ? 'Ninguém entra no admin sem o código.' : 'Ligue em Proteções depois de ativar a sua.' },
    { key: 'captcha', label: 'CAPTCHA anti-robô ligado', ok: s.captchaMode !== 'off', weight: 8, hint: s.captchaMode === 'always' ? 'Em todos os logins e cadastros.' : s.captchaMode === 'adaptive' ? 'Cadastro sempre; login quando há falhas.' : 'Desligado.' },
    { key: 'autoban', label: 'Bloqueio automático de atacantes', ok: s.autoBan, weight: 8, hint: s.autoBan ? `${s.banFailedLogins} senhas erradas ou ${s.banScannerHits} varreduras em 15 min bloqueiam o IP.` : 'Desligado.' },
    { key: 'ufw', label: 'Firewall do servidor ativo', ok: host?.ufw?.active === true, weight: 10, hint: host ? (host.ufw?.active ? `Só as portas ${host.ufw.ports ?? '22, 80, 443'} abertas.` : 'Firewall do sistema desligado.') : 'Sem dados do servidor.' },
    { key: 'fail2ban', label: 'fail2ban protegendo o SSH e o app', ok: host?.fail2ban?.active === true, weight: 8, hint: host?.fail2ban?.active ? `${host.fail2ban.banned ?? 0} IPs bloqueados agora no sistema.` : 'Sem dados do servidor.' },
    { key: 'ssh', label: 'SSH só por chave (sem senha)', ok: host?.ssh?.passwordAuth === false, weight: 10, hint: host?.ssh ? (host.ssh.passwordAuth ? 'Login por senha ainda aceito.' : 'Senha recusada; root só por chave.') : 'Sem dados do servidor.' },
    { key: 'updates', label: 'Atualizações de segurança em dia', ok: host ? (host.updates?.security ?? 0) === 0 : false, weight: 8, hint: host ? `${host.updates?.security ?? 0} pendentes${host.updates?.rebootRequired ? ' · reinício pendente' : ''}; instalam sozinhas toda noite.` : 'Sem dados do servidor.' },
    { key: 'backup', label: 'Backup recente do banco', ok: !!lastBackup && now - lastBackup < 26 * H, weight: 8, hint: lastBackup ? `Último: ${new Date(lastBackup).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}.` : 'Nenhum backup ainda.' },
  ];
  const total = checks.reduce((a, c) => a + c.weight, 0);
  const score = Math.round((checks.reduce((a, c) => a + (c.ok ? c.weight : 0), 0) / total) * 100);
  const hours = Array.from({ length: 24 }, (_, i) => Math.floor((now - (23 - i) * H) / H));
  const perHour = new Map(d.repos.security.perHour(since, ATTACK).map((x) => [x.hour, x.n]));
  return {
    score, grade: score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : 'D', checks,
    lockdown: s.lockdown, captchaMode: s.captchaMode,
    counters: {
      failedLogins: (byType['auth.failed'] ?? 0) + (byType['auth.mfa_failed'] ?? 0), blocked: byType['firewall.blocked'] ?? 0, bans: byType['firewall.ban'] ?? 0,
      scanners: byType['scanner.probe'] ?? 0, rateLimited: byType['ratelimit.hit'] ?? 0, captchaFailed: byType['captcha.failed'] ?? 0,
      logins: (byType['auth.login'] ?? 0) + (byType['auth.mfa_ok'] ?? 0) + (byType['auth.admin_login'] ?? 0), critical: byType['session.reuse'] ?? 0,
      activeBans: activeBans.length, hostBanned: host?.fail2ban?.banned ?? null,
    },
    series: hours.map((h) => ({ at: h * H, n: perHour.get(h) ?? 0 })),
    topIps: d.repos.security.topIps(since, ATTACK, 8).map((x) => ({ ...x, banned: activeBans.some((r) => { const c = parseCidr(r.cidr); return !!c && ipInCidr(x.ip, c); }) })),
    recent: d.repos.security.listEvents({ minSeverity: ['high', 'critical'], since: now - 7 * 24 * H, limit: 12 }).map(view),
    admins: { total: activeAdmins.length, withMfa: adminsWithMfa },
    hostAt: host?.at ?? null,
  };
}

const view = (e: ReturnType<Deps['repos']['security']['listEvents']>[number]) => ({ ...e, label: label(e.type) });
export function securityEvents(d: Deps, f: { type?: string; severity?: string; ip?: string; q?: string; before?: number; limit?: number }) {
  const items = d.repos.security.listEvents({ type: f.type || undefined, severity: f.severity || undefined, ip: f.ip ? normalizeIp(f.ip) : undefined, q: f.q?.slice(0, 80) || undefined, before: f.before, limit: Math.min(200, Math.max(1, f.limit ?? 50)) });
  return { items: items.map(view), next: items.length ? items[items.length - 1].at : null, types: Object.entries(EVENT_LABEL).map(([k, v]) => ({ key: k, label: v })) };
}

// ---------- firewall ----------
export function listIpRules(d: Deps) {
  const now = d.clock.now();
  return { items: d.repos.security.listRules().map((r) => ({ ...r, active: !r.expiresAt || r.expiresAt > now })), myIp: null as string | null };
}
export function addIpRule(d: Deps, actor: Actor, i: { cidr: string; action: 'block' | 'allow'; scope?: 'all' | 'admin'; reason?: string; hours?: number | null }) {
  const g = guardOf(d);
  const c = parseCidr(i.cidr);
  if (!c) throw invalid('IP ou faixa inválido. Exemplos: 203.0.113.7, 203.0.113.0/24, 2001:db8::/48 (faixas a partir de /8).');
  if (i.action === 'block' && actor.ip && ipInCidr(actor.ip, c)) throw invalid('Esta regra bloquearia o seu próprio acesso.');
  if (i.action === 'block' && g.isTrusted(c.text.split('/')[0])) throw invalid('Esse IP é do próprio servidor ou da rede interna e não pode ser bloqueado.');
  const hours = i.hours && i.hours > 0 ? Math.min(24 * 365, i.hours) : null;
  const rule = g.addRule({ cidr: c.text, action: i.action, scope: i.action === 'allow' ? (i.scope ?? 'all') : 'all', reason: i.reason?.trim().slice(0, 120) || null, source: 'manual', createdBy: actor.userId, expiresAt: hours ? d.clock.now() + hours * H : null });
  g.record(i.action === 'block' ? 'firewall.ban' : 'firewall.rule', { ip: c.text.includes('/') ? null : c.text, userId: actor.userId, detail: { cidr: c.text, action: i.action, scope: rule.scope, manual: true, reason: rule.reason } });
  audit(d, actor, 'security.firewall.add', rule.id, { cidr: rule.cidr, action: rule.action, scope: rule.scope });
  return rule;
}
export function removeIpRule(d: Deps, actor: Actor, id: string) {
  const g = guardOf(d);
  const r = requireFound(d.repos.security.getRule(id), 'Regra');
  const s = g.settings();
  if (r.action === 'allow' && s.adminIpAllowlist && actor.ip && (() => { const c = parseCidr(r.cidr); return !!c && ipInCidr(actor.ip!, c); })()) {
    const others = d.repos.security.listRules().filter((x) => x.id !== id && x.action === 'allow' && (() => { const c = parseCidr(x.cidr); return !!c && ipInCidr(actor.ip!, c); })());
    if (!others.length && !g.isTrusted(actor.ip)) throw invalid('Sem esta regra você perderia o acesso ao painel (painel só por IP liberado está ligado).');
  }
  g.removeRule(id);
  if (r.action === 'block') g.record('firewall.unban', { ip: r.cidr.includes('/') ? null : r.cidr, userId: actor.userId, detail: { cidr: r.cidr } });
  audit(d, actor, 'security.firewall.remove', id, { cidr: r.cidr, action: r.action });
  return { ok: true };
}

// ---------- proteções ----------
export function securitySettingsView(d: Deps, actor: Actor) {
  const g = guardOf(d);
  return { ...g.settings(), myIp: actor.ip ?? null, myIpAllowed: actor.ip ? g.adminIpAllowed(actor.ip) : false, myMfa: !!d.repos.security.getMfa(actor.userId)?.enabledAt };
}
export function updateSecuritySettings(d: Deps, actor: Actor, patch: Partial<SecuritySettings>) {
  const g = guardOf(d); const cur = g.settings();
  if (patch.requireAdminMfa && !cur.requireAdminMfa && !d.repos.security.getMfa(actor.userId)?.enabledAt) throw invalid('Ative a sua verificação em 2 etapas antes de exigir de todos os administradores.');
  if (patch.adminIpAllowlist && !cur.adminIpAllowlist && !(actor.ip && g.adminIpAllowed(actor.ip))) throw invalid(`Libere o seu IP (${actor.ip ?? 'desconhecido'}) em Firewall → "Permitir" antes de ligar esta proteção.`);
  const clean: Partial<SecuritySettings> = {};
  const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : undefined);
  if (patch.captchaMode && ['adaptive', 'always', 'off'].includes(patch.captchaMode)) clean.captchaMode = patch.captchaMode;
  for (const k of ['autoBan', 'requireAdminMfa', 'adminIpAllowlist', 'lockdown'] as const) if (typeof patch[k] === 'boolean') clean[k] = patch[k] as boolean;
  const limits: [keyof SecuritySettings, number, number][] = [['banFailedLogins', 3, 100], ['banScannerHits', 2, 50], ['banRateLimitHits', 5, 500], ['banCaptchaFailures', 3, 100], ['banMinutes', 5, 7 * 24 * 60], ['eventRetentionDays', 7, 365]];
  for (const [k, min, max] of limits) { const v = num(patch[k], min, max); if (v !== undefined) (clean as any)[k] = v; }
  const next = g.saveSettings(clean);
  if (clean.lockdown !== undefined && clean.lockdown !== cur.lockdown) g.record(clean.lockdown ? 'lockdown.on' : 'lockdown.off', { ip: actor.ip, userId: actor.userId });
  else g.record('settings.changed', { ip: actor.ip, userId: actor.userId, detail: clean as Record<string, unknown> });
  audit(d, actor, 'security.settings', null, clean as Record<string, unknown>);
  return { ...next, myIp: actor.ip ?? null, myIpAllowed: actor.ip ? g.adminIpAllowed(actor.ip) : false, myMfa: !!d.repos.security.getMfa(actor.userId)?.enabledAt };
}

// ---------- sessões ----------
const device = (ua: string | null) => {
  if (!ua) return 'Desconhecido';
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Navegador';
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? `${b} · ${o}` : b;
};
export function listSessions(d: Deps, actor: Actor, scope: 'admins' | 'all') {
  const items = d.repos.security.activeSessions(d.clock.now(), { role: scope === 'admins' ? 'platform_admin' : undefined, limit: 300 });
  // várias renovações da mesma família são a mesma sessão (mostra a mais recente)
  const seen = new Set<string>(); const out = [];
  for (const s of items) { if (seen.has(s.family)) continue; seen.add(s.family); out.push({ ...s, device: device(s.userAgent), mine: s.userId === actor.userId }); }
  return { items: out };
}
export function revokeSession(d: Deps, actor: Actor, id: string) {
  const s = requireFound(d.repos.security.sessionById(id), 'Sessão');
  d.repos.sessions.revokeFamily(s.family, d.clock.now());
  d.guard?.record('session.revoked', { ip: actor.ip, userId: s.userId, detail: { by: actor.userId } });
  audit(d, actor, 'security.session.revoke', id, { userId: s.userId });
  return { ok: true };
}
export function revokeAllSessions(d: Deps, actor: Actor, scope: 'admins' | 'all') {
  const n = d.repos.security.revokeAllSessions(d.clock.now(), scope === 'admins' ? 'platform_admin' : undefined);
  d.guard?.record('session.revoked', { ip: actor.ip, userId: actor.userId, detail: { scope, count: n } });
  audit(d, actor, 'security.session.revoke_all', null, { scope, count: n });
  return { revoked: n };
}

// ---------- administradores ----------
function adminUsers(d: Deps) { return d.repos.security.adminUsers().map((id) => d.repos.users.get(id)!).filter(Boolean); }
export function listAdmins(d: Deps, actor: Actor) {
  const mfa = d.repos.security.mfaEnabledUserIds(); const disabled = d.repos.security.disabledUserIds();
  return { items: adminUsers(d).map((u) => ({ id: u.id, name: u.name, email: u.email, mfa: mfa.has(u.id), disabled: disabled.has(u.id), lastSeenAt: (u as any).lastSeenAt ?? null, createdAt: u.createdAt, me: u.id === actor.userId })) };
}
const strongPassword = () => {
  const base = randomBytes(18).toString('base64').replace(/[+/=]/g, '').slice(0, 16);
  return `${base.slice(0, 4)}-${base.slice(4, 8)}-${base.slice(8, 12)}-${base.slice(12, 16)}!7`;
};
export async function createAdmin(d: Deps, actor: Actor, i: { name: string; email: string }) {
  const email = String(i.email).trim().toLowerCase();
  if (d.repos.users.getByEmail(email)) throw new DomainError('CONFLICT', 'Já existe uma conta com este e-mail.');
  const password = strongPassword();
  const id = d.ids.next('usr');
  d.repos.users.insert({ id, tenantId: null, name: i.name.trim().slice(0, 80), email, phone: null, role: 'platform_admin', passwordHash: await d.hasher.hash(password), prefs: { theme: 'escuro', notifications: {} }, failedLogins: 0, lockedUntil: null, createdAt: d.clock.now(), title: 'Administrador' } as any);
  d.guard?.record('admin.created', { ip: actor.ip, userId: actor.userId, email, detail: { newAdmin: id } });
  audit(d, actor, 'security.admin.create', id, { email });
  return { id, email, password };
}
export async function resetAdminPassword(d: Deps, actor: Actor, id: string) {
  const u = requireFound(d.repos.users.get(id), 'Administrador');
  if (u.role !== 'platform_admin') throw invalid('Esta conta não é de administrador.');
  const password = strongPassword();
  d.repos.users.update({ ...u, passwordHash: await d.hasher.hash(password), failedLogins: 0, lockedUntil: null });
  d.repos.sessions.revokeUser(u.id, d.clock.now());
  d.guard?.record('admin.password_reset', { ip: actor.ip, userId: actor.userId, email: u.email });
  audit(d, actor, 'security.admin.reset', id);
  return { id, email: u.email, password };
}
export function setAdminDisabled(d: Deps, actor: Actor, id: string, disabled: boolean) {
  const u = requireFound(d.repos.users.get(id), 'Administrador');
  if (u.role !== 'platform_admin') throw invalid('Esta conta não é de administrador.');
  if (disabled && u.id === actor.userId) throw invalid('Você não pode desativar a sua própria conta.');
  if (disabled) {
    const off = d.repos.security.disabledUserIds();
    if (adminUsers(d).filter((a) => a.id !== id && !off.has(a.id)).length < 1) throw invalid('Precisa sobrar pelo menos um administrador ativo.');
  }
  d.repos.security.setDisabled(id, disabled ? d.clock.now() : null);
  if (disabled) d.repos.sessions.revokeUser(id, d.clock.now());
  d.guard?.record(disabled ? 'admin.disabled' : 'admin.enabled', { ip: actor.ip, userId: actor.userId, email: u.email });
  audit(d, actor, disabled ? 'security.admin.disable' : 'security.admin.enable', id);
  return { ok: true };
}
