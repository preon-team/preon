import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { buildApp } from './api.mjs';
import { bootDatabase, one, transaction } from './database.mjs';
import { seed } from './fixtures.mjs';
import { trackPoolShutdown } from './pool-lifecycle.mjs';
import { processJob } from './worker.mjs';

let lab;
let data;
let app;
let beforeCommit;
let integrated;
let providerRequired;

before(async () => {
  if (process.env.PREON_SUPABASE_INTEGRATION === '1') {
    const { startIntegration } = await import('./supabase-local.mjs');
    integrated = await startIntegration();
  }
  lab = integrated?.lab ?? await bootDatabase();
  console.log((integrated ? 'Supabase CLI' : 'Embedded') + ' PostgreSQL ' + lab.version + ' / Node ' + process.version);
  assert.match(lab.version, integrated ? /^17\./ : /^17\.12\b/);
}, { timeout: 90_000 });
after(async () => { if (lab) await lab.close(); }, { timeout: 15_000 });
beforeEach(async () => {
  data = await seed(lab.admin, integrated);
  beforeCommit = async () => {};
  providerRequired = false;
  app = buildApp(lab.api, {
    store: data.store, beforeCommit: (...args) => beforeCommit(...args),
    verifyProvider: integrated?.verifyProvider, requiresProvider: () => providerRequired,
  });
});
afterEach(async () => { if (app) await app.close(); });

function request(method, path, user, payload, headers = {}) {
  const token = data.tokens[user] ?? user;
  if (token) headers = { ...headers, authorization: 'Bearer ' + token };
  return app.inject({ method, url: path, headers, payload });
}

async function expect(response, status) {
  const actual = await response;
  assert.equal(actual.statusCode, status);
  return actual;
}

async function invite(id = 100, tenant = 'a') {
  const response = await expect(request('POST', `/t/${tenant}/invites/${id}/exchange`, null,
    { proof: data.proofs[id] }), 201);
  return response.json().token;
}

async function untilWaiting() {
  for (let attempt = 0; attempt < 120; attempt++) {
    const waiting = await one(lab.admin, `SELECT pid FROM pg_stat_activity
      WHERE application_name='preon-api' AND wait_event_type='Lock' AND array_length(pg_blocking_pids(pid),1)>0`);
    if (waiting) return;
    await delay(25);
  }
  assert.fail('No observable PostgreSQL lock wait');
}

async function race(firstAction, first, second) {
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  beforeCommit = async (action, outcome) => {
    if (action === firstAction && outcome.code < 300) {
      started.resolve();
      await release.promise;
    }
  };
  const pending = [first()];
  let timer;
  try {
    await Promise.race([
      started.promise,
      pending[0].then(response => assert.fail('First request finished with ' + response.statusCode)),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('First request did not reach commit')), 4_000); }),
    ]);
    pending.push(second());
    await untilWaiting();
  } finally {
    clearTimeout(timer);
    release.resolve();
    beforeCommit = async () => {};
    await Promise.allSettled(pending);
  }
  return Promise.all(pending);
}

const ownFile = '/t/a/documents/1/v/1/file';

test('01 tenant RLS, pooled context reset, object owner and named reviewer', async () => {
  const client = await lab.api.connect();
  try {
    const scopes = () => client.query('SELECT tenant,id FROM documents ORDER BY tenant,id');
    await client.query('BEGIN');
    await client.query("SELECT set_config('preon.tenant','a',true)");
    assert.deepEqual((await scopes()).rows, [{ tenant: 'a', id: 1 }, { tenant: 'a', id: 2 }]);
    await client.query('COMMIT');
    assert.equal((await scopes()).rowCount, 0, 'same connection cannot retain the previous tenant scope');
    await client.query('BEGIN');
    await client.query("SELECT set_config('preon.tenant','a',true)");
    assert.equal((await client.query("UPDATE documents SET latest=1 WHERE tenant='b'")).rowCount, 0);
    await client.query('COMMIT');
    const role = await one(client, `SELECT r.rolsuper,r.rolbypassrls,t.tableowner
      FROM pg_roles r, pg_tables t WHERE r.rolname=current_user AND t.schemaname='lab' AND t.tablename='documents'`);
    assert.deepEqual(role, { rolsuper: false, rolbypassrls: false, tableowner: 'postgres' });
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
  await assert.rejects(transaction(lab.api, 'a', db =>
    db.query("UPDATE documents SET tenant='b' WHERE id=2")), { code: '42501' });
  const a = await expect(request('GET', ownFile, 'employee'), 200);
  const b = await expect(request('GET', '/t/b/documents/1/v/1/file', 'tenantB'), 200);
  assert.equal(a.body, 'SYNTHETIC-HR-A1-V1');
  assert.equal(b.body, 'SYNTHETIC-HR-B1-V1');
  await expect(request('GET', ownFile, 'reviewer'), 200);
  for (const user of [undefined, 'colleague', 'otherReviewer', 'platform', 'tenantB']) {
    await expect(request('GET', ownFile, user), 403);
  }
  await expect(request('GET', '/t/a/documents/3/v/1/file', 'reviewer'), 403);
  await expect(request('POST', '/t/a/documents/1/approve', 'tenantB', { version: 1 }), 403);
  assert.equal((await one(lab.admin, "SELECT state FROM submissions WHERE tenant='a' AND document=1")).state, 'pending');
});

test('02 invitation replay, independent expirations and offer-scope activation', async () => {
  for (const id of [101, 102, 103, 104, 999]) {
    const proof = data.proofs[id] ?? randomBytes(32).toString('hex');
    await expect(request('POST', `/t/a/invites/${id}/exchange`, null, { proof }), 403);
  }
  await expect(request('POST', '/t/b/invites/100/exchange', null, { proof: data.proofs[100] }), 403);
  const requests = await Promise.all(Array.from({ length: 2 }, () =>
    request('POST', '/t/a/invites/100/exchange', null, { proof: data.proofs[100] })));
  assert.deepEqual(requests.map(r => r.statusCode).sort(), [201, 403]);
  const token = requests.find(r => r.statusCode === 201).json().token;
  await expect(request('GET', '/t/a/offers/1/v/1', token), 200);
  await expect(request('GET', '/t/a/offers/3/v/2', token), 403);
  await expect(request('GET', '/t/b/offers/1/v/1', token), 403);
  await expect(request('GET', '/t/a/progress', token), 403);
  await expect(request('GET', ownFile, token), 403);
  await expect(request('POST', '/t/a/offers/1/activate', token), 403);
  const revised = await invite(105);
  await expect(request('GET', '/t/a/offers/3/v/1', revised), 403);
  await expect(request('GET', '/t/a/offers/3/v/2', revised), 200);
  await expect(request('POST', '/t/a/offers/1/accept', token, { version: 1, revision: 1 }), 200);
  const activations = await Promise.all(Array.from({ length: 2 }, () =>
    request('POST', '/t/a/offers/1/activate', token)));
  for (const response of activations) {
    assert.equal(response.statusCode, 201);
    await expect(request('GET', '/t/a/progress', response.json().token), 200);
  }
  const member = await one(lab.admin, "SELECT count(*)::int AS count FROM members WHERE tenant='a' AND id=4 AND active");
  assert.equal(member.count, 1);
  await expect(request('GET', '/t/a/progress', token), 403, 'restricted credential remains restricted');
  await expect(request('POST', '/t/a/members/4/revoke', 'reviewer'), 200);
  await expect(request('GET', '/t/a/progress', activations[0].json().token), 403);
  await expect(request('GET', '/t/a/offers/1/v/1', token), 403);
  await expect(request('POST', '/t/a/offers/1/activate', token), 403);
});

test('03 revocation blocks existing session and file bytes on real loopback HTTP', async () => {
  const listener = await app.listen({ host: '127.0.0.1', port: 0 });
  const headers = { authorization: 'Bearer ' + data.tokens.employee };
  const first = await fetch(listener + ownFile, { headers });
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('cache-control'), 'private, no-store');
  assert.equal(await first.text(), 'SYNTHETIC-HR-A1-V1');
  await expect(request('POST', '/t/a/members/1/revoke', 'reviewer'), 200);
  for (const requestHeaders of [headers, { ...headers, range: 'bytes=0-7' }]) {
    const denied = await fetch(listener + ownFile, { headers: requestHeaders });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('cache-control'), 'private, no-store');
    assert.deepEqual(await denied.json(), { error: 'forbidden' });
  }
  await expect(request('GET', '/t/a/progress', 'employee'), 403);
  await expect(request('GET', ownFile, 'reviewer'), 200);
});

for (const [winner, loser] of [['accept', 'withdraw'], ['withdraw', 'accept'], ['extend', 'accept'], ['accept', 'extend'], ['extend', 'withdraw'], ['withdraw', 'extend']]) {
  test(`04 offer lock order ${winner} before ${loser}`, async () => {
    const token = await invite();
    const deadline = new Date(Date.now() + 7_200_000).toISOString();
    const change = (verb, revision = 1) => request('POST', `/t/a/offers/1/${verb}`,
      verb === 'accept' ? token : 'reviewer', { version: 1, revision, deadline });
    const [first, second] = await race('offer_' + winner, () => change(winner), () => change(loser));
    assert.deepEqual([first.statusCode, second.statusCode], [200, 409]);
    const saved = await one(lab.admin, "SELECT state,revision,accepted_at,deadline FROM offers WHERE tenant='a' AND id=1");
    assert.equal(saved.revision, 2);
    assert.equal(saved.state, { accept: 'accepted', extend: 'pending', withdraw: 'withdrawn' }[winner]);
    if (winner === 'accept') {
      await lab.admin.query("UPDATE offers SET deadline=now()-interval '1 minute' WHERE tenant='a' AND id=1");
      const repeat = await expect(change('accept'), 200);
      assert.equal(repeat.json().acceptedAt, saved.accepted_at.toISOString());
    } else if (winner === 'extend') {
      assert.equal(saved.deadline.toISOString(), deadline);
      await expect(change('accept', 2), 200);
    }
    const review = await one(lab.admin, 'SELECT count(*)::int AS count FROM audit WHERE action=$1 AND outcome=$2',
      ['offer_' + loser, 'conflict']);
    assert.equal(review.count, 1);
  });
}

for (const order of ['submit', 'approve']) {
  test(`05 latest submission lock order ${order} first`, async () => {
    const submit = () => request('POST', '/t/a/documents/1/submit', 'employee');
    const approve = () => request('POST', '/t/a/documents/1/approve', 'reviewer', { version: 1 });
    const args = order === 'submit' ? [submit, approve] : [approve, submit];
    const result = await race('file_' + order, ...args);
    assert.deepEqual(result.map(r => r.statusCode), order === 'submit' ? [201, 409] : [200, 201]);
    const latest = await one(lab.admin, "SELECT latest FROM documents WHERE tenant='a' AND id=1");
    assert.equal(latest.latest, 2);
    const { rows } = await lab.admin.query(`SELECT version,state FROM submissions
      WHERE tenant='a' AND document=1 ORDER BY version`);
    assert.deepEqual(rows, [{ version: 1, state: order === 'submit' ? 'pending' : 'approved' },
      { version: 2, state: 'pending' }]);
    await expect(approve(), 409);
    assert.equal((await expect(request('GET', '/t/a/documents/1/v/2/file', 'reviewer'), 200)).body,
      'SYNTHETIC-HR-A1-V2');
  });
}

const assignment = (activity, payload) => request('POST', `/t/a/activities/${activity}/assign`, 'reviewer', payload);
const completion = (via, answer = 'approved-v1', user = 'employee', run = 0) =>
  request('POST', '/t/a/activities/1/complete', user, { via, answer, run });

test('06 publishing v2 preserves v1 assignment, progress, and separate retraining', async () => {
  await expect(assignment(1, { member: 1, version: 1 }), 201);
  await expect(completion('general'), 201);
  const before = (await expect(request('GET', '/t/a/progress', 'employee'), 200)).json();
  await expect(request('POST', '/t/a/activities/1/publish', 'reviewer', { version: 2 }), 200);
  await expect(assignment(1, { member: 1, version: 2 }), 409);
  await expect(assignment(1, { member: 2, version: 2 }), 201);
  const dueAt = new Date(Date.now() + 86_400_000).toISOString();
  await expect(assignment(1, { member: 1, version: 2, run: 1, dueAt }), 201);
  await expect(completion('space', 'approved-v2', 'employee', 1), 201);
  const after = (await expect(request('GET', '/t/a/progress', 'employee'), 200)).json();
  assert.deepEqual(after.rows[0], before.rows[0]);
  assert.equal(after.rows[1].version, 2);
  assert.equal(after.rows[1].due_at, dueAt);
  assert.ok(after.rows[1].completed_at);
  assert.deepEqual([after.completed, after.required], [1, 1]);
  await lab.admin.query("UPDATE content SET state='revoked' WHERE tenant='a' AND activity=1 AND version=1");
  await expect(completion('general'), 403);
  const history = (await expect(request('GET', '/t/a/progress', 'employee'), 200)).json();
  assert.deepEqual(history, after);
});

test('07 simultaneous space and general credit once, including a rolled-back write', async () => {
  await expect(assignment(1, { member: 1, version: 1 }), 201);
  await expect(completion('general', 'wrong'), 403);
  await expect(completion('preview', 'approved-v1', 'reviewer'), 403);
  beforeCommit = async (action, outcome) => {
    if (action === 'activity_complete' && outcome.code === 201) throw new Error('synthetic storage failure');
  };
  const failure = await expect(completion('general'), 500);
  assert.deepEqual(failure.json(), { error: 'operation_failed' });
  assert.equal((await one(lab.admin, 'SELECT count(*)::int AS count FROM completions')).count, 0);
  const results = await race('activity_complete', () => completion('space'), () => completion('general'));
  assert.deepEqual(results.map(x => x.statusCode), [201, 200]);
  await expect(completion('general'), 200);
  const progress = (await expect(request('GET', '/t/a/progress', 'employee'), 200)).json();
  assert.deepEqual([progress.required, progress.completed], [1, 1]);
  assert.equal((await one(lab.admin, 'SELECT count(*)::int AS count FROM completions')).count, 1);
});

test('08 28-item OJT catalog, readiness and forbidden assignments affect no denominator', async () => {
  const catalog = (await expect(request('GET', '/t/a/catalog', 'reviewer'), 200)).json();
  assert.deepEqual(catalog.map(row => row.activity), Array.from({ length: 28 }, (_, i) => i + 1));
  assert.deepEqual(catalog.filter(row => row.in_phase_one).map(row => row.activity), [1, 16, 27]);
  for (const { activity } of catalog) {
    if (activity !== 1) await expect(assignment(activity, { member: 1, version: 1 }), 403);
  }
  await expect(assignment(1, { member: 1, version: 2 }), 403);
  await expect(assignment(1, { member: 1, version: 1 }), 201);
  const progress = (await expect(request('GET', '/t/a/progress', 'employee'), 200)).json();
  assert.deepEqual(progress.rows.map(row => row.activity), [1]);
  assert.equal(progress.required, 1);
});

const generate = (source, key) => request('POST', `/t/a/education/${source}/generate`, 'reviewer', { key });
const runJob = (jobId, send) => processJob(lab.worker, { tenant: 'a', jobId, readExcerpt: data.readExcerpt, send });

test('09 AI source approval checked before enqueue and again before sending', async () => {
  const key = 'f100000000000001';
  for (const source of [2, 3, 4, 7]) await expect(generate(source, key), 403);
  const withdrawn = (await expect(generate(5, key), 202)).json().id;
  const missing = (await expect(generate(6, key), 202)).json().id;
  const allowed = (await expect(generate(1, key), 202)).json().id;
  const revokedActor = (await expect(generate(1, 'f100000000000002'), 202)).json().id;
  const oldVersion = (await expect(generate(5, 'f100000000000003'), 202)).json().id;
  await lab.admin.query("UPDATE education_sources SET approval_scope=NULL WHERE tenant='a' AND id=5");
  const deliveries = [];
  const spy = async payload => { deliveries.push(payload); return 'ok'; };
  assert.equal(await runJob(withdrawn, spy), 'blocked');
  assert.equal(await runJob(missing, spy), 'blocked');
  await lab.admin.query("UPDATE education_sources SET approval_scope='draft-training',version=2 WHERE tenant='a' AND id=5");
  assert.equal(await runJob(oldVersion, spy), 'blocked');
  assert.equal(await runJob(allowed, spy), 'succeeded');
  await lab.admin.query("UPDATE members SET active=false,revoked=true WHERE tenant='a' AND id=10");
  assert.equal(await runJob(revokedActor, spy), 'blocked');
  assert.deepEqual(deliveries, [{ tenant: 'a', source: 1, version: 1, excerpt: 'SYNTHETIC-APPROVED-TRAINING-A' }]);
  await assert.rejects(transaction(lab.worker, 'a', db => db.query('SELECT object_ref FROM submissions')),
    { code: '42501' });
  assert.equal((await one(lab.admin, 'SELECT count(*)::int AS count FROM drafts')).count, 1);
});

test('10 duplicate queue and workers, bounded retry and ambiguous delivery', async () => {
  const key = 'f200000000000001';
  const initial = await Promise.all([generate(1, key), generate(1, key)]);
  assert.deepEqual(initial.map(r => r.statusCode).sort(), [200, 202]);
  const [first, duplicate] = initial.map(r => r.json().id);
  assert.equal(first, duplicate);
  assert.equal((await one(lab.admin, 'SELECT count(*)::int AS count FROM jobs')).count, 1);

  let calls = 0;
  const firstSend = async () => { calls++; return 'known_failure'; };
  assert.equal(await runJob(first, firstSend), 'retry');
  const success = async () => { calls++; return 'ok'; };
  assert.deepEqual((await Promise.all([runJob(first, success), runJob(first, success)])).sort(), ['idle', 'succeeded']);
  assert.equal(calls, 2);

  const capped = (await expect(generate(1, 'f200000000000002'), 202)).json().id;
  for (const state of ['retry', 'retry', 'failed', 'idle']) assert.equal(await runJob(capped, firstSend), state);
  assert.equal(calls, 5);

  const uncertain = (await expect(generate(1, 'f200000000000003'), 202)).json().id;
  assert.equal(await runJob(uncertain, async () => 'unknown_delivery'), 'uncertain');
  assert.equal(await runJob(uncertain, () => assert.fail('never replay automatically')), 'idle');

  const crashed = (await expect(generate(1, 'f200000000000004'), 202)).json().id;
  await assert.rejects(runJob(crashed, async () => { throw new Error('synthetic crash after dispatch'); }));
  assert.equal(await runJob(crashed, () => assert.fail('active claim must not replay')), 'idle');
  await lab.admin.query("UPDATE jobs SET claimed_until=now()-interval '1 second' WHERE id=$1", [crashed]);
  assert.equal(await runJob(crashed, () => assert.fail('expired claim must not replay')), 'idle');
  const { rows } = await lab.admin.query('SELECT id,state,attempt FROM jobs ORDER BY id');
  assert.deepEqual(rows, [
    { id: first, state: 'succeeded', attempt: 2 }, { id: capped, state: 'failed', attempt: 3 },
    { id: uncertain, state: 'uncertain', attempt: 1 }, { id: crashed, state: 'uncertain', attempt: 1 },
  ]);
  const { rows: drafts } = await lab.admin.query('SELECT job,version,state FROM drafts');
  assert.deepEqual(drafts, [{ job: first, version: 1, state: 'draft' }]);
});

test('11 audit allows only identifiers and decision metadata', async () => {
  const allowed = await expect(request('GET', ownFile, 'employee'), 200);
  await expect(request('GET', ownFile, 'colleague'), 403);
  await expect(request('POST', '/t/a/documents/1/approve', 'reviewer',
    { version: 2, note: 'SYNTHETIC-PRIVATE-NOTE' }), 409);
  await expect(request('POST', '/t/a/members/1/revoke', 'reviewer'), 200);
  await expect(request('GET', ownFile, 'employee'), 403);
  const token = await invite();
  const id = (await expect(generate(1, 'f300000000000001'), 202)).json().id;
  assert.equal(await runJob(id, async () => 'ok'), 'succeeded');

  const { rows } = await lab.admin.query('SELECT * FROM audit ORDER BY happened_at');
  assert.deepEqual(rows.map(row => [row.tenant, row.actor, row.target, row.action, row.outcome]), [
    ['a', 1, 1, 'file_read', 'ok'], ['a', 2, 1, 'file_read', 'denied'],
    ['a', 10, 1, 'file_approve', 'conflict'], ['a', 10, 1, 'member_revoke', 'ok'],
    ['a', 1, 1, 'file_read', 'denied'], ['a', null, 100, 'invite_exchange', 'ok'],
    ['a', 10, 1, 'ai_enqueue', 'ok'], ['a', 10, 1, 'ai_send', 'succeeded'],
  ]);
  for (const row of rows) {
    assert.deepEqual(Object.keys(row).sort(), ['action','actor','happened_at','outcome','target','tenant']);
    assert.ok(Number.isFinite(row.happened_at.getTime()));
  }
  const captured = JSON.stringify(rows);
  for (const value of [allowed.body, 'SYNTHETIC-PRIVATE-NOTE', 'SYNTHETIC-APPROVED-TRAINING-A',
    token, data.proofs[100], data.tokens.employee, 'f300000000000001']) {
    assert.equal(captured.includes(value), false);
  }
  await assert.rejects(transaction(lab.api, 'a', db => db.query('SELECT * FROM audit')), { code: '42501' });
});

test('17 pool shutdown waits for every client removal after end resolves', async () => {
  const pool = new EventEmitter();
  pool.end = async () => {};
  const close = trackPoolShutdown(pool);
  const first = {};
  const last = {};
  pool.emit('connect', first);
  pool.emit('connect', last);
  let completed = false;
  const closing = close().then(() => { completed = true; });

  // Model pg-pool's callback order: end has resolved, but sockets can still be closing.
  await delay(0);
  assert.equal(completed, false);
  pool.emit('remove', first);
  await delay(0);
  assert.equal(completed, false);
  pool.emit('remove', last);
  await closing;
  assert.equal(completed, true);
});

if (process.env.PREON_SUPABASE_INTEGRATION === '1') {
  test('12 Supabase OTP through Mailpit, no implicit signup, and verified JWT session', async () => {
    const { email, userId } = integrated.users.employee;
    const auth = integrated.client().auth;
    const unknown = await auth.signInWithOtp({
      email: 'uninvited@preon.example.test', options: { shouldCreateUser: false },
    });
    assert.ok(unknown.error);
    const sent = await auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    assert.equal(sent.error?.code, undefined);
    const token = await integrated.mailCode(email, 'PREON-OTP');
    assert.match(token, /^\d{6}$/);
    const wrong = token === '000000' ? '111111' : '000000';
    assert.ok((await auth.verifyOtp({ email, token: wrong, type: 'email' })).error);
    const verified = await auth.verifyOtp({ email, token, type: 'email' });
    assert.equal(verified.error?.code, undefined);
    assert.equal(verified.data.user?.id === userId, true);
    const jwt = verified.data.session.access_token;
    await expect(request('GET', '/t/a/progress', jwt), 200);
    await expect(request('GET', '/t/b/progress', jwt), 403);
    assert.ok((await auth.verifyOtp({ email, token, type: 'email' })).error);
  });

  test('13 Supabase admin invite and one-use proof yield only the mapped offer session', async () => {
    const email = 'invited-candidate@preon.example.test';
    const sent = await integrated.service.auth.admin.inviteUserByEmail(email);
    assert.equal(sent.error?.code, undefined);
    const tokenHash = await integrated.mailCode(email, 'PREON-INVITE');
    const auth = integrated.client().auth;
    const verified = await auth.verifyOtp({ token_hash: tokenHash, type: 'invite' });
    assert.equal(verified.error?.code, undefined);
    const subject = sent.data.user.id;
    assert.equal(verified.data.user?.id === subject, true);
    const jwt = verified.data.session.access_token;
    await lab.admin.query("UPDATE members SET provider_subject=$1 WHERE tenant='a' AND id=4", [subject]);
    providerRequired = true;

    const exchange = (actor, tenant = 'a') =>
      request('POST', `/t/${tenant}/invites/100/exchange`, actor, { proof: data.proofs[100] });
    await expect(exchange(undefined), 403);
    await expect(exchange('employee'), 403);
    await expect(exchange(jwt, 'b'), 403);
    await expect(request('GET', '/t/a/progress', jwt), 403);
    const restricted = (await expect(exchange(jwt), 201)).json().token;
    assert.ok((await auth.verifyOtp({ token_hash: tokenHash, type: 'invite' })).error);
    await expect(exchange(jwt), 403);
    await expect(request('GET', '/t/a/offers/1/v/1', restricted), 200);
    await expect(request('GET', '/t/a/offers/3/v/2', restricted), 403);
    await expect(request('GET', '/t/a/progress', restricted), 403);
    await expect(request('POST', '/t/a/offers/1/accept', restricted, { version: 1, revision: 1 }), 200);
    await expect(request('POST', '/t/a/offers/1/activate', restricted), 201);
    await expect(request('GET', '/t/a/progress', jwt), 200);
  });

  test('14 private Storage upload, old JWT and prior file URL blocked at new read', async () => {
    const jwt = data.tokens.employee;
    await expect(request('POST', '/t/a/documents/1/submit', jwt), 201);
    const content = 'SYNTHETIC-HR-A1-V3';
    const uploaded = await expect(request('POST', '/t/a/documents/1/submit', jwt, { content }), 201);
    assert.equal(uploaded.json().version, 3);
    const listener = await app.listen({ host: '127.0.0.1', port: 0 });
    const url = listener + '/t/a/documents/1/v/3/file';
    const headers = { authorization: 'Bearer ' + jwt };
    const file = await fetch(url, { headers });
    assert.equal(file.status, 200);
    assert.equal(file.headers.get('cache-control'), 'private, no-store');
    assert.equal(await file.text(), content);

    const vendorUser = integrated.asUser(jwt).storage.from(integrated.bucket);
    const object = data.store.path('a', 'fixture-1-3');
    assert.ok((await vendorUser.download(object)).error);
    assert.ok((await vendorUser.createSignedUrl(object, 60)).error);
    const control = await integrated.storage.createSignedUrl(object, 60);
    assert.equal(control.error?.status, undefined);

    await expect(request('POST', '/t/a/members/1/revoke', 'reviewer'), 200);
    assert.equal(Boolean(await integrated.verifyProvider(jwt)), true, 'previous JWT is still valid at Auth');
    await expect(request('GET', '/t/a/progress', jwt), 403);
    for (const input of [headers, { ...headers, range: 'bytes=0-7' }]) {
      const blocked = await fetch(url, { headers: input });
      assert.equal(blocked.status, 403);
      assert.deepEqual(await blocked.json(), { error: 'forbidden' });
    }
    assert.ok((await vendorUser.download(object)).error);
    assert.ok((await vendorUser.createSignedUrl(object, 60)).error);
    const independent = await fetch(control.data.signedUrl);
    assert.equal(independent.status, 200, 'privileged signed URLs bypass application membership');
    assert.equal(await independent.text(), content);
  });

  test('15 Supabase roles denied at Data API and private DB boundaries', async () => {
    const { rows } = await lab.admin.query(`SELECT role,has_schema_privilege(role,'lab','USAGE') AS allowed
      FROM (VALUES ('anon'),('authenticated')) r(role) ORDER BY role`);
    assert.deepEqual(rows, [{ role: 'anon', allowed: false }, { role: 'authenticated', allowed: false }]);
    const publicHeaders = { apikey: integrated.key, authorization: 'Bearer ' + integrated.key };
    const rest = integrated.url + '/rest/v1/';
    assert.equal((await fetch(rest, { headers: publicHeaders })).status, 200);
    for (const token of [integrated.key, data.tokens.employee]) {
      const headers = { apikey: integrated.key, authorization: 'Bearer ' + token };
      const read = await fetch(rest + 'submissions?select=object_ref', {
        headers: { ...headers, 'accept-profile': 'lab' },
      });
      assert.equal(read.status, 406);
      assert.equal((await read.json()).code, 'PGRST106');
      const write = await fetch(rest + 'submissions', {
        method: 'POST', headers: { ...headers, 'content-profile': 'lab', 'content-type': 'application/json' },
        body: JSON.stringify({ tenant: 'a', document: 1, version: 99, state: 'pending', object_ref: 'fixture' }),
      });
      assert.equal(write.status, 406);
      assert.equal((await write.json()).code, 'PGRST106');
    }
    await assert.rejects(lab.api.query('SELECT id FROM auth.users'), { code: '42501' });
    await assert.rejects(lab.api.query('SELECT id FROM storage.objects'), { code: '42501' });
    await assert.rejects(lab.worker.query('SELECT id FROM documents'), { code: '42501' });

    const sample = client => one(client, `SELECT pg_backend_pid() AS pid,
      (SELECT COALESCE(array_agg(DISTINCT tenant),'{}') FROM documents) AS tenants`);
    const base = await sample(lab.single);
    assert.deepEqual(base.tenants, []);
    for (const [tenant, end] of [['a', 'COMMIT'], ['b', 'ROLLBACK']]) {
      const client = await lab.single.connect();
      try {
        assert.deepEqual(await sample(client), base);
        await client.query('BEGIN');
        await client.query("SELECT set_config('preon.tenant',$1,true)", [tenant]);
        assert.deepEqual(await sample(client), { pid: base.pid, tenants: [tenant] });
        await client.query(end);
      } finally {
        await client.query('ROLLBACK');
        client.release();
      }
    }
    assert.deepEqual(await sample(lab.single), base);
    const stored = await one(lab.admin, 'SELECT count(*)::int AS count FROM submissions WHERE version=99');
    assert.equal(stored.count, 0);
  });

  test('16 provider logout revokes refresh while current app authorization denies the old JWT', async () => {
    const email = 'signout-check@preon.example.test';
    const sent = await integrated.service.auth.admin.inviteUserByEmail(email);
    assert.equal(sent.error?.code, undefined);
    const tokenHash = await integrated.mailCode(email, 'PREON-INVITE');
    const auth = integrated.client().auth;
    const verified = await auth.verifyOtp({ token_hash: tokenHash, type: 'invite' });
    assert.equal(verified.error?.code, undefined);
    const { access_token: jwt, refresh_token: refresh } = verified.data.session;
    await lab.admin.query("UPDATE members SET provider_subject=$1 WHERE tenant='a' AND id=1",
      [verified.data.user.id]);
    await expect(request('GET', '/t/a/progress', jwt), 200);
    await expect(request('POST', '/t/a/members/1/revoke', 'reviewer'), 200);
    await expect(request('GET', '/t/a/progress', jwt), 403);
    const revoked = await integrated.service.auth.admin.signOut(jwt, 'global');
    assert.equal(revoked.error?.code, undefined);
    assert.ok((await integrated.client().auth.refreshSession({ refresh_token: refresh })).error);
    await expect(request('GET', ownFile, jwt), 403);
  });
}
