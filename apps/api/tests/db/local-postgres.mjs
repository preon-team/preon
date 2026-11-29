import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import pg from "pg";

const exec = promisify(execFile);
export const secret = () => randomBytes(32).toString("hex");

export async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once("error",reject).listen(0, "127.0.0.1", resolve));
  const {port} = server.address();
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  return port;
}

// Always create an isolated cluster; never accept a deployment database URL.
export async function startDatabase(t) {
  const dir = await mkdtemp(join(tmpdir(), "preon-w02-db-"));
  const data = join(dir, "data");
  const passwordFile = join(dir, "init.pw");
  const port = await freePort();
  const password = secret();
  const bin = name => join(process.env.PREON_PG_BIN ?? "", name + (process.platform === "win32" ? ".exe" : ""));
  const pools = [];
  let started = false;
  t.after(async () => {
    for (const pool of pools) await pool.end();
    if (started) await exec(bin("pg_ctl"), ["-D",data,"-m","fast","-w","stop"], {windowsHide:true});
    await rm(dir,{recursive:true,force:true,maxRetries:4});
  });
  await writeFile(passwordFile,password,{mode:0o600});
  await exec(bin("initdb"),["-D",data,"-U","postgres","-A","scram-sha-256","--pwfile",passwordFile,"--locale=C","--encoding=UTF8"],{windowsHide:true});
  await rm(passwordFile);
  await exec(bin("pg_ctl"),["-D",data,"-l",join(dir,"server.log"),"-o","-h 127.0.0.1 -p "+port,"-w","start"],{windowsHide:true});
  started=true;
  function pool(user, credential) {
    const result = new pg.Pool({host:"127.0.0.1",database:"postgres",port,user,password:credential,max:1,
      connectionTimeoutMillis:5000,options:"-c statement_timeout=10000"});
    pools.push(result);
    return result;
  }
  const admin = pool("postgres",password);
  async function login(capability) {
    if (!/^(preon_(portal|platform|auth|scan|mail|ai|audit_writer|audit_reader)|anon|authenticated)$/.test(capability)) throw new Error("Unexpected capability");
    const user = "synthetic_" + capability;
    const credential = secret();
    await admin.query(`create role ${user} login nosuperuser nobypassrls password '${credential}' in role ${capability}`);
    return pool(user,credential);
  }
  return {admin,secondAdmin:()=>pool("postgres",password),login,port,dir};
}
