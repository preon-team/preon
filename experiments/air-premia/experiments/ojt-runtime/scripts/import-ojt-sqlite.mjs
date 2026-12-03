import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';
import { createRecords, storeLock } from '../src/postgres-schema.mjs';

const path = process.argv[2];
const url = process.env.OJT_DATABASE_URL;
if (!path || !url) throw new Error('OJT_DATABASE_URL과 승인된 읽기 전용 SQLite 백업 경로가 필요해요.');
const sqlite = new DatabaseSync(path, { readOnly: true });
const postgres = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
try {
  await postgres.connect();
  await postgres.query('BEGIN');
  const lock = await postgres.query('SELECT pg_try_advisory_xact_lock($1) AS acquired', [storeLock]);
  if (!lock.rows[0].acquired) throw new Error('대상 OJT 서버를 먼저 중지해 주세요.');
  await postgres.query(createRecords);
  if ((await postgres.query('SELECT 1 FROM ojt_records LIMIT 1')).rowCount) throw new Error('비어 있는 OJT 대상 DB만 사용할 수 있어요.');
  let migrated = 0;
  for (const { company_id, collection, id, body } of sqlite.prepare('SELECT company_id, collection, id, body FROM records ORDER BY rowid').iterate()) {
    await postgres.query('INSERT INTO ojt_records(company_id, collection, id, body) VALUES ($1, $2, $3, $4)', [company_id, collection, id, body]);
    migrated++;
  }
  const count = await postgres.query('SELECT count(*) FROM ojt_records');
  if (BigInt(count.rows[0].count) !== BigInt(migrated)) throw new Error('이관 레코드 수가 일치하지 않아요.');
  await postgres.query('COMMIT');
  console.log(`이관한 OJT 레코드 ${migrated}개`);
} catch (error) {
  await postgres.query('ROLLBACK').catch(() => {});
  console.error('이관을 완료하지 못했어요. 대상 DB 접속, 잠금 및 원본 데이터 형식을 확인해 주세요.', error.code || 'ojt_import_failed');
  process.exitCode = 1;
} finally { sqlite.close(); await postgres.end(); }
