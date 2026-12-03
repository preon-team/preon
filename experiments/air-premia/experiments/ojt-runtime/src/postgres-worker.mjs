import { parentPort, workerData } from 'node:worker_threads';
import pg from 'pg';
import { createRecords, storeLock } from './postgres-schema.mjs';

const { url, port } = workerData;
const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 4000, statement_timeout: 4000, query_timeout: 4500, application_name: 'preon-ojt' });
let failed = false;
client.on('error', () => { failed = true; });
const sql = {
  begin: 'BEGIN', commit: 'COMMIT', rollback: 'ROLLBACK',
  get: 'SELECT body FROM ojt_records WHERE company_id=$1 AND collection=$2 AND id=$3',
  list: 'SELECT body FROM ojt_records WHERE company_id=$1 AND collection=$2 ORDER BY position',
  put: `INSERT INTO ojt_records(company_id, collection, id, body) VALUES ($1, $2, $3, $4)
    ON CONFLICT (company_id, collection, id) DO UPDATE SET body=excluded.body`,
};

parentPort.on('message', async ({ op, args, flag }) => {
  try {
    if (op === 'open') {
      await client.connect();
      const lock = await client.query('SELECT pg_try_advisory_lock($1) AS acquired', [storeLock]);
      if (!lock.rows[0].acquired) throw new Error('이미 실행 중인 OJT 인스턴스가 있습니다.');
      await client.query(createRecords);
      port.postMessage({ ok: true });
    } else if (op === 'close') {
      await client.end();
      port.postMessage({ ok: true });
    } else {
      if (failed) throw new Error('PostgreSQL 연결을 다시 열어 주세요.');
      const result = await client.query(sql[op], args);
      port.postMessage({ ok: true, rows: result.rows });
    }
  } catch (error) {
    const details = op === 'open' && error.message === '이미 실행 중인 OJT 인스턴스가 있습니다.' ? error.message : 'OJT PostgreSQL 요청을 처리하지 못했어요.';
    port.postMessage({ ok: false, details });
  } finally {
    Atomics.store(flag, 0, 1);
    Atomics.notify(flag, 0);
  }
});
