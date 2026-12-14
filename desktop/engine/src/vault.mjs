// Cofre do computador da loja: a sessão do WhatsApp fica num banco local em que nomes e valores são cifrados
// (AES-256-GCM; nomes viram HMAC). A chave vem do programa, que a guarda protegida pela conta do Windows (DPAPI).
import { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';

export class VaultLockedError extends Error {
  constructor() { super('cofre ilegível: a chave deste computador mudou'); this.code = 'VAULT_LOCKED'; }
}

export class Vault {
  constructor(file, key) {
    if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error('chave do cofre inválida');
    this.kEnc = Buffer.from(hkdfSync('sha256', key, 'recuperafone', 'cofre/cifra', 32));
    this.kName = Buffer.from(hkdfSync('sha256', key, 'recuperafone', 'cofre/nomes', 32));
    this.db = new DatabaseSync(file);
    this.inTx = false;
    // FULL: as chaves de conversa não podem voltar no tempo se faltar luz
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS kv(id BLOB PRIMARY KEY, ns BLOB NOT NULL, val BLOB NOT NULL) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS kv_ns ON kv(ns);
      CREATE TABLE IF NOT EXISTS sent(id BLOB PRIMARY KEY, at INTEGER NOT NULL, val BLOB NOT NULL) WITHOUT ROWID;`);
    const q = (s) => this.db.prepare(s);
    this.q = {
      get: q('SELECT val FROM kv WHERE id=?'),
      put: q('INSERT INTO kv(id,ns,val) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET val=excluded.val'),
      del: q('DELETE FROM kv WHERE id=?'),
      all: q('SELECT id,val FROM kv WHERE ns=?'),
      clear: q('DELETE FROM kv WHERE ns=?'),
      sGet: q('SELECT val FROM sent WHERE id=?'),
      sPut: q('INSERT OR REPLACE INTO sent(id,at,val) VALUES(?,?,?)'),
      sPrune: q('DELETE FROM sent WHERE at < ?'),
      sClear: q('DELETE FROM sent'),
    };
    try {
      const c = this.get('meta', 'check');
      if (c === undefined) {
        // chave trocada com dados antigos dentro: nada ali pode ser lido
        if (this.db.prepare('SELECT COUNT(*) AS n FROM kv').get().n > 0) throw new VaultLockedError();
        this.set('meta', 'check', 'ok');
      } else if (c !== 'ok') throw new VaultLockedError();
    } catch (e) { this.close(); throw e; }
  }

  id(ns, name) { return createHmac('sha256', this.kName).update(`${ns}\0${name}`).digest(); }
  nsId(ns) { return createHmac('sha256', this.kName).update(`ns\0${ns}`).digest().subarray(0, 16); }
  seal(id, obj) {
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.kEnc, iv).setAAD(id);
    const body = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), body]);
  }
  open(id, blob) {
    const b = Buffer.from(blob);
    try {
      const d = createDecipheriv('aes-256-gcm', this.kEnc, b.subarray(0, 12)).setAAD(Buffer.from(id)).setAuthTag(b.subarray(12, 28));
      return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    } catch { throw new VaultLockedError(); }
  }

  get(ns, name) { const id = this.id(ns, name); const r = this.q.get.get(id); return r ? this.open(id, r.val).v : undefined; }
  set(ns, name, v) { const id = this.id(ns, name); this.q.put.run(id, this.nsId(ns), this.seal(id, { n: name, v })); }
  del(ns, name) { this.q.del.run(this.id(ns, name)); }
  all(ns) { return this.q.all.all(this.nsId(ns)).map((r) => { const o = this.open(r.id, r.val); return [o.n, o.v]; }); }
  clear(ns) { this.q.clear.run(this.nsId(ns)); }
  tx(fn) {
    if (this.inTx) return fn();
    this.db.exec('BEGIN IMMEDIATE'); this.inTx = true;
    try { const r = fn(); this.db.exec('COMMIT'); return r; }
    catch (e) { try { this.db.exec('ROLLBACK'); } catch { /* já desfeito */ } throw e; }
    finally { this.inTx = false; }
  }

  // mensagens que este computador enviou (o aparelho do cliente pode pedir de novo); ficam 7 dias, cifradas
  saveSent(name, v, now = Date.now()) { const id = this.id('sent', name); this.q.sPut.run(id, now, this.seal(id, { v })); this.q.sPrune.run(now - 7 * 86_400_000); }
  getSent(name) { const id = this.id('sent', name); const r = this.q.sGet.get(id); return r ? this.open(id, r.val).v : undefined; }
  clearSent() { this.q.sClear.run(); }

  close() { try { this.db.close(); } catch { /* já fechado */ } }
}
