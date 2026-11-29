import assert from "node:assert/strict";
import { randomBytes, randomUUID as uuid } from "node:crypto";
import test from "node:test";
import { migrate } from "../../dist/db/migrate.js";
import { withTenantSession } from "../../dist/db/transaction.js";
import { startDatabase } from "./local-postgres.mjs";

const one = async (db, sql, args) => (await db.query(sql,args)).rows[0];
const denied = (run,code="42501") => assert.rejects(run, {code});
const idList = async (db,table) => (await db.query("select id from preon."+table+" order by id")).rows.map(r=>r.id);

async function tenant(db,slug) {
  const tenantId=uuid(), hire=uuid(), doc=uuid(), req=uuid(), offer=uuid();
  await db.query("insert into preon.tenant values ($1,$2,'active')",[tenantId,slug]);
  async function member(role) {
    const id=uuid(),identity=uuid(),digest=randomBytes(32);
    await db.query("insert into preon.identity values ($1,'synthetic',$2,'active')",[identity,uuid()]);
    await db.query("insert into preon.membership values ($1,$2,$3,$4,null)",[tenantId,id,identity,role]);
    await db.query("insert into preon.app_session (token_digest,scope,identity_id,tenant_id,membership_id,expires_at) values ($1,'portal',$2,$3,$4,now()+interval '1 hour')",[digest,identity,tenantId,id]);
    return {id,identity,digest};
  }
  const owner=await member("employee"), reviewer=await member("company_admin"), other=await member("company_admin");
  await db.query("insert into preon.hire values ($1,$2,'active',null)",[tenantId,hire]);
  await db.query("insert into preon.hire_membership values ($1,$2,$3)",[tenantId,hire,owner.id]);
  await db.query("insert into preon.document_requirement (tenant_id,id,required,status) values ($1,$2,true,'active')",[tenantId,req]);
  await db.query("insert into preon.document (tenant_id,id,hire_id,requirement_id) values ($1,$2,$3,$4)",[tenantId,doc,hire,req]);
  await db.query("insert into preon.document_reviewer_scope values ($1,$2,$3)",[tenantId,doc,reviewer.id]);
  await db.query("insert into preon.document_submission values ($1,$2,1,$3,'synthetic','passed')",[tenantId,doc,uuid()]);
  await db.query("update preon.document set latest_received_version=1,latest_reviewable_version=1 where tenant_id=$1",[tenantId]);
  await db.query("insert into preon.offer (tenant_id,id,hire_id) values ($1,$2,$3)",[tenantId,offer,hire]);
  await db.query("insert into preon.offer_version values ($1,$2,1,$3,$4,now()+interval '1 day')",[tenantId,offer,hire,uuid()]);
  const restricted=randomBytes(32);
  await db.query("insert into preon.app_session (token_digest,scope,identity_id,tenant_id,recipient_hire_id,offer_id,offer_version,expires_at) values ($1,'offer',$2,$3,$4,$5,1,now()+interval '1 hour')",[restricted,owner.identity,tenantId,hire,offer]);
  return {tenantId,hire,doc,owner,reviewer,other,offer,restricted};
}

test("W0-2 · isolated PostgreSQL",async t=>{
  const {admin,secondAdmin,login}=await startDatabase(t);
  await admin.query("create role anon; create role authenticated");
  await t.test("empty bootstrap, serialized rerun, checksums and FORCE RLS on every business table",async()=>{
    const runs=await Promise.all([migrate(admin),migrate(secondAdmin())]);
    assert.deepEqual(runs.map(x=>x.length).sort(),[0,6]);
    assert.equal((await one(admin,"select count(*)::int as n from preon.ojt_catalog")).n,28);
    assert.deepEqual((await admin.query("select relname from pg_class where relnamespace='preon'::regnamespace and relkind='r' and (not relrowsecurity or not relforcerowsecurity or relowner <> 'preon_migrator'::regrole)")).rows,[]);
    assert.deepEqual((await admin.query("select rolname from pg_roles where left(rolname,6)='preon_' and (rolsuper or rolbypassrls or rolcanlogin or rolcreaterole or rolcreatedb)")).rows,[]);
    const entry=await one(admin,"select name,checksum from preon_private.migration where name like '0004%'");
    await admin.query("update preon_private.migration set checksum='invalid' where name=$1",[entry.name]);
    await assert.rejects(migrate(admin),/checksum mismatch/);
    await admin.query("update preon_private.migration set checksum=$2 where name=$1",[entry.name,entry.checksum]);
  });
  const auth=await login("preon_auth"),portal=await login("preon_portal"),platform=await login("preon_platform");
  const a=await tenant(admin,"synthetic-a"),b=await tenant(admin,"synthetic-b");
  const run=(digest,tId,fn)=>withTenantSession(auth,portal,digest,tId,fn);
  await t.test("auth-only digest resolution, three scope shapes and cross-tenant constraints",async()=>{
    const session=await one(auth,"select * from preon_private.resolve_session($1)",[a.owner.digest]);
    assert.equal(session.membership_id,a.owner.id);
    assert.equal(session.hire_id,a.hire);
    assert.equal((await auth.query("select * from preon_private.resolve_session($1)",[randomBytes(32)])).rowCount,0);
    await denied(auth.query("select * from preon.app_session"));
    await denied(auth.query("set role preon_portal"));
    await denied(portal.query("select * from preon_private.resolve_session($1)",[a.owner.digest]));
    for(const scope of ["portal","offer","platform"]) {
      await denied(admin.query("insert into preon.app_session (token_digest,scope,tenant_id,identity_id,expires_at) values ($1,$2,$3,$4,now())",[randomBytes(32),scope,a.tenantId,a.owner.identity]),"23514");
    }
    await denied(admin.query("insert into preon.document_reviewer_scope values ($1,$2,$3)",[a.tenantId,a.doc,b.reviewer.id]),"23503");
  });
  await t.test("same PID after commit, rollback and missing context; request tenant mismatch fails before callback",async()=>{
    const pid=async db=>(await one(db,"select pg_backend_pid() as pid")).pid;
    const id=await pid(portal);
    assert.deepEqual(await idList(portal,"document"),[]);
    for(const data of [a,b]) {
      await run(data.owner.digest,data.tenantId,async c=>{
        assert.equal(await pid(c),id);
        assert.deepEqual(await idList(c,"document"),[data.doc]);
        assert.equal((await c.query("select * from preon.document where tenant_id=$1",[data===a?b.tenantId:a.tenantId])).rowCount,0);
      });
      assert.deepEqual(await idList(portal,"document"),[]);
      await assert.rejects(run(data.owner.digest,data.tenantId,async c=>{
        assert.equal(await pid(c),id); throw new Error("synthetic rollback");
      }),/synthetic rollback/);
      assert.deepEqual(await idList(portal,"document"),[]);
      assert.equal((await one(portal,"select nullif(current_setting('preon.session_digest',true),'') is null as cleared")).cleared,true);
    }
    assert.equal(await pid(portal),id);
    await assert.rejects(run(a.owner.digest,b.tenantId,()=>assert.fail()),/access_denied/);
  });
  await t.test("document owner, assigned reviewer, unassigned admin and offer-only session",async()=>{
    await run(a.reviewer.digest,a.tenantId,async c=>{
      assert.deepEqual(await idList(c,"document"),[a.doc]);
      await c.query("insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",[a.tenantId,a.doc,a.reviewer.id]);
    });
    await run(a.other.digest,a.tenantId,async c=>{
      assert.deepEqual(await idList(c,"document"),[]);
      assert.equal((await c.query("select object_id from preon.document_submission")).rowCount,0);
    });
    await denied(run(a.other.digest,a.tenantId,c=>c.query("insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",[a.tenantId,a.doc,a.other.id])));
    await run(a.restricted,a.tenantId,async c=>{
      assert.deepEqual(await idList(c,"offer"),[a.offer]);
      assert.deepEqual(await idList(c,"document"),[]);
      assert.equal((await c.query("select * from preon.ojt_catalog")).rowCount,0);
    });
    await denied(run(a.owner.digest,a.tenantId,c=>c.query("insert into preon.document_submission values ($1,$2,2,$3,'test','reserved')",[b.tenantId,b.doc,uuid()])));
    await admin.query("insert into preon.document_submission values ($1,$2,2,$3,'synthetic','received')",[a.tenantId,a.doc,uuid()]);
    await admin.query("update preon.document set latest_received_version=2 where tenant_id=$1 and id=$2",[a.tenantId,a.doc]);
    await denied(run(a.reviewer.digest,a.tenantId,c=>c.query("insert into preon.document_review (tenant_id,document_id,version,membership_id,outcome) values ($1,$2,1,$3,'approved')",[a.tenantId,a.doc,a.reviewer.id])));
  });
  await t.test("revoked membership blocks existing session and does not cross tenants",async()=>{
    await admin.query("update preon.membership set revoked_at=now() where tenant_id=$1 and id=$2",[a.tenantId,a.owner.id]);
    await assert.rejects(run(a.owner.digest,a.tenantId,()=>assert.fail()),/session_required/);
    await run(b.owner.digest,b.tenantId,async c=>assert.deepEqual(await idList(c,"document"),[b.doc]));
  });
  await t.test("platform inventory vs tenant-scoped drafts; HR, approval and publication grants absent",async()=>{
    const digest=randomBytes(32);
    await admin.query("insert into preon.platform_role values ($1,null)",[a.other.identity]);
    await admin.query("insert into preon.app_session (token_digest,scope,identity_id,expires_at) values ($1,'platform',$2,now()+interval '1 hour')",[digest,a.other.identity]);
    await platform.query("begin");
    try {
      await platform.query("select set_config('preon.session_digest',$1,true)",[digest.toString("hex")]);
      assert.equal((await platform.query("select id from preon.tenant")).rowCount,2);
      assert.equal((await platform.query("select * from preon.tenant_template")).rowCount,0);
      await platform.query("select set_config('preon.tenant',$1,true)",[a.tenantId]);
      await platform.query("insert into preon.content values ($1,$2,'synthetic draft')",[a.tenantId,uuid()]);
    } finally {await platform.query("rollback");}
    for(const sql of ["select * from preon.hire","select * from preon.offer","select * from preon.document_submission","insert into preon.content_approval default values","insert into preon.content_publication default values"]) await denied(platform.query(sql));
  });
  await t.test("workers, audit separation and direct Data API database roles",async()=>{
    for(const capability of ["preon_ai","preon_scan","preon_mail"]) {
      const worker=await login(capability);
      for(const sql of ["select * from preon.offer","select * from preon.tenant_audit","delete from preon.platform_security_event","update preon.tenant_audit set result='success'","insert into preon.idempotency_record default values","insert into preon.content_publication default values","set role preon_migrator"]) await denied(worker.query(sql));
    }
    const writer=await login("preon_audit_writer"),reader=await login("preon_audit_reader");
    await writer.query("insert into preon.platform_security_event (correlation_id,action,result) values ($1,'session.denied','denied')",[uuid()]);
    assert.equal((await reader.query("select * from preon.platform_security_event")).rowCount,1);
    await denied(writer.query("select * from preon.platform_security_event"));
    await denied(reader.query("delete from preon.platform_security_event"));
    for(const role of ["anon","authenticated"]) {
      const client=await login(role);
      await denied(client.query("select * from preon.tenant"));
      await denied(client.query("select * from preon_private.resolve_session($1)",[a.reviewer.digest]));
      await denied(client.query("set role preon_portal"));
    }
  });
});
