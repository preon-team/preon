import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';

test('Supabase OTP restricts administrator sessions and private education files to the assigned company', async t => {
  const store = new Store();
  const user = { app_metadata: { ojt_role: 'company_admin', ojt_company_id: 'a' } };
  const objects = new Map();
  const app = await createApp({ store, env: {
    COMPANY_ID: 'a', OJT_SUPABASE_URL: 'https://ojt.example', OJT_SUPABASE_PUBLISHABLE_KEY: 'test-publishable',
    OJT_SUPABASE_STORAGE_KEY: 'test-storage', OJT_SUPABASE_BUCKET: 'training-files',
  }, supabaseFetch: async (url, options) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/otp')) { assert.equal(JSON.parse(options.body).create_user, false); return Response.json({}); }
    if (path.endsWith('/verify')) return Response.json({ user, access_token: 'test-session', expires_in: 3600 });
    if (path.endsWith('/user')) { assert.equal(options.headers.Authorization, 'Bearer test-session'); return Response.json(user); }
    assert.equal(options.headers.Authorization, 'Bearer test-storage');
    assert.match(path, /\/training-files\/a\/[a-f0-9-]+$/);
    const id = path.split('/').at(-1);
    if (options.method === 'POST') { objects.set(id, options.body); return Response.json({}); }
    assert.match(path, /\/object\/authenticated\//);
    return new Response(objects.get(id));
  } });
  const { port } = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  const origin = `http://127.0.0.1:${port}`;
  const post = (path, body, cookie = '') => fetch(origin + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie }, body: JSON.stringify(body) });
  const email = 'staff@example.invalid';
  assert.equal((await fetch(origin + '/api/ojt/files')).status, 401);
  assert.equal((await post('/api/login/code', { email })).status, 202);
  user.app_metadata.ojt_company_id = 'b';
  assert.equal((await post('/api/login', { email, code: '123456' })).status, 401);
  user.app_metadata.ojt_company_id = 'a';
  const auth = await post('/api/login', { email, code: '123456' });
  assert.equal(auth.status, 200);
  assert.match(auth.headers.get('Set-Cookie'), /HttpOnly/);
  assert.doesNotMatch(auth.headers.get('Set-Cookie'), /test-session/);
  const cookie = auth.headers.get('Set-Cookie').split(';')[0];
  const upload = await post('/api/ojt/files', { name: '실습.txt', content: Buffer.from('교육용').toString('base64') }, cookie);
  assert.equal(upload.status, 201);
  const { id } = await upload.json();
  const get = path => fetch(origin + path, { headers: { Cookie: cookie } });
  assert.equal((await (await get(`/api/ojt/files/${id}`)).text()), '교육용');
  assert.equal((await (await get('/api/ojt/files')).json()).files.length, 1);
  user.app_metadata.ojt_role = 'learner';
  assert.equal((await get(`/api/ojt/files/${id}`)).status, 401);
});
