import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { documentProviders } from '../src/document-oauth.mjs';
import { previewAtlassianSite } from '../scripts/preview-work-fixtures.mjs';

const script = fileURLToPath(new URL('../scripts/preview-connections.mjs', import.meta.url));
const site = 'https://preview.sharepoint.com/sites/ojt';

test('all preview apps can authorize, list and save a synthetic education location', { timeout: 60_000 }, async t => {
  const child = spawn(process.execPath, [script, '0'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const done = once(child, 'exit');
      child.kill();
      await done;
    }
  });
  let errorOutput = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { errorOutput += chunk; });
  const lines = createInterface({ input: child.stdout });
  const ready = await Promise.race([once(lines, 'line').then(([line]) => line), once(child, 'exit').then(() => '')]);
  assert.match(ready, /http:\/\/127\.0\.0\.1:\d+\/preview$/, errorOutput);
  const loginUrl = new URL(ready.split(' ').at(-1));
  const origin = loginUrl.origin;
  const login = await fetch(loginUrl, { redirect: 'manual' });
  assert.equal(login.status, 303);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const call = (path, input) => fetch(origin + path, {
    redirect: 'manual',
    headers: { Cookie: cookie, ...(input && { Origin: origin, 'Content-Type': 'application/json' }) },
    ...(input && { method: 'POST', body: JSON.stringify(input) }),
  });
  const read = async (response, status = 200) => {
    const text = await response.text();
    assert.equal(response.status, status, text);
    return JSON.parse(text);
  };

  for (const provider of ['slack', ...documentProviders]) {
    await t.test(provider, async () => {
      const { url } = await read(await call('/api/app-connections/' + provider + '/start', {}));
      const consent = new URL(url);
      assert.equal(consent.hostname, '127.0.0.1');
      assert.notEqual(consent.origin, origin);
      assert.equal((await fetch(consent)).status, 200);
      const decision = await fetch(new URL('/decision', consent), { method: 'POST', redirect: 'manual',
        body: new URLSearchParams({ state: consent.searchParams.get('state'), decision: 'approve' }) });
      assert.equal(decision.status, 303);
      const callback = new URL(decision.headers.get('location'));
      assert.equal(callback.origin, origin);
      const approval = await call(callback.pathname + callback.search);
      assert.equal(approval.status, 303);
      const slack = provider === 'slack';
      const installId = new URLSearchParams(approval.headers.get('location').split('#')[1]).get(slack ? 'slack-install' : 'document-install');
      assert.match(installId || '', /^[a-f0-9]{36}$/, approval.headers.get('location'));

      if (slack) {
        const path = '/api/slack/installations/' + installId + '/channels';
        const { channels } = await read(await call(path));
        assert.ok(channels.length);
        const connection = await read(await call(path, { approved: true, channelId: channels[0].id }));
        assert.equal(connection.capabilities.sourceRead, true);
        return;
      }
      const path = '/api/document-oauth/installations/' + installId + '/resource';
      const usesSite = provider === 'sharepoint' || provider === 'microsoft-lists';
      const query = new URLSearchParams(usesSite ? { site } : {});
      if (['jira', 'jira-service-management', 'confluence'].includes(provider)) query.set('site', previewAtlassianSite);
      if (provider === 'asana') query.set('site', '100');
      if (provider === 'microsoft-lists') {
        const { lists } = await read(await call(path + '?' + query));
        assert.ok(lists.length);
        query.set('list', lists[0].id);
      }
      const { files } = await read(await call(path + '?' + query));
      const supplied = { 'naver-works-approval': '111', 'naver-works-attendance': 'timecard-111' }[provider];
      assert.ok(files.length || supplied);
      const connection = await read(await call(path, {
        approved: true, educationApproved: true, location: files[0]?.id || supplied, sourceLabel: files[0]?.name,
        ...(usesSite && { siteUrl: site }), ...(query.has('list') && { listId: query.get('list') }),
      }), 201);
      assert.equal(connection.capabilities.sourceRead, true);
    });
  }
  const state = await read(await call('/api/overview'));
  assert.equal(state.connections.length, documentProviders.length + 1);
  const log = await (await fetch(origin + '/preview/requests')).text();
  assert.match(log, /공급자가 교육 자료 요청을 받음/);
});
