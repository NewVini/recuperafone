import type { Router } from '../router';
import * as BA from '../../../application/billing/admin';
import { testLastlink, syncLastlink, lastlinkStatus } from '../../../application/billing/sync';
import { reconcilePix } from '../../../application/billing/engine';
import type { Deps } from '../../../application/shared';
import { s, parse } from '../validation';
import { actorOf, q, ADMIN } from './common';
import * as A from '../../../application/admin/admin';

const R = { roles: [...ADMIN] };

export function adminRoutes(r: Router, d: Deps) {
  // SaaS: planos, assinaturas, cupons, afiliados, cobrança (Lastlink) e métricas
  r.get('/admin/billing/metrics', () => BA.billingMetrics(d), R);
  r.get('/admin/plans', () => BA.adminPlans(d), R);
  r.post('/admin/plans', (ctx) => BA.savePlan(d, actorOf(ctx), null, ctx.body ?? {}), R);
  r.put('/admin/plans/:id', (ctx) => BA.savePlan(d, actorOf(ctx), ctx.params.id, ctx.body ?? {}), R);
  r.get('/admin/subscriptions', (ctx) => BA.adminSubscriptions(d, { status: q(ctx, 'status'), q: q(ctx, 'q') }), R);
  r.post('/admin/subscriptions/:tenantId', (ctx) => BA.adminSubscriptionAction(d, actorOf(ctx), ctx.params.tenantId, ctx.body ?? {}), R);
  r.get('/admin/coupons', () => BA.adminCoupons(d), R);
  r.post('/admin/coupons', (ctx) => BA.saveCoupon(d, actorOf(ctx), null, ctx.body ?? {}), R);
  r.put('/admin/coupons/:id', (ctx) => BA.saveCoupon(d, actorOf(ctx), ctx.params.id, ctx.body ?? {}), R);
  r.get('/admin/affiliates', () => BA.adminAffiliates(d), R);
  r.post('/admin/affiliates', (ctx) => BA.saveAffiliate(d, actorOf(ctx), null, ctx.body ?? {}), R);
  r.get('/admin/affiliates/:id', (ctx) => BA.adminAffiliate(d, ctx.params.id), R);
  r.put('/admin/affiliates/:id', (ctx) => BA.saveAffiliate(d, actorOf(ctx), ctx.params.id, ctx.body ?? {}), R);
  r.post('/admin/affiliates/:id/payout', (ctx) => BA.payAffiliate(d, actorOf(ctx), ctx.params.id, ctx.body?.note), R);
  r.get('/admin/billing/settings', () => BA.adminBillingSettings(d), R);
  r.put('/admin/billing/settings', (ctx) => BA.updateBillingSettings(d, actorOf(ctx), ctx.body ?? {}), R);
  r.get('/admin/billing/lastlink', () => lastlinkStatus(d), R);
  r.put('/admin/billing/lastlink/credentials', (ctx) => BA.saveLastlinkCredentials(d, actorOf(ctx), ctx.body?.clientId, ctx.body?.clientSecret), R);
  r.post('/admin/billing/lastlink/test', () => testLastlink(d), R);
  r.post('/admin/billing/lastlink/sync', (ctx) => syncLastlink(d, actorOf(ctx)), R);
  r.post('/admin/billing/lastlink/reconcile', async () => ({ reconciled: await reconcilePix(d, true) }), R);

  r.get('/admin/overview', () => A.adminOverview(d), R);
  r.get('/admin/tenants', (ctx) => A.adminTenants(d, { q: q(ctx, 'q'), filter: q(ctx, 'filter'), limit: Number(q(ctx, 'limit') ?? 6), cursor: q(ctx, 'cursor') }), R);
  r.get('/admin/tenants/:id', (ctx) => A.adminTenantDetail(d, ctx.params.id), R);
  r.post('/admin/tenants/:id/suspend', (ctx) => A.suspendTenant(d, actorOf(ctx), ctx.params.id, ctx.body?.suspend !== false), R);
  r.put('/admin/tenants/:id/note', (ctx) => A.updateTenantNote(d, actorOf(ctx), ctx.params.id, parse(s.object({ note: s.string({ max: 2000, min: 0 }) }), ctx.body).note), R);
  r.put('/admin/plans', (ctx) => A.updatePlans(d, actorOf(ctx), parse(s.object({ plans: s.array(s.object({ id: s.enum(['start', 'cresc', 'escala'] as const), leadCap: s.optional(s.any() as any), price: s.optional(s.any() as any), extra: s.optional(s.any() as any) }), { max: 5 }) }), ctx.body).plans as any), R);
  r.get('/admin/instances', (ctx) => A.adminInstances(d, q(ctx, 'filter') ?? 'off'), R);
  r.post('/admin/instances/:id/reconnect', (ctx) => A.reconnectInstance(d, actorOf(ctx), ctx.params.id), R);
  r.get('/admin/invoices', (ctx) => A.adminInvoices(d, q(ctx, 'filter') ?? 'todas'), R);
  r.post('/admin/invoices/:id/mark-paid', (ctx) => A.markInvoicePaid(d, actorOf(ctx), ctx.params.id), R);
  r.get('/admin/audit', (ctx) => A.adminAudit(d, Number(q(ctx, 'limit') ?? 100)), R);
}
