import { createApp, type AppEnv } from './app';
import { seedDatabase } from './infrastructure/persistence/sqlite/seed';
import { FakeEvolutionApiServer } from './infrastructure/whatsapp/FakeEvolutionApiServer';

/**
 * Ponto de entrada. Variáveis principais: NODE_ENV, PORT, DB_PATH, JWT_SECRET, MASTER_KEY, EVOLUTION_URL,
 * EVOLUTION_API_KEY, AI_PROVIDER, GEMINI_API_KEY… (ver README). FAKE_EVOLUTION=1 sobe um FakeEvolutionApiServer
 * local (desenvolvimento/QA sem WhatsApp real). SEED=1 popula o banco com os dados do design.
 */
async function main() {
  const env = { ...process.env } as AppEnv & Record<string, string | undefined>;
  let fake: FakeEvolutionApiServer | null = null;
  if (env.FAKE_EVOLUTION === '1' || (env.NODE_ENV === 'test' && !env.EVOLUTION_URL)) {
    fake = await new FakeEvolutionApiServer(env.EVOLUTION_API_KEY ?? 'evo-global-key').start();
    env.EVOLUTION_URL = fake.url;
  }
  const app = createApp(env);
  if (env.SEED === '1') {
    const has = app.deps.repos.tenants.get('t_aurora');
    if (!has) await seedDatabase(app.deps, { fast: env.NODE_ENV === 'test' });
  }
  if (fake) {
    // instâncias semeadas passam a existir no fake com o mesmo token e URL de webhook
    for (const i of app.deps.repos.instances.listAll()) {
      const t = app.deps.repos.tenants.get(i.tenantId)!;
      const fi = fake.ensure(i.instanceName, `${app.config.publicUrl}/api/v1/webhooks/whatsapp/${t.tenantKey}`);
      if (i.tokenEnc) fi.token = app.deps.cipher.decrypt(i.tokenEnc);
      fi.state = i.status === 'connected' ? 'open' : 'close';
    }
    fake.ensure('recuperafone-plataforma').state = 'open';
    (globalThis as any).__fakeEvolution = fake;
    const f = fake;
    app.deps.qrSimulator = { scan: (name, number) => f.connect(name, number) };
  }
  const port = Number(env.PORT ?? 8080);
  app.server.listen(port, env.HOST ?? '0.0.0.0', () => app.deps.logger.info(`Recuperafone ouvindo em http://localhost:${port}`, { env: app.config.env, fixedNow: env.FIXED_NOW ?? null, fakeEvolution: !!fake }));
  // com relógio congelado (QA), o worker só roda se JOBS=1
  if (!env.FIXED_NOW || env.JOBS === '1') app.worker.start();
  const stop = () => { app.worker.stop(); app.server.close(); void fake?.stop(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}

main().catch((e) => { console.error(e); process.exit(1); });
