import { randomUUID } from "node:crypto";
import type { Writable } from "node:stream";
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import { ZodError } from "zod";
import {
  type ApiErrorCode,
  HealthResponseSchema,
  PROBLEM_CONTENT_TYPE,
  type PreonEnv,
  type ProblemDetails,
  type ProblemFieldError,
  createProblemDetails,
} from "@preon/shared";

export interface BuildAppOptions {
  preonEnv?: PreonEnv;
  logger?: boolean;
  loggerStream?: Writable;
}

export class ApiProblemError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly title: string;
  readonly detail: string | undefined;
  readonly fieldErrors: ProblemFieldError[] | undefined;

  constructor(options: {
    status: number;
    code: ApiErrorCode;
    title: string;
    detail?: string;
    fieldErrors?: ProblemFieldError[];
  }) {
    super(options.title);
    this.name = "ApiProblemError";
    this.status = options.status;
    this.code = options.code;
    this.title = options.title;
    this.detail = options.detail;
    this.fieldErrors = options.fieldErrors;
  }
}

function stripQuery(url: string | undefined): string {
  if (!url) return "/";
  const idx = url.indexOf("?");
  return idx === -1 ? url : url.slice(0, idx);
}

function isValidCorrelationId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._-]{8,64}$/.test(value);
}

function extractZodFieldErrors(error: ZodError): ProblemFieldError[] {
  return error.issues.map((issue) => {
    const field =
      issue.path.length > 0
        ? issue.path.map((segment) => String(segment)).join(".")
        : "request";
    return {
      field,
      code: issue.code,
      message: "Field failed validation.",
    };
  });
}

function extractFastifyValidationErrors(
  validation: NonNullable<FastifyError["validation"]>,
): ProblemFieldError[] {
  return validation.map((item) => {
    const rawPath = item.instancePath
      ? item.instancePath.replace(/^\//, "")
      : "";
    const missingProp =
      item.params &&
      typeof item.params === "object" &&
      "missingProperty" in item.params &&
      typeof item.params["missingProperty"] === "string"
        ? item.params["missingProperty"]
        : "";
    const field = [rawPath.replace(/\//g, "."), missingProp]
      .filter(Boolean)
      .join(".");
    return {
      field: field || "request",
      code: item.keyword || "invalid",
      message: "Field failed validation.",
    };
  });
}

function mapErrorToProblem(
  error: unknown,
  correlationId: string,
): ProblemDetails {
  if (error instanceof ApiProblemError) {
    return createProblemDetails({
      status: error.status,
      code: error.code,
      title: error.title,
      correlationId,
      ...(error.detail ? { detail: error.detail } : {}),
      ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
    });
  }

  if (error instanceof ZodError) {
    return createProblemDetails({
      status: 422,
      code: "validation_failed",
      title: "Validation failed",
      correlationId,
      detail: "Request input did not satisfy validation rules.",
      fieldErrors: extractZodFieldErrors(error),
    });
  }

  const fastifyErr = error as Partial<FastifyError> | null;
  if (fastifyErr && Array.isArray(fastifyErr.validation)) {
    return createProblemDetails({
      status: 422,
      code: "validation_failed",
      title: "Validation failed",
      correlationId,
      detail: "Request input did not satisfy schema validation.",
      fieldErrors: extractFastifyValidationErrors(fastifyErr.validation),
    });
  }

  const errCode = typeof fastifyErr?.code === "string" ? fastifyErr.code : "";
  const statusCode =
    typeof fastifyErr?.statusCode === "number" ? fastifyErr.statusCode : 500;

  if (
    errCode === "FST_ERR_CTP_INVALID_JSON_BODY" ||
    errCode === "FST_ERR_CTP_EMPTY_JSON_BODY" ||
    errCode === "FST_ERR_CTP_INVALID_CONTENT_LENGTH" ||
    (error instanceof SyntaxError && statusCode === 400) ||
    statusCode === 400
  ) {
    return createProblemDetails({
      status: 400,
      code: "invalid_request",
      title: "Invalid request",
      correlationId,
      detail: "Request syntax or payload format is invalid.",
    });
  }

  if (errCode === "FST_ERR_CTP_BODY_TOO_LARGE" || statusCode === 413) {
    return createProblemDetails({
      status: 413,
      code: "upload_too_large",
      title: "Payload too large",
      correlationId,
      detail: "Request payload exceeds allowed size limits.",
    });
  }

  if (errCode === "FST_ERR_CTP_INVALID_MEDIA_TYPE" || statusCode === 415) {
    return createProblemDetails({
      status: 415,
      code: "upload_type_unsupported",
      title: "Unsupported media type",
      correlationId,
      detail: "Request media type is not supported.",
    });
  }

  return createProblemDetails({
    status: 500,
    code: "internal_error",
    title: "Internal server error",
    correlationId,
    detail: "An unexpected server error occurred.",
  });
}

function resolveRoutePath(request: FastifyRequest): string {
  return request.routeOptions?.url || stripQuery(request.url);
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const preonEnv: PreonEnv = options.preonEnv ?? "local";
  const loggerConfig: FastifyServerOptions["logger"] =
    options.logger === false
      ? false
      : {
          ...(options.loggerStream ? { stream: options.loggerStream } : {}),
          serializers: {
            req(req) {
              return {
                method: req.method,
                url: stripQuery(req.url),
              };
            },
            res(res) {
              return {
                statusCode: res.statusCode ?? 0,
              };
            },
          },
          redact: {
            paths: [
              "req.headers.authorization",
              "req.headers.cookie",
              "res.headers['set-cookie']",
              "*.password",
              "*.token",
              "*.secret",
              "*.otp",
              "*.email",
            ],
            censor: "[REDACTED]",
          },
        };

  const app = Fastify({
    logger: loggerConfig,
    genReqId: (req) => {
      const corrHeader = req.headers["x-correlation-id"];
      if (isValidCorrelationId(corrHeader)) {
        return corrHeader;
      }
      const reqHeader = req.headers["x-request-id"];
      if (isValidCorrelationId(reqHeader)) {
        return reqHeader;
      }
      return randomUUID();
    },
  });

  app.addHook("onSend", async (request, reply, payload) => {
    const correlationId = String(request.id);
    reply.header("x-correlation-id", correlationId);
    reply.header("x-request-id", correlationId);
    if (!reply.hasHeader("cache-control")) {
      reply.header("cache-control", "no-store");
    }
    return payload;
  });

  app.get("/api/v1/health", async () => {
    return HealthResponseSchema.parse({
      status: "ok",
      service: "preon-api",
      env: preonEnv,
      timestamp: new Date().toISOString(),
    });
  });

  app.setNotFoundHandler(async (request, reply) => {
    const correlationId = String(request.id);
    const problem = createProblemDetails({
      status: 404,
      code: "not_found",
      title: "Resource not found",
      correlationId,
      detail: "Requested resource was not found.",
    });
    return reply.code(404).type(PROBLEM_CONTENT_TYPE).send(problem);
  });

  app.setErrorHandler(async (error, request, reply) => {
    const correlationId = String(request.id);
    const problem = mapErrorToProblem(error, correlationId);
    const errorName =
      error instanceof Error && error.name ? error.name : "UnknownError";

    // Allowlist-only structured error logging (SECURITY.md 6.1):
    // never log raw error.message, error.stack, query strings, headers, or request payloads.
    request.log.error(
      {
        event: "api_error",
        correlationId,
        method: request.method,
        route: resolveRoutePath(request),
        statusCode: problem.status,
        errorCode: problem.code,
        errorName,
        ...(problem.fieldErrors
          ? { validationIssueCount: problem.fieldErrors.length }
          : {}),
      },
      "Request failed with problem response",
    );

    return reply.code(problem.status).type(PROBLEM_CONTENT_TYPE).send(problem);
  });

  return app;
}
