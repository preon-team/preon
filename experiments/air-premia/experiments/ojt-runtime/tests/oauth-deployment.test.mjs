import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { httpsPublicOrigin } from '../src/public-origin.mjs';

const script = fileURLToPath(new URL('../scripts/check-oauth-deployment.mjs', import.meta.url));
const origin = 'https://ojt.example';
const synthetic = { ...process.env, PUBLIC_URL: origin, GOOGLE_CLIENT_ID: 'synthetic-client', GOOGLE_CLIENT_SECRET: 'synthetic-secret',
  OAUTH_TOKEN_ENCRYPTION_KEY: 'synthetic-encryption-key-32-characters' };
const run = (args, env = synthetic) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env });

test('OAuth deployments require one canonical HTTPS origin', () => {
  assert.equal(httpsPublicOrigin('HTTPS://OJT.example:443/'), origin);
  for (const value of ['http://ojt.example', 'https://ojt.example/a/..', 'https://ojt.example/?', 'https://@ojt.example', 'https://']) {
    assert.equal(httpsPublicOrigin(value), null);
  }
});

test('OAuth deployment check prints registration addresses and flags missing configuration without printing secrets', () => {
  const ready = run(['--apps', 'google,gmail,google-calendar', '--check']);
  assert.equal(ready.status, 0, ready.stderr);
  for (const app of ['google', 'gmail', 'google-calendar']) assert.ok(ready.stdout.includes(origin + '/api/document-oauth/' + app + '/callback'));
  assert.doesNotMatch(ready.stdout + ready.stderr, /synthetic-(?:secret|encryption)/);
  const missing = run(['--apps', 'gmail', '--check'], { ...synthetic, GOOGLE_CLIENT_SECRET: '' });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /GOOGLE_CLIENT_SECRET/);
  const mismatch = run(['--apps', 'google', '--origin', 'https://different.example', '--check']);
  assert.equal(mismatch.status, 1);
  assert.match(mismatch.stderr, /PUBLIC_URL/);
});
