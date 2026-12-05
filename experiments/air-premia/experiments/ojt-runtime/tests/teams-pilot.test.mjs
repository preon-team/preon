import test from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';
import { createDocumentOAuth } from '../src/document-oauth.mjs';

test('Microsoft local OAuth uses the registered loopback callback while keeping other providers disabled', () => {
  const store = new Store();
  try {
    const oauth = createDocumentOAuth({ store, companyId: 'test', env: {
      MICROSOFT_LOCAL_ORIGIN: 'http://localhost:5189', MICROSOFT_CLIENT_ID: 'test-client', MICROSOFT_CLIENT_SECRET: 'test-secret',
      MICROSOFT_TENANT_ID: 'aaaaaaaa-1111-2222-3333-aaaaaaaaaaaa',
      OAUTH_TOKEN_ENCRYPTION_KEY: 'test-only-encryption-key-with-32-characters', OJT_TEAMS_PILOT: 'true',
    } });
    const url = new URL(oauth.start('teams', 'test-session'));
    assert.equal(url.pathname, '/aaaaaaaa-1111-2222-3333-aaaaaaaaaaaa/oauth2/v2.0/authorize');
    assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:5189/api/document-oauth/teams/callback');
    assert.equal(oauth.enabled('notion'), false);
  } finally { store.close(); }
});

test('Teams pilot approves a private channel, posts a single card, detects the learner handoff and completes after review', async t => {
  const store = new Store();
  const team = 'aaaaaaaa-1111-2222-3333-aaaaaaaaaaaa';
  const learner = 'bbbbbbbb-1111-2222-3333-bbbbbbbbbbbb';
  const sender = 'cccccccc-1111-2222-3333-cccccccccccc';
  const visitor = 'dddddddd-1111-2222-3333-dddddddddddd';
  const channel = '19:private@thread.tacv2';
  const rootId = '1796090000000';
  const sourceId = '1796089990000';
  const selected = `channel:${team}:${Buffer.from(channel).toString('base64url')}`;
  const graphChannel = `/v1.0/teams/${team}/channels/${channel}`;
  const posts = [];
  const replies = [];
  let privateOnly = false;
  const mock = async (target, options) => {
    const url = new URL(target);
    const path = decodeURIComponent(url.pathname);
    if (url.hostname === 'login.microsoftonline.com') return Response.json({ access_token: 'mock-teams', expires_in: 3600,
      scope: 'Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All ChannelMessage.Send ChannelMember.Read.All User.Read' });
    assert.equal(url.hostname, 'graph.microsoft.com');
    if (path === '/v1.0/me') return Response.json({ id: sender });
    if (path === '/v1.0/me/joinedTeams') return Response.json({ value: [{ id: team, displayName: '교육팀' }] });
    if (path === `/v1.0/teams/${team}/channels`) return Response.json({ value: [{ id: channel, displayName: '교육 채널', membershipType: 'private' }] });
    if (path === graphChannel) return Response.json({ id: channel, membershipType: 'private' });
    if (path === graphChannel + '/allMembers') return Response.json({ value: (privateOnly ? [sender, learner] : [sender, learner, visitor]).map(id => ({ userId: id, displayName: '테스트 참여자' })) });
    if (options.method === 'POST') {
      assert.ok([graphChannel + '/messages', graphChannel + `/messages/${rootId}/replies`].includes(path));
      posts.push({ path, ...JSON.parse(options.body) });
      return Response.json({ id: path.endsWith('/replies') ? String(1796090000100 + posts.length) : rootId });
    }
    if (path === graphChannel + '/messages') return Response.json({ value: [{ id: sourceId, body: { contentType: 'text', content: '교육 공간입니다.' } }] });
    if (path.endsWith(`/${sourceId}/replies`)) return Response.json({ value: [] });
    if (path.endsWith(`/${rootId}/replies`)) return Response.json({ value: replies });
    assert.fail('Unexpected Graph request: ' + path);
  };
  const app = await createApp({ store, env: { ADMIN_PASSWORD: 'test-only-password-1234', COMPANY_ID: 'test', PUBLIC_URL: 'https://ojt.example',
    OJT_TEAMS_PILOT: 'true', MICROSOFT_CLIENT_ID: 'mock-client', MICROSOFT_CLIENT_SECRET: 'mock-secret', OAUTH_TOKEN_ENCRYPTION_KEY: 'test-only-encryption-key-with-32-characters' },
  documentFetch: mock, connectorFetch: mock });
  const { port } = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  let cookie;
  const request = (path, input) => new Promise((resolve, reject) => {
    const req = httpRequest(`http://127.0.0.1:${port}${path}`, { method: input === undefined ? 'GET' : 'POST', headers: { Host: 'ojt.example', Origin: 'https://ojt.example', 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) } }, res => {
      const parts = []; res.on('data', part => parts.push(part)); res.on('end', () => resolve(new Response(Buffer.concat(parts), { status: res.statusCode, headers: res.headers })));
    });
    req.on('error', reject);
    req.end(input === undefined ? undefined : JSON.stringify(input));
  });
  const login = await request('/api/login', { password: 'test-only-password-1234' });
  assert.equal(login.status, 200); cookie = login.headers.get('set-cookie').split(';')[0];
  const start = await request('/api/document-oauth/teams/start', {});
  const auth = new URL((await start.json()).url);
  assert.match(auth.searchParams.get('scope'), /ChannelMessage.Send/);
  const callback = await request('/api/document-oauth/teams/callback?' + new URLSearchParams({ state: auth.searchParams.get('state'), code: 'mock-consent' }));
  assert.equal(callback.status, 303);
  const install = new URLSearchParams(callback.headers.get('location').split('#')[1]).get('document-install');
  const resource = `/api/document-oauth/installations/${install}/resource`;
  assert.equal((await (await request(resource)).json()).files[0].id, selected);
  const connected = await request(resource, { location: selected, approved: true });
  assert.equal(connected.status, 201, await connected.clone().text());
  const connection = await connected.json();
  const payload = { connectionId: connection.id, resourceId: selected, learnerId: '입사자', teamsUserId: learner, approved: true };
  assert.equal((await request('/api/teams/pilot', payload)).status, 409);
  assert.equal(posts.length, 0);
  privateOnly = true;
  const result = await request('/api/teams/pilot', payload);
  assert.equal(result.status, 202, await result.clone().text());
  const { assignmentId } = await result.json();
  assert.equal((await (await request('/api/teams/pilot', payload)).json()).assignmentId, assignmentId);
  await app.jobs.tick();
  assert.equal(posts.filter(post => post.path.endsWith('/messages')).length, 1);
  assert.match(posts[0].attachments[0].contentType, /adaptive/);
  const taskId = store.get('assignments', assignmentId, 'test').items[0].taskId;
  const task = store.get('tasks', taskId, 'test');
  const reply = (id, author, text) => ({ id: String(id), replyToId: rootId, from: { user: { id: author } }, createdDateTime: new Date(id).toISOString(), body: { contentType: 'text', content: text } });
  const finalText = `${task.handoff.pattern} ${task.handoff.receiver} 교육용 최종 공지입니다.`;
  replies.push(reply(1796090001000, visitor, finalText));
  await app.poller.tick();
  assert.equal(store.list('events', 'test').length, 0);
  replies.push(reply(1796090002000, learner, finalText));
  await app.poller.tick(); await app.jobs.tick(); await app.jobs.tick();
  const [event] = store.list('events', 'test');
  assert.equal(event.status, 'manual_pending');
  const review = await request(`/api/demo/reviews/${event.id}`, { judgement: 'accepted', checked: task.rubric.map(rule => rule.id), feedback: '합성 검토 완료' });
  assert.equal(review.status, 200, await review.clone().text());
  assert.equal(store.get('assignments', assignmentId, 'test').completed, 1);
  assert.equal(store.get('assignments', assignmentId, 'test').status, 'completed');
  await app.poller.tick(); await app.jobs.tick();
  assert.equal(store.list('assessments', 'test').length, 1);
});
