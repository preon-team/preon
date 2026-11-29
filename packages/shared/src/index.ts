import { z } from "zod";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";
export const PROBLEM_TYPE_PREFIX = "urn:preon:problem:";

export const PreonEnvSchema = z.enum(["local", "ci", "staging", "production"]);
export type PreonEnv = z.infer<typeof PreonEnvSchema>;

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.literal("preon-api"),
  env: PreonEnvSchema,
  timestamp: z.string().datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ApiErrorCodeSchema = z.enum([
  "invalid_request",
  "validation_failed",
  "session_required",
  "access_denied",
  "not_found",
  "stale_version",
  "invalid_state",
  "idempotency_conflict",
  "upload_too_large",
  "upload_type_unsupported",
  "range_not_satisfiable",
  "rate_limited",
  "internal_error",
  "temporarily_unavailable",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ProblemFieldErrorSchema = z.object({
  field: z.string().min(1),
  code: z.string().min(1),
  message: z.string().min(1),
});
export type ProblemFieldError = z.infer<typeof ProblemFieldErrorSchema>;

export const ProblemDetailsSchema = z.object({
  type: z.string().min(1),
  title: z.string().min(1),
  status: z.number().int().min(400).max(599),
  code: ApiErrorCodeSchema,
  correlationId: z.string().min(1),
  detail: z.string().min(1).optional(),
  fieldErrors: z.array(ProblemFieldErrorSchema).min(1).optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;

export interface CreateProblemDetailsInput {
  status: number;
  code: ApiErrorCode;
  title: string;
  correlationId: string;
  detail?: string;
  fieldErrors?: ProblemFieldError[];
}

export function createProblemDetails(
  input: CreateProblemDetailsInput,
): ProblemDetails {
  const payload: ProblemDetails = {
    type: `${PROBLEM_TYPE_PREFIX}${input.code}`,
    title: input.title,
    status: input.status,
    code: input.code,
    correlationId: input.correlationId,
    ...(input.detail ? { detail: input.detail } : {}),
    ...(input.fieldErrors && input.fieldErrors.length > 0
      ? { fieldErrors: input.fieldErrors }
      : {}),
  };
  return ProblemDetailsSchema.parse(payload);
}

export const ApiRuntimeConfigSchema = z.object({
  preonEnv: PreonEnvSchema.default("local"),
  host: z.string().min(1).default("127.0.0.1"),
  port: z.coerce.number().int().min(0).max(65535).default(4000),
  webOrigin: z.string().url().default("http://127.0.0.1:5173"),
});
export type ApiRuntimeConfig = z.infer<typeof ApiRuntimeConfigSchema>;

export function parseApiRuntimeConfig(
  raw: Record<string, string | undefined>,
): ApiRuntimeConfig {
  return ApiRuntimeConfigSchema.parse({
    preonEnv: raw["PREON_ENV"] || undefined,
    host: raw["API_HOST"] || undefined,
    port: raw["API_PORT"] || undefined,
    webOrigin: raw["WEB_ORIGIN"] || undefined,
  });
}
