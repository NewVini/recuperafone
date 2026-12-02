import { createApp } from '../../../app';
import { seedDatabase } from './seed';

/** npm run seed — popula DB_PATH (padrão ./data/recuperafone.db) com os dados do design. */
const env = { ...process.env, DB_PATH: process.env.DB_PATH ?? 'data/recuperafone.db', FIXED_NOW: process.env.FIXED_NOW ?? '2026-11-20T14:05:00-03:00', LOG_SILENT: '1' };
import('node:fs').then(async ({ mkdirSync, rmSync, existsSync }) => {
  if (env.DB_PATH !== ':memory:') { mkdirSync(env.DB_PATH.split('/').slice(0, -1).join('/') || '.', { recursive: true }); for (const s of ['', '-wal', '-shm']) if (existsSync(env.DB_PATH + s)) rmSync(env.DB_PATH + s); }
  const app = createApp(env);
  const r = await seedDatabase(app.deps);
  console.log(`Seed concluído em ${env.DB_PATH} (FIXED_NOW=${env.FIXED_NOW}). Dona: ${r.ownerEmail} / Recupera@2026 · Admin: ${r.adminEmail} / Admin@2026`);
  app.db.close();
});
