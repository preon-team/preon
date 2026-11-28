import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { trackPoolShutdown } from './pool-lifecycle.mjs';

const { Pool } = pg;

export const one = async (db, query, args) => (await db.query(query, args)).rows[0];

async function reservePort() {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

export async function transaction(pool, tenant, run) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('preon.tenant', $1, true)", [tenant]);
    const value = await run(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function bootDatabase() {
  const folder = await mkdtemp(join(process.env.PREON_PG_TEMP ?? tmpdir(), 'preon-pg-'));
  const secret = () => randomBytes(32).toString('hex');
  const password = secret();
  const port = await reservePort();
  const diagnostics = [];
  const cluster = new EmbeddedPostgres({
    databaseDir: join(folder, 'db'), port, password,
    authMethod: 'scram-sha-256',
    initdbFlags: ['--locale=C', '--encoding=UTF8'],
    postgresFlags: ['-h', '127.0.0.1'],
    onLog: entry => diagnostics.push(String(entry)),
    onError: entry => diagnostics.push(String(entry)),
  });
  const closePools = [];
  const pool = (user, password, application_name) => {
    const result = new Pool({
      host: '127.0.0.1', port, database: 'postgres', user, password,
      application_name, options: '-c search_path=lab -c statement_timeout=8000',
    });
    closePools.push(trackPoolShutdown(result));
    return result;
  };
  let running = false;
  async function close() {
    try {
      await Promise.all(closePools.map(closePool => closePool()));
      if (running) await cluster.stop();
    } finally {
      // The directory is freshly allocated by this process and contains only synthetic data.
      await rm(folder, { recursive: true, force: true, maxRetries: 4 });
    }
  }
  try {
    await cluster.initialise();
    await cluster.start();
    running = true;
    const admin = pool('postgres', password, 'preon-fixture');
    const apiPassword = secret();
    const workerPassword = secret();
    await admin.query(`CREATE ROLE lab_api LOGIN PASSWORD '${apiPassword}' NOSUPERUSER NOBYPASSRLS;
      CREATE ROLE lab_worker LOGIN PASSWORD '${workerPassword}' NOSUPERUSER NOBYPASSRLS`);
    await admin.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'));
    const api = pool('lab_api', apiPassword, 'preon-api');
    const worker = pool('lab_worker', workerPassword, 'preon-worker');
    const { rows: [{ server_version: version }] } = await admin.query('SHOW server_version');
    return { admin, api, worker, version, close };
  } catch (error) {
    await close();
    throw new Error(diagnostics.slice(-8).join('\n') || 'Local PostgreSQL setup failed', { cause: error });
  }
}

export async function audit(db, tenant, actor, target, action, outcome) {
  await db.query('INSERT INTO audit (tenant, actor, target, action, outcome) VALUES ($1,$2,$3,$4,$5)',
    [tenant, actor, target, action, outcome]);
}
