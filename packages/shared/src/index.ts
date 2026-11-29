import { z } from "zod";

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
  "validation_failed",
  "session_required",
  "access_denied",
  "not_found",
  "stale_version",
  "invalid_state",
  "idempotency_conflict",
  "internal_error",
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: ApiErrorCodeSchema,
    message: z.string().min(1),
    requestId: z.string().min(1),
  }),
});
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;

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
