import assert from "node:assert/strict";
import test from "node:test";
import {
  ApiErrorEnvelopeSchema,
  HealthResponseSchema,
  parseApiRuntimeConfig,
} from "../dist/index.js";

test("HealthResponseSchema validates standard API health payload", () => {
  const parsed = HealthResponseSchema.parse({
    status: "ok",
    service: "preon-api",
    env: "local",
    timestamp: "2026-11-29T00:00:00.000Z",
  });
  assert.equal(parsed.status, "ok");
  assert.equal(parsed.service, "preon-api");
});

test("ApiErrorEnvelopeSchema rejects unknown error codes", () => {
  assert.throws(() =>
    ApiErrorEnvelopeSchema.parse({
      error: {
        code: "unexpected_code",
        message: "fail",
        requestId: "req-1",
      },
    }),
  );
});

test("parseApiRuntimeConfig supplies safe local defaults without secrets", () => {
  const config = parseApiRuntimeConfig({});
  assert.deepEqual(config, {
    preonEnv: "local",
    host: "127.0.0.1",
    port: 4000,
    webOrigin: "http://127.0.0.1:5173",
  });
});
