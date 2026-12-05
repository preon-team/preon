import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createServer, request } from 'node:http';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';
import { googleSlackPreviewResource } from './preview-google-slack-fixtures.mjs';
import { microsoftPreviewResource, previewSharePointSite } from './preview-microsoft-fixtures.mjs';
import { otherPreviewResource } from './preview-other-fixtures.mjs';
import { workPreviewResource } from './preview-work-fixtures.mjs';

const host = '127.0.0.1';
if (process.platform === 'win32' && !process.env.PYTHON_BIN) {
  const python = spawnSync('py', ['-3', '-c', 'import sys; print(sys.executable)'], { encoding: 'utf8', windowsHide: true });
  if (python.status === 0 && python.stdout.trim()) process.env.PYTHON_BIN = python.stdout.trim();
}
const port = Number(process.argv[2] || 5402);
if (!Number.isInteger(port) || (port !== 0 && port < 1024) || port > 65535) throw new Error('1024~65535 사이의 미리보기 포트를 지정하세요.');
let previewOrigin, previewCookie;
const serverOrigin = 'https://ojt-preview.invalid';
const secret = randomBytes(32).toString('hex');
const env = { COMPANY_ID: 'oauth-preview', HOST: host, PUBLIC_URL: serverOrigin, ADMIN_PASSWORD: secret,
  OAUTH_TOKEN_ENCRYPTION_KEY: secret, SLACK_TOKEN_ENCRYPTION_KEY: secret, SLACK_SIGNING_SECRET: secret };
const groups = {
  SLACK: ['https://slack.com/api/oauth.v2.access', { slack: 'Slack' }],
  NOTION: ['https://api.notion.com/v1/oauth/token', { notion: 'Notion' }],
  GOOGLE: ['https://oauth2.googleapis.com/token', { google: 'Google Drive', gmail: 'Gmail', 'google-calendar': 'Google Calendar' }],
  MICROSOFT: ['https://login.microsoftonline.com/organizations/oauth2/v2.0/token', {
    teams: 'Microsoft Teams', graph: 'OneDrive', sharepoint: 'SharePoint', 'microsoft-lists': 'Microsoft Lists',
    'forms-workbook': 'Microsoft Forms', 'outlook-mail': 'Outlook 메일', 'outlook-calendar': 'Outlook 일정', planner: 'Microsoft Planner',
  }],
  DROPBOX: ['https://api.dropboxapi.com/oauth2/token', { dropbox: 'Dropbox' }],
  BOX: ['https://api.box.com/oauth2/token', { box: 'Box' }],
  TYPEFORM: ['https://api.typeform.com/oauth/token', { typeform: 'Typeform' }],
  JIRA: ['https://auth.atlassian.com/oauth/token', { jira: 'Jira' }],
  JIRA_SERVICE_MANAGEMENT: ['https://auth.atlassian.com/oauth/token', { 'jira-service-management': 'Jira Service Management' }],
  CONFLUENCE: ['https://auth.atlassian.com/oauth/token', { confluence: 'Confluence' }],
  ASANA: ['https://app.asana.com/-/oauth_token', { asana: 'Asana' }],
  NAVER_WORKS: ['https://auth.worksmobile.com/oauth2/v2.0/token', { 'naver-works-approval': '네이버웍스 결재', 'naver-works-attendance': '네이버웍스 근태' }],
};
const providers = new Map();
for (const [service, [tokenEndpoint, entries]] of Object.entries(groups)) {
  env[service + '_CLIENT_ID'] = 'preview-client';
  env[service + '_CLIENT_SECRET'] = 'preview-secret';
  for (const [id, name] of Object.entries(entries)) providers.set(id, { name, tokenEndpoint });
}

const attempts = new Map();
const grants = new Map();
const events = [];
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const listen = (server, port) => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(port, host, () => resolve(server.address().port));
});
const read = async req => {
  const parts = [];
  for await (const chunk of req) parts.push(chunk);
  return Buffer.concat(parts);
};
function log(provider, action, endpoint) {
  events.push({ app: providers.get(provider).name, action, endpoint });
  if (events.length > 100) events.shift();
}
function html(res, title, body) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  res.end('<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
    escape(title) + '</title><style>body{background:#f3f6fa;color:#17263a;font:16px system-ui;margin:0;padding:7vh 20px}main{max-width:600px;margin:auto;background:white;border-radius:20px;padding:32px}button{background:#2265cc;color:white;border:0;padding:10px 16px;border-radius:8px;margin:8px 8px 8px 0;font:inherit;cursor:pointer}a{color:#225bb1}small{color:#53667d}li{margin:12px 0;overflow-wrap:anywhere}code{font-size:.84rem}</style><main>' +
    body + '</main></html>');
}
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(value));
}

const mockProvider = createServer(async (req, res) => {
  const url = new URL(req.url, mockOrigin);
  if (req.headers.host !== new URL(mockOrigin).host) return res.writeHead(403).end();
  if (req.method === 'GET' && url.pathname === '/authorize') {
    const state = url.searchParams.get('state');
    const attempt = attempts.get(state);
    if (!attempt || attempt.expires < Date.now()) return res.writeHead(400).end('승인 요청이 만료됐어요.');
    log(attempt.provider, '공급자가 승인 요청을 받음', 'GET ' + mockOrigin + '/authorize');
    const title = providers.get(attempt.provider).name + ' 연결 승인';
    return html(res, title, '<small>합성 계정 · 모의 OAuth 공급자</small><h1>' + escape(title) +
      '</h1><p>이 계정의 요청을 승인하면 OJT에 돌아가 연결 완료가 표시됩니다.</p>' +
      '<form method="post" action="/decision"><input type="hidden" name="state" value="' + escape(state) +
      '"><button name="decision" value="approve">승인</button><button name="decision" value="cancel">취소</button></form>' +
      '<a href="' + previewOrigin + '/preview/requests">요청 기록 보기</a>');
  }
  if (req.method === 'POST' && url.pathname === '/decision') {
    const form = new URLSearchParams((await read(req)).toString());
    const state = form.get('state');
    const attempt = attempts.get(state);
    if (!attempt || attempt.expires < Date.now() || !['approve', 'cancel'].includes(form.get('decision'))) return res.writeHead(400).end();
    attempts.delete(state);
    const callback = new URL(attempt.redirect.pathname, previewOrigin);
    callback.searchParams.set('state', state);
    if (form.get('decision') === 'approve') {
      const code = randomBytes(24).toString('base64url');
      grants.set(code, attempt);
      callback.searchParams.set('code', code);
    } else callback.searchParams.set('error', 'access_denied');
    log(attempt.provider, '공급자가 승인 결과를 OJT에 보냄', 'GET ' + callback.origin + callback.pathname);
    return res.writeHead(303, { Location: callback.href, 'Cache-Control': 'no-store' }).end();
  }
  if (req.method === 'POST' && url.pathname === '/token') {
    const body = (await read(req)).toString();
    let form;
    try {
      form = req.headers['content-type']?.startsWith('application/json')
        ? new URLSearchParams(JSON.parse(body)) : new URLSearchParams(body);
    } catch {
      return json(res, 400, { error: 'invalid_request' });
    }
    const grant = grants.get(form.get('code'));
    if (!grant || grant.expires < Date.now() || req.headers['x-preview-endpoint'] !== providers.get(grant.provider).tokenEndpoint ||
      form.get('redirect_uri') !== grant.redirect.href) return json(res, 400, { error: 'invalid_grant' });
    if (grant.challenge && createHash('sha256').update(form.get('code_verifier') || '').digest('base64url') !== grant.challenge) {
      return json(res, 400, { error: 'invalid_grant' });
    }
    grants.delete(form.get('code'));
    log(grant.provider, '공급자가 토큰 교환 요청을 받음', 'POST ' + mockOrigin + '/token');
    if (grant.provider === 'slack') {
      return json(res, 200, { ok: true, scope: grant.scope, team: { id: 'TPREVIEW', name: '미리보기 교육팀' },
        access_token: 'preview-bot', bot_user_id: 'UBOT', authed_user: { id: 'UPREVIEW', access_token: 'preview-user' } });
    }
    return json(res, 200, { access_token: 'preview-access-' + grant.provider, expires_in: 3600, ...(grant.scope && { scope: grant.scope }) });
  }
  if (req.method === 'POST' && url.pathname === '/resource') {
    try {
      const { endpoint, ...options } = JSON.parse(await read(req));
      const target = new URL(endpoint);
      const response = googleSlackPreviewResource(target) || await microsoftPreviewResource(target, options) || await otherPreviewResource(target, options) || workPreviewResource(target);
      if (!response) return json(res, 404, { error: 'preview_resource_missing' });
      const credential = options.headers?.authorization || options.headers?.Authorization || '';
      const provider = credential.match(/^Bearer preview-access-([a-z-]+)$/)?.[1] || (target.hostname === 'slack.com' ? 'slack' : '');
      if (providers.has(provider)) log(provider, '공급자가 교육 자료 요청을 받음',
        'POST ' + mockOrigin + '/resource (' + options.method + ' ' + target.origin + target.pathname + ')');
      return res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
    } catch {
      return json(res, 400, { error: 'invalid_preview_resource' });
    }
  }
  return res.writeHead(404).end();
});
const mockOrigin = 'http://' + host + ':' + await listen(mockProvider, 0);
const tokenEndpoints = new Set([...providers.values()].map(provider => provider.tokenEndpoint));
function exchange(url, options = {}) {
  const endpoint = String(url);
  if (tokenEndpoints.has(endpoint) && options.method === 'POST') {
    return fetch(mockOrigin + '/token', { ...options, redirect: 'error', headers: { ...options.headers, 'x-preview-endpoint': endpoint } });
  }
  return fetch(mockOrigin + '/resource', { method: 'POST', redirect: 'error', signal: options.signal,
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      endpoint, method: options.method || 'GET', headers: options.headers, body: options.body && String(options.body),
    }) });
}

const store = new Store();
const app = await createApp({ store, env, documentFetch: exchange, slackFetch: exchange, connectorFetch: exchange });
const internal = await app.start(0);
function forward(path, method, headers = {}, body) {
  return new Promise((resolve, reject) => {
    const proxy = request({ hostname: host, port: internal.port, path, method, headers: { ...headers, Host: new URL(serverOrigin).host } }, async response => {
      try { resolve({ status: response.statusCode, headers: response.headers, body: await read(response) }); }
      catch (error) { reject(error); }
    });
    proxy.on('error', reject);
    proxy.end(body);
  });
}
const allowed = /^(?:\/(?:index\.html)?|\/assets\/[^/]+|\/api\/(?:session|overview|settings\/company-apps|app-connections\/[a-z-]+\/start|slack\/oauth\/callback|document-oauth\/[a-z-]+\/callback|slack\/installations\/[a-f0-9]{36}\/channels|document-oauth\/installations\/[a-f0-9]{36}\/resource|connections\/[a-f0-9-]+\/probe))$/;
const preview = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, previewOrigin);
    if (req.headers.host !== new URL(previewOrigin).host) return res.writeHead(403).end();
    if (req.method === 'GET' && url.pathname === '/preview/requests') {
      const rows = events.map(e => '<li>' + escape(e.app + ' · ' + e.action) + '<br><code>' + escape(e.endpoint) + '</code></li>').join('');
      return html(res, '연동 요청 기록', '<small>합성 계정 · 모의 요청</small><h1>연동 요청 기록</h1><ol>' +
        (rows || '<li>아직 받은 요청이 없어요.</li>') + '</ol><a href="/">관리자 화면 열기</a>');
    }
    if (req.method === 'GET' && url.pathname === '/preview') {
      const login = await forward('/api/login', 'POST', { Origin: serverOrigin, 'Content-Type': 'application/json' }, JSON.stringify({ password: secret }));
      const cookie = login.headers['set-cookie']?.[0];
      if (!cookie) throw new Error('Preview session unavailable');
      const localCookie = cookie.replace(/^gcs_session=/, previewCookie + '=').replace(/; Secure/i, '');
      return res.writeHead(303, { 'Set-Cookie': localCookie, Location: '/#notion-connect' }).end();
    }
    if (!allowed.test(url.pathname)) return url.pathname.startsWith('/api/')
      ? json(res, 404, { error: '업무앱 연결 미리보기에서 지원하는 기능이 아니에요.' })
      : res.writeHead(404).end();
    if (req.method === 'POST' && req.headers.origin !== previewOrigin) return res.writeHead(403).end();
    const cookie = req.headers.cookie?.split(';').map(value => value.trim()).find(value => value.startsWith(previewCookie + '='));
    const headers = { ...(cookie && { Cookie: 'gcs_session=' + cookie.slice(previewCookie.length + 1) }), ...(req.headers['content-type'] && { 'Content-Type': req.headers['content-type'] }),
      ...(req.headers.origin === previewOrigin && { Origin: serverOrigin }) };
    const response = await forward(url.pathname + url.search, req.method, headers, await read(req));
    const run = /^\/api\/app-connections\/([a-z-]+)\/start$/.exec(url.pathname);
    if (run && response.status === 200 && JSON.parse(response.body).url) {
      const [, provider] = run;
      const authorization = new URL(JSON.parse(response.body).url);
      const state = authorization.searchParams.get('state');
      const redirect = new URL(authorization.searchParams.get('redirect_uri'));
      const time = Date.now();
      for (const entries of [attempts, grants]) for (const [id, value] of entries) if (value.expires < time) entries.delete(id);
      attempts.set(state, { provider, redirect, scope: authorization.searchParams.get('scope'),
        challenge: authorization.searchParams.get('code_challenge'), expires: time + 600000 });
      log(provider, '관리자 화면에서 연결 요청을 시작함', 'POST ' + previewOrigin + url.pathname);
      return json(res, 200, { status: 'authorization_required', url: mockOrigin + '/authorize?' + new URLSearchParams({ state }) });
    }
    if (url.pathname === '/api/overview' && response.status === 200) {
      const overview = JSON.parse(response.body);
      overview.setup.previewSharePointSite = previewSharePointSite;
      return json(res, 200, overview);
    }
    if (url.pathname === '/' && response.status === 200) {
      const link = '<a style="position:fixed;right:14px;bottom:14px;z-index:40;background:white;color:#174987;padding:8px 12px;border-radius:8px;font:14px system-ui;border:1px solid #c9d6e8" href="/preview/requests">미리보기 · 요청 기록</a>';
      const body = response.body.toString().replace('</body>', link + '</body>');
      return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(body);
    }
    delete response.headers['transfer-encoding'];
    return res.writeHead(response.status, response.headers).end(response.body);
  } catch { return res.writeHead(502).end('미리보기 요청을 처리할 수 없어요.'); }
});
const previewPort = await listen(preview, port);
previewOrigin = 'http://' + host + ':' + previewPort;
previewCookie = 'ojt_preview_' + previewPort;
console.log('OJT 연결 미리보기 ' + previewOrigin + '/preview');
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  preview.close();
  mockProvider.close();
  await app.close();
  store.close();
  process.exit(0);
});
