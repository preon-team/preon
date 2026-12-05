import assert from "node:assert/strict";
import { Writable } from "node:stream";
import test from "node:test";
import { z } from "zod";
import {
  HealthResponseSchema,
  PROBLEM_CONTENT_TYPE,
  ProblemDetailsSchema,
} from "@preon/shared";
import { ApiProblemError, buildApp } from "../dist/app.js";

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createLogCollector() {
  const chunks = [];
  const stream = new Writable({
    write(chunk, encoding, callback) {
      void encoding;
      chunks.push(String(chunk));
      callback();
    },
  });
  return {
    stream,
    readAll: () => chunks.join(""),
  };
}

test("GET /api/v1/health returns validated ok payload with no-store and server-issued correlation id", async () => {
  const app = buildApp({ preonEnv: "ci", logger: false });
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: {
        "x-correlation-id": "SYNTH_CLIENT_CORR_IGNORED",
        "x-request-id": "SYNTH_CLIENT_REQ_IGNORED",
      },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["cache-control"], "no-store");
    const corrId = String(response.headers["x-correlation-id"]);
    assert.match(corrId, UUID_V4_RE);
    assert.equal(response.headers["x-request-id"], corrId);
    assert.notEqual(corrId, "SYNTH_CLIENT_CORR_IGNORED");
    const parsed = HealthResponseSchema.parse(response.json());
    assert.equal(parsed.status, "ok");
    assert.equal(parsed.env, "ci");
  } finally {
    await app.close();
  }
});

test("unknown routes fail closed with application/problem+json 404", async () => {
  const app = buildApp({ preonEnv: "local", logger: false });
  try {
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/does-not-exist",
    });
    assert.equal(response.statusCode, 404);
    assert.equal(response.headers["cache-control"], "no-store");
    assert.ok(
      String(response.headers["content-type"]).startsWith(PROBLEM_CONTENT_TYPE),
    );
    const parsed = ProblemDetailsSchema.parse(response.json());
    assert.equal(parsed.type, "urn:preon:problem:not_found");
    assert.equal(parsed.status, 404);
    assert.equal(parsed.code, "not_found");
    assert.match(parsed.correlationId, UUID_V4_RE);
  } finally {
    await app.close();
  }
});

test("malformed JSON returns 400 invalid_request and Fastify/Zod schema errors return 422 validation_failed", async () => {
  const app = buildApp({ preonEnv: "ci", logger: false });
  app.post(
    "/api/v1/_synthetic-schema-check",
    {
      schema: {
        body: {
          type: "object",
          required: ["title"],
          properties: {
            title: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async () => ({ ok: true }),
  );
  app.post("/api/v1/_synthetic-zod-check", async (request) => {
    const schema = z.object({
      missionCode: z.string().min(3),
    });
    schema.parse(request.body);
    return { ok: true };
  });

  try {
    const badJson = await app.inject({
      method: "POST",
      url: "/api/v1/_synthetic-schema-check",
      headers: { "content-type": "application/json" },
      payload: "{not-valid-json",
    });
    assert.equal(badJson.statusCode, 400);
    assert.ok(
      String(badJson.headers["content-type"]).startsWith(PROBLEM_CONTENT_TYPE),
    );
    const badJsonProblem = ProblemDetailsSchema.parse(badJson.json());
    assert.equal(badJsonProblem.status, 400);
    assert.equal(badJsonProblem.code, "invalid_request");
    assert.equal(badJsonProblem.type, "urn:preon:problem:invalid_request");

    const missingField = await app.inject({
      method: "POST",
      url: "/api/v1/_synthetic-schema-check",
      payload: {},
    });
    assert.equal(missingField.statusCode, 422);
    assert.ok(
      String(missingField.headers["content-type"]).startsWith(
        PROBLEM_CONTENT_TYPE,
      ),
    );
    const missingProblem = ProblemDetailsSchema.parse(missingField.json());
    assert.equal(missingProblem.status, 422);
    assert.equal(missingProblem.code, "validation_failed");
    assert.equal(missingProblem.fieldErrors?.[0]?.field, "title");

    const zodFailed = await app.inject({
      method: "POST",
      url: "/api/v1/_synthetic-zod-check",
      payload: { missionCode: "x" },
    });
    assert.equal(zodFailed.statusCode, 422);
    assert.ok(
      String(zodFailed.headers["content-type"]).startsWith(
        PROBLEM_CONTENT_TYPE,
      ),
    );
    const zodProblem = ProblemDetailsSchema.parse(zodFailed.json());
    assert.equal(zodProblem.status, 422);
    assert.equal(zodProblem.code, "validation_failed");
    assert.equal(zodProblem.fieldErrors?.[0]?.field, "missionCode");
  } finally {
    await app.close();
  }
});

test("logs only allowlisted route templates, server correlation IDs, and closed error categories across all leak vectors", async () => {
  const logs = createLogCollector();
  const app = buildApp({ preonEnv: "ci", loggerStream: logs.stream });

  app.get("/api/v1/_synthetic-param/:secretSegment", async () => ({
    ok: true,
  }));

  app.get("/api/v1/_synthetic-conflict", async () => {
    throw new ApiProblemError({
      status: 409,
      code: "stale_version",
      title: "Version conflict",
      detail: "Reload latest state before retrying.",
    });
  });

  app.get("/api/v1/_synthetic-crash/:itemToken", async () => {
    const err = new Error(
      "SYNTH_SENSITIVE otp=948271 Bearer tok_secret_abc user@synthetic.invalid raw-hr-doc-bytes",
    );
    err.name = "SYNTH_SECRET_ERRORNAME";
    throw err;
  });

  try {
    // 1. Parameterized route path segment must log template only, never raw value.
    const paramRes = await app.inject({
      method: "GET",
      url: "/api/v1/_synthetic-param/SYNTH_SECRET_PATH",
      headers: { "x-correlation-id": "SYNTH_SECRET_ID" },
    });
    assert.equal(paramRes.statusCode, 200);
    assert.match(String(paramRes.headers["x-correlation-id"]), UUID_V4_RE);

    // 2. Unregistered 404 route path must log <unmatched>, never raw unknown path.
    const notFoundRes = await app.inject({
      method: "GET",
      url: "/notfound/SYNTH_UNKNOWN_PATH",
      headers: { "x-correlation-id": "SYNTH_SECRET_ID" },
    });
    assert.equal(notFoundRes.statusCode, 404);
    assert.ok(
      String(notFoundRes.headers["content-type"]).startsWith(
        PROBLEM_CONTENT_TYPE,
      ),
    );
    const notFoundProblem = ProblemDetailsSchema.parse(notFoundRes.json());
    assert.match(notFoundProblem.correlationId, UUID_V4_RE);

    // 3. Domain ApiProblemError returns typed problem details with server correlation ID.
    const conflict = await app.inject({
      method: "GET",
      url: "/api/v1/_synthetic-conflict",
      headers: { "x-correlation-id": "SYNTH_SECRET_ID" },
    });
    assert.equal(conflict.statusCode, 409);
    assert.ok(
      String(conflict.headers["content-type"]).startsWith(PROBLEM_CONTENT_TYPE),
    );
    const conflictProblem = ProblemDetailsSchema.parse(conflict.json());
    assert.equal(conflictProblem.code, "stale_version");
    assert.match(conflictProblem.correlationId, UUID_V4_RE);

    // 4. Unhandled crash with custom error.name, sensitive message, path param, query, and headers.
    const crash = await app.inject({
      method: "GET",
      url: "/api/v1/_synthetic-crash/SYNTH_CRASH_PATH?token=qs_secret_999&email=query@synthetic.invalid",
      headers: {
        "x-correlation-id": "SYNTH_SECRET_ID",
        "x-request-id": "SYNTH_SECRET_REQ_ID",
        authorization: "Bearer header_secret_888",
        cookie: "preon_session=cookie_secret_777",
      },
    });
    assert.equal(crash.statusCode, 500);
    assert.ok(
      String(crash.headers["content-type"]).startsWith(PROBLEM_CONTENT_TYPE),
    );
    const crashProblem = ProblemDetailsSchema.parse(crash.json());
    assert.equal(crashProblem.code, "internal_error");
    assert.match(crashProblem.correlationId, UUID_V4_RE);
    assert.equal(
      JSON.stringify(crashProblem).includes("SYNTH_SENSITIVE"),
      false,
    );
    assert.equal(
      JSON.stringify(crashProblem).includes("SYNTH_SECRET_ERRORNAME"),
      false,
    );
    assert.equal(
      JSON.stringify(crashProblem).includes("SYNTH_SECRET_ID"),
      false,
    );

    const rawLogs = logs.readAll();
    assert.ok(rawLogs.includes(crashProblem.correlationId));
    assert.ok(rawLogs.includes("internal_error"));
    assert.ok(rawLogs.includes('"errorCategory":"UnhandledError"'));
    assert.ok(
      rawLogs.includes('"route":"/api/v1/_synthetic-param/:secretSegment"'),
    );
    assert.ok(rawLogs.includes('"route":"<unmatched>"'));
    assert.ok(
      rawLogs.includes('"route":"/api/v1/_synthetic-crash/:itemToken"'),
    );

    for (const forbidden of [
      "SYNTH_SECRET_PATH",
      "SYNTH_UNKNOWN_PATH",
      "SYNTH_CRASH_PATH",
      "SYNTH_SECRET_ID",
      "SYNTH_SECRET_REQ_ID",
      "SYNTH_SECRET_ERRORNAME",
      "SYNTH_SENSITIVE",
      "948271",
      "tok_secret_abc",
      "user@synthetic.invalid",
      "raw-hr-doc-bytes",
      "qs_secret_999",
      "query@synthetic.invalid",
      "header_secret_888",
      "cookie_secret_777",
    ]) {
      assert.equal(
        rawLogs.includes(forbidden),
        false,
        `Log output must not contain sensitive token: ${forbidden}`,
      );
    }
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
