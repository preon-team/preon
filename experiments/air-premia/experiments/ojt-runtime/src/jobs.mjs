import { randomUUID } from 'node:crypto';

export class Jobs {
  constructor({ store, companyId, handlers = {}, intervalMs = 700 }) {
    Object.assign(this, { store, companyId, handlers, intervalMs });
    this.running = false; this.stopped = false;
  }
  enqueue = (type, payload, companyId, dedupeKey = randomUUID(), { availableAt = Date.now() } = {}) => {
    if (companyId !== this.companyId) throw new Error('다른 회사 작업을 실행할 수 없습니다.');
    return this.store.transaction(() => {
      const old = this.store.list('jobs', companyId).find(j => j.type === type && j.dedupeKey === dedupeKey && ['queued', 'running', 'succeeded'].includes(j.status));
      if (old) return old;
      return this.store.put('jobs', { id: randomUUID(), companyId, type, payload, dedupeKey, status: 'queued', attempts: 0, maxAttempts: 3, availableAt });
    });
  };
  start() {
    this.stopped = false;
    // One worker owns this SQLite installation. Interrupted jobs resume after
    // restart; each external side effect must also have its own idempotency key.
    for (const job of this.store.list('jobs', this.companyId).filter(j => j.status === 'running')) {
      this.store.put('jobs', { ...job, status: 'queued', availableAt: Date.now(), recovered: true });
    }
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
    this.timer.unref(); void this.tick();
  }
  async tick() {
    if (this.running || this.stopped) return;
    const job = this.store.list('jobs', this.companyId).find(j => j.status === 'queued' && j.availableAt <= Date.now());
    if (!job) return;
    this.running = true;
    const active = this.store.put('jobs', { ...job, status: 'running', attempts: job.attempts + 1, startedAt: new Date().toISOString() });
    try {
      const handler = this.handlers[job.type];
      if (!handler) throw Object.assign(new Error('등록되지 않은 작업입니다.'), { retryable: false });
      const result = await handler(active.payload, active.companyId);
      this.store.put('jobs', { ...active, status: 'succeeded', result, finishedAt: new Date().toISOString(), error: null });
    } catch (error) {
      const retry = error.retryable !== false && active.attempts < active.maxAttempts;
      this.store.put('jobs', { ...active, status: retry ? 'queued' : 'failed', availableAt: Date.now() + 1500 * 2 ** active.attempts, error: String(error.message || '처리에 실패했습니다.').slice(0, 500) });
      this.store.audit(active.companyId, 'job.failed', { jobId: job.id, type: job.type, retry });
    } finally { this.running = false; }
  }
  retry(id) {
    const job = this.store.get('jobs', id, this.companyId);
    if (!job || job.status !== 'failed') throw new Error('실패한 작업만 다시 시도할 수 있습니다.');
    return this.store.put('jobs', { ...job, status: 'queued', attempts: 0, availableAt: Date.now(), error: null });
  }
  async stop() {
    this.stopped = true; clearInterval(this.timer);
    while (this.running) await new Promise(resolve => setTimeout(resolve, 30));
  }
}
