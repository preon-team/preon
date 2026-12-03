import test from 'node:test';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createApp } from '../src/server.mjs';
import { Store } from '../src/store.mjs';

test('Outlook pilot checks approved native evidence and sends only one reply to a configured education recipient', async t => {
  const store = new Store();
  const mailbox = 'pilot@example.invalid';
  const learner = 'learner@example.invalid';
  const address = value => ({ emailAddress: { address: value } });
  const resourceId = 'message:mock123';
  let sends = 0;
  const mock = async (target, options) => {
    const url = new URL(target);
    if (url.hostname === 'login.microsoftonline.com') return Response.json({ access_token: 'mock', expires_in: 3600, scope: 'Mail.Read Mail.Send User.Read' });
    assert.equal(url.origin, 'https://graph.microsoft.com');
    if (url.pathname === '/v1.0/me') return Response.json({ id: 'mailbox-id', mail: mailbox });
    if (url.pathname.endsWith('/reply')) {
      sends++;
      const message = JSON.parse(options.body).message;
      assert.deepEqual(message.toRecipients, [address(learner)]);
      assert.deepEqual(message.ccRecipients, []);
      assert.match(message.body.content, /^\[교육용 OJT\]/);
      return new Response(null, { status: 202 });
    }
    assert.equal(url.pathname, '/v1.0/me/messages/mock123');
    return Response.json({ id: 'mock123', isDraft: false, subject: '교육용 메일', from: address(learner), sender: address(learner),
      toRecipients: [address(mailbox)], ccRecipients: [], bccRecipients: [], replyTo: [], changeKey: 'v1', internetMessageId: '<test@example.invalid>',
      sentDateTime: '2026-11-29T01:00:00Z', body: { contentType: 'text', content: '합성 내용' }, uniqueBody: { contentType: 'text', content: '합성 인계' } });
  };
  const app = await createApp({ store, env: { COMPANY_ID: 'edu', ADMIN_PASSWORD: 'synthetic-training-password', PUBLIC_URL: 'https://ojt.example',
    MICROSOFT_CLIENT_ID: 'mock', MICROSOFT_CLIENT_SECRET: 'mock', OAUTH_TOKEN_ENCRYPTION_KEY: 'synthetic-key-for-adapter-test-123456',
    OJT_OUTLOOK_PILOT: 'true', OJT_OUTLOOK_TRAINING_MAILBOX: mailbox, OJT_OUTLOOK_TRAINING_RECIPIENT: learner }, documentFetch: mock, connectorFetch: mock });
  const { port } = await app.start(0);
  t.after(async () => { await app.close(); store.close(); });
  let cookie;
  const request = (path, data) => new Promise((done, reject) => {
    const req = httpRequest(`http://127.0.0.1:${port}${path}`, { method: data === undefined ? 'GET' : 'POST', headers: { Host: 'ojt.example', Origin: 'https://ojt.example', 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) } }, res => {
      const parts = []; res.on('data', part => parts.push(part)); res.on('end', () => done(new Response(Buffer.concat(parts), { status: res.statusCode, headers: res.headers })));
    });
    req.on('error', reject); req.end(data === undefined ? undefined : JSON.stringify(data));
  });
  const login = await request('/api/login', { password: 'synthetic-training-password' });
  assert.equal(login.status, 200); cookie = login.headers.get('set-cookie').split(';')[0];
  const consent = new URL((await (await request('/api/document-oauth/outlook-mail/start', {})).json()).url);
  assert.match(consent.searchParams.get('scope'), /Mail.Send/);
  const callback = await request('/api/document-oauth/outlook-mail/callback?' + new URLSearchParams({ state: consent.searchParams.get('state'), code: 'mock-consent' }));
  const install = new URLSearchParams(callback.headers.get('location').split('#')[1]).get('document-install');
  assert(install);
  const connected = await request(`/api/document-oauth/installations/${install}/resource`, { location: resourceId, approved: true });
  assert.equal(connected.status, 201, await connected.clone().text());
  const { id: connectionId } = await connected.json();
  const data = { connectionId, resourceId, actorId: learner };
  assert.deepEqual(await (await request('/api/microsoft/handoff-check', data)).json(), { status: 'received', reason: null, version: 'v1' });
  assert.equal((await request('/api/microsoft/handoff-check', { ...data, resourceId: 'message:wrong' })).status, 403);
  assert.equal((await request('/api/microsoft/outlook-pilot/reply', { ...data, text: '합성 회신' })).status, 403);
  const reply = { ...data, approved: true, text: '합성 회신' };
  assert.deepEqual(await (await request('/api/microsoft/outlook-pilot/reply', reply)).json(), { status: 'accepted' });
  assert.deepEqual(await (await request('/api/microsoft/outlook-pilot/reply', reply)).json(), { status: 'accepted' });
  assert.equal(sends, 1);

  const assignmentId = randomUUID();
  const route = `/api/assignments/${assignmentId}/items/OJT-01/microsoft-handoff`;
  store.put('tasks', { id: 'synthetic-ojt-task', companyId: 'edu', code: 'OJT-01', version: 1, status: 'published', rubric: [] });
  store.put('assignments', { id: assignmentId, companyId: 'edu', createdAt: '2026-11-29T00:00:00Z', status: 'in_progress',
    items: [{ code: 'OJT-01', taskId: 'synthetic-ojt-task', taskVersion: 1, status: 'in_progress', revisionSeq: 0, delivery: { status: 'sent' } }] });
  assert.equal((await request(route, { ...data, recipient: mailbox })).status, 409);
  const bound = await request(route, { ...data, recipient: mailbox, approved: true });
  assert.equal(bound.status, 202, await bound.clone().text());
  const { eventId, status } = await bound.json();
  assert.equal(status, 'received');
  assert.equal(store.get('events', eventId, 'edu').assignmentId, assignmentId);
  assert.equal(store.list('jobs', 'edu').filter(job => job.type === 'handoff' && job.payload.eventId === eventId).length, 1);
  assert.equal((await (await request(route, { ...data, recipient: mailbox, approved: true })).json()).eventId, eventId);

});
