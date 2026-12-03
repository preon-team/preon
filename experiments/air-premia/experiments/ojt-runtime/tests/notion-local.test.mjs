import assert from 'node:assert/strict';
import { request } from 'node:http';
import test from 'node:test';
import { createNotionCallbackRelay, notionCallbackPath } from '../scripts/notion-callback-relay.mjs';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';

test('HTTPS callback relay redirects only Notion OAuth results to the fixed local callback', async t => {
  const relay = createNotionCallbackRelay(5189);
  await new Promise(resolve => relay.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => relay.close(resolve)));
  const base = 'http://127.0.0.1:' + relay.address().port;
  assert.equal((await fetch(base + '/api/overview')).status, 404);
  assert.equal((await fetch(base + notionCallbackPath + '?state=invalid&code=demo')).status, 400);
  const state = 'a'.repeat(43);
  const result = await fetch(base + notionCallbackPath + '?state=' + state + '&code=demo&next=https://other.example', { redirect: 'manual' });
  assert.equal(result.status, 303);
  assert.equal(result.headers.get('location'), 'http://127.0.0.1:5189' + notionCallbackPath + '?state=' + state + '&code=demo');
  assert.equal(result.headers.get('referrer-policy'), 'no-referrer');
});

test('localhost administrator OAuth session lists and reads only the approved Notion page', async t => {
  const companyId = 'notion-local-test';
  const origin = 'http://localhost:5189';
  const store = new Store();
  const pageId = '2b53a68c-4d52-454b-ab62-1b670ce99f11';
  const compactId = pageId.replaceAll('-', '');
  const content = { object: 'page', id: pageId, last_edited_time: '2026-11-01T00:00:00Z',
    properties: { title: { type: 'title', title: [{ plain_text: '교육 안내' }] } } };
  const pagesRead = [];
  const notionFetch = async (url, init) => {
    const target = new URL(url);
    assert.equal(target.origin, 'https://api.notion.com');
    if (target.pathname === '/v1/oauth/token') {
      assert.equal(JSON.parse(init.body).redirect_uri, origin + notionCallbackPath);
      return Response.json({ access_token: 'test-notion-access' });
    }
    assert.equal(init.headers.Authorization, 'Bearer test-notion-access');
    if (target.pathname === '/v1/search') return Response.json({ results: [content] });
    if (target.pathname === '/v1/pages/' + compactId) return Response.json(content);
    if (target.pathname === '/v1/blocks/' + compactId + '/children') {
      pagesRead.push(compactId);
      return Response.json({ results: [{ id: 'approved-block', type: 'paragraph', paragraph: { rich_text: [{ plain_text: '교육용 원문' }] } }] });
    }
    return Response.json({}, { status: 404 });
  };
  const app = await createApp({ store, env: { COMPANY_ID: companyId, ADMIN_PASSWORD: 'test-password-notion-local',
    NOTION_LOCAL_ORIGIN: origin, NOTION_CLIENT_ID: 'test-client', NOTION_CLIENT_SECRET: 'test-secret',
    OAUTH_TOKEN_ENCRYPTION_KEY: 'test-notion-encryption-key-at-least-32' }, documentFetch: notionFetch, connectorFetch: notionFetch });
  const address = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  let cookie;
  function call(path, data, host = 'localhost:5189') {
    return new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port: address.port, path, method: data === undefined ? 'GET' : 'POST',
        headers: { Host: host, Origin: 'http://' + host, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) } }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, json: () => JSON.parse(Buffer.concat(chunks)) }));
      });
      req.on('error', reject);
      req.end(data === undefined ? undefined : JSON.stringify(data));
    });
  }
  const login = await call('/api/login', { password: 'test-password-notion-local' });
  assert.equal(login.status, 200);
  cookie = login.headers['set-cookie'][0].split(';')[0];
  const start = '/api/document-oauth/notion/start';
  assert.equal((await call(start, {}, '127.0.0.1:5189')).status, 409);
  const auth = new URL((await call(start, {})).json().url);
  assert.equal(auth.searchParams.get('redirect_uri'), origin + notionCallbackPath);
  const callback = await call(notionCallbackPath + '?' + new URLSearchParams({ state: auth.searchParams.get('state'), code: 'test-code' }));
  assert.equal(callback.status, 303);
  const id = new URLSearchParams(callback.headers.location.slice(2)).get('document-install');
  const path = '/api/document-oauth/installations/' + id + '/resource';
  const appLink = 'https://app.notion.com/p/test-' + compactId + '?source=copy_link';
  assert.deepEqual((await call(path)).json().files, [{ id: compactId, name: '교육 안내' }]);
  assert.equal((await call(path, { location: compactId })).status, 400);
  const selected = await call(path, { location: appLink, approved: true });
  assert.equal(selected.status, 201);
  assert.equal(selected.json().capabilities.sourceRead, true);
  assert.deepEqual(selected.json().approved, { read: true, transform: false, ai: false, disclose: false });
  assert.deepEqual(pagesRead, [compactId]);
  const educationSource = await call(path, { location: appLink, approved: true, educationApproved: true });
  assert.equal(educationSource.status, 201);
  const connectionId = educationSource.json().id;
  const alternate = 'https://app.notion.com/p/test-' + compactId;
  const project = await call('/api/projects', { connectionId, location: alternate });
  assert.equal(project.status, 201);
  assert.equal(project.json().resourceId, compactId);
  assert.equal((await call('/api/projects', { connectionId, location: 'https://app.notion.com/p/another-' + 'f'.repeat(32) })).status, 403);
});
