import type { Logger } from '../../ports';

/** Logger JSON que mascara telefone, e-mail e chaves/segredos em qualquer campo. */
const EMAIL = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const PHONE = /\+?\d[\d\s().-]{8,}\d/g;
const KEYS = /\b(AIza[0-9A-Za-z_-]{10,}|sk-[A-Za-z0-9_-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g;
const SECRET_FIELDS = /(pass(word)?|secret|token|api[_-]?key|authorization|cookie|code)/i;

export function maskString(s: string): string {
  return s
    .replace(KEYS, (m) => m.slice(0, 4) + '****')
    .replace(EMAIL, (_m, a, dom) => `${a}***@${dom}`)
    .replace(PHONE, (m) => { const d = m.replace(/\D/g, ''); return d.length >= 10 ? `+${d.slice(0, 4)}****${d.slice(-2)}` : m; });
}

export function maskValue(v: unknown, key = ''): unknown {
  if (v == null) return v;
  if (SECRET_FIELDS.test(key)) return '[REDACTED]';
  if (typeof v === 'string') return maskString(v);
  if (Array.isArray(v)) return v.map((x) => maskValue(x));
  if (typeof v === 'object') return Object.fromEntries(Object.entries(v as any).map(([k, x]) => [k, maskValue(x, k)]));
  return v;
}

export class JsonLogger implements Logger {
  constructor(private readonly sink: (line: string) => void = (l) => process.stdout.write(l + '\n'), private readonly silent = false) {}
  private log(level: string, msg: string, meta?: Record<string, unknown>) {
    if (this.silent) return;
    this.sink(JSON.stringify({ level, time: new Date().toISOString(), msg: maskString(msg), ...(meta ? (maskValue(meta) as object) : {}) }));
  }
  info(m: string, meta?: Record<string, unknown>) { this.log('info', m, meta); }
  warn(m: string, meta?: Record<string, unknown>) { this.log('warn', m, meta); }
  error(m: string, meta?: Record<string, unknown>) { this.log('error', m, meta); }
}
