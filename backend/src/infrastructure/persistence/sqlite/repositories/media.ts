import type * as P from '../../../../ports';
import type * as E from '../../../../domain/entities';
import type { DB } from './util';

const audioRow = (r: any): E.AudioClip => ({ id: r.id, tenantId: r.tenant_id, category: r.category, name: r.name, mime: r.mime, durationMs: Number(r.duration_ms), transcript: r.transcript ?? null, createdAt: Number(r.created_at) });
const tagRow = (r: any): E.Tag => ({ id: r.id, tenantId: r.tenant_id, name: r.name, color: r.color, createdAt: Number(r.created_at) });

export class SqliteMediaRepository implements P.MediaRepository {
  constructor(private db: DB) {}
  setProductImage(tenantId: string, productId: string, img: P.MediaFile | null, at: number) {
    if (!img) { this.db.prepare('DELETE FROM product_images WHERE tenant_id = ? AND product_id = ?').run(tenantId, productId); return; }
    this.db.prepare('INSERT INTO product_images (product_id, tenant_id, mime, data, updated_at) VALUES (?,?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET mime = excluded.mime, data = excluded.data, updated_at = excluded.updated_at').run(productId, tenantId, img.mime, img.data, at);
  }
  getProductImage(tenantId: string, productId: string) {
    const r = this.db.prepare('SELECT mime, data FROM product_images WHERE tenant_id = ? AND product_id = ?').get(tenantId, productId) as any;
    return r ? { mime: String(r.mime), data: new Uint8Array(r.data) } : null;
  }
  productImageVersions(tenantId: string) { return new Map((this.db.prepare('SELECT product_id, updated_at FROM product_images WHERE tenant_id = ?').all(tenantId) as any[]).map((r) => [String(r.product_id), Number(r.updated_at)] as [string, number])); }
  addAudio(a: E.AudioClip & { data: Uint8Array }) {
    this.db.prepare('INSERT INTO audio_clips (id, tenant_id, category, name, mime, data, duration_ms, transcript, created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(a.id, a.tenantId, a.category, a.name, a.mime, a.data, a.durationMs, a.transcript, a.createdAt);
  }
  listAudios(tenantId: string) { return (this.db.prepare('SELECT id, tenant_id, category, name, mime, duration_ms, transcript, created_at FROM audio_clips WHERE tenant_id = ? ORDER BY category, created_at').all(tenantId) as any[]).map(audioRow); }
  getAudio(tenantId: string, id: string) {
    const r = this.db.prepare('SELECT * FROM audio_clips WHERE tenant_id = ? AND id = ?').get(tenantId, id) as any;
    return r ? { ...audioRow(r), data: new Uint8Array(r.data) } : null;
  }
  deleteAudio(tenantId: string, id: string) { this.db.prepare('DELETE FROM audio_clips WHERE tenant_id = ? AND id = ?').run(tenantId, id); }
}

export class SqliteTagRepository implements P.TagRepository {
  constructor(private db: DB) {}
  list(tenantId: string) { return (this.db.prepare('SELECT * FROM tags WHERE tenant_id = ? ORDER BY name COLLATE NOCASE').all(tenantId) as any[]).map(tagRow); }
  get(tenantId: string, id: string) { const r = this.db.prepare('SELECT * FROM tags WHERE tenant_id = ? AND id = ?').get(tenantId, id); return r ? tagRow(r) : null; }
  insert(t: E.Tag) { this.db.prepare('INSERT INTO tags (id, tenant_id, name, color, created_at) VALUES (?,?,?,?,?)').run(t.id, t.tenantId, t.name, t.color, t.createdAt); }
  delete(tenantId: string, id: string) {
    this.db.prepare('DELETE FROM conversation_tags WHERE tenant_id = ? AND tag_id = ?').run(tenantId, id);
    this.db.prepare('DELETE FROM tags WHERE tenant_id = ? AND id = ?').run(tenantId, id);
  }
  forConversations(tenantId: string, ids: string[]) {
    const out = new Map<string, E.Tag[]>();
    if (!ids.length) return out;
    const rows = this.db.prepare(`SELECT ct.conversation_id cid, t.* FROM conversation_tags ct JOIN tags t ON t.id = ct.tag_id WHERE ct.tenant_id = ? AND ct.conversation_id IN (${ids.map(() => '?').join(',')}) ORDER BY t.name COLLATE NOCASE`).all(tenantId, ...ids) as any[];
    for (const r of rows) out.set(r.cid, [...(out.get(r.cid) ?? []), tagRow(r)]);
    return out;
  }
  setForConversation(tenantId: string, conversationId: string, tagIds: string[]) {
    this.db.prepare('DELETE FROM conversation_tags WHERE tenant_id = ? AND conversation_id = ?').run(tenantId, conversationId);
    const ins = this.db.prepare('INSERT OR IGNORE INTO conversation_tags (conversation_id, tag_id, tenant_id) VALUES (?,?,?)');
    for (const id of tagIds) ins.run(conversationId, id, tenantId);
  }
}
