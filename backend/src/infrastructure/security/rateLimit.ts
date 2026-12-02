/** Rate limit por janela deslizante (log de timestamps) + bloqueio após N falhas. Em memória por processo. */
export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly limit: number, private readonly windowMs: number, private readonly now: () => number) {}
  /** Registra uma tentativa; devolve se está permitida e em quanto tempo libera. */
  hit(key: string): { allowed: boolean; remaining: number; retryAfterMs: number } {
    const t = this.now();
    const arr = (this.hits.get(key) ?? []).filter((x) => x > t - this.windowMs);
    if (arr.length >= this.limit) {
      this.hits.set(key, arr);
      return { allowed: false, remaining: 0, retryAfterMs: arr[0] + this.windowMs - t };
    }
    arr.push(t); this.hits.set(key, arr);
    if (this.hits.size > 50_000) this.gc();
    return { allowed: true, remaining: this.limit - arr.length, retryAfterMs: 0 };
  }
  reset(key: string) { this.hits.delete(key); }
  private gc() { const t = this.now(); for (const [k, v] of this.hits) if (!v.some((x) => x > t - this.windowMs)) this.hits.delete(k); }
}

/** Bloqueio após `maxFailures` falhas dentro da janela; desbloqueia após `lockMs`. */
export class FailureLockout {
  private fails = new Map<string, { times: number[]; lockedUntil: number }>();
  constructor(private readonly maxFailures: number, private readonly windowMs: number, private readonly lockMs: number, private readonly now: () => number) {}
  isLocked(key: string): number { const e = this.fails.get(key); const t = this.now(); return e && e.lockedUntil > t ? e.lockedUntil - t : 0; }
  fail(key: string): { locked: boolean; failures: number } {
    const t = this.now();
    const e = this.fails.get(key) ?? { times: [], lockedUntil: 0 };
    e.times = e.times.filter((x) => x > t - this.windowMs); e.times.push(t);
    if (e.times.length >= this.maxFailures) { e.lockedUntil = t + this.lockMs; e.times = []; }
    this.fails.set(key, e);
    return { locked: e.lockedUntil > t, failures: e.times.length };
  }
  succeed(key: string) { this.fails.delete(key); }
}
