import { randomUUID } from 'node:crypto';
import { MessageChannel, Worker, receiveMessageOnPort } from 'node:worker_threads';

// Keep the existing synchronous service transaction contract while PostgreSQL
// owns persistence. One worker holds the connection and serializes statements.
export class PostgresStore {
  constructor(url) {
    const { port1, port2 } = new MessageChannel();
    this.port = port1;
    this.worker = new Worker(new URL('./postgres-worker.mjs', import.meta.url), { workerData: { url, port: port2 }, transferList: [port2], execArgv: [] });
    this.worker.on('error', () => { this.closed = true; });
    this.depth = 0;
    try { this.query('open'); } catch (error) { this.stop(); throw error; }
  }

  query(op, args = []) {
    if (this.closed) throw new Error('OJT PostgreSQL 연결을 다시 열어 주세요.');
    const flag = new Int32Array(new SharedArrayBuffer(4));
    this.worker.postMessage({ op, args, flag });
    if (Atomics.wait(flag, 0, 0, 12000) === 'timed-out') {
      this.stop();
      throw new Error('OJT PostgreSQL 응답 시간이 초과됐어요.');
    }
    const result = receiveMessageOnPort(this.port)?.message;
    if (!result?.ok) throw new Error(result?.details || 'OJT PostgreSQL 응답을 확인할 수 없어요.');
    return result.rows;
  }

  scope(companyId) {
    if (typeof companyId !== 'string' || !companyId.trim()) throw new Error('회사 범위가 필요합니다.');
  }

  get(collection, id, companyId) {
    this.scope(companyId);
    return this.query('get', [companyId, collection, id])[0]?.body ?? null;
  }

  list(collection, companyId) {
    this.scope(companyId);
    return this.query('list', [companyId, collection]).map(row => row.body);
  }

  put(collection, entity) {
    this.scope(entity?.companyId);
    if (!entity.id || typeof entity.id !== 'string') throw new Error('레코드 ID가 필요합니다.');
    const previous = this.get(collection, entity.id, entity.companyId);
    const now = new Date().toISOString();
    const saved = { ...entity, createdAt: previous?.createdAt || entity.createdAt || now, updatedAt: now };
    this.query('put', [saved.companyId, collection, saved.id, JSON.stringify(saved)]);
    return saved;
  }

  transaction(fn) {
    if (this.depth) return fn();
    this.query('begin');
    this.depth++;
    try {
      const result = fn();
      if (result?.then) throw new Error('DB 트랜잭션 안에서는 비동기 작업을 실행할 수 없습니다.');
      this.query('commit');
      return result;
    } catch (error) {
      if (!this.closed) { try { this.query('rollback'); } catch { this.stop(); } }
      throw error;
    } finally { this.depth--; }
  }

  audit(companyId, action, details = {}) {
    return this.put('audit', { id: randomUUID(), companyId, action, details, at: new Date().toISOString() });
  }

  stop() {
    this.closed = true;
    this.port.close();
    void this.worker.terminate();
  }

  close() {
    try { if (!this.closed) this.query('close'); } finally { this.stop(); }
  }
}
