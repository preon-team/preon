import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// One durable database, with every row constrained to a company. No caller can
// accidentally omit tenant scoping on a read.
export class Store {
  constructor(path = ':memory:') {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS records (
        collection TEXT NOT NULL, id TEXT NOT NULL, company_id TEXT NOT NULL,
        body TEXT NOT NULL CHECK(json_valid(body)),
        PRIMARY KEY(collection,company_id,id));
      CREATE INDEX IF NOT EXISTS records_company ON records(company_id,collection);`);
    this.depth = 0;
  }
  scope(companyId) {
    if (typeof companyId !== 'string' || !companyId.trim()) throw new Error('회사 범위가 필요합니다.');
  }
  get(collection, id, companyId) {
    this.scope(companyId);
    const row = this.db.prepare('SELECT body FROM records WHERE collection=? AND id=? AND company_id=?').get(collection, id, companyId);
    return row ? JSON.parse(row.body) : null;
  }
  list(collection, companyId) {
    this.scope(companyId);
    return this.db.prepare('SELECT body FROM records WHERE collection=? AND company_id=? ORDER BY rowid').all(collection, companyId).map(row => JSON.parse(row.body));
  }
  put(collection, entity) {
    this.scope(entity?.companyId);
    if (!entity.id || typeof entity.id !== 'string') throw new Error('레코드 ID가 필요합니다.');
    const now = new Date().toISOString();
    const existing = this.get(collection, entity.id, entity.companyId);
    const saved = { ...entity, createdAt: existing?.createdAt || entity.createdAt || now, updatedAt: now };
    this.db.prepare(`INSERT INTO records(collection,id,company_id,body) VALUES(?,?,?,?)
      ON CONFLICT(collection,company_id,id) DO UPDATE SET body=excluded.body`).run(collection, saved.id, saved.companyId, JSON.stringify(saved));
    return saved;
  }
  transaction(fn) {
    if (this.depth) return fn();
    this.db.exec('BEGIN IMMEDIATE'); this.depth++;
    try {
      const result = fn();
      if (result?.then) throw new Error('DB 트랜잭션 안에서는 비동기 작업을 실행할 수 없습니다.');
      this.db.exec('COMMIT'); return result;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    finally { this.depth--; }
  }
  audit(companyId, action, details = {}) {
    return this.put('audit', { id: randomUUID(), companyId, action, details, at: new Date().toISOString() });
  }
  close() { this.db.close(); }
}
