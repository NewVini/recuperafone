import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { appendFileSync } from 'node:fs';
import type * as P from '../../ports';
import { BAN_WINDOW_MS, DEFAULT_SECURITY, EVENT_SEVERITY, ipInCidr, isPrivateIp, normalizeIp, parseCidr, type SecuritySettings } from '../../domain/security';

/**
 * Guarda de segurança do app (uma instância por processo):
 * - firewall da aplicação: regras de bloquear/permitir IP ou faixa (cache em memória, recarregado ao mudar);
 * - bloqueio automático com escalonamento (reincidente fica mais tempo bloqueado), nunca para IP interno ou confiável;
 * - eventos de segurança gravados no banco (os barulhentos são amostrados para não lotar o log);
 * - CAPTCHA por prova de trabalho (sem terceiros): o navegador acha um número cujo SHA-256 bate com o desafio assinado;
 * - verificação em 2 etapas pendente no login (token curto em memória, com limite de tentativas);
 * - métricas de requisições para o painel de infraestrutura.
 */
type Lite = { repos: P.Repositories; clock: P.Clock; ids: P.IdGenerator; logger: P.Logger; config: { env: string; leadPepper: string; trustedIps?: string[]; banLogFile?: string | null } };
type CachedRule = { rule: P.IpRule; cidr: NonNullable<ReturnType<typeof parseCidr>> };

export class SecurityGuard {
  private rules: CachedRule[] = [];
  private rulesLoaded = false;
  private settingsCache: { at: number; s: SecuritySettings } | null = null;
  private counters = new Map<string, number[]>();
  private lastLogged = new Map<string, number>();
  private pendingHits = new Map<string, number>();
  private mfaPending = new Map<string, { userId: string; exp: number; attempts: number; ip: string | null }>();
  private captchaUsed = new Map<string, number>();
  private readonly trusted: CachedRule['cidr'][];
  readonly metrics = new RequestMetrics();
  readonly loop = monitorEventLoopDelay({ resolution: 20 });
  lastTickAt = 0;
  sseClients = 0;

  constructor(private d: Lite) {
    this.trusted = (d.config.trustedIps ?? []).map((c) => parseCidr(c)).filter(Boolean) as CachedRule['cidr'][];
    this.loop.enable();
  }

  // ---------- ajustes ----------
  settings(): SecuritySettings {
    const now = Date.now();
    if (this.settingsCache && now - this.settingsCache.at < 5000) return this.settingsCache.s;
    const base = { ...DEFAULT_SECURITY, ...(this.d.config.env === 'test' ? { captchaMode: 'off' as const } : {}) };
    const s = { ...base, ...(this.d.repos.billing.setting<Partial<SecuritySettings>>('security') ?? {}) };
    this.settingsCache = { at: now, s };
    return s;
  }
  saveSettings(patch: Partial<SecuritySettings>) {
    const s = { ...this.settings(), ...patch };
    this.d.repos.billing.saveSetting('security', s, this.d.clock.now());
    this.settingsCache = null;
    return s;
  }

  // ---------- firewall ----------
  reload() {
    this.rules = this.d.repos.security.listRules().map((rule) => ({ rule, cidr: parseCidr(rule.cidr)! })).filter((r) => r.cidr);
    this.rulesLoaded = true;
  }
  private active(now: number) { if (!this.rulesLoaded) this.reload(); return this.rules.filter((r) => !r.rule.expiresAt || r.rule.expiresAt > now); }
  isTrusted(ip: string) { return isPrivateIp(ip) || this.trusted.some((c) => ipInCidr(ip, c)); }

  /** Decide se a requisição passa. Regra "permitir" vence bloqueio; painel admin pode exigir IP liberado. */
  check(rawIp: string, opts: { adminApi?: boolean } = {}): { block: boolean; reason?: string } {
    const ip = normalizeIp(rawIp); const now = this.d.clock.now();
    const rules = this.active(now).filter((r) => ipInCidr(ip, r.cidr));
    const allow = rules.find((r) => r.rule.action === 'allow' && r.rule.scope === 'all');
    if (allow) { this.hit(allow.rule.id); return { block: false }; }
    const block = rules.find((r) => r.rule.action === 'block');
    if (block) {
      this.hit(block.rule.id);
      if (this.once(`blk:${ip}`, 10 * 60_000)) this.record('firewall.blocked', { ip, detail: { rule: block.rule.cidr, reason: block.rule.reason } });
      return { block: true, reason: block.rule.reason ?? 'bloqueado' };
    }
    if (opts.adminApi && this.settings().adminIpAllowlist && !this.isTrusted(ip)) {
      const ok = rules.some((r) => r.rule.action === 'allow' && (r.rule.scope === 'admin' || r.rule.scope === 'all'));
      if (!ok) { if (this.once(`adm:${ip}`, 10 * 60_000)) this.record('admin.ip_denied', { ip }); return { block: true, reason: 'IP não liberado para o painel admin' }; }
    }
    return { block: false };
  }
  adminIpAllowed(rawIp: string) {
    const ip = normalizeIp(rawIp);
    return this.isTrusted(ip) || this.active(this.d.clock.now()).some((r) => r.rule.action === 'allow' && ipInCidr(ip, r.cidr));
  }
  private hit(id: string) { this.pendingHits.set(id, (this.pendingHits.get(id) ?? 0) + 1); }
  flushHits() { const at = this.d.clock.now(); for (const [id, n] of this.pendingHits) this.d.repos.security.addRuleHits(id, n, at); this.pendingHits.clear(); }

  addRule(r: Omit<P.IpRule, 'id' | 'createdAt' | 'hits' | 'lastHitAt'>) {
    const rule: P.IpRule = { ...r, id: this.d.ids.next('ipr'), createdAt: this.d.clock.now(), hits: 0, lastHitAt: null };
    this.d.repos.security.addRule(rule); this.reload();
    return rule;
  }
  removeRule(id: string) { this.d.repos.security.deleteRule(id); this.reload(); }

  /** Bloqueio automático: reincidente nos últimos 7 dias fica 4× mais tempo (até 30 dias). */
  ban(rawIp: string, why: string) {
    const ip = normalizeIp(rawIp); const now = this.d.clock.now();
    if (this.isTrusted(ip)) return null;
    if (this.active(now).some((r) => r.rule.action === 'block' && ipInCidr(ip, r.cidr))) return null;
    const prior = this.d.repos.security.listEvents({ type: 'firewall.ban', ip, since: now - 7 * 86_400_000, limit: 10 }).length;
    const minutes = Math.min(30 * 24 * 60, this.settings().banMinutes * 4 ** prior);
    const rule = this.addRule({ cidr: ip, action: 'block', scope: 'all', reason: why, source: 'auto', createdBy: null, expiresAt: now + minutes * 60_000 });
    this.record('firewall.ban', { ip, detail: { reason: why, minutes, repeat: prior } });
    this.d.logger.warn('security.ban', { minutes, reason: why });
    // arquivo próprio (o log geral mascara números): o fail2ban lê e bloqueia o IP também no firewall do sistema
    if (this.d.config.banLogFile) { try { appendFileSync(this.d.config.banLogFile, `${new Date().toISOString()} BAN ${ip} ${minutes}m ${why.replace(/\s+/g, '_')}\n`, { mode: 0o640 }); } catch (err) { this.d.logger.error('ban log failed', { err: String(err) }); } }
    return rule;
  }

  // ---------- eventos + contadores ----------
  record(type: string, e: { ip?: string | null; userId?: string | null; email?: string | null; path?: string | null; detail?: Record<string, unknown> } = {}) {
    const ip = e.ip ? normalizeIp(e.ip) : null; const now = this.d.clock.now();
    try {
      this.d.repos.security.addEvent({ id: this.d.ids.next('sev'), at: now, type, severity: EVENT_SEVERITY[type] ?? 'info', ip, userId: e.userId ?? null, email: e.email ?? null, path: e.path ? e.path.slice(0, 200) : null, detail: e.detail ?? {} });
    } catch (err) { this.d.logger.error('security event failed', { err: String(err) }); }
    if (!ip) return;
    const s = this.settings();
    const kind = type === 'auth.failed' || type === 'auth.mfa_failed' ? 'login' : type === 'scanner.probe' ? 'scan' : type === 'captcha.failed' ? 'captcha' : null;
    if (!kind) return;
    const n = this.count(`${kind}:${ip}`, now);
    if (!s.autoBan) return;
    const limit = (kind === 'login' ? s.banFailedLogins : kind === 'scan' ? s.banScannerHits : s.banCaptchaFailures) * (s.lockdown ? 0.5 : 1);
    if (n >= Math.max(2, Math.floor(limit))) this.ban(ip, kind === 'login' ? 'Muitas senhas erradas' : kind === 'scan' ? 'Varredura de vulnerabilidades' : 'Falhas de CAPTCHA');
  }
  /** excesso de requisições: conta tudo, mas grava no máximo 1 evento por minuto por IP */
  rateLimited(rawIp: string, path: string) {
    const ip = normalizeIp(rawIp); const now = this.d.clock.now();
    const n = this.count(`rl:${ip}`, now);
    if (this.once(`rl:${ip}`, 60_000)) this.record('ratelimit.hit', { ip, path, detail: { recentes: n } });
    const s = this.settings();
    if (s.autoBan && n >= Math.max(5, Math.floor(s.banRateLimitHits * (s.lockdown ? 0.5 : 1)))) this.ban(ip, 'Excesso de requisições');
  }
  recentFailures(rawIp: string) { return this.count(`login:${normalizeIp(rawIp)}`, this.d.clock.now(), false); }
  private count(key: string, now: number, add = true) {
    const arr = (this.counters.get(key) ?? []).filter((t) => now - t < BAN_WINDOW_MS);
    if (add) arr.push(now);
    if (arr.length) this.counters.set(key, arr); else this.counters.delete(key);
    if (this.counters.size > 50_000) for (const [k, v] of this.counters) if (!v.some((t) => now - t < BAN_WINDOW_MS)) this.counters.delete(k);
    return arr.length;
  }
  private once(key: string, ms: number) {
    const now = Date.now(); const last = this.lastLogged.get(key) ?? 0;
    if (now - last < ms) return false;
    this.lastLogged.set(key, now);
    if (this.lastLogged.size > 20_000) this.lastLogged.clear();
    return true;
  }

  // ---------- CAPTCHA (prova de trabalho) ----------
  private captchaKey() { return createHash('sha256').update(`captcha:${this.d.config.leadPepper}`).digest(); }
  captchaChallenge(hard: boolean) {
    const maxnumber = hard ? 300_000 : 60_000;
    const salt = `${randomBytes(12).toString('hex')}?e=${Math.floor(Date.now() / 1000) + 300}`;
    const number = randomInt(0, maxnumber);
    const challenge = createHash('sha256').update(salt + number).digest('hex');
    const signature = createHmac('sha256', this.captchaKey()).update(challenge).digest('hex');
    return { algorithm: 'SHA-256', challenge, salt, maxnumber, signature };
  }
  captchaVerify(payload: unknown): boolean {
    try {
      const p = typeof payload === 'string' ? JSON.parse(Buffer.from(payload, 'base64').toString('utf8')) : payload as any;
      if (!p || p.algorithm !== 'SHA-256' || typeof p.challenge !== 'string' || typeof p.salt !== 'string' || !Number.isInteger(p.number)) return false;
      const exp = Number(/[?&]e=(\d+)/.exec(p.salt)?.[1]);
      if (!exp || exp * 1000 < Date.now()) return false;
      const sig = createHmac('sha256', this.captchaKey()).update(p.challenge).digest();
      const got = Buffer.from(String(p.signature ?? ''), 'hex');
      if (got.length !== sig.length || !timingSafeEqual(got, sig)) return false;
      if (createHash('sha256').update(p.salt + p.number).digest('hex') !== p.challenge) return false;
      const now = Date.now();
      for (const [k, t] of this.captchaUsed) if (t < now) this.captchaUsed.delete(k);
      if (this.captchaUsed.has(p.challenge)) return false;
      this.captchaUsed.set(p.challenge, exp * 1000);
      return true;
    } catch { return false; }
  }

  // ---------- 2FA pendente no login ----------
  startMfa(userId: string, ip: string | null) {
    const token = randomBytes(24).toString('base64url'); const now = Date.now();
    for (const [k, v] of this.mfaPending) if (v.exp < now) this.mfaPending.delete(k);
    this.mfaPending.set(token, { userId, exp: now + 5 * 60_000, attempts: 0, ip });
    return token;
  }
  takeMfa(token: string) {
    const p = this.mfaPending.get(String(token ?? ''));
    if (!p || p.exp < Date.now()) { this.mfaPending.delete(String(token ?? '')); return null; }
    return p;
  }
  failMfa(token: string) { const p = this.mfaPending.get(token); if (p && ++p.attempts >= 5) this.mfaPending.delete(token); }
  doneMfa(token: string) { this.mfaPending.delete(token); }

  /** manutenção periódica: regras vencidas, contadores e retenção dos eventos */
  maintain() {
    const now = this.d.clock.now();
    this.flushHits();
    if (this.d.repos.security.deleteExpiredRules(now)) this.reload();
    this.d.repos.security.pruneEvents(now - this.settings().eventRetentionDays * 86_400_000);
  }
}

/** Requisições por minuto (última hora): volume, erros e latência (p50/p95). */
export class RequestMetrics {
  private buckets = new Map<number, { n: number; e4: number; e5: number; ms: number; samples: number[] }>();
  record(status: number, ms: number) {
    const minute = Math.floor(Date.now() / 60_000);
    let b = this.buckets.get(minute);
    if (!b) { b = { n: 0, e4: 0, e5: 0, ms: 0, samples: [] }; this.buckets.set(minute, b); for (const k of this.buckets.keys()) if (k < minute - 60) this.buckets.delete(k); }
    b.n++; b.ms += ms; if (status >= 500) b.e5++; else if (status >= 400) b.e4++;
    if (b.samples.length < 400) b.samples.push(ms); else b.samples[Math.floor(Math.random() * 400)] = ms;
  }
  summary() {
    const now = Math.floor(Date.now() / 60_000);
    const series = Array.from({ length: 60 }, (_, i) => { const b = this.buckets.get(now - 59 + i); return { minute: (now - 59 + i) * 60_000, n: b?.n ?? 0, errors: b?.e5 ?? 0 }; });
    const last = (k: number) => Array.from({ length: k }, (_, i) => this.buckets.get(now - i)).filter(Boolean) as { n: number; e4: number; e5: number; ms: number; samples: number[] }[];
    const l5 = last(5); const l15 = last(15);
    const n5 = l5.reduce((a, b) => a + b.n, 0);
    const samples = l15.flatMap((b) => b.samples).sort((a, b) => a - b);
    const q = (p: number) => (samples.length ? samples[Math.min(samples.length - 1, Math.floor(p * samples.length))] : 0);
    const n15 = l15.reduce((a, b) => a + b.n, 0);
    return {
      perMinute: Math.round((n5 / 5) * 10) / 10, requests15m: n15,
      errors5xx15m: l15.reduce((a, b) => a + b.e5, 0), errors4xx15m: l15.reduce((a, b) => a + b.e4, 0),
      errorRate: n15 ? Math.round((l15.reduce((a, b) => a + b.e5, 0) / n15) * 1000) / 10 : 0,
      p50: Math.round(q(0.5)), p95: Math.round(q(0.95)), series,
    };
  }
}
