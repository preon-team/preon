import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import pg from "pg";

const exec = promisify(execFile);
export const secret = () => randomBytes(32).toString("hex");

export async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const { port } = server.address();
  await new Promise((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
  return port;
}

function runDetachedCtl(command, args, logPath) {
  return new Promise((resolve, reject) => {
    // Use stdio: "ignore" so postgres.exe on Windows does not inherit stdout/stderr pipes
    // from pg_ctl and cause execFile() to hang waiting for pipe EOF.
    const child = spawn(command, args, { stdio: "ignore", windowsHide: true });
    child.once("error", reject);
    child.once("exit", async (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      let details = "";
      if (logPath) {
        try {
          details = (await readFile(logPath, "utf8")).trim().slice(-1000);
        } catch {
          // ignore unreadable log
        }
      }
      reject(
        new Error(
          `pg_ctl exited with code=${String(code)} signal=${String(signal)}${details ? `\n${details}` : ""}`,
        ),
      );
    });
  });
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

// Always create an isolated cluster; never accept a deployment database URL.
export async function startDatabase(t) {
  const tempRoot = process.env.PREON_PG_TEMP || tmpdir();
  const dir = await mkdtemp(join(tempRoot, "preon-w02-db-"));
  const data = join(dir, "data");
  const logPath = join(dir, "server.log");
  const passwordFile = join(dir, "init.pw");
  const port = await freePort();
  const password = secret();
  const bin = (name) =>
    join(
      process.env.PREON_PG_BIN ?? "",
      name + (process.platform === "win32" ? ".exe" : ""),
    );
  const closePools = [];
  let started = false;
  t.after(async () => {
    for (const closePool of closePools) {
      await closePool();
    }
    if (started) {
      await runDetachedCtl(
        bin("pg_ctl"),
        ["-D", data, "-m", "fast", "-w", "stop"],
        logPath,
      );
    }
    await rm(dir, { recursive: true, force: true, maxRetries: 4 });
  });
  await writeFile(passwordFile, password, { mode: 0o600 });
  await exec(
    bin("initdb"),
    [
      "-D",
      data,
      "-U",
      "postgres",
      "-A",
      "scram-sha-256",
      "--pwfile",
      passwordFile,
      "--locale=C",
      "--encoding=UTF8",
    ],
    { windowsHide: true },
  );
  await rm(passwordFile);
  await runDetachedCtl(
    bin("pg_ctl"),
    ["-D", data, "-l", logPath, "-o", "-h 127.0.0.1 -p " + port, "-w", "start"],
    logPath,
  );
  started = true;
  function pool(user, credential) {
    const result = new pg.Pool({
      host: "127.0.0.1",
      database: "postgres",
      port,
      user,
      password: credential,
      max: 1,
      connectionTimeoutMillis: 5000,
      options: "-c statement_timeout=10000",
    });
    closePools.push(trackPool(result));
    return result;
  }
  const admin = pool("postgres", password);
  async function login(capability) {
    if (
      !/^(preon_(portal|platform|auth|scan|mail|ai|audit_writer|audit_reader)|anon|authenticated)$/.test(
        capability,
      )
    ) {
      throw new Error("Unexpected capability");
    }
    const user = "synthetic_" + capability;
    const credential = secret();
    await admin.query(
      `create role ${user} login nosuperuser nobypassrls password '${credential}' in role ${capability}`,
    );
    return pool(user, credential);
  }
  return {
    admin,
    secondAdmin: () => pool("postgres", password),
    login,
    port,
    dir,
  };
}
