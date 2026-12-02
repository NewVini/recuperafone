import type { Router } from '../router';
import type { Deps } from '../../../application/shared';
import { s, parse } from '../validation';
import { actorOf, q, ADMIN, OWNER_AGENT } from './common';
import * as SP from '../../../application/security/panel';
import { mfaStatus, mfaSetup, mfaConfirm, mfaDisable, mfaNewRecovery } from '../../../application/security/mfa';
import { infraOverview, runBackup } from '../../../application/infra/infra';
import { adminAudit } from '../../../application/admin/admin';

const R = { roles: [...ADMIN] };
const ANY = { roles: [...OWNER_AGENT, ...ADMIN] };

/** Centro de segurança, infraestrutura e 2FA do próprio usuário. */
export function securityRoutes(r: Router, d: Deps) {
  r.get('/admin/security/overview', () => SP.securityOverview(d), R);
  r.get('/admin/security/events', (ctx) => SP.securityEvents(d, { type: q(ctx, 'type'), severity: q(ctx, 'severity'), ip: q(ctx, 'ip'), q: q(ctx, 'q'), before: q(ctx, 'before') ? Number(q(ctx, 'before')) : undefined, limit: Number(q(ctx, 'limit') ?? 50) }), R);
  r.get('/admin/security/rules', () => SP.listIpRules(d), R);
  r.post('/admin/security/rules', (ctx) => SP.addIpRule(d, actorOf(ctx), parse(s.object({
    cidr: s.string({ min: 3, max: 60 }), action: s.enum(['block', 'allow'] as const), scope: s.optional(s.enum(['all', 'admin'] as const)),
    reason: s.optional(s.string({ max: 120 })), hours: s.optional(s.number({ min: 0, max: 24 * 365 })),
  }), ctx.body)), R);
  r.delete('/admin/security/rules/:id', (ctx) => SP.removeIpRule(d, actorOf(ctx), ctx.params.id), R);
  r.get('/admin/security/settings', (ctx) => SP.securitySettingsView(d, actorOf(ctx)), R);
  r.put('/admin/security/settings', (ctx) => SP.updateSecuritySettings(d, actorOf(ctx), parse(s.object({
    captchaMode: s.optional(s.enum(['adaptive', 'always', 'off'] as const)), lockdown: s.optional(s.boolean()), autoBan: s.optional(s.boolean()),
    requireAdminMfa: s.optional(s.boolean()), adminIpAllowlist: s.optional(s.boolean()),
    banFailedLogins: s.optional(s.number({ int: true, min: 3, max: 100 })), banScannerHits: s.optional(s.number({ int: true, min: 2, max: 50 })),
    banRateLimitHits: s.optional(s.number({ int: true, min: 5, max: 500 })), banCaptchaFailures: s.optional(s.number({ int: true, min: 3, max: 100 })),
    banMinutes: s.optional(s.number({ int: true, min: 5, max: 10080 })), eventRetentionDays: s.optional(s.number({ int: true, min: 7, max: 365 })),
  }), ctx.body)), R);
  r.get('/admin/security/sessions', (ctx) => SP.listSessions(d, actorOf(ctx), q(ctx, 'scope') === 'all' ? 'all' : 'admins'), R);
  r.delete('/admin/security/sessions/:id', (ctx) => SP.revokeSession(d, actorOf(ctx), ctx.params.id), R);
  r.post('/admin/security/sessions/revoke-all', (ctx) => SP.revokeAllSessions(d, actorOf(ctx), parse(s.object({ scope: s.enum(['admins', 'all'] as const) }), ctx.body).scope), R);
  r.get('/admin/security/admins', (ctx) => SP.listAdmins(d, actorOf(ctx)), R);
  r.post('/admin/security/admins', (ctx) => SP.createAdmin(d, actorOf(ctx), parse(s.object({ name: s.string({ min: 2, max: 80 }), email: s.email() }), ctx.body)), R);
  r.post('/admin/security/admins/:id/reset', (ctx) => SP.resetAdminPassword(d, actorOf(ctx), ctx.params.id), R);
  r.post('/admin/security/admins/:id/disable', (ctx) => SP.setAdminDisabled(d, actorOf(ctx), ctx.params.id, parse(s.object({ disabled: s.boolean() }), ctx.body).disabled), R);
  r.get('/admin/security/audit', (ctx) => adminAudit(d, Number(q(ctx, 'limit') ?? 200)), R);

  r.get('/admin/infra/overview', () => infraOverview(d), R);
  r.post('/admin/infra/backup', (ctx) => runBackup(d, actorOf(ctx)), R);

  r.get('/me/mfa', (ctx) => mfaStatus(d, actorOf(ctx)), ANY);
  r.post('/me/mfa/setup', (ctx) => mfaSetup(d, actorOf(ctx)), ANY);
  r.post('/me/mfa/confirm', (ctx) => mfaConfirm(d, actorOf(ctx), parse(s.object({ code: s.string({ min: 6, max: 10 }) }), ctx.body).code), { ...ANY, rateLimit: 'otp' });
  r.post('/me/mfa/disable', (ctx) => mfaDisable(d, actorOf(ctx), parse(s.object({ code: s.string({ min: 6, max: 20 }) }), ctx.body).code), { ...ANY, rateLimit: 'otp' });
  r.post('/me/mfa/recovery', (ctx) => mfaNewRecovery(d, actorOf(ctx), parse(s.object({ code: s.string({ min: 6, max: 10 }) }), ctx.body).code), { ...ANY, rateLimit: 'otp' });
}
