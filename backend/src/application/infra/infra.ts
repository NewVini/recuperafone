import { cpus, freemem, hostname, loadavg, platform, release, totalmem, uptime } from 'node:os';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, statfsSync, unlinkSync, createReadStream, createWriteStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { connect } from 'node:tls';
import { createGzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';
import type { Deps, Actor } from '../shared';
import { audit } from '../shared';
import { DomainError } from '../../domain/errors';

/**
 * Painel de infraestrutura: servidor, aplicação, banco, WhatsApp, HTTPS, backups e o estado do sistema operacional.
 * O app roda sem privilégio de root; o firewall, o fail2ban, o SSH, as atualizações e o Docker são lidos de um JSON
 * que um timer do root grava a cada minuto (HOST_STATUS_FILE).
 */
export type HostStatus = {
  at: number; ufw?: { active: boolean; ports?: string; rules?: number }; fail2ban?: { active: boolean; banned?: number; jails?: { name: string; banned: number; total: number }[] };
  ssh?: { passwordAuth: boolean; rootLogin: string }; updates?: { security: number; total: number; rebootRequired: boolean };
  docker?: { name: string; status: string; health?: string }[]; caddy?: { active: boolean }; evolutionBackups?: { file: string; size: number; at: number }[];
};

export function hostStatus(d: Deps): (HostStatus & { stale: boolean }) | null {
  const f = d.config.hostStatusFile;
  if (!f || !existsSync(f)) return null;
  try {
    const j = JSON.parse(readFileSync(f, 'utf8')) as HostStatus;
    const at = Number(j.at) > 1e12 ? Number(j.at) : Number(j.at) * 1000;
    return { ...j, at, stale: Date.now() - at > 5 * 60_000 };
  } catch { return null; }
}

let tlsCache: { at: number; v: { host: string | null; daysLeft: number | null; validTo: string | null; issuer: string | null } } | null = null;
export async function tlsStatus(d: Deps) {
  if (tlsCache && Date.now() - tlsCache.at < 3_600_000) return tlsCache.v;
  let host: string | null = null;
  try { const u = new URL(d.config.publicUrl); if (u.protocol === 'https:') host = u.hostname; } catch { /* sem URL */ }
  if (!host || d.config.env === 'test') return { host, daysLeft: null, validTo: null, issuer: null };
  const v = await new Promise<{ host: string; daysLeft: number | null; validTo: string | null; issuer: string | null }>((resolve) => {
    const s = connect({ host: '127.0.0.1', port: 443, servername: host!, rejectUnauthorized: false, timeout: 4000 }, () => {
      const c = s.getPeerCertificate(); s.end();
      const to = c?.valid_to ? new Date(c.valid_to) : null;
      resolve({ host: host!, validTo: to ? to.toISOString() : null, daysLeft: to ? Math.floor((to.getTime() - Date.now()) / 86_400_000) : null, issuer: (c?.issuer as any)?.O ?? (c?.issuer as any)?.CN ?? null });
    });
    s.on('error', () => resolve({ host: host!, daysLeft: null, validTo: null, issuer: null }));
    s.on('timeout', () => { s.destroy(); resolve({ host: host!, daysLeft: null, validTo: null, issuer: null }); });
  });
  tlsCache = { at: Date.now(), v };
  return v;
}

const backupDir = (d: Deps) => d.config.backupDir ?? (d.config.dbPath && d.config.dbPath !== ':memory:' ? join(dirname(d.config.dbPath), 'backups') : null);
export function backupsList(d: Deps) {
  const dir = backupDir(d);
  if (!dir || !existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^recuperafone-.*\.db\.gz$/.test(f)).map((f) => { const st = statSync(join(dir, f)); return { file: f, size: st.size, at: st.mtimeMs }; }).sort((a, b) => b.at - a.at);
}
let backupRunning = false;
/** Cópia consistente do SQLite (VACUUM INTO) comprimida; guarda as 14 mais recentes. */
export async function runBackup(d: Deps, actor: Actor | null) {
  const dir = backupDir(d);
  if (!dir) throw new DomainError('CONFLICT', 'Banco em memória: não há o que copiar.');
  if (backupRunning) throw new DomainError('CONFLICT', 'Já existe um backup em andamento.');
  backupRunning = true;
  try {
    mkdirSync(dir, { recursive: true });
    const stamp = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 16).replace(/[-:T]/g, '').replace(/^(\d{8})(\d{4})$/, '$1-$2');
    const tmp = join(dir, `.tmp-${stamp}-${process.pid}.db`); const out = join(dir, `recuperafone-${stamp}.db.gz`);
    const t0 = Date.now();
    d.repos.security.vacuumInto(tmp);
    await pipeline(createReadStream(tmp), createGzip({ level: 6 }), createWriteStream(out, { mode: 0o600 }));
    unlinkSync(tmp);
    const list = backupsList(d);
    for (const old of list.slice(14)) { try { unlinkSync(join(dir, old.file)); } catch { /* já removido */ } }
    const size = statSync(out).size;
    if (actor) audit(d, actor, 'infra.backup', null, { file: out.split(/[\\/]/).pop(), size });
    d.logger.info('backup ok', { file: out, size, ms: Date.now() - t0 });
    return { file: out.split(/[\\/]/).pop()!, size, ms: Date.now() - t0 };
  } finally { backupRunning = false; }
}
/** Backup diário: se o último tem mais de 24 h (checado pelo laço de jobs). */
export async function backupIfDue(d: Deps) {
  if (!backupDir(d) || d.config.env === 'test') return;
  const last = backupsList(d)[0]?.at ?? 0;
  if (Date.now() - last > 24 * 3_600_000) { try { await runBackup(d, null); } catch (e) { d.logger.error('backup failed', { err: String(e) }); } }
}

let evoCache: { at: number; v: any } | null = null;
async function evolutionHealth(d: Deps) {
  if (evoCache && Date.now() - evoCache.at < 30_000) return evoCache.v;
  const t0 = Date.now();
  let v: any;
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 3500);
    const r = await fetch(d.config.evolutionUrl.replace(/\/+$/, '') + '/', { signal: ac.signal });
    clearTimeout(t);
    const j: any = await r.json().catch(() => ({}));
    v = { ok: r.ok, ms: Date.now() - t0, version: j?.version ?? null };
  } catch { v = { ok: false, ms: Date.now() - t0, version: null }; }
  evoCache = { at: Date.now(), v };
  return v;
}

let dbCheck: { at: number; v: string } | null = null;
function memInfo() {
  try {
    const m = Object.fromEntries(readFileSync('/proc/meminfo', 'utf8').split('\n').map((l) => { const [k, v] = l.split(':'); return [k, Number.parseInt(v ?? '0', 10) * 1024]; }));
    return { total: m.MemTotal, available: m.MemAvailable, swapTotal: m.SwapTotal, swapFree: m.SwapFree };
  } catch { return { total: totalmem(), available: freemem(), swapTotal: 0, swapFree: 0 }; }
}

export async function infraOverview(d: Deps) {
  const g = d.guard;
  const mem = memInfo();
  let disk: { total: number; free: number } | null = null;
  try { const st = statfsSync(d.config.dbPath && d.config.dbPath !== ':memory:' ? dirname(d.config.dbPath) : '/'); disk = { total: st.blocks * st.bsize, free: st.bavail * st.bsize }; } catch { disk = null; }
  const db = d.repos.security.dbStats();
  let walBytes = 0; try { if (d.config.dbPath && d.config.dbPath !== ':memory:') walBytes = statSync(`${d.config.dbPath}-wal`).size; } catch { walBytes = 0; }
  if (!dbCheck || Date.now() - dbCheck.at > 3_600_000) dbCheck = { at: Date.now(), v: d.repos.security.quickCheck() };
  const insts = d.repos.instances.listAll();
  const host = hostStatus(d);
  const tls = await tlsStatus(d);
  const evo = await evolutionHealth(d);
  const backups = backupsList(d);
  const pm = process.memoryUsage();
  const loop = g?.loop;
  const cpuN = cpus().length;
  return {
    at: Date.now(),
    server: { hostname: hostname(), os: `${platform()} ${release()}`, uptimeSec: Math.round(uptime()), cpus: cpuN, load: loadavg().map((x) => Math.round(x * 100) / 100), loadPct: Math.round((loadavg()[0] / Math.max(1, cpuN)) * 100), memory: mem, disk },
    app: {
      node: process.version, pid: process.pid, uptimeSec: Math.round(process.uptime()), rss: pm.rss, heapUsed: pm.heapUsed, heapTotal: pm.heapTotal,
      loopP99Ms: loop ? Math.round(loop.percentile(99) / 1e6) : null, loopMeanMs: loop ? Math.round((loop.mean / 1e6) * 10) / 10 : null,
      env: d.config.env, sse: g?.sseClients ?? 0, lastJobTickAt: g?.lastTickAt || null, http: g?.metrics.summary() ?? null,
    },
    database: { ...db, walBytes, quickCheck: dbCheck.v, path: d.config.dbPath ?? null },
    whatsapp: { evolution: evo, instances: { total: insts.length, connected: insts.filter((i: any) => i.status === 'connected').length, browser: insts.filter((i: any) => i.mode === 'browser').length } },
    tls,
    backups: { app: backups.slice(0, 14), evolution: host?.evolutionBackups ?? [], dir: backupDir(d) },
    host,
  };
}
