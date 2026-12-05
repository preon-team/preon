import assert from "node:assert/strict";
import test from "node:test";
import {
  HealthResponseSchema,
  PROBLEM_CONTENT_TYPE,
  ProblemDetailsSchema,
  createProblemDetails,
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

test("createProblemDetails builds RFC 9457 problem payload matching API_SPEC", () => {
  assert.equal(PROBLEM_CONTENT_TYPE, "application/problem+json");
  const problem = createProblemDetails({
    status: 422,
    code: "validation_failed",
    title: "Validation failed",
    correlationId: "corr-0001",
    detail: "One or more request fields failed validation.",
    fieldErrors: [
      {
        field: "title",
        code: "required",
        message: "Required field is missing or invalid.",
      },
    ],
  });
  assert.equal(problem.type, "urn:preon:problem:validation_failed");
  assert.equal(problem.status, 422);
  assert.equal(problem.code, "validation_failed");
  assert.equal(problem.correlationId, "corr-0001");
  assert.equal(problem.fieldErrors?.length, 1);
});

test("ProblemDetailsSchema rejects unknown error codes", () => {
  assert.throws(() =>
    ProblemDetailsSchema.parse({
      type: "urn:preon:problem:unexpected_code",
      title: "Unexpected",
      status: 400,
      code: "unexpected_code",
      correlationId: "corr-1",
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
