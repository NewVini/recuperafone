import { DatabaseSync } from 'node:sqlite';
import type { UnitOfWork } from '../../../ports';
import * as m001 from './migrations/001_init';
import * as m002 from './migrations/002_catalog_details';
import * as m003 from './migrations/003_whatsapp_sync';
import * as m004 from './migrations/004_customer_avatars';
import * as m005 from './migrations/005_flows';
import * as m006 from './migrations/006_conversation_intent';
import * as m007 from './migrations/007_media_tags';
import * as m008 from './migrations/008_whatsapp_bridge';
import * as m009 from './migrations/009_billing';
import * as m010 from './migrations/010_security';
import * as m011 from './migrations/011_own_key_lifetime';
import * as m012 from './migrations/012_team_chips_devices';
import * as m013 from './migrations/013_campaigns';
import * as m014 from './migrations/014_message_media';
import * as m015 from './migrations/015_agenda';
import * as m016 from './migrations/016_media_library';
import * as m017 from './migrations/017_agenda_on';
import * as m018 from './migrations/018_campaign_list';
import * as m019 from './migrations/019_chip_owner_and_ai_toggles';
import * as m020 from './migrations/020_message_chip';
import * as m021 from './migrations/021_chip_default_owner';

/** Migrações versionadas: cada arquivo exporta `up`. A tabela schema_migrations guarda as aplicadas. */
const MIGRATIONS: { version: number; name: string; up: string }[] = [
  { version: 1, name: '001_init', up: m001.up },
  { version: 2, name: '002_catalog_details', up: m002.up },
  { version: 3, name: '003_whatsapp_sync', up: m003.up },
  { version: 4, name: '004_customer_avatars', up: m004.up },
  { version: 5, name: '005_flows', up: m005.up },
  { version: 6, name: '006_conversation_intent', up: m006.up },
  { version: 7, name: '007_media_tags', up: m007.up },
  { version: 8, name: '008_whatsapp_bridge', up: m008.up },
  { version: 9, name: '009_billing', up: m009.up },
  { version: 10, name: '010_security', up: m010.up },
  { version: 11, name: '011_own_key_lifetime', up: m011.up },
  { version: 12, name: '012_team_chips_devices', up: m012.up },
  { version: 13, name: '013_campaigns', up: m013.up },
  { version: 14, name: '014_message_media', up: m014.up },
  { version: 15, name: '015_agenda', up: m015.up },
  { version: 16, name: '016_media_library', up: m016.up },
  { version: 17, name: '017_agenda_on', up: m017.up },
  { version: 18, name: '018_campaign_list', up: m018.up },
  { version: 19, name: '019_chip_owner_and_ai_toggles', up: m019.up },
  { version: 20, name: '020_message_chip', up: m020.up },
  { version: 21, name: '021_chip_default_owner', up: m021.up },
];

export type DB = DatabaseSync;

export function openDatabase(path: string): DB {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  migrate(db);
  return db;
}

export function migrate(db: DB): number[] {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)');
  const done = new Set((db.prepare('SELECT version FROM schema_migrations').all() as any[]).map((r) => r.version));
  const applied: number[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.version)) continue;
    db.exec('BEGIN');
    try {
      db.exec(m.up);
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)').run(m.version, m.name, new Date().toISOString());
      db.exec('COMMIT');
      applied.push(m.version);
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  return applied;
}

/** Transações aninhadas via SAVEPOINT. */
export class SqliteUnitOfWork implements UnitOfWork {
  private depth = 0;
  constructor(private readonly db: DB) {}
  transaction<T>(fn: () => T): T {
    const sp = `sp${this.depth}`;
    if (this.depth === 0) this.db.exec('BEGIN IMMEDIATE'); else this.db.exec(`SAVEPOINT ${sp}`);
    this.depth++;
    try {
      const r = fn();
      if (r && typeof (r as any).then === 'function') throw new Error('Transações devem ser síncronas');
      this.depth--;
      if (this.depth === 0) this.db.exec('COMMIT'); else this.db.exec(`RELEASE ${sp}`);
      return r;
    } catch (e) {
      this.depth--;
      if (this.depth === 0) this.db.exec('ROLLBACK'); else { this.db.exec(`ROLLBACK TO ${sp}`); this.db.exec(`RELEASE ${sp}`); }
      throw e;
    }
  }
}
