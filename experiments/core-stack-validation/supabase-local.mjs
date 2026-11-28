import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from '@supabase/supabase-js';
import pg from 'pg';
import { trackPoolShutdown } from './pool-lifecycle.mjs';

const { Pool } = pg;
const secret = () => randomBytes(24).toString('hex');

function checkLocal(value, scheme, port) {
  const url = new URL(value);
  if (url.protocol !== scheme || url.hostname !== '127.0.0.1' || url.port !== port) {
    throw new Error('Expected isolated loopback Supabase endpoint on port ' + port);
  }
  return url;
}

function required(result, operation) {
  if (result.error) throw new Error(operation + ' failed (' + (result.error.code ?? result.error.status ?? 'unknown') + ')');
  return result.data;
}

export async function startIntegration() {
  const { PREON_URL, PREON_DB, PREON_MAIL, PREON_ANON, PREON_SERVICE } = process.env;
  checkLocal(PREON_URL, 'http:', '55321');
  const connection = checkLocal(PREON_DB, 'postgresql:', '55322');
  checkLocal(PREON_MAIL, 'http:', '55324');
  if (connection.username !== 'postgres' || connection.pathname !== '/postgres') {
    throw new Error('Expected a fresh CLI database');
  }

  const closePools = [];
  const pool = (user, password, application_name, max = 10) => {
    const result = new Pool({
      host: connection.hostname, port: Number(connection.port), database: 'postgres',
      user, password, application_name, max, options: '-c search_path=lab -c statement_timeout=8000',
    });
    closePools.push(trackPoolShutdown(result));
    return result;
  };
  const admin = pool('postgres', decodeURIComponent(connection.password), 'preon-fixture');
  async function close() {
    await Promise.all(closePools.map(closePool => closePool()));
  }
  try {
    const { rows: [existing] } = await admin.query("SELECT to_regnamespace('lab') IS NOT NULL AS present");
    if (existing.present) throw new Error('Use a fresh Supabase CLI instance for each run');
    const apiPassword = secret();
    const workerPassword = secret();
    await admin.query(`CREATE ROLE lab_api LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '${apiPassword}';
      CREATE ROLE lab_worker LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '${workerPassword}'`);
    await admin.query(await readFile(new URL('schema.sql', import.meta.url), 'utf8'));
    await admin.query(`REVOKE ALL ON SCHEMA lab FROM PUBLIC, anon, authenticated;
      REVOKE ALL ON ALL TABLES IN SCHEMA lab FROM PUBLIC, anon, authenticated;
      REVOKE ALL ON ALL SEQUENCES IN SCHEMA lab FROM PUBLIC, anon, authenticated`);
    const api = pool('lab_api', apiPassword, 'preon-api');
    const worker = pool('lab_worker', workerPassword, 'preon-worker');
    const single = pool('lab_api', apiPassword, 'preon-api-reuse', 1);
    const { rows: [{ server_version: version }] } = await admin.query('SHOW server_version');

    function client(key = PREON_ANON, authorization) {
      return createClient(PREON_URL, key, {
        auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
        global: { headers: authorization ? { Authorization: 'Bearer ' + authorization } : {} },
      });
    }
    const service = client(PREON_SERVICE);
    const anon = client();
    const users = {};
    for (const name of ['employee', 'colleague', 'reviewer', 'otherReviewer', 'platform', 'tenantB']) {
      const email = name.toLowerCase() + '@preon.example.test';
      const password = secret();
      const { user } = required(await service.auth.admin.createUser({ email, password, email_confirm: true }), 'Create synthetic actor');
      const { session } = required(await client().auth.signInWithPassword({ email, password }), 'Fixture actor sign-in');
      users[name] = { email, userId: user.id, token: session.access_token };
    }
    const bucket = 'preon-lab-private';
    required(await service.storage.createBucket(bucket, { public: false }), 'Create private bucket');
    const storage = service.storage.from(bucket);

    async function mailCode(email, marker) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const list = await fetch(PREON_MAIL + '/api/v1/messages');
        if (!list.ok) throw new Error('Mailpit message listing failed');
        const { messages = [] } = await list.json();
        const message = messages.find(item => item.To.some(person => person.Address === email));
        if (message) {
          const mail = await fetch(PREON_MAIL + '/api/v1/message/' + encodeURIComponent(message.ID));
          if (!mail.ok) throw new Error('Mailpit message retrieval failed');
          const { Text, HTML } = await mail.json();
          const code = new RegExp(marker + '=([A-Za-z0-9_-]+)').exec((Text ?? '') + '\n' + (HTML ?? ''))?.[1];
          if (code) return code;
          throw new Error('Expected synthetic auth template marker was missing');
        }
        await delay(250);
      }
      throw new Error('Synthetic Mailpit message timed out');
    }

    async function store(files) {
      const prefix = secret();
      const path = (tenant, ref) => prefix + '/' + tenant + '/' + ref;
      const put = async (tenant, ref, bytes) => {
        required(await storage.upload(path(tenant, ref), bytes, {
          contentType: 'application/octet-stream', upsert: false,
        }), 'Upload synthetic immutable object');
      };
      await Promise.all(Array.from(files, ([key, bytes]) => put(...key.split('/'), bytes)));
      const get = async (tenant, ref) => {
        const blob = required(await storage.download(path(tenant, ref)), 'Read synthetic private object');
        return Buffer.from(await blob.arrayBuffer());
      };
      return { path, get, put };
    }

    const verifyProvider = async token => {
      const response = await anon.auth.getUser(token);
      return response.error ? null : response.data.user?.id ?? null;
    };

    return { lab: { admin, api, worker, single, version, close }, url: PREON_URL, key: PREON_ANON, users,
      client, service, asUser: token => client(PREON_ANON, token), bucket, storage, store, mailCode, verifyProvider };
  } catch (error) {
    await close();
    throw error;
  }
}
