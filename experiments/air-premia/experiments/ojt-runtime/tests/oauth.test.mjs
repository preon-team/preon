import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.mjs';
import { createSlackOAuth } from '../src/slack-oauth.mjs';
import { createDocumentOAuth, documentResource } from '../src/document-oauth.mjs';

const key = 'a-test-only-key-with-at-least-32-characters';
const json = value => Response.json(value);
function callback(url) {
  return new URLSearchParams({ state: new URL(url).searchParams.get('state'), code: 'test-code' });
}

test('Slack approval binds to the initiating session and connects only the chosen private channel', async t => {
  const store = new Store(); t.after(() => store.close());
  let invited = false;
  const oauth = createSlackOAuth({ store, companyId: 'test', env: {
    PUBLIC_URL: 'https://ojt.example', SLACK_CLIENT_ID: 'client', SLACK_CLIENT_SECRET: 'secret',
    SLACK_SIGNING_SECRET: 'signing', SLACK_TOKEN_ENCRYPTION_KEY: key,
  }, fetchImpl: async (url, init) => {
    const channel = { id: 'CTRAIN', name: 'training', is_private: true, is_member: true };
    if (url.pathname.endsWith('oauth.v2.access')) return json({ ok: true, team: { id: 'TTEAM', name: 'Team' }, access_token: 'test-bot', bot_user_id: 'UBOT', scope: 'groups:read,groups:history,chat:write', authed_user: { id: 'UADMIN', access_token: 'test-user' } });
    if (url.pathname.endsWith('conversations.list')) return json({ ok: true, channels: [channel, { ...channel, id: 'CPUBLIC', is_private: false }] });
    if (url.pathname.endsWith('conversations.info')) {
      if (url.searchParams.get('channel') === 'CPUBLIC') return json({ ok: true, channel: { ...channel, is_private: false } });
      if (init.headers.Authorization.endsWith('test-bot') && !invited) return json({ ok: false, error: 'channel_not_found' });
      return json({ ok: true, channel });
    }
    if (url.pathname.endsWith('conversations.invite')) { invited = true; assert.equal(init.body.get('users'), 'UBOT'); }
    return json({ ok: true });
  } });
  const params = callback(oauth.start('one'));
  await assert.rejects(oauth.finish('another', params), /만료/);
  const id = await oauth.finish('one', params);
  await assert.rejects(oauth.finish('one', params), /만료/);
  assert.deepEqual((await oauth.channels(id)).channels, [{ id: 'CTRAIN', name: 'training' }]);
  await assert.rejects(oauth.select(id, 'CPUBLIC'), /비공개/);
  store.put('connections', { id: 'legacy-slack', companyId: 'test', provider: 'slack', slackTeamId: 'TTEAM',
    trainingResourceId: 'CTRAIN', resourceIds: ['CTRAIN', 'CLEGACY'], handoffVerifiedResourceId: 'CTRAIN' });
  const connection = await oauth.select(id, 'CTRAIN');
  assert.notEqual(connection.id, 'legacy-slack');
  assert.equal(connection.handoffVerifiedResourceId, undefined);
  assert.equal(invited, true);
  assert.deepEqual(connection.resourceIds, ['CTRAIN']);
  assert.equal(store.get('capabilities', connection.id, 'test').handoff, false);
  assert.equal(JSON.stringify(store.list('slackInstalls', 'test')).includes('test-bot'), false);
  assert.equal(oauth.token(id), 'test-bot');
});

test('Google OAuth exchanges PKCE and refreshes its encrypted server token', async t => {
  const store = new Store(); t.after(() => store.close());
  let calls = 0;
  const oauth = createDocumentOAuth({ store, companyId: 'test', env: {
    PUBLIC_URL: 'https://ojt.example', GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: key,
  }, fetchImpl: async (url, options) => {
    assert.equal(url, 'https://oauth2.googleapis.com/token');
    calls++;
    if (calls === 1) assert.ok(options.body.get('code_verifier'));
    else assert.equal(options.body.get('refresh_token'), 'refresh-value');
    return json({ access_token: 'access-' + calls, refresh_token: calls === 1 ? 'refresh-value' : undefined, expires_in: calls === 1 ? 1 : 3600 });
  } });
  const params = callback(oauth.start('google', 'one'));
  await assert.rejects(oauth.finish('graph', 'one', params), /만료/);
  const id = await oauth.finish('google', 'one', params);
  assert.deepEqual(await Promise.all([oauth.token(id), oauth.token(id)]), ['access-2', 'access-2']);
  assert.equal(calls, 2);
  assert.equal(JSON.stringify(store.list('documentInstalls', 'test')).includes('refresh-value'), false);
  assert.equal(documentResource('google', 'https://docs.google.com/document/d/Example_file_1/edit'), 'Example_file_1');
  assert.throws(() => documentResource('google', 'https://another.example/d/Example_file_1/edit'));
});

test('Notion OAuth lists only usable shared pages for the resource picker', async t => {
  const store = new Store(); t.after(() => store.close());
  const pageId = '2b53a68c-4d52-454b-ab62-1b670ce99f11';
  const oauth = createDocumentOAuth({ store, companyId: 'test', env: {
    PUBLIC_URL: 'https://ojt.example', NOTION_CLIENT_ID: 'client', NOTION_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: key,
  }, fetchImpl: async (url, options) => {
    if (url.endsWith('/oauth/token')) return json({ access_token: 'notion-test-token' });
    assert.equal(url, 'https://api.notion.com/v1/search');
    assert.equal(options.headers.Authorization, 'Bearer notion-test-token');
    assert.deepEqual(JSON.parse(options.body).filter, { property: 'object', value: 'page' });
    return json({ results: [
      { object: 'page', id: pageId, properties: { title: { type: 'title', title: [{ plain_text: '교육용 페이지' }] } } },
      { object: 'page', id: pageId, archived: true },
      { object: 'database', id: pageId },
    ] });
  } });
  const install = await oauth.finish('notion', 'admin', callback(oauth.start('notion', 'admin')));
  assert.deepEqual(await oauth.notionPages(install), [{ id: pageId.replaceAll('-', ''), name: '교육용 페이지' }]);
});

test('document OAuth keeps malformed or failed exchanges out of saved installations', async t => {
  const store = new Store(); t.after(() => store.close());
  const replies = [
    () => { throw new Error('a secret network error'); },
    () => new Response('<html>upstream error</html>', { status: 502 }),
    () => json({ access_token: { unexpected: 'value' } }),
    () => json({ access_token: 'synthetic-access', expires_in: 'invalid' }),
  ];
  const oauth = createDocumentOAuth({ store, companyId: 'test', env: {
    PUBLIC_URL: 'https://ojt.example', ASANA_CLIENT_ID: 'client', ASANA_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: key,
  }, fetchImpl: async () => replies.shift()() });
  for (const reason of [/승인 서버/, /다시 승인/, /다시 승인/, /승인 정보/]) {
    const params = callback(oauth.start('asana', 'admin'));
    await assert.rejects(oauth.finish('asana', 'admin', params), { status: 409, message: reason });
  }
  assert.equal(store.list('documentInstalls', 'test').length, 0);
});

test('explicitly limited Dropbox and Typeform OAuth grants are rejected before installation', async t => {
  const store = new Store(); t.after(() => store.close());
  const granted = new Map([
    ['https://api.dropboxapi.com/oauth2/token', 'files.metadata.read'],
    ['https://api.typeform.com/oauth/token', 'forms:read'],
  ]);
  const oauth = createDocumentOAuth({ store, companyId: 'test', env: {
    PUBLIC_URL: 'https://ojt.example', OAUTH_TOKEN_ENCRYPTION_KEY: key,
    DROPBOX_CLIENT_ID: 'client', DROPBOX_CLIENT_SECRET: 'secret', TYPEFORM_CLIENT_ID: 'client', TYPEFORM_CLIENT_SECRET: 'secret',
  }, fetchImpl: async url => {
    assert.ok(granted.has(url));
    return json({ access_token: 'synthetic-access', scope: granted.get(url) });
  } });
  for (const provider of ['dropbox', 'typeform']) {
    await assert.rejects(oauth.finish(provider, 'admin', callback(oauth.start(provider, 'admin'))), { status: 409, message: /읽기 권한/ });
  }
  assert.equal(store.list('documentInstalls', 'test').length, 0);
  granted.set('https://api.typeform.com/oauth/token', 'responses:read forms:read');
  const id = await oauth.finish('typeform', 'admin', callback(oauth.start('typeform', 'admin')));
  assert.equal(oauth.provider(id), 'typeform');
});
