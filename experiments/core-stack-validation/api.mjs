import { createHash, randomBytes } from 'node:crypto';
import Fastify from 'fastify';
import { audit, one, transaction } from './database.mjs';

export const digest = value => createHash('sha256').update(value).digest('hex');

const result = (code, body, outcome = 'ok') => ({ code, body, outcome });
const denied = () => result(403, { error: 'forbidden' }, 'denied');
const conflict = () => result(409, { error: 'refresh_state' }, 'conflict');
const badInput = () => result(400, { error: 'invalid_input' }, 'invalid');
const positive = value => Number.isInteger(value) && value > 0 && value <= 2147483647;

function credential(req) {
  return /^Bearer ([a-zA-Z0-9_.-]{1,4096})$/.exec(req.headers.authorization ?? '')?.[1];
}

async function session(db, token, subject, activate) {
  if (subject) return one(db, `SELECT id,kind,active,revoked,NULL AS offer,NULL AS version
    FROM members WHERE provider_subject=$1 FOR SHARE`, [subject]);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return one(db, `SELECT m.id, m.kind, m.active, m.revoked, s.offer, s.version
    FROM sessions s JOIN members m ON m.tenant=s.tenant AND m.id=s.member
    WHERE s.token_hash=$1 AND s.expires_at > clock_timestamp() FOR ${activate ? 'UPDATE' : 'SHARE'} OF m`, [digest(token)]);
}

async function issueSession(db, tenant, id, offer = null, version = null) {
  const token = randomBytes(32).toString('hex');
  await db.query(`INSERT INTO sessions VALUES ($1,$2,$3,$4,$5,clock_timestamp() + interval '20 minutes')`,
    [tenant, digest(token), id, offer, version]);
  return token;
}

// Verification fixture only. The proof stands in for a successful, verified email challenge.
async function exchange({ db, req, tenant, target, subject, requiresProvider }) {
  if (requiresProvider && !subject) return denied();
  const { proof } = req.body ?? {};
  if (typeof proof !== 'string' || !/^[0-9a-f]{64}$/.test(proof)) return denied();
  const mark = await one(db, `UPDATE invites i SET used_at=clock_timestamp()
    FROM offers o
    WHERE i.id=$1 AND i.proof=$2 AND i.used_at IS NULL
    AND i.expires_at > clock_timestamp() AND i.proof_expires_at > clock_timestamp()
    AND (i.tenant,i.offer,i.version,i.recipient)=(o.tenant,o.id,o.version,o.recipient)
    AND o.state='pending' AND o.deadline > clock_timestamp()
    AND EXISTS (SELECT 1 FROM members m WHERE (m.tenant,m.id)=(i.tenant,i.recipient) AND NOT m.revoked
      AND ($3::uuid IS NULL OR m.provider_subject=$3))
    RETURNING i.recipient, i.offer, i.version`, [target, digest(proof), subject]);
  if (!mark) return denied();
  return result(201, { token: await issueSession(db, tenant, mark.recipient, mark.offer, mark.version) });
}

function permittedOffer(actor, target, version, candidate) {
  if (candidate) return actor.offer === target && actor.version === version;
  return actor.offer === null && actor.active && actor.kind === 'company';
}

async function readOffer({ db, actor, target, req }) {
  const version = Number(req.params.version);
  if (!positive(version) || !permittedOffer(actor, target, version, true)) return denied();
  const offer = await one(db, `SELECT version,revision,state,deadline,accepted_at
    FROM offers WHERE id=$1 AND version=$2 AND recipient=$3 AND (state='accepted' OR (state='pending' AND deadline>clock_timestamp()))`,
  [target, version, actor.id]);
  return offer ? result(200, offer) : denied();
}

function changeOffer(action) {
  return async ({ db, actor, target, req }) => {
    const { version, revision, deadline } = req.body ?? {};
    if (!positive(version) || !positive(revision)) return badInput();
    if (!permittedOffer(actor, target, version, action === 'accept')) return denied();
    const offer = await one(db, 'SELECT * FROM offers WHERE id=$1 AND version=$2 FOR UPDATE', [target, version]);
    if (!offer || (action === 'accept' && offer.recipient !== actor.id)) return denied();
    if (action === 'accept' && offer.state === 'accepted') {
      return result(200, { acceptedAt: offer.accepted_at }, 'already_applied');
    }
    if (offer.revision !== revision || offer.state !== 'pending') return conflict();
    if (action === 'extend' && (typeof deadline !== 'string' || !Number.isFinite(Date.parse(deadline)))) return badInput();
    const updated = await one(db, `UPDATE offers SET
      revision=revision+1,
      state=CASE $3 WHEN 'accept' THEN 'accepted' WHEN 'withdraw' THEN 'withdrawn' ELSE state END,
      accepted_at=CASE WHEN $3='accept' THEN clock_timestamp() ELSE accepted_at END,
      deadline=COALESCE($4::timestamptz, deadline)
      WHERE id=$1 AND version=$2
      AND ($3<>'accept' OR deadline > clock_timestamp())
      AND ($3<>'extend' OR $4::timestamptz > greatest(deadline, clock_timestamp()))
      RETURNING revision,state,accepted_at`,
    [target, version, action, action === 'extend' ? new Date(deadline).toISOString() : null]);
    return updated ? result(200, { revision: updated.revision, state: updated.state, acceptedAt: updated.accepted_at }) : conflict();
  };
}

async function activate({ db, actor, tenant, target }) {
  if (actor.offer !== target) return denied();
  const offer = await one(db, `SELECT recipient FROM offers
    WHERE id=$1 AND version=$2 AND recipient=$3 AND state='accepted'`, [target, actor.version, actor.id]);
  if (!offer) return denied();
  await db.query("UPDATE members SET active=true WHERE id=$1 AND kind='candidate'", [actor.id]);
  return result(201, { token: await issueSession(db, tenant, actor.id) });
}

async function getDocument(db, actor, target, lock = false) {
  const row = await one(db, 'SELECT * FROM documents WHERE id=$1' + (lock ? ' FOR UPDATE' : ''), [target]);
  if (row && ((actor.kind === 'candidate' && actor.id === row.owner)
    || (actor.kind === 'company' && actor.id === row.reviewer))) return row;
  return null;
}

function download(store) {
  return async ({ db, actor, tenant, req, target }) => {
    const version = Number(req.params.version);
    if (!positive(version) || !await getDocument(db, actor, target)) return denied();
    const row = await one(db, 'SELECT object_ref FROM submissions WHERE document=$1 AND version=$2', [target, version]);
    const bytes = row && await store.get(tenant, row.object_ref);
    return bytes ? result(200, bytes) : denied();
  };
}

function submit(store) {
  return async ({ db, actor, tenant, target, req }) => {
    const doc = await getDocument(db, actor, target, true);
    if (!doc || actor.kind !== 'candidate') return denied();
    const version = doc.latest + 1;
    const object = `fixture-${target}-${version}`;
    const input = req.body?.content;
    if (input !== undefined) {
      if (!store.put || typeof input !== 'string' || input.length < 1 || input.length > 1024) return badInput();
      await store.put(tenant, object, Buffer.from(input, 'utf8'));
    } else if (!await store.get(tenant, object)) return conflict();
    await db.query("INSERT INTO submissions VALUES ($1,$2,$3,'pending',$4)", [tenant, target, version, object]);
    await db.query('UPDATE documents SET latest=$1 WHERE id=$2', [version, target]);
    return result(201, { version });
  };
}

async function approve({ db, actor, req, target }) {
  const doc = await getDocument(db, actor, target, true);
  if (!doc || actor.kind !== 'company') return denied();
  if (doc.latest !== req.body?.version) return conflict();
  const updated = await one(db, `UPDATE submissions SET state='approved'
    WHERE document=$1 AND version=$2 AND state='pending' RETURNING version`, [target, doc.latest]);
  return updated ? result(200, updated) : conflict();
}

async function revoke({ db, actor, target }) {
  if (actor.kind !== 'company') return denied();
  const updated = await one(db, "UPDATE members SET active=false,revoked=true WHERE id=$1 AND kind='candidate' RETURNING id", [target]);
  return updated ? result(200, updated) : denied();
}

async function publish({ db, actor, target, req }) {
  if (actor.kind !== 'company') return denied();
  const { version } = req.body ?? {};
  if (!positive(version)) return badInput();
  const updated = await one(db, `UPDATE content SET state='published'
    WHERE activity=$1 AND version=$2 AND state='approved' RETURNING version`, [target, version]);
  return updated ? result(200, updated) : conflict();
}

async function assign({ db, actor, tenant, target, req }) {
  if (actor.kind !== 'company') return denied();
  const { member, version, run = 0, dueAt = null } = req.body ?? {};
  if (!positive(member) || !positive(version) || (run !== 0 && !positive(run))
    || (run !== 0 && (typeof dueAt !== 'string' || !Number.isFinite(Date.parse(dueAt))))) return badInput();
  const content = await one(db, `SELECT c.required FROM content c JOIN catalog k USING(activity)
    WHERE c.activity=$1 AND c.version=$2 AND k.in_phase_one AND c.state='published'
    AND EXISTS (SELECT 1 FROM members WHERE id=$3 AND kind='candidate' AND active)
    FOR SHARE OF c`, [target, version, member]);
  if (!content) return denied();
  const added = await one(db, `INSERT INTO assignments VALUES ($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT DO NOTHING RETURNING version`, [tenant, member, target, version, run, content.required,
    run ? new Date(dueAt).toISOString() : null]);
  return added ? result(201, added) : conflict();
}

async function complete({ db, actor, tenant, req, target }) {
  const { via, run = 0, answer } = req.body ?? {};
  if (actor.kind !== 'candidate' || !['space', 'general'].includes(via)) return denied();
  if (run !== 0 && !positive(run)) return badInput();
  const record = await one(db, `SELECT c.approved_answer FROM assignments a
    JOIN content c USING (tenant,activity,version)
    WHERE a.member=$1 AND a.activity=$2 AND a.run=$3 AND c.state='published'
    FOR SHARE OF c`, [actor.id, target, run]);
  if (!record || record.approved_answer !== answer) return denied();
  const created = await one(db, `INSERT INTO completions (tenant, member, activity, run, via)
    VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING completed_at`, [tenant, actor.id, target, run, via]);
  return created ? result(201, created) : result(200, { alreadyCompleted: true }, 'already_applied');
}

async function progress({ db, actor }) {
  const { rows } = await db.query(`SELECT a.activity,a.version,a.run,a.required,a.due_at,
    c.via,c.completed_at FROM assignments a LEFT JOIN completions c USING(tenant,member,activity,run)
    WHERE a.member=$1 ORDER BY a.activity,a.run`, [actor.id]);
  const required = rows.filter(row => row.required && row.run === 0);
  return result(200, { required: required.length, completed: required.filter(row => row.completed_at).length, rows });
}

async function enqueue({ db, actor, tenant, req, target }) {
  const { key } = req.body ?? {};
  if (actor.kind !== 'company') return denied();
  if (typeof key !== 'string' || !/^[0-9a-f]{16}$/.test(key)) return badInput();
  const source = await one(db, `SELECT version FROM education_sources
    WHERE id=$1 AND kind='training' AND approval_scope='draft-training'`, [target]);
  if (!source) return denied();
  const args = [tenant, actor.id, target, source.version, key];
  const job = await one(db, `INSERT INTO jobs(tenant,actor,source,source_version,request_key)
    VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id`, args);
  if (job) return result(202, job);
  const prior = await one(db, `SELECT id FROM jobs
    WHERE source=$1 AND source_version=$2 AND request_key=$3`, [target, source.version, key]);
  return result(200, prior, 'already_applied');
}

export function buildApp(pool, { store, beforeCommit = async () => {},
  verifyProvider = async () => null, requiresProvider = () => false }) {
  const app = Fastify({ logger: false, bodyLimit: 8_192 });
  app.addHook('onRequest', async (_, reply) => { reply.header('cache-control', 'private, no-store'); });
  app.setErrorHandler((error, _, reply) => {
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'invalid_request' });
    return reply.code(500).send({ error: 'operation_failed' });
  });

  function route(method, path, action, handler, mode = 'portal') {
    app.route({ method, url: '/t/:tenant' + path, async handler(req, reply) {
      const { tenant, id } = req.params;
      const target = id === undefined ? null : Number(id);
      if (!/^[ab]$/.test(tenant) || (target !== null && !positive(target))) {
        return reply.code(400).send({ error: 'invalid_input' });
      }
      const token = credential(req);
      const subject = token?.includes('.') ? await verifyProvider(token) : null;
      const output = await transaction(pool, tenant, async db => {
        const actor = mode === 'exchange' ? null : await session(db, token, subject, action === 'offer_activate');
        const allowed = mode === 'exchange'
          || (mode === 'offer' ? actor?.offer != null && !actor.revoked : actor?.offer === null && actor.active && !actor.revoked);
        const outcome = allowed ? await handler({ db, actor, req, tenant, target, subject, requiresProvider: requiresProvider() }) : denied();
        await audit(db, tenant, actor?.id ?? null, target, action, outcome.outcome);
        await beforeCommit(action, outcome, db);
        return outcome;
      });
      return reply.code(output.code).send(output.body);
    } });
  }

  route('POST', '/invites/:id/exchange', 'invite_exchange', exchange, 'exchange');
  route('GET', '/offers/:id/v/:version', 'offer_read', readOffer, 'offer');
  route('POST', '/offers/:id/accept', 'offer_accept', changeOffer('accept'), 'offer');
  route('POST', '/offers/:id/activate', 'offer_activate', activate, 'offer');
  route('POST', '/offers/:id/withdraw', 'offer_withdraw', changeOffer('withdraw'));
  route('POST', '/offers/:id/extend', 'offer_extend', changeOffer('extend'));
  route('GET', '/documents/:id/v/:version/file', 'file_read', download(store));
  route('POST', '/documents/:id/submit', 'file_submit', submit(store));
  route('POST', '/documents/:id/approve', 'file_approve', approve);
  route('POST', '/members/:id/revoke', 'member_revoke', revoke);
  route('POST', '/activities/:id/publish', 'activity_publish', publish);
  route('POST', '/activities/:id/assign', 'activity_assign', assign);
  route('POST', '/activities/:id/complete', 'activity_complete', complete);
  route('GET', '/progress', 'progress_read', progress);
  route('GET', '/catalog', 'catalog_read', async ({ db }) => result(200,
    (await db.query('SELECT * FROM catalog ORDER BY activity')).rows));
  route('POST', '/education/:id/generate', 'ai_enqueue', enqueue);
  return app;
}
