import assert from "node:assert/strict";
import { randomBytes, randomUUID as uuid } from "node:crypto";
import process from "node:process";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { URL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";
import { migrate } from "../../dist/db/migrate.js";
import { withTenantSession } from "../../dist/db/transaction.js";

const secret = () => randomBytes(24).toString("hex");
const one = async (db, sql, args) => (await db.query(sql, args)).rows[0];
const denied = (run, code = "42501") => assert.rejects(run, { code });

function readLocalSupabaseConfig() {
  const rawStatus = process.env.PREON_SUPABASE_STATUS_JSON
    ? JSON.parse(process.env.PREON_SUPABASE_STATUS_JSON)
    : {};
  const dbUrl = process.env.PREON_DB ?? rawStatus.DB_URL ?? "";
  const apiUrl = process.env.PREON_URL ?? rawStatus.API_URL ?? "";
  const anonKey = process.env.PREON_ANON ?? rawStatus.ANON_KEY ?? "";
  const serviceKey =
    process.env.PREON_SERVICE ?? rawStatus.SERVICE_ROLE_KEY ?? "";
  if (!dbUrl || !apiUrl || !anonKey || !serviceKey) {
    throw new Error(
      "Local Supabase integration requires PREON_DB, PREON_URL, PREON_ANON, and PREON_SERVICE (or PREON_SUPABASE_STATUS_JSON) pointing to a fresh isolated loopback Supabase CLI stack.",
    );
  }
  const parsedDb = new URL(dbUrl);
  const parsedApi = new URL(apiUrl);
  const isLoopback = (host) => host === "127.0.0.1" || host === "localhost";
  if (
    parsedDb.protocol !== "postgresql:" &&
    parsedDb.protocol !== "postgres:"
  ) {
    throw new Error("PREON_DB must use postgresql:// scheme");
  }
  if (!isLoopback(parsedDb.hostname) || !isLoopback(parsedApi.hostname)) {
    throw new Error(
      "Refusing non-loopback Supabase endpoint; use an isolated local CLI stack only.",
    );
  }
  return {
    parsedDb,
    apiUrl: parsedApi.toString().replace(/\/$/, ""),
    anonKey,
    serviceKey,
  };
}

function trackPool(pool) {
  let liveClients = 0;
  let drainResolve = null;
  pool.on("connect", () => {
    liveClients += 1;
  });
  pool.on("remove", () => {
    liveClients = Math.max(0, liveClients - 1);
    if (liveClients === 0 && drainResolve) {
      drainResolve();
      drainResolve = null;
    }
  });
  return async () => {
    await pool.end();
    if (liveClients > 0) {
      await Promise.race([
        new Promise((resolve) => {
          drainResolve = resolve;
        }),
        delay(3000),
      ]);
    }
  };
}

test("W0-2 · local Supabase PostgreSQL & PostgREST Data API isolation", async (t) => {
  const { parsedDb, apiUrl, anonKey, serviceKey } = readLocalSupabaseConfig();
  const closePools = [];
  const createPool = (user, password) => {
    const pool = new pg.Pool({
      host: parsedDb.hostname,
      port: Number(parsedDb.port || "54322"),
      database: parsedDb.pathname.replace(/^\//, "") || "postgres",
      user,
      password,
      max: 1,
      connectionTimeoutMillis: 5000,
      options: "-c statement_timeout=10000",
    });
    closePools.push(trackPool(pool));
    return pool;
  };
  t.after(async () => {
    for (const closePool of closePools) {
      await closePool();
    }
  });

  const adminUser = decodeURIComponent(parsedDb.username || "postgres");
  const adminPassword = decodeURIComponent(parsedDb.password || "postgres");
  const admin = createPool(adminUser, adminPassword);
  const secondAdmin = createPool(adminUser, adminPassword);

  const login = async (capability) => {
    if (
      !/^(preon_(portal|platform|auth|scan|mail|ai|audit_writer|audit_reader))$/.test(
        capability,
      )
    ) {
      throw new Error("Unexpected capability: " + capability);
    }
    const roleName = `synthetic_${capability}_${randomBytes(4).toString("hex")}`;
    const credential = secret();
    await admin.query(
      `create role ${roleName} login nosuperuser nobypassrls password '${credential}' in role ${capability}`,
    );
    return createPool(roleName, credential);
  };

  // Fail-closed parent preflight: reject non-fresh DB before any role/fixture writes (AUD71-04).
  const existingSchema = await one(
    admin,
    "select to_regnamespace('preon') is not null as exists",
  );
  assert.equal(
    existingSchema.exists,
    false,
    "Expected a fresh isolated local database without preon schema",
  );

  let bootstrapVerified = false;
  await t.test(
    "fresh Supabase DB bootstrap, serialized rerun, FORCE RLS and NOBYPASSRLS roles",
    async () => {
      const present = await one(
        admin,
        "select to_regnamespace('preon') is not null as exists",
      );
      assert.equal(
        present.exists,
        false,
        "Expected a fresh local Supabase CLI database without preon schema",
      );
      const runs = await Promise.all([migrate(admin), migrate(secondAdmin)]);
      assert.deepEqual(runs.map((r) => r.length).sort(), [0, 6]);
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
      bootstrapVerified = true;
    },
  );
  assert.equal(
    bootstrapVerified,
    true,
    "Bootstrap failed; refusing fixture writes",
  );

  const auth = await login("preon_auth");
  const portal = await login("preon_portal");
  const tenantA = uuid();
  const tenantB = uuid();
  const hireA = uuid();
  const hireB = uuid();
  const digestA = randomBytes(32);
  const digestB = randomBytes(32);

  for (const [tId, slug, hireId, digest] of [
    [tenantA, "supabase-a", hireA, digestA],
    [tenantB, "supabase-b", hireB, digestB],
  ]) {
    const identityId = uuid();
    const memberId = uuid();
    await admin.query("insert into preon.tenant values ($1,$2,'active')", [
      tId,
      slug,
    ]);
    await admin.query(
      "insert into preon.identity values ($1,'synthetic',$2,'active')",
      [identityId, uuid()],
    );
    await admin.query(
      "insert into preon.membership values ($1,$2,$3,'employee',null)",
      [tId, memberId, identityId],
    );
    await admin.query("insert into preon.hire values ($1,$2,'active',null)", [
      tId,
      hireId,
    ]);
    await admin.query("insert into preon.hire_membership values ($1,$2,$3)", [
      tId,
      hireId,
      memberId,
    ]);
    await admin.query(
      "insert into preon.app_session (token_digest,scope,identity_id,tenant_id,membership_id,expires_at) values ($1,'portal',$2,$3,$4,now()+interval '1 hour')",
      [digest, identityId, tId, memberId],
    );
  }

  await t.test(
    "tenant isolation, missing-context default deny and same-PID pool reuse on Supabase PG",
    async () => {
      const pid = async (db) =>
        (await one(db, "select pg_backend_pid() as pid")).pid;
      const basePid = await pid(portal);
      assert.equal(
        (await portal.query("select id from preon.hire")).rowCount,
        0,
      );
      await withTenantSession(auth, portal, digestA, tenantA, async (c) => {
        assert.equal(await pid(c), basePid);
        assert.deepEqual(
          (await c.query("select id from preon.hire")).rows.map((r) => r.id),
          [hireA],
        );
      });
      assert.equal(
        (await portal.query("select id from preon.hire")).rowCount,
        0,
      );
      await assert.rejects(
        withTenantSession(auth, portal, digestB, tenantB, async (c) => {
          assert.equal(await pid(c), basePid);
          throw new Error("synthetic supabase rollback");
        }),
        /synthetic supabase rollback/,
      );
      assert.equal(
        (await portal.query("select id from preon.hire")).rowCount,
        0,
      );
      await assert.rejects(
        withTenantSession(auth, portal, digestA, tenantB, () => assert.fail()),
        /access_denied/,
      );
      await denied(auth.query("select * from preon.app_session"));
    },
  );

  await t.test(
    "PostgREST HTTP Data API blocks anon and authenticated GoTrue JWT access to preon schemas",
    async () => {
      const service = createClient(apiUrl, serviceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      });
      const anonClient = createClient(apiUrl, anonKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      });
      const email = `w02-${randomBytes(4).toString("hex")}@preon.example.test`;
      const password = secret();
      const created = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      assert.equal(created.error, null);
      const signedIn = await anonClient.auth.signInWithPassword({
        email,
        password,
      });
      assert.equal(signedIn.error, null);
      const userJwt = signedIn.data.session?.access_token;
      assert.ok(userJwt);

      const authHeaders = [
        {
          label: "anon",
          headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
        },
        {
          label: "authenticated",
          headers: { apikey: anonKey, Authorization: `Bearer ${userJwt}` },
        },
      ];
      const probes = [
        { path: "/rest/v1/tenant?select=*", profile: "preon" },
        { path: "/rest/v1/hire?select=*", profile: "preon" },
        { path: "/rest/v1/app_session?select=*", profile: "preon" },
        {
          path: "/rest/v1/rpc/resolve_session",
          profile: "preon_private",
          method: "POST",
        },
      ];

      for (const actor of authHeaders) {
        for (const probe of probes) {
          const res = await globalThis.fetch(`${apiUrl}${probe.path}`, {
            method: probe.method ?? "GET",
            headers: {
              ...actor.headers,
              "Accept-Profile": probe.profile,
              "Content-Profile": probe.profile,
              "Content-Type": "application/json",
            },
            body:
              probe.method === "POST"
                ? JSON.stringify({ digest: "00".repeat(32) })
                : undefined,
          });
          assert.ok(
            [401, 403, 404, 406].includes(res.status),
            `Expected Data API denial for ${actor.label} ${probe.profile} ${probe.path}, got ${res.status}`,
          );
        }
      }
    },
  );
});
