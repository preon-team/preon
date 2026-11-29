import assert from "node:assert/strict";
import test from "node:test";
import { ApiErrorEnvelopeSchema, HealthResponseSchema } from "@preon/shared";
import { buildApp } from "../dist/app.js";

test("GET /api/v1/health returns validated ok payload with no-store and request id", async () => {
  const app = buildApp({ preonEnv: "ci", logger: false });
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { "x-request-id": "req-health-0001" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers["x-request-id"], "req-health-0001");
    const parsed = HealthResponseSchema.parse(response.json());
    assert.equal(parsed.status, "ok");
    assert.equal(parsed.env, "ci");
  } finally {
    await app.close();
  }
});

test("unknown routes fail closed with structured 404 envelope", async () => {
  const app = buildApp({ preonEnv: "local", logger: false });
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/does-not-exist",
    });
    assert.equal(response.statusCode, 404);
    assert.equal(response.headers["cache-control"], "no-store");
    const parsed = ApiErrorEnvelopeSchema.parse(response.json());
    assert.equal(parsed.error.code, "not_found");
    assert.ok(parsed.error.requestId.length > 0);
  } finally {
    await app.close();
  }
});

test("locked core backend adapters load cleanly without external calls", async () => {
  const [pgMod, kyselyMod, supabaseMod] = await Promise.all([
    import("pg"),
    import("kysely"),
    import("@supabase/supabase-js"),
  ]);
  assert.equal(typeof pgMod.Pool, "function");
  assert.equal(typeof kyselyMod.Kysely, "function");
  assert.equal(typeof supabaseMod.createClient, "function");
});
