import { randomUUID } from 'node:crypto';
import type { Clock, IdGenerator, EventBus, Logger } from '../../ports';
import type { DomainEvent } from '../../domain/events';

export class SystemClock implements Clock { now() { return Date.now(); } }

/** Relógio fixo para QA/testes: FIXED_NOW congela o "agora" (avança só manualmente). */
export class FixedClock implements Clock {
  private t: number;
  constructor(iso: string | number) { this.t = typeof iso === 'number' ? iso : Date.parse(iso); if (!Number.isFinite(this.t)) throw new Error('FIXED_NOW inválido'); }
  now() { return this.t; }
  advance(ms: number) { this.t += ms; }
  set(ms: number) { this.t = ms; }
}

export class UuidIdGenerator implements IdGenerator { next(prefix: string) { return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 20)}`; } }

/** EventBus em memória (Observer). Erros de assinantes não derrubam o publicador. */
export class InMemoryEventBus implements EventBus {
  private handlers = new Set<(e: DomainEvent) => void>();
  constructor(private readonly logger?: Logger) {}
  publish(e: DomainEvent) {
    for (const h of [...this.handlers]) {
      try { h(e); } catch (err) { this.logger?.error('event handler failed', { type: e.type, err: String(err) }); }
    }
  }
  subscribe(h: (e: DomainEvent) => void) { this.handlers.add(h); return () => { this.handlers.delete(h); }; }
}
