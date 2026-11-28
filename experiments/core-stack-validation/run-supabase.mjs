import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const status = JSON.parse(readFileSync(0, 'utf8'));
const config = {
  PREON_URL: status.API_URL,
  PREON_DB: status.DB_URL,
  PREON_MAIL: 'http://127.0.0.1:55324',
  PREON_ANON: status.ANON_KEY,
  PREON_SERVICE: status.SERVICE_ROLE_KEY,
};
if (Object.values(config).some(value => typeof value !== 'string' || value.length === 0)) {
  throw new Error('Missing local Supabase CLI status fields');
}
const child = spawnSync(process.execPath, ['--test', '--test-isolation=none', 'validation.test.mjs'], {
  stdio: 'inherit', env: { ...process.env, ...config, PREON_SUPABASE_INTEGRATION: '1' },
});
if (child.error) throw child.error;
process.exitCode = child.status ?? 1;
