import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';

async function setup(t, overrides = {}) {
  const store = new Store(); const calls = [];
  const app = await createApp({ store, env: { ADMIN_PASSWORD: 'test-only-password-1234', COMPANY_ID: 'A', SLACK_SIGNING_SECRET: 'test-signing-secret', OPENAI_MODEL: 'test' },
    connectors: { probe: async c => ({ sourceRead: true, practiceRead: true, post: false, handoff: Boolean(c.handoffVerifiedAt), resources: c.resourceIds.map(resourceId => ({ resourceId, sourceRead: true, practiceRead: true, post: false, handoff: resourceId === c.handoffVerifiedResourceId })) }), collect: async () => { calls.push('collect'); throw new Error('연결 계정이 없습니다.'); } }, ai: {}, ...overrides });
  const address = await app.start(0); const base = `http://127.0.0.1:${address.port}`;
  t.after(async () => { await app.close(); store.close(); });
  const publicUrl = overrides.env?.PUBLIC_URL && new URL(overrides.env.PUBLIC_URL);
  const origin = publicUrl?.origin || base;
  function send(path, options) {
    if (!publicUrl) return fetch(base + path, options);
    return new Promise((resolve, reject) => {
      const { body, ...init } = options;
      const req = httpRequest(base + path, { ...init, headers: { Host: publicUrl.host, ...init.headers } }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('error', reject);
        res.on('end', () => resolve(new Response(chunks.length ? Buffer.concat(chunks) : null, { status: res.statusCode, headers: res.headers })));
      });
      req.on('error', reject);
      req.end(body);
    });
  }
  const response = await send('/api/login', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'test-only-password-1234' }) });
  assert.equal(response.status, 200); const cookie = response.headers.get('set-cookie').split(';')[0];
  async function request(path, data, headers = {}) {
    return send(path, { method: data === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, ...(data === undefined ? {} : { Origin: origin, 'Content-Type': 'application/json' }), ...headers }, body: data === undefined ? undefined : JSON.stringify(data) });
  }
  return { app, store, base, cookie, request, calls };
}

test('saving the formal AI provider requires an explicit choice and does not use or expose a stored key', async t => {
  const key = 'test-gemini-credential-001';
  const { request, store } = await setup(t, {
    ai: undefined,
    env: { ADMIN_PASSWORD: 'test-only-password-1234', COMPANY_ID: 'A', GEMINI_API_KEY: key },
    geminiFetch() { assert.fail('model selection must not transmit records'); },
  });
  const path = '/api/ai/provider';
  const before = await (await request('/api/overview')).json();
  assert.equal(before.setup.aiProvider, 'openai');
  assert.equal(before.setup.aiConfigured, false);
  assert.equal((await request(path, { provider: 'gemini' })).status, 400);
  assert.equal((await request(path, { provider: 'other', approved: true })).status, 400);
  const response = await request(path, { provider: 'gemini', approved: true });
  assert.equal(response.status, 200);
  const selected = await response.json();
  assert.equal(selected.provider, 'gemini');
  assert.equal(selected.configured, true);
  assert.equal(store.get('settings', 'ojt-ai-provider', 'A').provider, 'gemini');
  const after = await (await request('/api/overview')).text();
  assert.ok(!after.includes(key));
  assert.equal(JSON.parse(after).setup.aiProvider, 'gemini');
});

const testSlack = (store, overrides = {}) => store.put('connections', {
  id: 'test-slack-connection', companyId: 'A', provider: 'slack', slackInstallId: 'mock-slack-install',
  status: 'active', resourceIds: ['CSOURCE', 'CTRAIN'], trainingResourceId: 'CTRAIN', slackTeamId: 'TTEST',
  approved: { read: true, transform: true, ai: true, disclose: true }, ...overrides,
});

test('admin app connection requires a session, rejects cross-origin writes and hides legacy credentials', async t => {
  const { base, store, request } = await setup(t);
  const start = '/api/app-connections/slack/start';
  assert.equal((await fetch(base + '/api/overview')).status, 401);
  assert.equal((await request(start, {}, { Cookie: '' })).status, 401);
  assert.equal((await request(start, {}, { Origin: 'https://other.example' })).status, 403);
  assert.deepEqual(await (await request(start, {})).json(), { status: 'setup_required', url: 'https://api.slack.com/apps' });
  const c = testSlack(store, { id: 'legacy', slackInstallId: null, credentialEnv: 'SLACK_BOT_TOKEN', readCredentialEnv: 'SLACK_READ_TOKEN' });
  assert.equal((await request('/api/connections', { provider: 'slack', credentialEnv: 'SLACK_BOT_TOKEN' })).status, 404);
  assert.equal((await request('/api/slack/local-connect', {})).status, 404);
  const state = await (await request('/api/overview')).json();
  assert.equal(state.catalog.length, 28);
  assert.equal(state.tasks.length, 0);
  assert.equal(state.summary.ready, 0);
  assert.deepEqual(state.connections, []);
  assert.doesNotMatch(JSON.stringify(state), /SLACK_(?:BOT|READ)_TOKEN|test-only-password-1234/);
  assert.equal((await request('/api/projects', { connectionId: c.id, location: 'CSOURCE' })).status, 400);
  const oauth = testSlack(store);
  assert.equal((await request('/api/projects', { connectionId: oauth.id, location: 'https://evil.example/arbitrary' })).status, 403);
});

test('HTTP project creation queues exactly once and keeps failed collection visible', async t => {
  const { app, store, request, calls } = await setup(t);
  const c = testSlack(store);
  const one = await (await request('/api/projects', { connectionId: c.id, location: 'CSOURCE' })).json();
  const two = await (await request('/api/projects', { connectionId: c.id, location: 'CSOURCE' })).json();
  assert.equal(one.id, two.id);
  const state = await (await request('/api/overview')).json(); assert.equal(state.jobs.length, 1);
  await app.jobs.tick(); assert.equal(calls.length, 1);
  const detail = await (await request(`/api/projects/${one.id}`)).json();
  assert.equal(detail.project.status, 'collection_failed'); assert.equal(detail.tasks.length, 0); assert.equal(detail.validation.ready, false);
  assert.equal((await request(`/api/projects/${one.id}/publish`, {})).status, 409);
});

test('the first signed Slack message verifies only the selected OAuth training channel', async t => {
  const { store, request, base } = await setup(t);
  const legacy = testSlack(store, { id: 'legacy-slack', slackInstallId: null });
  const c = testSlack(store);
  store.put('capabilities', { id: c.id, companyId: 'A', connectionId: c.id, handoff: false,
    resources: ['CSOURCE', 'CTRAIN'].map(resourceId => ({ resourceId, handoff: false })) });
  assert.equal((await request(`/api/connections/${c.id}/verify-handoff`, {})).status, 404);
  async function event(channel, signature = true) {
    const raw = JSON.stringify({ type: 'event_callback', team_id: 'TTEST', event_id: `EV-${channel}`, event: {
      type: 'message', user: 'ULEARN', channel, ts: `${Math.floor(Date.now() / 1000)}.000001`, text: '교육 시작',
    } });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sig = `v0=${createHmac('sha256', 'test-signing-secret').update(`v0:${timestamp}:${raw}`).digest('hex')}`;
    return fetch(base + '/api/webhooks/slack', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-slack-request-timestamp': timestamp, 'x-slack-signature': signature ? sig : 'v0=bad' }, body: raw });
  }
  assert.equal((await event('CTRAIN', false)).status, 401);
  await event('CSOURCE');
  assert.equal(store.get('connections', c.id, 'A').handoffVerifiedAt, undefined);
  const valid = await event('CTRAIN');
  assert.equal(valid.status, 200);
  assert.equal(store.get('connections', c.id, 'A').handoffVerifiedResourceId, 'CTRAIN');
  assert.equal(store.get('connections', legacy.id, 'A').handoffVerifiedAt, undefined);
  const { resources } = store.get('capabilities', c.id, 'A');
  assert.deepEqual(resources.map(resource => resource.handoff), [false, true]);
});

test('HTTP cannot inspect another company project and never exposes a trainee submission route', async t => {
  const { request, store } = await setup(t);
  store.put('projects', { id: 'other-project', companyId: 'B', status: 'published' });
  assert.equal((await request('/api/projects/other-project')).status, 404);
  assert.equal((await request('/api/submit', { text: 'work' })).status, 404);
});

test('hosted OAuth records the approved account before any training resource is accessed', async t => {
  const origin = 'https://ojt.example';
  const encryptionKey = 'test-encryption-key-at-least-32-characters';
  const googleScope = 'https://www.googleapis.com/auth/drive.readonly';
  const channel = { id: 'CTRAIN', name: 'training', is_private: true, is_member: true };
  const providerCalls = [];
  const { request, store } = await setup(t, {
    env: { PUBLIC_URL: origin, ADMIN_PASSWORD: 'test-only-password-1234', COMPANY_ID: 'A',
      GOOGLE_CLIENT_ID: 'test-google-client', GOOGLE_CLIENT_SECRET: 'test-google-secret', OAUTH_TOKEN_ENCRYPTION_KEY: encryptionKey,
      SLACK_CLIENT_ID: 'test-slack-client', SLACK_CLIENT_SECRET: 'test-slack-secret', SLACK_SIGNING_SECRET: 'test-slack-signing', SLACK_TOKEN_ENCRYPTION_KEY: encryptionKey },
    connectors: undefined,
    connectorFetch(url) {
      providerCalls.push('connector API request');
      assert.fail(`Unexpected connector request ${url}`);
    },
    async documentFetch(url, init) {
      providerCalls.push(url);
      assert.equal(url, 'https://oauth2.googleapis.com/token');
      return Response.json({ access_token: 'test-google-access', refresh_token: 'test-google-refresh', expires_in: 3600,
        scope: init.body.get('code') === 'partial-grant' ? 'https://www.googleapis.com/auth/userinfo.email' : googleScope });
    },
    async slackFetch(url, init) {
      assert.equal(url.origin, 'https://slack.com');
      const method = url.pathname.split('/').at(-1);
      providerCalls.push(method);
      if (method === 'oauth.v2.access') return Response.json({
        ok: true, team: { id: 'TTEAM', name: 'Test Workspace' }, access_token: 'test-slack-bot', bot_user_id: 'UBOT',
        scope: 'groups:read,groups:history,chat:write', authed_user: {
          id: 'UADMIN', access_token: 'test-slack-user',
          scope: init.body.get('code') === 'partial-grant' ? 'groups:read' : 'groups:read,groups:write.invites',
        },
      });
      if (method === 'conversations.list') return Response.json({ ok: true, channels: [channel] });
      if (method === 'conversations.info') return Response.json({ ok: true, channel });
      if (method === 'conversations.history') return Response.json({ ok: true, messages: [] });
      assert.fail(`Unexpected Slack request ${method}`);
    },
  });

  const apps = {};
  const tokenExchanges = [];
  const routes = [
    ['google', '/api/document-oauth/google', 'document', 'documentInstalls', 'https://oauth2.googleapis.com/token'],
    ['slack', '/api/slack/oauth', 'slack', 'slackInstalls', 'oauth.v2.access'],
  ];
  async function overview() {
    const response = await request('/api/overview');
    assert.equal(response.status, 200);
    const content = await response.text();
    assert.doesNotMatch(content, /test-google-(?:access|refresh)|test-slack-(?:bot|user)/);
    const state = JSON.parse(content);
    assert.deepEqual(state.authorizedApps, apps);
    return state;
  }

  for (const [provider, path, fragment, collection, exchange] of routes) {
    async function start() {
      const response = await request(path + '/start', {});
      assert.equal(response.status, 200);
      const authorization = new URL((await response.json()).url);
      assert.equal(authorization.searchParams.get('redirect_uri'), origin + path + '/callback');
      const state = authorization.searchParams.get('state');
      assert.ok(state);
      return state;
    }
    async function callback(params) {
      const response = await request(path + '/callback?' + new URLSearchParams(params));
      assert.equal(response.status, 303);
      return response.headers.get('location');
    }

    const canceled = await start();
    assert.equal(await callback({ state: canceled, error: 'access_denied' }), '/#' + fragment + '-error');
    const state = await start();
    assert.equal(await callback({ state: 'invalid-state', code: 'test-code' }), '/#' + fragment + '-error');
    assert.deepEqual(providerCalls, tokenExchanges);
    assert.equal(await callback({ state, code: 'partial-grant' }), '/#' + fragment + '-error');
    tokenExchanges.push(exchange);
    assert.deepEqual(providerCalls, tokenExchanges);
    assert.deepEqual(store.list(collection, 'A'), []);
    await overview();

    const location = await callback({ state: await start(), code: 'test-code' });
    const installId = new URLSearchParams(location.slice(2)).get(fragment + '-install');
    assert.match(installId || '', /^[a-f0-9]{36}$/);
    assert.equal(location, `/#${fragment}-install=${installId}${provider === 'slack' ? '' : '&provider=' + provider}`);
    const installation = store.get(collection, installId, 'A');
    assert.ok(installation);
    assert.doesNotMatch(JSON.stringify(installation), /test-google-(?:access|refresh)|test-slack-(?:bot|user)/);
    apps[provider] = { installId };
    tokenExchanges.push(exchange);
    assert.deepEqual((await overview()).connections, []);
    assert.deepEqual(providerCalls, tokenExchanges);
  }

  const channelPath = `/api/slack/installations/${apps.slack.installId}/channels`;
  assert.equal((await request(channelPath, { channelId: channel.id })).status, 400);
  assert.deepEqual(providerCalls, tokenExchanges);
  assert.deepEqual((await (await request(channelPath)).json()).channels, [{ id: channel.id, name: channel.name }]);
  const selection = await request(channelPath, { channelId: channel.id, approved: true });
  assert.equal(selection.status, 200);
  assert.deepEqual((await selection.json()).resourceIds, [channel.id]);
  assert.equal((await overview()).connections.length, 1);
  assert.deepEqual(providerCalls, [...tokenExchanges, 'conversations.list', 'conversations.info', 'conversations.info', 'conversations.info', 'conversations.history']);
});

test('Google Workspace approval selects and verifies a real connector resource before marking it connected', async t => {
  const thread = { id: '1919abcd', snippet: '교육용 스레드', messages: [{
    id: '1919abcd', internalDate: '1', payload: { mimeType: 'text/plain', body: { data: Buffer.from('교육용 원문').toString('base64url') } },
  }] };
  const event = { id: 'trainingevent', summary: '교육 일정', start: { date: '2026-11-28' }, etag: 'event-version' };
  async function googleFetch(url, init) {
    const target = new URL(url);
    if (target.hostname === 'oauth2.googleapis.com') {
      assert.ok(init.body.get('code_verifier'));
      return Response.json({ access_token: 'test-access', expires_in: 3600 });
    }
    assert.equal(init.headers.Authorization, 'Bearer test-access');
    const endpoints = {
      '/gmail/v1/users/me/threads': { threads: [{ id: thread.id, snippet: thread.snippet }] },
      ['/gmail/v1/users/me/threads/' + thread.id]: thread,
      '/calendar/v3/calendars/primary/events': { items: [event] },
      ['/calendar/v3/calendars/primary/events/' + event.id]: event,
      '/drive/v3/files': { files: [{ id: 'training-file-1', name: '교육 폴더' }] },
      '/drive/v3/files/training-file-1': { id: 'training-file-1', mimeType: 'application/vnd.google-apps.folder' },
    };
    return endpoints[target.pathname] ? Response.json(endpoints[target.pathname]) : Response.json({}, { status: 404 });
  }
  const { base, cookie, request } = await setup(t, {
    env: { ADMIN_PASSWORD: 'test-only-password-1234', GOOGLE_LOCAL_ORIGIN: 'http://127.0.0.1:5189',
      GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', OAUTH_TOKEN_ENCRYPTION_KEY: 'local-key-at-least-thirty-two-characters' },
    connectors: undefined, documentFetch: googleFetch, connectorFetch: googleFetch,
  });
  const resources = [
    ['gmail', 'gmail.readonly', thread.id],
    ['google-calendar', 'calendar.events.readonly', 'primary:' + event.id],
    ['google', 'drive.readonly', 'training-file-1'],
  ];
  for (const [provider, scope, resourceId] of resources) {
    const { url } = await (await request('/api/document-oauth/' + provider + '/start', {})).json();
    const authorization = new URL(url);
    assert.equal(authorization.searchParams.get('scope'), 'https://www.googleapis.com/auth/' + scope);
    const callback = await fetch(base + '/api/document-oauth/' + provider + '/callback?' + new URLSearchParams({ code: 'test-code', state: authorization.searchParams.get('state') }), { headers: { Cookie: cookie }, redirect: 'manual' });
    assert.equal(callback.status, 303);
    const id = new URLSearchParams(callback.headers.get('location').slice(2)).get('document-install');
    const resourcePath = '/api/document-oauth/installations/' + id + '/resource';
    const { files } = await (await request(resourcePath)).json();
    assert.equal(files[0].id, resourceId);
    assert.equal((await request(resourcePath, { location: resourceId })).status, 400);
    const saved = await request(resourcePath, { location: resourceId, approved: true });
    assert.equal(saved.status, 201);
    const connection = await saved.json();
    assert.equal(connection.capabilities.sourceRead, true);
    assert.equal(connection.capabilities.post, false);
    assert.equal(connection.capabilities.handoff, false);
  }
});

test('same-origin Vite bundles for admin, authoring, and mentor load cleanly', async t => {
  const { base, request } = await setup(t);
  for (const [route, rootId] of [['/', 'app'], ['/authoring', 'authoring-root'], ['/mentor', 'mentor-root']]) {
    const page = await fetch(base + route);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type') || '', /^text\/html;/);
    const html = await page.text();
    assert.ok(html.includes(`id="${rootId}"`), `${route} should include #${rootId}`);
    const assets = [...html.matchAll(/(?:src|href)="((?:\.)?\/assets\/[^"]+)"/g)].map(m => new URL(m[1], page.url));
    assert.ok(assets.length >= 2, `${route} should reference built Vite assets`);
    for (const assetPath of assets) {
      const asset = await fetch(assetPath);
      assert.equal(asset.status, 200, `${assetPath} should be served from dist`);
      assert.match(asset.headers.get('content-type') || '', assetPath.pathname.endsWith('.css') ? /^text\/css;/ : /^text\/javascript;/);
    }
  }
  assert.equal((await fetch(base + '/authoring.js')).status, 404);
  const catalog = await (await request('/api/authoring/catalog')).json();
  assert.equal(catalog.catalog.length, 28);
  const sample = await (await request('/api/authoring/examples/OJT-10')).json();
  assert.equal(sample.loadSample, true);
  assert.ok(sample.projectUrl);
  const taskDetail = await (await request('/api/authoring/tasks/OJT-10')).json();
  assert.ok(Array.isArray(taskDetail.issues));
  assert.ok(Array.isArray(taskDetail.versions));
});
