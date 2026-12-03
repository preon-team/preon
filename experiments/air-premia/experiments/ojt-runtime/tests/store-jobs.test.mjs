import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store.mjs';
import { Jobs } from '../src/jobs.mjs';

test('SQLite persists company isolation and atomic rollback across process restarts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gcs9-store-')); const path = join(dir, 'state.sqlite');
  try {
    let store = new Store(path);
    store.put('tasks', { id: 'same', companyId: 'A', value: 'A-only' }); store.put('tasks', { id: 'same', companyId: 'B', value: 'B-only' });
    assert.throws(() => store.list('tasks')); assert.throws(() => store.transaction(() => { store.put('tasks', { id: 'rolled', companyId: 'A' }); throw new Error('rollback'); }));
    store.close(); store = new Store(path);
    assert.equal(store.get('tasks', 'same', 'A').value, 'A-only'); assert.equal(store.get('tasks', 'same', 'B').value, 'B-only'); assert.equal(store.get('tasks', 'rolled', 'A'), null);
    store.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('durable worker recovers interrupted job and deduplicates completed requests', async () => {
  const store = new Store(); const calls = [];
  const worker = new Jobs({ store, companyId: 'A', handlers: { collect: async p => { calls.push(p.id); return { done: true }; } }, intervalMs: 10000 });
  const job = worker.enqueue('collect', { id: 'P1' }, 'A', 'stable');
  assert.equal(worker.enqueue('collect', { id: 'P1' }, 'A', 'stable').id, job.id);
  store.put('jobs', { ...job, status: 'running' }); worker.start();
  while (worker.running) await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(calls, ['P1']); assert.equal(store.get('jobs', job.id, 'A').status, 'succeeded'); assert.equal(worker.enqueue('collect', {}, 'A', 'stable').id, job.id);
  assert.throws(() => worker.enqueue('collect', {}, 'B', 'stable'));
  await worker.stop(); store.close();
});
