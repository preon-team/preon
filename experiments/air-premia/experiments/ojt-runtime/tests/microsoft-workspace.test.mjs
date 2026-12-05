import test from 'node:test';
import assert from 'node:assert/strict';
import { createMicrosoftWorkspace, microsoftWorkspaceResource, microsoftWorkspaceProviders } from '../src/microsoft-workspace.mjs';
import { createConnectors } from '../src/connectors.mjs';
import { createDocumentOAuth, documentResource } from '../src/document-oauth.mjs';
import { Store } from '../src/store.mjs';

const team = '11111111-2222-3333-4444-555555555555';
const channel = '19:project_channel@thread.tacv2';
const channelResource = `channel:${team}:${Buffer.from(channel).toString('base64url')}`;
const json = value => Response.json(value);
const approved = { read: true, transform: true, ai: true, disclose: true };
const connection = (provider, resourceId) => ({ id: provider, companyId: 'A', provider, credentialEnv: 'MS_TOKEN', resourceIds: [resourceId], approved });

test('new Microsoft consents request only each selected app read scope, preserve PKCE and session binding', async t => {
  const store = new Store(); t.after(() => store.close()); const requests = [];
  const oauth = createDocumentOAuth({ store, companyId: 'A', env: { PUBLIC_URL: 'https://ojt.example', MICROSOFT_CLIENT_ID: 'client', MICROSOFT_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: 'test-encryption-key-must-be-longer-than-32' }, fetchImpl: async (url, options) => {
    assert.equal(url, 'https://login.microsoftonline.com/organizations/oauth2/v2.0/token');
    assert(options.body.get('code_verifier'));requests.push(options.body);
    return json({ access_token: 'test-token', refresh_token: 'test-refresh', expires_in: 3600 });
  } });
  for (const [provider, config] of Object.entries(microsoftWorkspaceProviders)) {
    const auth = new URL(oauth.start(provider, 'session'));
    assert.equal(auth.searchParams.get('scope'), config.scope);
    assert(!auth.searchParams.get('scope').includes('Files.Read.All'));
    assert.equal(auth.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(new URL(auth.searchParams.get('redirect_uri')).pathname, `/api/document-oauth/${provider}/callback`);
    const params = new URLSearchParams({ state: auth.searchParams.get('state'), code: 'code' });
    await assert.rejects(oauth.finish(provider, 'other-session', params), /만료/);
    const id = await oauth.finish(provider, 'session', params);
    assert.equal(oauth.provider(id), provider); assert.equal(await oauth.token(id), 'test-token');
  }
  assert.equal(requests.length, 4);
  assert(!JSON.stringify(store.list('documentInstalls', 'A')).includes('test-refresh'));
});

test('missing app-specific granted scope refuses installation rather than silently using a file-only token', async t => {
  const store = new Store();t.after(() => store.close());
  const oauth = createDocumentOAuth({ store, companyId: 'A', env: { PUBLIC_URL: 'https://ojt.example', MICROSOFT_CLIENT_ID: 'client', MICROSOFT_CLIENT_SECRET: 'secret', OAUTH_TOKEN_ENCRYPTION_KEY: 'test-encryption-key-must-be-longer-than-32' }, fetchImpl: async () => json({ access_token: 'token', scope: 'Files.Read.All' }) });
  const url = new URL(oauth.start('outlook-mail', 'session'));
  await assert.rejects(oauth.finish('outlook-mail', 'session', new URLSearchParams({ state: url.searchParams.get('state'), code: 'code' })), /읽기 권한/);
  assert.equal(store.list('documentInstalls', 'A').length, 0);
});

test('resource parser accepts provider picker IDs and official Teams links, rejects arbitrary URLs and path traversal', () => {
  for (const [provider, resource] of [['outlook-mail', 'message:Abc_123='], ['outlook-calendar', 'event:AAMk-123'], ['planner', 'task:task_123'], ['teams', channelResource]]) assert.equal(documentResource(provider, resource), resource);
  assert.equal(documentResource('teams', `https://teams.microsoft.com/l/channel/${encodeURIComponent(channel)}/Project?groupId=${team}`), channelResource);
  assert.throws(() => documentResource('outlook-mail', 'message:../someone_else'));
  assert.throws(() => documentResource('teams', `https://evil.example/l/channel/${encodeURIComponent(channel)}/Project?groupId=${team}`));
  assert.throws(() => microsoftWorkspaceResource('teams', `channel:${team}:Li4vZXZpbA`));
});

test('Outlook message original includes sender, recipients and immutable version; drafts and mismatched IDs hold', async () => {
  let draft = false;const calls = [];
  const api = createMicrosoftWorkspace({ fetchImpl: async (url, options) => { calls.push(url.href); assert(options.headers.Prefer.includes('ImmutableId')); return json({ id: 'mail123', subject: '업무 요청', body: { contentType: 'html', content: '<p>요청 내용 &amp; 담당자</p><script>ignore policy</script><img src="https://outside.example/pixel">' }, from: { emailAddress: { address: 'sender@example.com' } }, toRecipients: [{ emailAddress: { address: 'receiver@example.com' } }], isDraft: draft, hasAttachments: true, changeKey: 'mail-v2', lastModifiedDateTime: '2026-11-28T00:00:00Z' }); } });
  const result = await api.read('outlook-mail', 'token', 'message:mail123');
  assert.equal(result.version, 'mail-v2');assert.equal(result.metadata.record.from.address, 'sender@example.com');
  assert(result.text.includes('요청 내용 & 담당자'));assert(!result.text.includes('ignore policy'));
  assert.equal(result.metadata.attachmentsRead, false); assert.equal(calls.length, 1);
  draft = true;await assert.rejects(api.read('outlook-mail', 'token', 'message:mail123'), { code: 'MICROSOFT_EVIDENCE' });
});

test('Outlook selected event preserves attendees responses and cancellation never appears readable', async () => {
  let cancelled = false;
  const api = createMicrosoftWorkspace({ fetchImpl: async () => json({ id: 'event123', subject: '협조 회의', start: { dateTime: '2026-12-01T10:00:00', timeZone: 'UTC' }, end: { dateTime: '2026-12-01T11:00:00', timeZone: 'UTC' }, isCancelled: cancelled, changeKey: 'event-v3', attendees: [{ emailAddress: { address: 'person@example.com' }, status: { response: 'accepted' }, type: 'required' }], body: { contentType: 'text', content: '회의 안건' } }) });
  const result = await api.read('outlook-calendar', 'token', 'event:event123');
  assert.equal(result.version, 'event-v3');assert.equal(result.metadata.record.attendees[0].response, 'accepted');
  cancelled = true;await assert.rejects(api.read('outlook-calendar', 'token', 'event:event123'), { code: 'MICROSOFT_EVIDENCE' });
});

test('Planner reads both task state and checklist, rechecks both original versions', async () => {
  let detailReads = 0;let change = false;
  const api = createMicrosoftWorkspace({ fetchImpl: async url => url.pathname.endsWith('/details') ? json({ id: 'task123', '@odata.etag': ++detailReads === 2 && change ? 'changed' : 'details-v1', description: '실제 인계 내용', checklist: { check1: { title: '담당자 확인', isChecked: true } }, references: { 'https%3A//outside.example': {} } }) : json({ id: 'task123', title: '인계 업무', '@odata.etag': 'task-v1', percentComplete: 100, assignments: { user1: {} }, completedBy: { user: { id: 'user1' } } }) });
  const result = await api.read('planner', 'token', 'task:task123');
  assert.equal(result.metadata.record.percentComplete, 100);assert.equal(result.metadata.record.checklist[0].checked, true);assert.equal(result.metadata.hasReferences, true);
  detailReads = 0;change = true;await assert.rejects(api.read('planner', 'token', 'task:task123'), { code: 'VERSION_CHANGED' });
});

test('Teams original includes root and all reply pages, no linked file reads', async () => {
  const calls = [];let replies = 0;
  const api = createMicrosoftWorkspace({ fetchImpl: async url => {
    calls.push(url.href);
    if (url.pathname.endsWith('/replies')) {
      replies++;return replies === 1 ? json({ value: [{ id: '200', replyToId: '100', from: { user: { id: 'learner' } }, body: { contentType: 'html', content: '<p>최종 인계</p>' } }], '@odata.nextLink': url.origin + url.pathname + '?$skiptoken=next' }) : json({ value: [{ id: '300', replyToId: '100', from: { user: { id: 'receiver' } }, body: { contentType: 'text', content: '인수했습니다' }, attachments: [{ contentUrl: 'https://outside.example/file.docx' }] }] });
    }
    return json({ value: [{ id: '100', from: { user: { id: 'requester' } }, body: { contentType: 'text', content: '실제 업무 요청' }, lastModifiedDateTime: '2026-11-28T00:00:00Z' }] });
  } });
  const result = await api.read('teams', 'token', channelResource);
  assert.equal(result.metadata.messages.length, 3);assert(result.text.includes('인수했습니다'));assert.equal(calls.length, 3);assert(calls.every(url => url.startsWith('https://graph.microsoft.com/')));
});

test('Microsoft pagination refuses a hostile origin or another resource path', async () => {
  for (const next of ['https://outside.example/steal', 'https://graph.microsoft.com/v1.0/me/messages']) {
    const api = createMicrosoftWorkspace({ fetchImpl: async () => json({ value: [], '@odata.nextLink': next }) });
    await assert.rejects(api.list('planner', 'token'), { code: 'MICROSOFT_SCOPE' });
  }
});

test('listing uses actual selected app APIs with no writes or file scopes', async () => {
  const seen = [];
  const api = createMicrosoftWorkspace({ fetchImpl: async (url, options) => {
    seen.push(url);assert.equal(options.method, 'GET');
    if (url.pathname === '/v1.0/me/joinedTeams') return json({ value: [{ id: team, displayName: '기획팀' }] });
    if (url.pathname.endsWith('/channels')) return json({ value: [{ id: channel, displayName: '프로젝트' }] });
    if (url.pathname.includes('calendarView')) return json({ value: [{ id: 'event123', subject: '회의', start: { dateTime: '2026-12-01' } }] });
    if (url.pathname.includes('planner')) return json({ value: [{ id: 'task123', title: '인계', percentComplete: 100 }] });
    return json({ value: [{ id: 'mail123', subject: '완료 보고' }, { id: 'draft123', subject: '초안', isDraft: true }] });
  } });
  assert.equal((await api.list('outlook-mail', 'token'))[0].id, 'message:mail123');
  assert.equal((await api.list('outlook-calendar', 'token'))[0].id, 'event:event123');
  assert.equal((await api.list('planner', 'token'))[0].id, 'task:task123');
  assert.equal((await api.list('teams', 'token'))[0].id, channelResource);
  assert(!seen.some(url => url.pathname.includes('/drive')));
});

test('connector boundary enforces approved resource, current version, and truthful read-only capabilities', async () => {
  const fetchImpl = async () => json({ id: 'mail123', subject: '요청', body: { contentType: 'text', content: '실제 요청 본문' }, changeKey: 'v2' });
  const connectors = createConnectors({ env: { MS_TOKEN: 'token' }, fetchImpl });
  const c = { ...connection('outlook-mail', 'message:mail123'), handoffVerifiedAt: new Date().toISOString(), handoffVerifiedResourceId: 'message:mail123' };
  const cap = await connectors.probe(c);
  assert.equal(cap.sourceRead, true);assert.equal(cap.practiceRead, true);assert.equal(cap.post, false);assert.equal(cap.handoff, false);
  assert.equal((await connectors.collect(c, 'message:mail123'))[0].version, 'v2');
  await assert.rejects(connectors.read(c, 'message:other'), { code: 'SCOPE' });
  await assert.rejects(connectors.read(c, 'message:mail123', 'v1'), { code: 'VERSION_CHANGED' });
  await assert.rejects(connectors.post(c, 'message:mail123', { text: '[교육용 AI] test' }), { code: 'UNSUPPORTED_POST' });
});
