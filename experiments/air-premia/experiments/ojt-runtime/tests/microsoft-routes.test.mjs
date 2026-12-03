import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';
import { request as httpRequest } from 'node:http';

test('Microsoft app OAuth, resource picker and connection probe run through authenticated HTTP routes', async t => {
  const store = new Store(); const calls = [];
  const fakeFetch = async (target, options) => {
    const url = new URL(target); calls.push(url.href);
    if (url.hostname === 'login.microsoftonline.com') return Response.json({ access_token: 'mock-mail-token', refresh_token: 'mock-refresh', expires_in: 3600, scope: 'Mail.Read' });
    assert.equal(url.hostname, 'graph.microsoft.com'); assert.equal(options.method, 'GET');
    if (url.pathname === '/v1.0/me/messages') return Response.json({ value: [{ id: 'mail123', subject: '실제 완료 보고', from: { emailAddress: { address: 'owner@example.com' } } }] });
    assert.equal(url.pathname, '/v1.0/me/messages/mail123');
    return Response.json({ id: 'mail123', subject: '실제 완료 보고', body: { contentType: 'text', content: '승인된 교육용 업무 기록' }, changeKey: 'mail-v1', isDraft: false });
  };
  const app = await createApp({ store, env: { ADMIN_PASSWORD: 'test-password-long-enough', COMPANY_ID: 'test', PUBLIC_URL: 'https://ojt.example', MICROSOFT_CLIENT_ID: 'client', MICROSOFT_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: 'test-only-encryption-key-with-32-characters' }, documentFetch: fakeFetch, connectorFetch: fakeFetch });
  const address = await app.start(0); const base = `http://127.0.0.1:${address.port}`;
  t.after(async () => { await app.close(); store.close(); });
  let cookie;
  const request = (path, data) => new Promise((resolve,reject) => {
    const req = httpRequest(base + path, { method: data === undefined ? 'GET' : 'POST', headers: { Host: 'ojt.example', Origin: 'https://ojt.example', ...(cookie && { Cookie: cookie }), 'Content-Type': 'application/json' } }, res => {
      const chunks=[];res.on('data',chunk=>chunks.push(chunk));res.on('end',()=>resolve(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:Object.fromEntries(Object.entries(res.headers).map(([key,value])=>[key,Array.isArray(value)?value.join(', '):value]))})));
    });req.on('error',reject);req.end(data===undefined?undefined:JSON.stringify(data));
  });
  const login = await request('/api/login', { password: 'test-password-long-enough' });
  assert.equal(login.status, 200, await login.clone().text()); cookie = login.headers.get('set-cookie').split(';')[0];
  const state = await (await request('/api/overview')).json();
  for (const provider of ['outlook-mail', 'outlook-calendar', 'teams', 'planner']) assert.equal(state.setup.documentOAuth[provider], true);
  const start = await request('/api/document-oauth/outlook-mail/start', {}); assert.equal(start.status, 200);
  const auth = new URL((await start.json()).url);
  const callback = await request('/api/document-oauth/outlook-mail/callback?' + new URLSearchParams({ state: auth.searchParams.get('state'), code: 'mock-code' }));
  assert.equal(callback.status, 303);
  const location = new URL(callback.headers.get('location'), 'https://ojt.example');
  const install = new URLSearchParams(location.hash.slice(1)).get('document-install'); assert(install);
  const picker = await (await request(`/api/document-oauth/installations/${install}/resource`)).json();
  assert.equal(picker.files[0].id, 'message:mail123');
  const selected = await request(`/api/document-oauth/installations/${install}/resource`, { approved: true, location: picker.files[0].id, sourceLabel: picker.files[0].name });
  assert.equal(selected.status, 201); const connection = await selected.json();
  assert.equal(connection.provider, 'outlook-mail');assert.equal(connection.name, 'Outlook 메일');
  assert.match(connection.sourceLabel, /실제 완료 보고/);
  assert.equal(connection.capabilities.sourceRead, true);assert.equal(connection.capabilities.post, false);assert.equal(connection.capabilities.handoff, false);
  const created = await request('/api/projects', { connectionId: connection.id, location: '' });
  assert.equal(created.status, 201, await created.clone().text());
  const { project } = await created.json();
  assert.equal(project.resourceId, 'message:mail123');
  assert.equal((await request('/api/projects', { connectionId: connection.id, location: 'message:another' })).status, 403);
  await app.jobs.tick();
  const detail = await (await request('/api/projects/' + project.id)).json();
  assert.ok(detail.evidence.some(item => item.resourceId === 'message:mail123' && item.version === 'mail-v1'));
  assert(calls.every(url => /^(https:\/\/login\.microsoftonline\.com|https:\/\/graph\.microsoft\.com)/.test(url)));
});
