import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomBytes, randomUUID as uuid } from "node:crypto";
import process from "node:process";
import test from "node:test";
import { URL, fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { migrate } from "../../dist/db/migrate.js";
import { withTenantSession } from "../../dist/db/transaction.js";
import { freePort, startDatabase } from "./local-postgres.mjs";

const execFileAsync = promisify(execFile);

const one = async (db, sql, args) => (await db.query(sql, args)).rows[0];
const denied = (run, code = "42501") => assert.rejects(run, { code });
const idList = async (db, table) =>
  (await db.query("select id from preon." + table + " order by id")).rows.map(
    (r) => r.id,
  );

async function tenant(db, slug) {
  const tenantId = uuid(),
    hire = uuid(),
    doc = uuid(),
    req = uuid(),
    offer = uuid();
  await db.query("insert into preon.tenant values ($1,$2,'active')", [
    tenantId,
    slug,
  ]);
  async function member(role) {
    const id = uuid(),
      identity = uuid(),
      digest = randomBytes(32);
    await db.query(
      "insert into preon.identity values ($1,'synthetic',$2,'active')",
      [identity, uuid()],
    );
    await db.query("insert into preon.membership values ($1,$2,$3,$4,null)", [
      tenantId,
      id,
      identity,
      role,
    ]);
    await db.query(
      "insert into preon.app_session (token_digest,scope,identity_id,tenant_id,membership_id,expires_at) values ($1,'portal',$2,$3,$4,now()+interval '1 hour')",
      [digest, identity, tenantId, id],
    );
    return { id, identity, digest };
  }
  const owner = await member("employee"),
    colleague = await member("employee"),
    reviewer = await member("company_admin"),
    other = await member("company_admin");
  const colleagueHire = uuid(),
    colleagueDoc = uuid();
  await db.query("insert into preon.hire values ($1,$2,'active',null)", [
    tenantId,
    hire,
  ]);
  await db.query("insert into preon.hire_membership values ($1,$2,$3)", [
    tenantId,
    hire,
    owner.id,
  ]);
  await db.query("insert into preon.hire values ($1,$2,'active',null)", [
    tenantId,
    colleagueHire,
  ]);
  await db.query("insert into preon.hire_membership values ($1,$2,$3)", [
    tenantId,
    colleagueHire,
    colleague.id,
  ]);
  await db.query(
    "insert into preon.document_requirement (tenant_id,id,required,status) values ($1,$2,true,'active')",
    [tenantId, req],
  );
  await db.query(
    "insert into preon.document (tenant_id,id,hire_id,requirement_id) values ($1,$2,$3,$4)",
    [tenantId, doc, hire, req],
  );
  await db.query(
    "insert into preon.document (tenant_id,id,hire_id,requirement_id) values ($1,$2,$3,$4)",
    [tenantId, colleagueDoc, colleagueHire, req],
  );
  await db.query(
    "insert into preon.document_reviewer_scope values ($1,$2,$3)",
    [tenantId, doc, reviewer.id],
  );
  const submissionObject1 = uuid();
  await db.query(
    "insert into preon.document_submission values ($1,$2,1,$3,'synthetic','passed')",
    [tenantId, doc, submissionObject1],
  );
  await db.query(
    "update preon.document set latest_received_version=1,latest_reviewable_version=1 where tenant_id=$1 and id=$2",
    [tenantId, doc],
  );
  await db.query(
    "insert into preon.offer (tenant_id,id,hire_id) values ($1,$2,$3)",
    [tenantId, offer, hire],
  );
  await db.query(
    "insert into preon.offer_version values ($1,$2,1,$3,$4,now()+interval '1 day')",
    [tenantId, offer, hire, uuid()],
  );
  const restricted = randomBytes(32);
  await db.query(
    "insert into preon.app_session (token_digest,scope,identity_id,tenant_id,recipient_hire_id,offer_id,offer_version,expires_at) values ($1,'offer',$2,$3,$4,$5,1,now()+interval '1 hour')",
    [restricted, owner.identity, tenantId, hire, offer],
  );
  return {
    tenantId,
    hire,
    colleagueHire,
    doc,
    colleagueDoc,
    owner,
    colleague,
    reviewer,
    other,
    offer,
    restricted,
  };
}

test("W0-2 · isolated PostgreSQL", async (t) => {
  const { admin, secondAdmin, login } = await startDatabase(t);
  await admin.query("create role anon; create role authenticated");
  await t.test(
    "empty bootstrap, serialized rerun, checksums and FORCE RLS on every business table",
    async () => {
      const runs = await Promise.all([migrate(admin), migrate(secondAdmin())]);
      assert.deepEqual(runs.map((x) => x.length).sort(), [0, 6]);
      assert.equal(
        (await one(admin, "select count(*)::int as n from preon.ojt_catalog"))
          .n,
        28,
      );
      assert.deepEqual(
        (
          await admin.query(
            "select relname from pg_class where relnamespace='preon'::regnamespace and relkind='r' and (not relrowsecurity or not relforcerowsecurity or relowner <> 'preon_migrator'::regrole)",
          )
        ).rows,
        [],
      );
      assert.deepEqual(
        (
          await admin.query(
            "select rolname from pg_roles where left(rolname,6)='preon_' and (rolsuper or rolbypassrls or rolcanlogin or rolcreaterole or rolcreatedb)",
          )
        ).rows,
        [],
      );
      const entry = await one(
        admin,
        "select name,checksum from preon_private.migration where name like '0004%'",
      );
      await admin.query(
        "update preon_private.migration set checksum='invalid' where name=$1",
        [entry.name],
      );
      await assert.rejects(migrate(admin), /checksum mismatch/);
      await admin.query(
        "update preon_private.migration set checksum=$2 where name=$1",
        [entry.name, entry.checksum],
      );
    },
  );
  const auth = await login("preon_auth"),
    portal = await login("preon_portal"),
    platform = await login("preon_platform"),
    ai = await login("preon_ai"),
    scan = await login("preon_scan"),
    mail = await login("preon_mail");
  const a = await tenant(admin, "synthetic-a"),
    b = await tenant(admin, "synthetic-b");
  const run = (digest, tId, fn) =>
    withTenantSession(auth, portal, digest, tId, fn);
  await t.test(
    "auth-only digest resolution, three scope shapes and cross-tenant constraints",
    async () => {
      const session = await one(
        auth,
        "select * from preon_private.resolve_session($1)",
        [a.owner.digest],
      );
      assert.equal(session.membership_id, a.owner.id);
      assert.equal(session.hire_id, a.hire);
      assert.equal(
        (
          await auth.query("select * from preon_private.resolve_session($1)", [
            randomBytes(32),
          ])
        ).rowCount,
        0,
      );
      await denied(auth.query("select * from preon.app_session"));
      await denied(auth.query("set role preon_portal"));
      await denied(
        portal.query("select * from preon_private.resolve_session($1)", [
          a.owner.digest,
        ]),
      );
      for (const scope of ["portal", "offer", "platform"]) {
        await denied(
          admin.query(
            "insert into preon.app_session (token_digest,scope,tenant_id,identity_id,expires_at) values ($1,$2,$3,$4,now())",
            [randomBytes(32), scope, a.tenantId, a.owner.identity],
          ),
          "23514",
        );
      }
      await denied(
        admin.query(
          "insert into preon.document_reviewer_scope values ($1,$2,$3)",
          [a.tenantId, a.doc, b.reviewer.id],
        ),
        "23503",
      );
    },
  );
  await t.test(
    "same PID after commit, rollback and missing context; request tenant mismatch fails before callback",
    async () => {
      const pid = async (db) =>
        (await one(db, "select pg_backend_pid() as pid")).pid;
      const id = await pid(portal);
      assert.deepEqual(await idList(portal, "document"), []);
      for (const data of [a, b]) {
        await run(data.owner.digest, data.tenantId, async (c) => {
          assert.equal(await pid(c), id);
          assert.deepEqual(await idList(c, "document"), [data.doc]);
          assert.equal(
            (
              await c.query("select * from preon.document where tenant_id=$1", [
                data === a ? b.tenantId : a.tenantId,
              ])
            ).rowCount,
            0,
          );
        });
        assert.deepEqual(await idList(portal, "document"), []);
        await assert.rejects(
          run(data.owner.digest, data.tenantId, async (c) => {
            assert.equal(await pid(c), id);
            throw new Error("synthetic rollback");
          }),
          /synthetic rollback/,
        );
        assert.deepEqual(await idList(portal, "document"), []);
        assert.equal(
          (
            await one(
              portal,
              "select nullif(current_setting('preon.session_digest',true),'') is null as cleared",
            )
          ).cleared,
          true,
        );
      }
      assert.equal(await pid(portal), id);
      await assert.rejects(
        run(a.owner.digest, b.tenantId, () => assert.fail()),
        /access_denied/,
      );
    },
  );
  await t.test(
    "malformed tenant context, missing session digest and platform cross-tenant fence",
    async () => {
      const client = await portal.connect();
      try {
        await client.query("begin");
        await client.query(
          "select set_config('preon.tenant','not-a-uuid',true)",
        );
        await denied(client.query("select id from preon.document"), "22P02");
        await client.query("rollback");

        await client.query("begin");
        await client.query("select set_config('preon.tenant',$1,true)", [
          a.tenantId,
        ]);
        assert.equal(
          (await client.query("select id from preon.document")).rowCount,
          0,
        );
        assert.equal(
          (await client.query("select id from preon.tenant")).rowCount,
          0,
        );
        await denied(
          client.query(
            "insert into preon.content values ($1,$2,'missing session')",
            [a.tenantId, uuid()],
          ),
        );
        await client.query("rollback");
      } finally {
        client.release();
      }
    },
  );
  await t.test(
    "document owner, assigned reviewer, unassigned admin and offer-only session",
    async () => {
      await run(a.reviewer.digest, a.tenantId, async (c) => {
        assert.deepEqual(await idList(c, "document"), [a.doc]);
        await c.query(
          "insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",
          [a.tenantId, a.doc, a.reviewer.id],
        );
      });
      await run(a.other.digest, a.tenantId, async (c) => {
        assert.deepEqual(await idList(c, "document"), []);
        assert.equal(
          (await c.query("select object_id from preon.document_submission"))
            .rowCount,
          0,
        );
      });
      await denied(
        run(a.other.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",
            [a.tenantId, a.doc, a.other.id],
          ),
        ),
      );
      await run(a.restricted, a.tenantId, async (c) => {
        assert.deepEqual(await idList(c, "offer"), [a.offer]);
        assert.deepEqual(await idList(c, "document"), []);
        assert.equal(
          (await c.query("select * from preon.ojt_catalog")).rowCount,
          0,
        );
      });
      await denied(
        run(a.owner.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.document_submission values ($1,$2,2,$3,'test','reserved')",
            [b.tenantId, b.doc, uuid()],
          ),
        ),
      );
      const v2Object = uuid();
      await admin.query(
        "insert into preon.document_submission values ($1,$2,2,$3,'synthetic','received')",
        [a.tenantId, a.doc, v2Object],
      );
      await admin.query(
        "update preon.document set latest_received_version=2 where tenant_id=$1 and id=$2",
        [a.tenantId, a.doc],
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",
            [a.tenantId, a.doc, a.reviewer.id],
          ),
        ),
      );
      a.v2Object = v2Object;
    },
  );
  await t.test(
    "intra-tenant horizontal isolation between employees, passed-only offer attachments and retraining_completion",
    async () => {
      const passedAttach = uuid(),
        quarantinedAttach = uuid(),
        acceptanceId = uuid(),
        activationId = uuid(),
        journeyId = uuid(),
        contentId = uuid(),
        assignmentId = uuid(),
        retrainingId = uuid();
      await admin.query(
        "insert into preon.offer_attachment (tenant_id,offer_id,offer_version,id,object_id,checksum,scan_state) values ($1,$2,1,$3,$4,'ok','passed'),($1,$2,1,$5,$6,'bad','quarantined')",
        [a.tenantId, a.offer, passedAttach, uuid(), quarantinedAttach, uuid()],
      );
      await admin.query(
        "insert into preon.acceptance_evidence (tenant_id,id,hire_id,source,offer_id,offer_version,confirmed_at) values ($1,$2,$3,'internal',$4,1,now())",
        [a.tenantId, acceptanceId, a.hire, a.offer],
      );
      await admin.query(
        "insert into preon.activation values ($1,$2,$3,$4,now())",
        [a.tenantId, activationId, a.hire, acceptanceId],
      );
      await admin.query(
        "insert into preon.tenant_config values ($1,1,'{}'::jsonb,array['core'])",
        [a.tenantId],
      );
      await admin.query(
        "insert into preon.journey values ($1,$2,'Synthetic Journey')",
        [a.tenantId, journeyId],
      );
      await admin.query(
        "insert into preon.journey_version (tenant_id,journey_id,version,published_at) values ($1,$2,1,now())",
        [a.tenantId, journeyId],
      );
      await admin.query(
        "insert into preon.content values ($1,$2,'Retrain Content')",
        [a.tenantId, contentId],
      );
      await admin.query(
        "insert into preon.content_version values ($1,$2,1,'A',$3)",
        [a.tenantId, contentId, uuid()],
      );
      await admin.query(
        "insert into preon.content_approval values ($1,$2,1,$3,now())",
        [a.tenantId, contentId, a.reviewer.id],
      );
      await admin.query(
        "insert into preon.content_publication values ($1,$2,1,now())",
        [a.tenantId, contentId],
      );
      await admin.query(
        "insert into preon.assignment values ($1,$2,$3,$4,$5,1,1)",
        [a.tenantId, assignmentId, a.hire, activationId, journeyId],
      );
      await admin.query(
        "insert into preon.retraining_task values ($1,$2,$3,$4,1,now()+interval '7 days')",
        [a.tenantId, retrainingId, assignmentId, contentId],
      );
      await admin.query(
        "insert into preon.retraining_completion values ($1,$2,now())",
        [a.tenantId, retrainingId],
      );

      await run(a.owner.digest, a.tenantId, async (c) => {
        assert.deepEqual(await idList(c, "hire"), [a.hire]);
        assert.deepEqual(await idList(c, "document"), [a.doc]);
        assert.deepEqual(await idList(c, "offer"), [a.offer]);
        assert.deepEqual(await idList(c, "offer_attachment"), [passedAttach]);
        assert.equal(
          (
            await c.query(
              "select retraining_task_id from preon.retraining_completion",
            )
          ).rowCount,
          1,
        );
      });
      await run(a.colleague.digest, a.tenantId, async (c) => {
        assert.deepEqual(await idList(c, "hire"), [a.colleagueHire]);
        assert.deepEqual(await idList(c, "document"), [a.colleagueDoc]);
        assert.deepEqual(await idList(c, "offer"), []);
        assert.deepEqual(await idList(c, "offer_attachment"), []);
        assert.deepEqual(await idList(c, "assignment"), []);
        assert.equal(
          (
            await c.query(
              "select retraining_task_id from preon.retraining_completion",
            )
          ).rowCount,
          0,
        );
      });
      await denied(
        run(a.colleague.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.document_submission values ($1,$2,3,$3,'x','reserved')",
            [a.tenantId, a.doc, uuid()],
          ),
        ),
      );
    },
  );
  await t.test(
    "revoked membership blocks existing session and does not cross tenants",
    async () => {
      await admin.query(
        "update preon.membership set revoked_at=now() where tenant_id=$1 and id=$2",
        [a.tenantId, a.owner.id],
      );
      await assert.rejects(
        run(a.owner.digest, a.tenantId, () => assert.fail()),
        /session_required/,
      );
      await run(b.owner.digest, b.tenantId, async (c) =>
        assert.deepEqual(await idList(c, "document"), [b.doc]),
      );
    },
  );
  await t.test(
    "platform inventory vs tenant-scoped drafts; cross-tenant write and HR/approval/publication blocked",
    async () => {
      const digest = randomBytes(32);
      await admin.query("insert into preon.platform_role values ($1,null)", [
        a.other.identity,
      ]);
      await admin.query(
        "insert into preon.app_session (token_digest,scope,identity_id,expires_at) values ($1,'platform',$2,now()+interval '1 hour')",
        [digest, a.other.identity],
      );
      await platform.query("begin");
      try {
        await platform.query(
          "select set_config('preon.session_digest',$1,true)",
          [digest.toString("hex")],
        );
        assert.equal(
          (await platform.query("select id from preon.tenant")).rowCount,
          2,
        );
        assert.equal(
          (await platform.query("select * from preon.tenant_template"))
            .rowCount,
          0,
        );
        await platform.query("select set_config('preon.tenant',$1,true)", [
          a.tenantId,
        ]);
        await platform.query(
          "insert into preon.content values ($1,$2,'synthetic draft')",
          [a.tenantId, uuid()],
        );
        await denied(
          platform.query(
            "insert into preon.content values ($1,$2,'cross tenant')",
            [b.tenantId, uuid()],
          ),
        );
      } finally {
        await platform.query("rollback");
      }
      for (const sql of [
        "select * from preon.hire",
        "select * from preon.offer",
        "select * from preon.document_submission",
        "insert into preon.content_approval default values",
        "insert into preon.content_publication default values",
      ]) {
        await denied(platform.query(sql));
      }
      a.platformDigest = digest;
    },
  );
  await t.test(
    "workers, leased positive/revocation paths, audit separation and direct Data API database roles",
    async () => {
      for (const worker of [ai, scan, mail]) {
        for (const sql of [
          "select * from preon.offer",
          "select * from preon.tenant_audit",
          "delete from preon.platform_security_event",
          "update preon.tenant_audit set result='success'",
          "insert into preon.idempotency_record default values",
          "insert into preon.content_publication default values",
          "set role preon_migrator",
        ]) {
          await denied(worker.query(sql));
        }
      }

      // Positive + negative leased scan worker check
      const scanOutbox = uuid(),
        scanJob = uuid();
      await admin.query(
        "insert into preon.outbox (tenant_id,id,purpose,target_ref) values ($1,$2,'scan',$3)",
        [a.tenantId, scanOutbox, a.v2Object],
      );
      await admin.query(
        "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'scan',$4,'leased',now()+interval '5 minutes')",
        [a.tenantId, scanJob, scanOutbox, a.v2Object],
      );
      await scan.query("begin");
      try {
        await scan.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, scanJob],
        );
        const updated = await scan.query(
          "update preon.document_submission set scan_state='passed' where object_id=$1 returning object_id",
          [a.v2Object],
        );
        assert.equal(updated.rowCount, 1);
        await scan.query(
          "insert into preon.job_attempt (tenant_id,job_id,attempt,state) values ($1,$2,1,'success')",
          [a.tenantId, scanJob],
        );
        // Tenant B rows remain invisible to tenant A scan lease
        assert.equal(
          (
            await scan.query(
              "select object_id from preon.document_submission where tenant_id=$1",
              [b.tenantId],
            )
          ).rowCount,
          0,
        );
      } finally {
        await scan.query("rollback");
      }

      // Positive + negative leased mail worker check (including outbox/job composite FK)
      const mailTarget = uuid(),
        mailOutbox = uuid(),
        mailJob = uuid();
      await admin.query(
        "insert into preon.outbox (tenant_id,id,purpose,target_ref) values ($1,$2,'mail',$3)",
        [a.tenantId, mailOutbox, mailTarget],
      );
      await denied(
        admin.query(
          "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'mail',$4,'leased',now()+interval '5 minutes')",
          [a.tenantId, uuid(), mailOutbox, uuid()],
        ),
        "23503",
      );
      await admin.query(
        "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'mail',$4,'leased',now()+interval '5 minutes')",
        [a.tenantId, mailJob, mailOutbox, mailTarget],
      );
      await mail.query("begin");
      try {
        await mail.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, mailJob],
        );
        assert.equal(
          (await mail.query("select id from preon.outbox")).rowCount,
          1,
        );
        await mail.query("update preon.job set state='success' where id=$1", [
          mailJob,
        ]);
        await mail.query(
          "insert into preon.job_attempt (tenant_id,job_id,attempt,state) values ($1,$2,1,'sent')",
          [a.tenantId, mailJob],
        );
      } finally {
        await mail.query("rollback");
      }
      await denied(mail.query("select * from preon.document_submission"));
      await denied(mail.query("select * from preon.education_source"));

      // Positive + revocation + superseding-revision AI worker check
      const sourceId = uuid(),
        aiOutbox = uuid(),
        aiJob = uuid();
      await admin.query(
        "insert into preon.education_source values ($1,$2,1,'education',$3)",
        [a.tenantId, sourceId, uuid()],
      );
      await admin.query(
        "insert into preon.source_approval values ($1,$2,1,1,'generate_education','content_draft',null)",
        [a.tenantId, sourceId],
      );
      await admin.query(
        "insert into preon.outbox (tenant_id,id,purpose,target_ref) values ($1,$2,'ai',$3)",
        [a.tenantId, aiOutbox, sourceId],
      );
      await admin.query(
        "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'ai',$4,'leased',now()+interval '5 minutes')",
        [a.tenantId, aiJob, aiOutbox, sourceId],
      );
      await admin.query(
        "insert into preon.ai_job_source values ($1,$2,'ai',$3,1,1)",
        [a.tenantId, aiJob, sourceId],
      );
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        assert.equal(
          (await ai.query("select id from preon.education_source")).rowCount,
          1,
        );
        await ai.query("insert into preon.ai_job_draft values ($1,$2,$3)", [
          a.tenantId,
          aiJob,
          uuid(),
        ]);
      } finally {
        await ai.query("rollback");
      }
      // Revoke approval -> AI worker immediately sees 0 rows and cannot write draft
      await admin.query(
        "update preon.source_approval set revoked_at=now() where tenant_id=$1 and source_id=$2 and revision=1",
        [a.tenantId, sourceId],
      );
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        assert.equal(
          (await ai.query("select id from preon.education_source")).rowCount,
          0,
        );
        await denied(
          ai.query("insert into preon.ai_job_draft values ($1,$2,$3)", [
            a.tenantId,
            aiJob,
            uuid(),
          ]),
        );
      } finally {
        await ai.query("rollback");
      }

      // Tenant + platform audit separation and append-only enforcement
      const writer = await login("preon_audit_writer"),
        reader = await login("preon_audit_reader");
      await writer.query(
        "insert into preon.platform_security_event (correlation_id,action,result) values ($1,'session.denied','denied')",
        [uuid()],
      );
      assert.equal(
        (await reader.query("select * from preon.platform_security_event"))
          .rowCount,
        1,
      );
      await denied(writer.query("select * from preon.platform_security_event"));
      await denied(reader.query("delete from preon.platform_security_event"));

      // tenant_audit requires tenant context and isolates A vs B
      await denied(
        writer.query(
          "insert into preon.tenant_audit (tenant_id,correlation_id,action,result) values ($1,$2,'doc.read','denied')",
          [a.tenantId, uuid()],
        ),
      );
      await writer.query("begin");
      try {
        await writer.query("select set_config('preon.tenant',$1,true)", [
          a.tenantId,
        ]);
        await writer.query(
          "insert into preon.tenant_audit (tenant_id,correlation_id,action,result) values ($1,$2,'doc.read','denied')",
          [a.tenantId, uuid()],
        );
        await writer.query("commit");
      } catch (err) {
        await writer.query("rollback");
        throw err;
      }
      await writer.query("begin");
      try {
        await writer.query("select set_config('preon.tenant',$1,true)", [
          a.tenantId,
        ]);
        await denied(
          writer.query(
            "insert into preon.tenant_audit (tenant_id,correlation_id,action,result) values ($1,$2,'doc.read','denied')",
            [b.tenantId, uuid()],
          ),
        );
      } finally {
        await writer.query("rollback");
      }
      assert.equal(
        (await reader.query("select id from preon.tenant_audit")).rowCount,
        0,
      );
      await reader.query("begin");
      try {
        await reader.query("select set_config('preon.tenant',$1,true)", [
          a.tenantId,
        ]);
        assert.equal(
          (await reader.query("select id from preon.tenant_audit")).rowCount,
          1,
        );
        await reader.query("select set_config('preon.tenant',$1,true)", [
          b.tenantId,
        ]);
        assert.equal(
          (await reader.query("select id from preon.tenant_audit")).rowCount,
          0,
        );
      } finally {
        await reader.query("rollback");
      }
      await denied(reader.query("delete from preon.tenant_audit"));
      await denied(
        reader.query("update preon.tenant_audit set result='success'"),
      );

      // Portal actor can insert own tenant_audit only and never read/update/delete
      await run(a.reviewer.digest, a.tenantId, async (c) => {
        await c.query(
          "insert into preon.tenant_audit (tenant_id,correlation_id,actor_ref,action,result) values ($1,$2,$3,'doc.review','success')",
          [a.tenantId, uuid(), a.reviewer.identity],
        );
      });
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.tenant_audit (tenant_id,correlation_id,actor_ref,action,result) values ($1,$2,$3,'doc.review','success')",
            [a.tenantId, uuid(), a.other.identity],
          ),
        ),
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query("select id from preon.tenant_audit"),
        ),
      );

      // Global identity deactivation blocks both portal and platform sessions
      await admin.query(
        "update preon.identity set status='inactive' where id=$1",
        [a.other.identity],
      );
      assert.equal(
        (
          await auth.query("select * from preon_private.resolve_session($1)", [
            a.other.digest,
          ])
        ).rowCount,
        0,
      );
      assert.equal(
        (
          await auth.query("select * from preon_private.resolve_session($1)", [
            a.platformDigest,
          ])
        ).rowCount,
        0,
      );

      // Direct Data API roles and PUBLIC schema/function privilege audit
      for (const role of ["anon", "authenticated"]) {
        const client = await login(role);
        await denied(client.query("select * from preon.tenant"));
        await denied(
          client.query("select * from preon_private.resolve_session($1)", [
            a.reviewer.digest,
          ]),
        );
        await denied(client.query("set role preon_portal"));
      }
      for (const grantee of ["public", "anon", "authenticated"]) {
        const priv = await one(
          admin,
          `select
          has_schema_privilege($1, 'preon', 'USAGE') as preon_usage,
          has_schema_privilege($1, 'preon_private', 'USAGE') as private_usage,
          has_function_privilege($1, 'preon_private.resolve_session(bytea)', 'EXECUTE') as resolve_exec,
          has_function_privilege($1, 'preon_private.actor()', 'EXECUTE') as actor_exec`,
          [grantee],
        );
        assert.deepEqual(priv, {
          preon_usage: false,
          private_usage: false,
          resolve_exec: false,
          actor_exec: false,
        });
      }
    },
  );
  await t.test(
    "AUD71-01: expired worker leases block reads/writes and workers cannot self-extend lease_until",
    async () => {
      // AI job: active lease succeeds for read/draft/state update, but lease_until update is denied
      const aiSource = uuid(),
        aiOutbox = uuid(),
        aiJob = uuid();
      await admin.query(
        "insert into preon.education_source values ($1,$2,1,'education',$3)",
        [a.tenantId, aiSource, uuid()],
      );
      await admin.query(
        "insert into preon.source_approval values ($1,$2,1,1,'generate_education','content_draft',null)",
        [a.tenantId, aiSource],
      );
      await admin.query(
        "insert into preon.outbox (tenant_id,id,purpose,target_ref) values ($1,$2,'ai',$3)",
        [a.tenantId, aiOutbox, aiSource],
      );
      await admin.query(
        "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'ai',$4,'leased',now()+interval '5 minutes')",
        [a.tenantId, aiJob, aiOutbox, aiSource],
      );
      await admin.query(
        "insert into preon.ai_job_source values ($1,$2,'ai',$3,1,1)",
        [a.tenantId, aiJob, aiSource],
      );
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        assert.equal(
          (await ai.query("select id from preon.education_source")).rowCount,
          1,
        );
        await ai.query("insert into preon.ai_job_draft values ($1,$2,$3)", [
          a.tenantId,
          aiJob,
          uuid(),
        ]);
        assert.equal(
          (
            await ai.query("update preon.job set state='success' where id=$1", [
              aiJob,
            ])
          ).rowCount,
          1,
        );
      } finally {
        await ai.query("rollback");
      }
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        await denied(
          ai.query(
            "update preon.job set lease_until=now()+interval '1 year' where id=$1",
            [aiJob],
          ),
        );
      } finally {
        await ai.query("rollback");
      }

      // Expire AI lease -> source SELECT, draft INSERT, job_attempt INSERT, and bare/filtered job UPDATE blocked
      await admin.query(
        "update preon.job set lease_until=now()-interval '1 hour' where tenant_id=$1 and id=$2",
        [a.tenantId, aiJob],
      );
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        assert.equal((await ai.query("select id from preon.job")).rowCount, 0);
        assert.equal(
          (await ai.query("select id from preon.education_source")).rowCount,
          0,
        );
        assert.equal(
          (await ai.query("update preon.job set state='success'")).rowCount,
          0,
        );
        await denied(
          ai.query("insert into preon.ai_job_draft values ($1,$2,$3)", [
            a.tenantId,
            aiJob,
            uuid(),
          ]),
        );
      } finally {
        await ai.query("rollback");
      }
      await ai.query("begin");
      try {
        await ai.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, aiJob],
        );
        await denied(
          ai.query(
            "insert into preon.job_attempt (tenant_id,job_id,attempt,state) values ($1,$2,1,'failed')",
            [a.tenantId, aiJob],
          ),
        );
      } finally {
        await ai.query("rollback");
      }

      // Expired scan & mail jobs + self-renewal denial
      const scanOutbox = uuid(),
        scanJob = uuid(),
        mailTarget = uuid(),
        mailOutbox = uuid(),
        mailJob = uuid();
      await admin.query(
        "insert into preon.outbox (tenant_id,id,purpose,target_ref) values ($1,$2,'scan',$3),($1,$4,'mail',$5)",
        [a.tenantId, scanOutbox, a.v2Object, mailOutbox, mailTarget],
      );
      await admin.query(
        "insert into preon.job (tenant_id,id,outbox_id,purpose,target_ref,state,lease_until) values ($1,$2,$3,'scan',$4,'leased',now()-interval '1 hour'),($1,$5,$6,'mail',$7,'leased',now()-interval '1 hour')",
        [
          a.tenantId,
          scanJob,
          scanOutbox,
          a.v2Object,
          mailJob,
          mailOutbox,
          mailTarget,
        ],
      );
      await scan.query("begin");
      try {
        await scan.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, scanJob],
        );
        assert.equal(
          (
            await scan.query(
              "select object_id from preon.document_submission where object_id=$1",
              [a.v2Object],
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (
            await scan.query(
              "update preon.document_submission set scan_state='passed' where object_id=$1",
              [a.v2Object],
            )
          ).rowCount,
          0,
        );
        assert.equal(
          (await scan.query("update preon.job set state='success'")).rowCount,
          0,
        );
        await denied(
          scan.query(
            "update preon.job set lease_until=now()+interval '1 year' where id=$1",
            [scanJob],
          ),
        );
      } finally {
        await scan.query("rollback");
      }
      await mail.query("begin");
      try {
        await mail.query(
          "select set_config('preon.tenant',$1,true), set_config('preon.job',$2,true)",
          [a.tenantId, mailJob],
        );
        assert.equal(
          (await mail.query("select id from preon.outbox")).rowCount,
          0,
        );
        assert.equal(
          (await mail.query("update preon.job set state='success'")).rowCount,
          0,
        );
        await denied(
          mail.query(
            "update preon.job set lease_until=now()+interval '1 year' where id=$1",
            [mailJob],
          ),
        );
      } finally {
        await mail.query("rollback");
      }
    },
  );
  await t.test(
    "AUD71-02 & AUD71-03: draft-only journey_version writes, immutable published children and actor-bound content_approval",
    async () => {
      const journeyId = uuid(),
        spaceId = uuid(),
        zoneId = uuid(),
        objId = uuid(),
        stage1 = uuid(),
        act1 = uuid(),
        act2 = uuid(),
        contentId = uuid();
      await run(a.reviewer.digest, a.tenantId, async (c) => {
        await c.query("insert into preon.space_version values ($1,$2,1,'HQ')", [
          a.tenantId,
          spaceId,
        ]);
        await c.query(
          "insert into preon.space_zone values ($1,$2,1,$3,'Lobby')",
          [a.tenantId, spaceId, zoneId],
        );
        await c.query(
          "insert into preon.space_object values ($1,$2,1,$3,$4,'Desk')",
          [a.tenantId, spaceId, objId, zoneId],
        );
        await c.query("insert into preon.journey values ($1,$2,'Draftable')", [
          a.tenantId,
          journeyId,
        ]);
        // Draft version creation and child authoring succeed while published_at is null
        await c.query(
          "insert into preon.journey_version (tenant_id,journey_id,version,space_id,space_version) values ($1,$2,1,$3,1)",
          [a.tenantId, journeyId, spaceId],
        );
        await c.query(
          "insert into preon.journey_stage values ($1,$2,1,$3,'Day 1')",
          [a.tenantId, journeyId, stage1],
        );
        await c.query(
          "insert into preon.journey_activity (tenant_id,journey_id,journey_version,activity_id,stage_id,required,release_rule,completion_rule) values ($1,$2,1,$3,$4,true,'immediate','manual'),($1,$2,1,$5,$4,false,'immediate','manual')",
          [a.tenantId, journeyId, act1, stage1, act2],
        );
        await c.query(
          "insert into preon.activity_prerequisite values ($1,$2,1,$3,$4)",
          [a.tenantId, journeyId, act2, act1],
        );
        await c.query(
          "insert into preon.space_activity_link values ($1,$2,1,$3,$4,1,$5)",
          [a.tenantId, spaceId, objId, journeyId, act1],
        );
        // Content setup for AUD71-03
        await c.query("insert into preon.content values ($1,$2,'Guide')", [
          a.tenantId,
          contentId,
        ]);
        await c.query(
          "insert into preon.content_version values ($1,$2,1,'A',$3)",
          [a.tenantId, contentId, uuid()],
        );
      });

      // AUD71-02: direct published_at insert is denied (column privilege)
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.journey_version (tenant_id,journey_id,version,published_at) values ($1,$2,2,now())",
            [a.tenantId, journeyId],
          ),
        ),
      );

      // Publish v1 via privileged migrator/admin path -> post-publish child inserts are denied
      await admin.query(
        "update preon.journey_version set published_at=now() where tenant_id=$1 and journey_id=$2 and version=1",
        [a.tenantId, journeyId],
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.journey_stage values ($1,$2,1,$3,'Post-publish stage')",
            [a.tenantId, journeyId, uuid()],
          ),
        ),
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.journey_activity (tenant_id,journey_id,journey_version,activity_id,stage_id,required,release_rule,completion_rule) values ($1,$2,1,$3,$4,true,'immediate','manual')",
            [a.tenantId, journeyId, uuid(), stage1],
          ),
        ),
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.activity_prerequisite values ($1,$2,1,$3,$4)",
            [a.tenantId, journeyId, act1, act2],
          ),
        ),
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.space_activity_link values ($1,$2,1,$3,$4,1,$5)",
            [a.tenantId, spaceId, objId, journeyId, act2],
          ),
        ),
      );

      // AUD71-03: forged approved_by (employee or other admin) is denied; own membership_id succeeds
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.content_approval values ($1,$2,1,$3,now())",
            [a.tenantId, contentId, a.owner.id],
          ),
        ),
      );
      await denied(
        run(a.reviewer.digest, a.tenantId, (c) =>
          c.query(
            "insert into preon.content_approval values ($1,$2,1,$3,now())",
            [a.tenantId, contentId, a.other.id],
          ),
        ),
      );
      await run(a.reviewer.digest, a.tenantId, (c) =>
        c.query(
          "insert into preon.content_approval values ($1,$2,1,$3,now())",
          [a.tenantId, contentId, a.reviewer.id],
        ),
      );
    },
  );
  await t.test(
    "AUD71-04: supabase.test.mjs parent preflight aborts on existing preon schema with zero mutations",
    async () => {
      const existing = await startDatabase(t);
      await migrate(existing.admin);
      const dbUrl = new URL(
        `postgresql://postgres@127.0.0.1:${existing.port}/postgres`,
      );
      dbUrl.password = existing.admin.options.password;
      const supabaseTestPath = fileURLToPath(
        new URL("./supabase.test.mjs", import.meta.url),
      );
      const closedPort = await freePort();
      const childEnv = {
        ...process.env,
        PREON_DB: dbUrl.href,
        PREON_URL: `http://127.0.0.1:${closedPort}`,
        PREON_ANON: "SYNTHETIC_PLACEHOLDER",
        PREON_SERVICE: "SYNTHETIC_PLACEHOLDER",
      };
      delete childEnv.NODE_TEST_CONTEXT;
      await assert.rejects(
        execFileAsync(process.execPath, ["--test", supabaseTestPath], {
          env: childEnv,
          timeout: 45000,
        }),
        (err) => {
          assert.match(
            `${err.stdout ?? ""}${err.stderr ?? ""}`,
            /Expected a fresh isolated local database/,
          );
          return true;
        },
      );
      assert.equal(
        (
          await one(
            existing.admin,
            "select count(*)::int as n from preon.tenant",
          )
        ).n,
        0,
      );
      assert.equal(
        (
          await one(
            existing.admin,
            "select count(*)::int as n from pg_roles where rolname like 'synthetic_%'",
          )
        ).n,
        0,
      );
    },
  );
});
