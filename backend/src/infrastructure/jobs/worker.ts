import type { Deps } from '../../application/shared';
import { tick } from '../../application/jobs/runDueJobs';

/** Worker de jobs persistidos: a cada intervalo varre filas e executa follow-ups vencidos. Um tick por vez. */
export class JobWorker {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  constructor(private readonly d: Deps, private readonly intervalMs = 30_000) {}
  start() { if (!this.timer) this.timer = setInterval(() => void this.runOnce(), this.intervalMs); return this; }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
  async runOnce() {
    if (this.running) return null;
    this.running = true;
    try { return await tick(this.d); } catch (e) { this.d.logger.error('worker tick failed', { err: String(e) }); return null; } finally { this.running = false; }
  }
}
