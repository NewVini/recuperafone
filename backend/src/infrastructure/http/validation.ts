import { DomainError } from '../../domain/errors';

/** Mini validador de schema (sem dependências). parse() lança VALIDATION com o caminho do campo. */
export type Schema<T> = { parse(v: unknown, path: string): T; optional?: boolean };
const fail = (path: string, msg: string): never => { throw new DomainError('VALIDATION', `${path || 'corpo'}: ${msg}`, { field: path }); };

export const s = {
  string(o: { min?: number; max?: number; pattern?: RegExp; trim?: boolean } = {}): Schema<string> {
    return { parse(v, p) {
      if (typeof v !== 'string') return fail(p, 'deve ser texto');
      const x = o.trim === false ? v : v.trim();
      if (o.min != null && x.length < o.min) fail(p, `mínimo de ${o.min} caracteres`);
      if (x.length > (o.max ?? 10_000)) fail(p, `máximo de ${o.max ?? 10_000} caracteres`);
      if (o.pattern && !o.pattern.test(x)) fail(p, 'formato inválido');
      if (x.includes('\u0000')) fail(p, 'caractere inválido');
      return x;
    } };
  },
  email(): Schema<string> { return { parse(v, p) { const x = s.string({ max: 254 }).parse(v, p).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x)) fail(p, 'e-mail inválido'); return x; } }; },
  number(o: { int?: boolean; min?: number; max?: number } = {}): Schema<number> {
    return { parse(v, p) {
      if (typeof v !== 'number' || !Number.isFinite(v)) return fail(p, 'deve ser número');
      if (o.int && !Number.isInteger(v)) fail(p, 'deve ser inteiro');
      if (o.min != null && v < o.min) fail(p, `mínimo ${o.min}`);
      if (o.max != null && v > o.max) fail(p, `máximo ${o.max}`);
      return v;
    } };
  },
  boolean(): Schema<boolean> { return { parse(v, p) { if (typeof v !== 'boolean') fail(p, 'deve ser verdadeiro/falso'); return v as boolean; } }; },
  enum<T extends string>(vals: readonly T[]): Schema<T> { return { parse(v, p) { if (!vals.includes(v as T)) fail(p, `valor inválido (use ${vals.join(', ')})`); return v as T; } }; },
  array<T>(item: Schema<T>, o: { max?: number; min?: number } = {}): Schema<T[]> {
    return { parse(v, p) {
      if (!Array.isArray(v)) return fail(p, 'deve ser lista');
      if (v.length > (o.max ?? 200)) fail(p, `máximo de ${o.max ?? 200} itens`);
      if (o.min != null && v.length < o.min) fail(p, `mínimo de ${o.min} itens`);
      return v.map((x, i) => item.parse(x, `${p}[${i}]`));
    } };
  },
  object<T extends Record<string, Schema<any>>>(shape: T, o: { strict?: boolean } = { strict: true }): Schema<{ [K in keyof T]: ReturnType<T[K]['parse']> }> {
    return { parse(v, p) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(p, 'deve ser objeto');
      const out: any = {};
      for (const k of Object.keys(v as object)) if (k === '__proto__' || k === 'constructor' || k === 'prototype') fail(`${p}${p ? '.' : ''}${k}`, 'campo proibido');
      if (o.strict) for (const k of Object.keys(v as object)) if (!(k in shape)) fail(`${p}${p ? '.' : ''}${k}`, 'campo desconhecido');
      for (const [k, sc] of Object.entries(shape)) {
        const val = (v as any)[k];
        if (val === undefined) { if (!sc.optional) fail(`${p}${p ? '.' : ''}${k}`, 'obrigatório'); continue; }
        out[k] = sc.parse(val, `${p}${p ? '.' : ''}${k}`);
      }
      return out;
    } };
  },
  record<T>(val: Schema<T>, o: { maxKeys?: number } = {}): Schema<Record<string, T>> {
    return { parse(v, p) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return fail(p, 'deve ser objeto');
      const e = Object.entries(v as object);
      if (e.length > (o.maxKeys ?? 50)) fail(p, 'chaves demais');
      return Object.fromEntries(e.map(([k, x]) => { if (k === '__proto__') fail(p, 'campo proibido'); return [k, val.parse(x, `${p}.${k}`)]; }));
    } };
  },
  optional<T>(sc: Schema<T>): Schema<T | undefined> { return { parse: (v, p) => (v === undefined ? undefined : sc.parse(v, p)), optional: true }; },
  nullable<T>(sc: Schema<T>): Schema<T | null> { return { parse: (v, p) => (v === null ? null : sc.parse(v, p)), optional: sc.optional }; },
  any(): Schema<unknown> { return { parse: (v) => v }; },
};

export function parse<T>(schema: Schema<T>, v: unknown): T { return schema.parse(v, ''); }
