import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import {
  ApiErrorEnvelopeSchema,
  HealthResponseSchema,
  type PreonEnv,
} from "@preon/shared";

export interface BuildAppOptions {
  preonEnv?: PreonEnv;
  logger?: boolean;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const preonEnv: PreonEnv = options.preonEnv ?? "local";
  const app = Fastify({
    logger:
      options.logger === false
        ? false
        : {
            redact: {
              paths: [
                "req.headers.authorization",
                "req.headers.cookie",
                "res.headers['set-cookie']",
                "*.password",
                "*.token",
                "*.secret",
              ],
              censor: "[REDACTED]",
            },
          },
    genReqId: (req) => {
      const header = req.headers["x-request-id"];
      if (typeof header === "string" && /^[A-Za-z0-9._-]{8,64}$/.test(header)) {
        return header;
      }
      return randomUUID();
    },
  });

  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("x-request-id", request.id);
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
    const body = ApiErrorEnvelopeSchema.parse({
      error: {
        code: "not_found",
        message: "Requested resource was not found.",
        requestId: String(request.id),
      },
    });
    return reply.code(404).send(body);
  });

  app.setErrorHandler(async (error, request, reply) => {
    request.log.error({ err: error, requestId: request.id }, "Unhandled error");
    const body = ApiErrorEnvelopeSchema.parse({
      error: {
        code: "internal_error",
        message: "Internal server error.",
        requestId: String(request.id),
      },
    });
    return reply.code(500).send(body);
  });

  return app;
}
