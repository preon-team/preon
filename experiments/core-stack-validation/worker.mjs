import { audit, one, transaction } from './database.mjs';

const maxAttempts = 3;
const trainingScope = 'draft-training';

async function claim(pool, tenant, jobId) {
  return transaction(pool, tenant, async db => {
    // An expired in-flight claim can represent delivery followed by process loss.
    const expired = await one(db, `UPDATE jobs SET state='uncertain',claimed_until=NULL
      WHERE id=$1 AND state='sending' AND claimed_until <= clock_timestamp()
      RETURNING actor,source`, [jobId]);
    if (expired) await audit(db, tenant, expired.actor, expired.source, 'ai_send', 'uncertain');

    return one(db, `UPDATE jobs SET state='sending',attempt=attempt+1,
      claimed_until=clock_timestamp() + interval '1 minute'
      WHERE id=$1 AND state IN ('queued','retry') AND attempt<$2
      RETURNING attempt`, [jobId, maxAttempts]);
  });
}

export async function processJob(pool, { tenant, jobId, readExcerpt, send }) {
  if (!await claim(pool, tenant, jobId)) return 'idle';
  return transaction(pool, tenant, async db => {
    const job = await one(db, `SELECT * FROM jobs
      WHERE id=$1 AND state='sending' AND claimed_until > clock_timestamp() FOR UPDATE`, [jobId]);
    if (!job) return 'idle';
    const actor = await one(db, `SELECT active,revoked,kind FROM members WHERE id=$1 FOR SHARE`, [job.actor]);
    const source = await one(db, `SELECT version,kind,approval_scope,excerpt_ref
      FROM education_sources WHERE id=$1 FOR SHARE`, [job.source]);
    const canSend = actor?.active && !actor.revoked && actor.kind === 'company'
      && source?.version === job.source_version && source.kind === 'training'
      && source.approval_scope === trainingScope;
    const excerpt = canSend ? readExcerpt(tenant, source.excerpt_ref) : null;
    let state = 'blocked';
    if (excerpt) {
      // This adapter is a bounded in-process synthetic receiver. The fixture holds
      // permission locks through invocation to make the dispatch boundary observable.
      const response = await send({
        tenant, source: job.source, version: job.source_version, excerpt,
      });
      if (response === 'ok') {
        await db.query("INSERT INTO drafts VALUES ($1,$2,$3,'draft')", [tenant, job.id, job.source_version]);
        state = 'succeeded';
      } else if (response === 'known_failure') {
        state = job.attempt < maxAttempts ? 'retry' : 'failed';
      } else {
        state = 'uncertain';
      }
    }
    await db.query('UPDATE jobs SET state=$1,claimed_until=NULL WHERE id=$2', [state, job.id]);
    await audit(db, tenant, job.actor, job.source, 'ai_send', state);
    return state;
  });
}
