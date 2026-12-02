import type { DB } from '../db';
export const j = (s: string | null | undefined, d: any = null) => (s == null ? d : JSON.parse(s));
export const b = (v: number | null | undefined) => !!v;
export function encodeCursor(v: (string | number)[]): string { return Buffer.from(JSON.stringify(v)).toString('base64url'); }
export function decodeCursor(c: string | null | undefined): any[] | null {
  if (!c) return null;
  try { const v = JSON.parse(Buffer.from(c, 'base64url').toString()); return Array.isArray(v) ? v : null; } catch { return null; }
}
/** Escapa curingas do LIKE (o valor em si vai sempre parametrizado). */
export function likeParam(q: string): string { return '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%'; }
export type { DB };
