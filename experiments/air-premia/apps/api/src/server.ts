import { parseApiRuntimeConfig } from "@preon/shared";
import { buildApp } from "./app.js";

const config = parseApiRuntimeConfig(process.env);
const app = buildApp({ preonEnv: config.preonEnv });

async function start() {
  try {
    await app.listen({ host: config.host, port: config.port });
  } catch (error) {
    app.log.error(error, "Failed to start PreOn API bootstrap server");
    process.exitCode = 1;
  }
}

void start();
