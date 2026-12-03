import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PostgresStore } from '../src/postgres-store.mjs';

const url = process.env.OJT_TEST_DATABASE_URL;
test('PostgreSQL persists scoped OJT data across restart and rolls back atomic changes', { skip: !url }, () => {
  const tenant = randomUUID();
  let store = new PostgresStore(url);
  try {
    assert.throws(() => new PostgresStore(url), /이미 실행 중/);
    store.put('assignments', { id: 'a', companyId: tenant, status: 'assigned' });
    assert.equal(store.get('assignments', 'a', 'different-company'), null);
    assert.throws(() => store.transaction(() => {
      store.put('assignments', { id: 'a', companyId: tenant, status: 'complete' });
      store.audit(tenant, 'test');
      throw new Error('abort test');
    }), /abort test/);
    store.close();
    store = new PostgresStore(url);
    assert.deepEqual(store.list('audit', tenant), []);
    assert.equal(store.get('assignments', 'a', tenant).status, 'assigned');
  } finally { store.close(); }
});
