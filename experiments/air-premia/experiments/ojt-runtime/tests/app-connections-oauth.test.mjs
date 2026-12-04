import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { request } from 'node:http';
import test from 'node:test';
import { createApp } from '../src/server.mjs';
import { providerSetupLinks } from '../src/app-connection-setup.mjs';
import { Store } from '../src/store.mjs';

const origin = 'https://ojt.example';
const password = 'fake-admin-test-password';
const companyId = 'app-connections-oauth-test';
const key = 'fake-oauth-encryption-key-for-tests-only';
const oauthServices = {
  SLACK: ['https://slack.com/oauth/v2/authorize', 'https://slack.com/api/oauth.v2.access'],
  NOTION: ['https://api.notion.com/v1/oauth/authorize', 'https://api.notion.com/v1/oauth/token'],
  MICROSOFT: ['https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize', 'https://login.microsoftonline.com/organizations/oauth2/v2.0/token'],
  GOOGLE: ['https://accounts.google.com/o/oauth2/v2/auth', 'https://oauth2.googleapis.com/token'],
  DROPBOX: ['https://www.dropbox.com/oauth2/authorize', 'https://api.dropboxapi.com/oauth2/token'],
  BOX: ['https://account.box.com/api/oauth2/authorize', 'https://api.box.com/oauth2/token'],
  TYPEFORM: ['https://api.typeform.com/oauth/authorize', 'https://api.typeform.com/oauth/token'],
  ...Object.fromEntries(['JIRA', 'JIRA_SERVICE_MANAGEMENT', 'CONFLUENCE'].map(key => [key, ['https://auth.atlassian.com/authorize', 'https://auth.atlassian.com/oauth/token']])),
  ASANA: ['https://app.asana.com/-/oauth_authorize', 'https://app.asana.com/-/oauth_token'],
  NAVER_WORKS: ['https://auth.worksmobile.com/oauth2/v2.0/authorize', 'https://auth.worksmobile.com/oauth2/v2.0/token'],
};
const apps = {
  slack: ['SLACK', 'groups:read,groups:history,chat:write'],
  notion: ['NOTION', null],
  graph: ['MICROSOFT', 'offline_access Files.Read.All'],
  sharepoint: ['MICROSOFT', 'offline_access Sites.Read.All'],
  'microsoft-lists': ['MICROSOFT', 'offline_access Sites.Read.All'],
  'forms-workbook': ['MICROSOFT', 'offline_access Files.Read.All'],
  'outlook-mail': ['MICROSOFT', 'offline_access Mail.Read'],
  'outlook-calendar': ['MICROSOFT', 'offline_access Calendars.Read'],
  teams: ['MICROSOFT', 'offline_access Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All'],
  planner: ['MICROSOFT', 'offline_access Tasks.Read'],
  google: ['GOOGLE', 'https://www.googleapis.com/auth/drive.readonly'],
  gmail: ['GOOGLE', 'https://www.googleapis.com/auth/gmail.readonly'],
  'google-calendar': ['GOOGLE', 'https://www.googleapis.com/auth/calendar.events.readonly'],
  dropbox: ['DROPBOX', 'files.metadata.read files.content.read'],
  box: ['BOX', null],
  typeform: ['TYPEFORM', 'forms:read responses:read offline'],
  jira: ['JIRA', 'read:jira-work offline_access'],
  'jira-service-management': ['JIRA_SERVICE_MANAGEMENT', 'read:servicedesk-request read:jira-work offline_access'],
  confluence: ['CONFLUENCE', 'read:page:confluence offline_access'],
  asana: ['ASANA', 'tasks:read stories:read'],
  'naver-works-approval': ['NAVER_WORKS', 'businessSupport.approval.read'],
  'naver-works-attendance': ['NAVER_WORKS', 'businessSupport.attendance.read'],
};
const atlassianProvider = provider => ['jira', 'jira-service-management', 'confluence'].includes(provider);
const callbackPath = provider => provider === 'slack' ? '/api/slack/oauth/callback' : `/api/document-oauth/${atlassianProvider(provider) ? 'atlassian' : provider}/callback`;
const startPath = provider => `/api/app-connections/${provider}/start`;
const clientId = service => `fake-${service.toLowerCase()}-client`;
const clientSecret = service => `fake-${service.toLowerCase()}-secret`;
const grants = Object.fromEntries(Object.keys(apps).map(provider => [`test-code-${provider}`, provider]));

async function setup(t, envOverrides = {}, browserOrigin = origin) {
  const store = new Store();
  const providerCalls = [];
  let slackAvailable = true;
  const env = {
    PUBLIC_URL: origin, COMPANY_ID: companyId, ADMIN_PASSWORD: password,
    SLACK_SIGNING_SECRET: 'fake-slack-signing-secret', SLACK_TOKEN_ENCRYPTION_KEY: key, OAUTH_TOKEN_ENCRYPTION_KEY: key,
  };
  for (const service of Object.keys(oauthServices)) {
    env[`${service}_CLIENT_ID`] = clientId(service);
    env[`${service}_CLIENT_SECRET`] = clientSecret(service);
  }
  const oauthFetch = async (url, init) => {
    const params = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : JSON.parse(init.body || '{}');
    providerCalls.push({ url: String(url), method: init.method, headers: init.headers, params });
    if (String(url) === 'https://slack.com/api/auth.test') return Response.json(slackAvailable
      ? { ok: true, team_id: 'TTEAM', user_id: 'UBOT' } : { ok: false, error: 'token_revoked' });
    const provider = grants[params.code];
    if (!provider) return Response.json({}, { status: 400 });
    if (provider === 'slack') return Response.json({
      ok: true, access_token: 'fake-slack-bot-access', bot_user_id: 'UBOT', team: { id: 'TTEAM', name: 'Test Team' },
      scope: apps.slack[1], authed_user: { id: 'UADMIN', access_token: 'fake-slack-user-access', scope: 'groups:read,groups:write.invites' },
    });
    return Response.json({ access_token: `fake-access-${provider}`, scope: apps[provider][1] });
  };
  const app = await createApp({ store, env: { ...env, ...envOverrides }, slackFetch: oauthFetch, documentFetch: oauthFetch, connectorFetch: oauthFetch });
  t.after(async () => { await app.close(); store.close(); });
  const address = await app.start(0);
  function call(path, { data, cookie, requestOrigin = browserOrigin } = {}) {
    return new Promise((resolve, reject) => {
      const req = request({
        hostname: '127.0.0.1', port: address.port, path, method: data === undefined ? 'GET' : 'POST',
        headers: { Host: new URL(browserOrigin).host, Origin: requestOrigin, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
      }, res => {
        const chunks = [];
        res.on('data', chunk => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, json: () => JSON.parse(Buffer.concat(chunks)) }));
      });
      req.on('error', reject);
      req.end(data === undefined ? undefined : JSON.stringify(data));
    });
  }
  async function login() {
    const response = await call('/api/login', { data: { password } });
    assert.equal(response.status, 200);
    return response.headers['set-cookie'][0].split(';')[0];
  }
  return { call, login, providerCalls, store, revokeSlack: () => { slackAvailable = false; } };
}

test('Jira Service Management has a loopback OAuth callback for the embedded local administrator', async t => {
  const localOrigin = 'http://127.0.0.1:5483';
  const { call, login, providerCalls } = await setup(t, {
    PUBLIC_URL: '', PORT: '5483', OJT_PREON_EMBEDDED: 'true',
    JIRA_SERVICE_MANAGEMENT_LOCAL_ORIGIN: localOrigin,
  }, localOrigin);
  const cookie = await login();
  const provider = 'jira-service-management';
  const result = await call(startPath(provider), { data: {}, cookie });
  assert.equal(result.status, 200);
  assert.equal(result.json().status, 'authorization_required');
  const authorization = new URL(result.json().url);
  const path = callbackPath(provider);
  const redirect = localOrigin + '/ojt-runtime' + path;
  assert.equal(authorization.searchParams.get('redirect_uri'), redirect);
  assert.equal(authorization.searchParams.get('audience'), 'api.atlassian.com');

  const params = new URLSearchParams({ state: authorization.searchParams.get('state'), code: 'test-code-' + provider });
  const callback = await call(path + '?' + params, { cookie });
  assert.equal(callback.status, 303);
  assert.match(callback.headers.location, /^\/admin\/ojt#document-install=/);
  assert.equal(providerCalls.at(-1).params.redirect_uri, redirect);
  assert.ok((await call('/api/overview', { cookie })).json().authorizedApps[provider].installId);
});

function callback(provider, state, extra = { code: `test-code-${provider}` }) {
  return `${callbackPath(provider)}?${new URLSearchParams({ state, ...extra })}`;
}

test('every workplace app authorizes through the shared administrator route before selecting resources', async t => {
  const { call, login, providerCalls, store, revokeSlack } = await setup(t);
  const cookie = await login();
  const before = (await call('/api/overview', { cookie })).json();
  assert.deepEqual(before.authorizedApps, {});
  assert.equal(before.setup.slackOAuthConfigured, true);
  assert.deepEqual(Object.keys(before.setup.documentOAuth).sort(), Object.keys(apps).filter(provider => provider !== 'slack').sort());
  assert.ok(Object.values(before.setup.documentOAuth).every(Boolean));

  const authorizedApps = {};
  for (const [provider, [service, scope]] of Object.entries(apps)) {
    await t.test(provider, async () => {
      const [authorizeEndpoint, tokenEndpoint] = oauthServices[service];
      const callCount = providerCalls.length;
      const start = await call(startPath(provider), { data: {}, cookie });
      assert.equal(start.status, 200, JSON.stringify(start.json()));
      assert.equal(providerCalls.length, callCount);
      const authorization = new URL(start.json().url);
      const redirectUri = origin + callbackPath(provider);
      assert.equal(authorization.origin + authorization.pathname, authorizeEndpoint);
      assert.equal(authorization.searchParams.get('client_id'), clientId(service));
      assert.equal(authorization.searchParams.get('redirect_uri'), redirectUri);
      assert.equal(authorization.searchParams.get('scope'), scope);
      assert.equal(authorization.searchParams.has('client_secret'), false);
      const state = authorization.searchParams.get('state');
      assert.match(state, /^[\w-]{43}$/);

      const result = await call(callback(provider, state), { cookie });
      assert.equal(result.status, 303);
      assert.equal(result.headers['cache-control'], 'no-store');
      assert.match(result.headers.location, /^\/#/);
      const fragment = new URLSearchParams(new URL(result.headers.location, origin).hash.slice(1));
      const installId = fragment.get(provider === 'slack' ? 'slack-install' : 'document-install');
      assert.match(installId || '', /^[a-f0-9]{36}$/, result.headers.location);
      if (provider !== 'slack') assert.equal(fragment.get('provider'), provider);
      authorizedApps[provider] = { installId };

      assert.equal(providerCalls.length, callCount + 1);
      const exchange = providerCalls.at(-1);
      assert.equal(exchange.url, tokenEndpoint);
      assert.equal(exchange.method, 'POST');
      assert.equal(exchange.params.code, `test-code-${provider}`);
      assert.equal(exchange.params.redirect_uri, redirectUri);
      if (provider !== 'slack') assert.equal(exchange.params.grant_type, 'authorization_code');
      if (provider === 'notion') {
        assert.equal(exchange.headers.Authorization, 'Basic ' + Buffer.from(`${clientId(service)}:${clientSecret(service)}`).toString('base64'));
      } else {
        assert.equal(exchange.params.client_id, clientId(service));
        assert.equal(exchange.params.client_secret, clientSecret(service));
      }
      if (atlassianProvider(provider)) {
        assert.equal(authorization.searchParams.get('audience'), 'api.atlassian.com');
        assert.equal(authorization.searchParams.get('prompt'), 'consent');
        assert.equal(exchange.headers['Content-Type'], 'application/json');
      }
      if (['MICROSOFT', 'GOOGLE', 'DROPBOX', 'ASANA'].includes(service)) {
        assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
        const challenge = createHash('sha256').update(exchange.params.code_verifier).digest('base64url');
        assert.equal(authorization.searchParams.get('code_challenge'), challenge);
      }
    });
  }

  const after = (await call('/api/overview', { cookie })).json();
  assert.deepEqual(after.authorizedApps, authorizedApps);
  assert.deepEqual(Object.keys(after.authorizedApps).sort(), Object.keys(apps).sort());
  assert.deepEqual(after.connections, []);
  assert.deepEqual(store.list('connections', companyId), []);
  assert.deepEqual(store.list('capabilities', companyId), []);
  assert.equal(providerCalls.length, Object.keys(apps).length);
  const installs = [...store.list('documentInstalls', companyId), ...store.list('slackInstalls', companyId)];
  assert.equal(installs.length, Object.keys(apps).length);
  assert.ok(installs.every(install => install.sealed));
  assert.doesNotMatch(JSON.stringify(installs), /fake-(?:access|slack-bot|slack-user)/);

  for (const [provider, account] of Object.entries(authorizedApps)) {
    const reuse = await call(startPath(provider), { data: {}, cookie });
    assert.deepEqual(reuse.json(), { status: 'connected', installId: account.installId });
  }
  assert.deepEqual(providerCalls.slice(Object.keys(apps).length).map(event => event.url), ['https://slack.com/api/auth.test']);
  revokeSlack();
  assert.equal((await call(startPath('slack'), { data: {}, cookie })).json().status, 'authorization_required');
  const oldGrant = store.get('documentInstalls', authorizedApps.teams.installId, companyId);
  store.put('documentInstalls', { ...oldGrant, scope: 'User.Read' });
  assert.equal((await call(startPath('teams'), { data: {}, cookie })).json().status, 'authorization_required');
  assert.equal((await call(startPath('google'), { data: { force: true }, cookie })).json().status, 'authorization_required');
});

test('administrator authorization checks apply before the shared route or callback contacts a provider', async t => {
  const { call, login, providerCalls } = await setup(t, { BOX_CLIENT_SECRET: '' });
  assert.equal((await call(startPath('notion'), { data: {} })).status, 401);
  const cookie = await login();
  const otherCookie = await login();
  assert.equal((await call(startPath('slack'), { data: {}, cookie, requestOrigin: 'https://other.example' })).status, 403);
  assert.equal((await call(startPath('unknown'), { data: {}, cookie })).status, 404);
  assert.deepEqual((await call(startPath('box'), { data: {}, cookie })).json(), { status: 'setup_required', url: providerSetupLinks.box });

  const notion = await call(startPath('notion'), { data: {}, cookie });
  assert.equal(notion.status, 200);
  const notionState = new URL(notion.json().url).searchParams.get('state');
  assert.equal((await call(callback('notion', 'wrong-state'), { cookie })).headers.location, '/#document-error');
  assert.equal((await call(callback('google', notionState), { cookie })).headers.location, '/#document-error');
  assert.equal((await call(callback('notion', notionState), { cookie: otherCookie })).headers.location, '/#document-error');
  assert.equal((await call(callback('notion', notionState, { error: 'access_denied' }), { cookie })).headers.location, '/#document-error');
  assert.equal((await call(callback('notion', notionState), { cookie })).headers.location, '/#document-error');

  const slack = await call(startPath('slack'), { data: {}, cookie });
  assert.equal(slack.status, 200);
  const slackState = new URL(slack.json().url).searchParams.get('state');
  assert.equal((await call(callback('slack', slackState), { cookie: otherCookie })).headers.location, '/#slack-error');
  assert.equal((await call(callback('slack', slackState, { error: 'access_denied' }), { cookie })).headers.location, '/#slack-error');
  assert.equal((await call(callback('slack', slackState), { cookie })).headers.location, '/#slack-error');

  assert.deepEqual(providerCalls, []);
  assert.deepEqual((await call('/api/overview', { cookie })).json().authorizedApps, {});
});

test('every unconfigured app returns its supplier setup page, and configured managed apps connect directly', async t => {
  const managed = {
    'hiworks-approval': 'HIWORKS_OFFICE_TOKEN', 'hiworks-expense': 'HIWORKS_EXPENSE_OFFICE_TOKEN', dooray: 'DOORAY_API_TOKEN',
  };
  assert.deepEqual(Object.keys(providerSetupLinks).sort(), [...Object.keys(apps), ...Object.keys(managed)].sort());
  const unavailable = Object.fromEntries(Object.keys(oauthServices).map(service => [service + '_CLIENT_SECRET', '']));
  const { call, login, providerCalls } = await setup(t, unavailable);
  const cookie = await login();
  for (const provider of Object.keys(providerSetupLinks)) {
    const response = await call(startPath(provider), { data: {}, cookie });
    assert.equal(response.status, 200, provider);
    assert.deepEqual(response.json(), { status: 'setup_required', url: providerSetupLinks[provider] });
    assert.equal(new URL(response.json().url).protocol, 'https:');
  }
  assert.deepEqual(providerCalls, []);
  const configured = await setup(t, Object.fromEntries(Object.values(managed).map(name => [name, 'synthetic-managed-token'])));
  const managedCookie = await configured.login();
  for (const provider of Object.keys(managed)) {
    const first = (await configured.call(startPath(provider), { data: {}, cookie: managedCookie })).json();
    assert.equal(first.status, 'connected');
    assert.match(first.installId, /^[a-f0-9]{36}$/);
    assert.deepEqual((await configured.call(startPath(provider), { data: {}, cookie: managedCookie })).json(), first);
  }
  assert.deepEqual(configured.providerCalls, []);
});

test('disconnect all retires stored installations, approved resources and pending approvals for just this company', async t => {
  const { call, login, store } = await setup(t);
  const cookie = await login();
  const request = async provider => new URL((await call(startPath(provider), { data: {}, cookie })).json().url).searchParams.get('state');
  const initialized = await request('google');
  await call(callback('google', initialized), { cookie });
  const googleId = (await call('/api/overview', { cookie })).json().authorizedApps.google.installId;
  const waiting = await request('slack');
  const ready = { id: 'slack-location', companyId, provider: 'slack', slackInstallId: 'existing', status: 'active', approved: { read: true } };
  const upload = { id: 'upload', companyId, provider: 'local-folder', status: 'active' };
  const other = { ...ready, companyId: 'another-company' };
  for (const row of [ready, upload, other]) store.put('connections', row);
  const path = '/api/app-connections/disconnect-all';
  assert.equal((await call(path, { data: {}, cookie })).status, 400);
  assert.deepEqual((await call(path, { data: { confirmed: true }, cookie })).json(), { connections: 1, installations: 1 });
  assert.equal(store.get('connections', ready.id, companyId).status, 'revoked');
  assert.equal(store.get('connections', upload.id, companyId).status, 'active');
  assert.equal(store.get('connections', other.id, other.companyId).status, 'active');
  assert.equal(store.get('documentInstalls', googleId, companyId).sealed, undefined);
  assert.equal((await call(`/api/document-oauth/installations/${googleId}/resource`, { cookie })).status, 409);
  assert.equal((await call(callback('slack', waiting), { cookie })).headers.location, '/#slack-error');
  assert.deepEqual((await call('/api/overview', { cookie })).json().authorizedApps, {});
  assert.deepEqual((await call(path, { data: { confirmed: true }, cookie })).json(), { connections: 0, installations: 0 });
});
