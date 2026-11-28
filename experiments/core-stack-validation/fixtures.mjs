import { randomBytes } from 'node:crypto';
import { digest } from './api.mjs';

const secret = () => randomBytes(32).toString('hex');

export async function seed(admin, provider) {
  await admin.query(`TRUNCATE audit, drafts, jobs, education_sources, completions,
    assignments, content, catalog, submissions, documents, sessions, invites, offers, members
    RESTART IDENTITY`);
  await admin.query(`
    INSERT INTO members (tenant,id,kind,active)
    SELECT tenant,id,kind,active FROM (VALUES ('a'),('b')) AS t(tenant) CROSS JOIN
    (VALUES (1,'candidate',true),(2,'candidate',true),(4,'candidate',false),
            (10,'company',true),(11,'company',true),(12,'platform',true)) AS m(id,kind,active);
    INSERT INTO offers (tenant,id,version,recipient,state,deadline) VALUES
      ('a',1,1,4,'pending',now() + interval '1 hour'),
      ('a',2,1,4,'pending',now() - interval '1 hour'),
      ('a',3,1,4,'superseded',now() + interval '1 hour'),
      ('a',3,2,4,'pending',now() + interval '2 hours'),
      ('b',1,1,4,'pending',now() + interval '1 hour');
    INSERT INTO documents VALUES ('a',1,1,10,1),('a',2,2,11,1),('b',1,1,10,1),('b',3,1,10,1);
    INSERT INTO submissions VALUES
      ('a',1,1,'pending','fixture-1-1'),('a',2,1,'pending','fixture-2-1'),
      ('b',1,1,'pending','fixture-1-1'),('b',3,1,'pending','fixture-3-1');
    INSERT INTO catalog SELECT activity, activity IN (1,16,27) FROM generate_series(1,28) a(activity);
    INSERT INTO content VALUES
      ('a',1,1,'published',true,'approved-v1'),('a',1,2,'approved',false,'approved-v2'),
      ('a',16,1,'draft',true,'approved-v1'),('a',27,1,'revoked',true,'approved-v1'),
      ('a',2,1,'published',true,'approved-v1'),('b',16,1,'published',true,'approved-v1');
    INSERT INTO education_sources VALUES
      ('a',1,1,'training','draft-training','lesson'),
      ('a',2,1,'training',NULL,'lesson'),('a',3,1,'hr','draft-training','hr-document'),
      ('a',4,1,'training','different-purpose','lesson'),
      ('a',5,1,'training','draft-training','lesson'),
      ('a',6,1,'training','draft-training','missing'),
      ('b',1,1,'training','draft-training','lesson'),
      ('b',7,1,'training','draft-training','lesson');
  `);
  const tokens = {};
  for (const [name, tenant, member] of [
    ['employee', 'a', 1], ['colleague', 'a', 2], ['reviewer', 'a', 10],
    ['otherReviewer', 'a', 11], ['platform', 'a', 12], ['tenantB', 'b', 1],
  ]) {
    if (provider) {
      const { userId, token } = provider.users[name];
      tokens[name] = token;
      await admin.query('UPDATE members SET provider_subject=$1 WHERE tenant=$2 AND id=$3', [userId, tenant, member]);
      continue;
    }
    const token = secret();
    tokens[name] = token;
    await admin.query(`INSERT INTO sessions VALUES ($1,$2,$3,NULL,NULL,now() + interval '1 hour')`,
      [tenant, digest(token), member]);
  }
  const proofs = {};
  for (const [id, offer, version, inviteMinutes, proofMinutes] of [
    [100, 1, 1, 60, 30], [101, 1, 1, -1, 30], [102, 1, 1, 60, -1],
    [103, 2, 1, 60, 30], [104, 3, 1, 60, 30], [105, 3, 2, 60, 30],
  ]) {
    const proof = secret();
    proofs[id] = proof;
    await admin.query(`INSERT INTO invites (tenant,id,recipient,offer,version,proof,expires_at,proof_expires_at)
      VALUES ('a',$1,4,$2,$3,$4,now() + $5 * interval '1 minute',now() + $6 * interval '1 minute')`,
    [id, offer, version, digest(proof), inviteMinutes, proofMinutes]);
  }
  const store = new Map([
    ['a/fixture-1-1', Buffer.from('SYNTHETIC-HR-A1-V1')],
    ['a/fixture-1-2', Buffer.from('SYNTHETIC-HR-A1-V2')],
    ['a/fixture-2-1', Buffer.from('SYNTHETIC-HR-A2-V1')],
    ['b/fixture-1-1', Buffer.from('SYNTHETIC-HR-B1-V1')],
    ['b/fixture-3-1', Buffer.from('SYNTHETIC-HR-B3-V1')],
  ]);
  const fileStore = provider ? await provider.store(store) : { get: (tenant, ref) => store.get(tenant + '/' + ref) };
  const readExcerpt = (tenant, ref) => new Map([
    ['a/lesson', 'SYNTHETIC-APPROVED-TRAINING-A'],
    ['b/lesson', 'SYNTHETIC-APPROVED-TRAINING-B'],
  ]).get(tenant + '/' + ref);
  return { tokens, proofs, store: fileStore, readExcerpt };
}
