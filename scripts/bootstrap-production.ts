/**
 * Primeira subida em produção: banco zerado com as contas iniciais.
 * - administradores da plataforma (senha forte gerada, mostrada uma vez);
 * - loja de teste pelo cadastro real (teste grátis, perfil da IA, cobrança) + uma atendente;
 * - catálogo da cobrança exportado de outro ambiente (planos, ofertas da Lastlink, regras), para não duplicar ofertas.
 *
 * Uso (com as variáveis de produção carregadas):
 *   tsx scripts/bootstrap-production.ts --billing=/caminho/billing.json [--force]
 * Recusa rodar se já existir administrador (a menos que use --force). Imprime as credenciais em JSON.
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createApp, type AppEnv } from '../backend/src/app';
import { registerTenant } from '../backend/src/application/auth/registerTenant';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const strong = () => { const b = randomBytes(18).toString('base64').replace(/[+/=]/g, '').slice(0, 16); return `Rf${b.slice(0, 5)}-${b.slice(5, 10)}-${b.slice(10, 16)}9!`; };

async function main() {
  const app = createApp(process.env as AppEnv);
  const d = app.deps; const now = d.clock.now();
  try {
    if (d.repos.security.adminUsers().length && !process.argv.includes('--force')) { console.error('O banco já tem administrador: nada a fazer (use --force para criar mesmo assim).'); process.exitCode = 2; return; }

    const billingFile = arg('billing');
    let imported = { plans: 0, planConfigs: 0 };
    if (billingFile) {
      const j = JSON.parse(readFileSync(billingFile, 'utf8'));
      for (const p of j.plans ?? []) d.repos.plans.upsert(p);
      for (const c of j.planConfigs ?? []) d.repos.billing.savePlanConfig(c);
      if (j.billing) d.repos.billing.saveSetting('billing', j.billing, now);
      if (j.lastlink) d.repos.billing.saveSetting('lastlink', j.lastlink, now);
      imported = { plans: (j.plans ?? []).length, planConfigs: (j.planConfigs ?? []).length };
    }

    const out: Record<string, { email: string; password: string; role: string }> = {};
    const admin = async (key: string, name: string, email: string, title: string) => {
      const password = strong();
      d.repos.users.insert({ id: d.ids.next('usr'), tenantId: null, name, email, phone: null, role: 'platform_admin', passwordHash: await d.hasher.hash(password), prefs: { theme: 'escuro', notifications: {} }, failedLogins: 0, lockedUntil: null, createdAt: now, title });
      out[key] = { email, password, role: 'Administrador da plataforma' };
    };
    await admin('admin', 'Administrador', 'admin@recuperafone.com', 'Administrador');
    await admin('suporte', 'Suporte Recuperafone', 'suporte@recuperafone.com', 'Suporte');

    // loja de teste: mesmo caminho de um cliente real (teste grátis, assinatura, IA, filas padrão)
    const ownerPw = strong();
    const s = await registerTenant(d, { storeName: 'Loja Teste Recuperafone', ownerName: 'Dona da Loja Teste', email: 'teste@recuperafone.com', phone: '+5511900000001', password: ownerPw, segment: 'Celulares e acessórios', acceptTerms: true } as any, '127.0.0.1');
    out.loja = { email: 'teste@recuperafone.com', password: ownerPw, role: 'Dona da loja de teste' };
    const owner = d.repos.users.getByEmail('teste@recuperafone.com')!;
    const agentPw = strong();
    d.repos.users.insert({ id: d.ids.next('usr'), tenantId: owner.tenantId, name: 'Atendente Teste', email: 'atendente@recuperafone.com', phone: null, role: 'agent', passwordHash: await d.hasher.hash(agentPw), prefs: { theme: 'escuro', notifications: {} }, failedLogins: 0, lockedUntil: null, createdAt: now, title: 'Atendente' });
    out.atendente = { email: 'atendente@recuperafone.com', password: agentPw, role: 'Atendente da loja de teste' };
    d.repos.sessions.revokeUser(owner.id, now); void s;

    console.log(JSON.stringify({ ok: true, imported, accounts: out }, null, 2));
  } finally { app.worker.stop(); app.db.close(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
