import { parseArgs } from 'node:util';
import { createDocumentOAuth, documentOAuthRegistration, documentProviders } from '../src/document-oauth.mjs';
import { createSlackOAuth, slackOAuthRegistration } from '../src/slack-oauth.mjs';
import { httpsPublicOrigin } from '../src/public-origin.mjs';

const supportedApps = ['slack', ...documentProviders];

function requestedApps(value) {
  if (value === undefined) return supportedApps;
  const apps = [...new Set(value.split(',').map(app => app.trim()))];
  if (apps.some(app => !supportedApps.includes(app))) throw new Error('--apps에는 지원 앱 ID를 쉼표로 구분해 입력하세요.');
  return apps;
}

async function checkEndpoint(path, test) {
  const response = await fetch(path, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
  if (!await test(response)) throw new Error('HTTP ' + response.status);
}

async function main() {
  const { values } = parseArgs({
    options: { origin: { type: 'string' }, apps: { type: 'string' }, check: { type: 'boolean' }, probe: { type: 'boolean' }, help: { type: 'boolean' } },
  });
  if (values.help) {
    console.log('node --env-file-if-exists=.env scripts/check-oauth-deployment.mjs [--origin HTTPS_URL] [--apps APP,APP] [--check] [--probe]');
    console.log('앱 ID: ' + supportedApps.join(', '));
    console.log('--check 서버 설정 검사, --probe 공개 HTTPS와 미승인 콜백 응답 검사');
    return;
  }
  const origin = httpsPublicOrigin(values.origin || process.env.PUBLIC_URL);
  if (!origin) throw new Error('--origin 또는 PUBLIC_URL에 경로 없는 HTTPS 주소를 지정하세요.');
  const apps = requestedApps(values.apps);
  const rows = apps.map(app => {
    const registration = app === 'slack' ? slackOAuthRegistration : documentOAuthRegistration(app, process.env);
    return { app, ...registration, callback: origin + registration.callbackPath };
  });
  for (const row of rows) {
    console.log(row.app + '\t' + row.service + '\t' + row.callback);
    if (row.scope) console.log('  권한: ' + row.scope);
    if (row.userScopes) console.log('  사용자 권한: ' + row.userScopes);
    if (row.eventsPath) console.log('  Slack 이벤트 URL: ' + origin + row.eventsPath);
  }

  if (values.check) {
    if (httpsPublicOrigin(process.env.PUBLIC_URL) !== origin) throw new Error('서버 PUBLIC_URL이 출력된 콜백의 HTTPS 주소와 일치해야 합니다.');
    const env = { ...process.env, PUBLIC_URL: origin };
    const slack = createSlackOAuth({ env });
    const document = createDocumentOAuth({ env });
    const failures = new Set();
    for (const row of rows) {
      for (const key of [row.service + '_CLIENT_ID', row.service + '_CLIENT_SECRET']) {
        if (!env[key]?.trim()) failures.add(key);
      }
      if (row.app === 'slack') {
        if (!env.SLACK_SIGNING_SECRET?.trim()) failures.add('SLACK_SIGNING_SECRET');
        if ((env.SLACK_TOKEN_ENCRYPTION_KEY || '').length < 32) failures.add('SLACK_TOKEN_ENCRYPTION_KEY (32자 이상)');
      } else {
        if ((env.OAUTH_TOKEN_ENCRYPTION_KEY || env.SLACK_TOKEN_ENCRYPTION_KEY || '').length < 32) failures.add('OAUTH_TOKEN_ENCRYPTION_KEY (32자 이상)');
        if (row.service === 'MICROSOFT' && env.MICROSOFT_TENANT_ID?.trim() &&
          !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(env.MICROSOFT_TENANT_ID.trim())) failures.add('MICROSOFT_TENANT_ID 설정 확인');
      }
    }
    if (failures.size) throw new Error('설정 확인이 필요합니다. ' + [...failures].join(', '));
    const disabled = rows.filter(row => !(row.app === 'slack' ? slack.configured : document.enabled(row.app)));
    if (disabled.length) throw new Error('연결을 사용할 수 없는 앱이 있습니다. ' + disabled.map(row => row.app).join(', '));
    console.log('서버 OAuth 설정 확인 완료');
  }

  if (values.probe) {
    await checkEndpoint(origin + '/api/health', async response => response.ok && (await response.json()).service === 'gcs9-ojt');
    const results = await Promise.allSettled(rows.map(row => checkEndpoint(row.callback, response =>
      response.status === 303 && response.headers.get('location') === (row.app === 'slack' ? '/#slack-error' : '/#document-error'))));
    const failed = rows.filter((_, index) => results[index].status === 'rejected').map(row => row.app);
    if (failed.length) throw new Error('HTTPS 콜백 응답을 확인하지 못했습니다. ' + failed.join(', '));
    console.log('공개 HTTPS와 ' + rows.length + '개 미승인 콜백 응답 확인 완료');
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
