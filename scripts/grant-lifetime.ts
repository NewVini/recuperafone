/**
 * Libera acesso vitalício gratuito em lote (mesma ação do admin → Assinaturas → "Liberar acesso vitalício", auditada).
 *
 * Uso (com as variáveis de produção carregadas):
 *   tsx scripts/grant-lifetime.ts --all [--note="Cliente fundador"]      # todas as lojas que existem agora
 *   tsx scripts/grant-lifetime.ts --tenant=t_abc --tenant=t_def          # só estas
 * Lojas que já são vitalícias ficam como estão. Imprime o resultado em JSON.
 */
import { createApp, type AppEnv } from '../backend/src/app';
import { adminSubscriptionAction } from '../backend/src/application/billing/admin';
import { subBillingOf } from '../backend/src/application/billing/config';

const args = process.argv.slice(2);
const val = (k: string) => args.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3));

async function main() {
  const all = args.includes('--all');
  const only = val('tenant');
  if (!all && !only.length) { console.error('Informe --all ou --tenant=<id>'); process.exitCode = 2; return; }
  const note = val('note')[0] ?? 'Cliente fundador';
  const app = createApp(process.env as AppEnv);
  const d = app.deps;
  try {
    const adm = d.repos.security.adminUsers()[0];
    if (!adm) throw new Error('Nenhum administrador da plataforma no banco');
    const actor = { userId: adm.id, tenantId: null, role: adm.role, name: `${adm.name} (script)`, ip: null } as any;
    const ids = all ? d.repos.subscriptions.all().map((s) => s.tenantId) : only;
    const out: { tenantId: string; store: string; result: string; owners: string[] }[] = [];
    for (const id of ids) {
      const t = d.repos.tenants.get(id);
      const owners = d.repos.users.listByTenant(id).map((u) => `${u.email} (${u.role})`);
      if (!t) { out.push({ tenantId: id, store: '—', result: 'loja não encontrada', owners }); continue; }
      if (subBillingOf(d, id).lifetimeAt) { out.push({ tenantId: id, store: t.name, result: 'já era vitalícia', owners }); continue; }
      const r: any = await adminSubscriptionAction(d, actor, id, { action: 'grant_lifetime', note });
      out.push({ tenantId: id, store: t.name, result: `vitalícia (${r.statusLabel ?? r.status}, vence ${r.nextDue})${r.warning ? ` · ${r.warning}` : ''}`, owners });
    }
    console.log(JSON.stringify(out, null, 1));
  } finally { app.worker.stop(); app.db.close(); }
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
