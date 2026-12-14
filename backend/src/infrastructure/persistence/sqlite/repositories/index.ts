import type { Repositories } from '../../../../ports';
import { SqliteBillingRepository } from './billing';
import { SqliteSecurityRepository } from './security';
import type { DB } from '../db';
import * as T from './tenancy';
import * as C from './crm';
import * as M from './media';
import * as O from './ops';
import { SqliteCampaignRepository } from './campaigns';
import { SqliteAgendaRepository } from './agenda';
import { SqliteWorkspaceRepository } from './workspace';

export function createSqliteRepositories(db: DB): Repositories {
  return {
    tenants: new T.SqliteTenantRepository(db), users: new T.SqliteUserRepository(db), sessions: new T.SqliteSessionRepository(db), otps: new T.SqliteOtpRepository(db),
    plans: new T.SqlitePlanRepository(db), subscriptions: new T.SqliteSubscriptionRepository(db), invoices: new T.SqliteInvoiceRepository(db), instances: new T.SqliteInstanceRepository(db), devices: new T.SqliteDeviceRepository(db),
    customers: new C.SqliteCustomerRepository(db), conversations: new C.SqliteConversationRepository(db), sales: new C.SqliteSaleRepository(db),
    products: new O.SqliteProductRepository(db), queues: new O.SqliteQueueRepository(db), flows: new O.SqliteFlowRepository(db), media: new M.SqliteMediaRepository(db), tags: new M.SqliteTagRepository(db), billing: new SqliteBillingRepository(db), jobs: new O.SqliteJobRepository(db), ai: new O.SqliteAIProfileRepository(db),
    settings: new O.SqliteSettingsRepository(db), stats: new O.SqliteStatsRepository(db), audit: new O.SqliteAuditRepository(db), nonces: new O.SqliteNonceRepository(db), security: new SqliteSecurityRepository(db), campaigns: new SqliteCampaignRepository(db), agenda: new SqliteAgendaRepository(db), workspace: new SqliteWorkspaceRepository(db),
  };
}
