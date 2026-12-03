import assert from 'node:assert/strict';
import test from 'node:test';
import { createOutlookExecution } from '../src/outlook-execution.mjs';

const learner = 'learner@example.test';
const mentor = 'mentor@example.test';
const mailId = 'AAMk_123+=';
const mailResource = `message:${mailId}`;
const mailPath = '/v1.0/me/messages/AAMk_123%2B%3D';
const eventResource = 'event:AAMk_event=';
const eventPath = '/v1.0/me/events/AAMk_event%3D';
const recipient = address => ({ emailAddress: { address } });
const json = data => Response.json(data);
const accepted = () => new Response(null, { status: 202 });

const message = {
  id: mailId, isDraft: false, from: recipient(learner), sender: recipient(learner), replyTo: [],
  subject: '교육 인계', changeKey: 'mail-change-1',
  uniqueBody: { contentType: 'html', content: '<p>최종 인계 &amp; 결과</p><script>unsafe</script>' },
  body: { contentType: 'text', content: '인용된 이전 대화' },
  toRecipients: [recipient(mentor)], ccRecipients: [], bccRecipients: [],
  sentDateTime: '2026-11-29T02:00:00Z', receivedDateTime: '2026-11-29T02:00:01Z',
  lastModifiedDateTime: '2026-11-29T02:00:04Z', conversationId: 'conversation-1', internetMessageId: '<mail@sample.test>',
  webLink: 'https://outlook.office.com/mail/id/mail123',
};
const event = {
  id: 'AAMk_event=', subject: '인계 일정', isDraft: false, isCancelled: false,
  organizer: recipient(mentor), isOrganizer: true, iCalUId: 'test-event-id',
  start: { dateTime: '2026-11-29T02:00:00.0000000', timeZone: 'UTC' },
  end: { dateTime: '2026-11-29T02:30:00.0000000', timeZone: 'UTC' },
  attendees: [{ ...recipient(learner), type: 'required', status: { response: 'accepted', time: '2026-11-28T02:00:00Z' } }],
  responseStatus: { response: 'organizer', time: '0001-01-01T00:00:00Z' }, '@odata.etag': 'W/"event-version"',
  body: { contentType: 'text', content: '합의한 내용' }, webLink: 'https://external.example.test/not-an-outlook-link',
};

function transport(handler) {
  const calls = [];
  const client = createOutlookExecution({ fetchImpl: async (url, options) => {
    calls.push({ path: url.pathname, fields: url.searchParams.get('$select'), method: options.method,
      body: options.body && JSON.parse(options.body) });
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.match(options.headers.Prefer, /IdType="ImmutableId"/);
    assert.equal(options.redirect, 'error');
    return handler(calls.at(-1));
  } });
  return { client, calls };
}

test('one direct reply uses the approved original and names exactly one verified recipient', async () => {
  const { client, calls } = transport(call => call.method === 'POST' ? accepted() : json(message));
  const text = '교육 안내\n링크: https://training.example.test/task';
  assert.deepEqual(await client.sendTrainingReply('test-token', mailResource, { text, expectedRecipient: learner.toUpperCase() }),
    { resourceId: mailResource, recipient: learner, accepted: true });
  assert.deepEqual(calls, [
    { path: mailPath, fields: 'id,isDraft,from,sender,replyTo', method: 'GET', body: undefined },
    { path: mailPath + '/reply', fields: null, method: 'POST', body: { message: {
      body: { contentType: 'text', content: text }, toRecipients: [recipient(learner)], ccRecipients: [], bccRecipients: [],
    } } },
  ]);
});

test('an explicit replyTo is allowed only when it resolves to the same single approved recipient', async () => {
  const { client, calls } = transport(call => call.method === 'POST' ? accepted() : json({ ...message, replyTo: [recipient(learner)] }));
  assert.equal((await client.sendTrainingReply('test-token', mailResource, { text: '교육 안내', expectedRecipient: learner })).accepted, true);
  assert.equal(calls.length, 2);
});

test('unapproved mail identity or drafts cannot reach a reply mutation', async () => {
  for (const changes of [
    { from: recipient(mentor) }, { sender: recipient(mentor) }, { sender: null }, { replyTo: null },
    { replyTo: [recipient(mentor)] }, { replyTo: [recipient(learner), recipient(mentor)] },
    { isDraft: true }, { isDraft: undefined }, { id: 'different-id' },
  ]) {
    const { client, calls } = transport(() => json({ ...message, ...changes }));
    await assert.rejects(client.sendTrainingReply('test-token', mailResource, { text: '교육 안내', expectedRecipient: learner }), { status: 409 });
    assert.deepEqual(calls.map(call => call.method), ['GET']);
  }
});

test('missing approvals, unsupported resources, and invalid tokens are rejected before Graph', async () => {
  const { client, calls } = transport(() => assert.fail('Graph must not be called'));
  const data = { text: '교육 안내', expectedRecipient: learner };
  await assert.rejects(client.sendTrainingReply('test-token', mailResource, { text: '교육 안내' }), { code: 'OUTLOOK_RECIPIENT' });
  await assert.rejects(client.sendTrainingReply('test-token', mailResource, { ...data, text: ' ' }), { code: 'OUTLOOK_MESSAGE' });
  await assert.rejects(client.sendTrainingReply('test-token', 'message:../other', data), { code: 'MICROSOFT_RESOURCE' });
  await assert.rejects(client.sendTrainingReply('test-token', mailResource, { ...data, expectedRecipient: `${learner},${mentor}` }), { code: 'OUTLOOK_RECIPIENT' });
  await assert.rejects(client.sendTrainingReply(' ', mailResource, data), { code: 'CREDENTIALS' });
  await assert.rejects(client.handoffEvidence('test-token', 'planner', 'task:AAMk'), { code: 'OUTLOOK_PROVIDER' });
  assert.deepEqual(calls, []);
});

test('a failed reply call surfaces a safe status and is not repeated after an ambiguous result', async () => {
  for (const outcome of [() => { throw new Error('network details'); }, () => new Response(null, { status: 503 }), () => json({})]) {
    const { client, calls } = transport(call => call.method === 'POST' ? outcome() : json(message));
    await assert.rejects(client.sendTrainingReply('test-token', mailResource, { text: '교육 안내', expectedRecipient: learner }),
      { code: 'OUTLOOK_SEND_UNCONFIRMED' });
    assert.deepEqual(calls.map(call => call.method), ['GET', 'POST']);
  }

  const { client } = transport(call => call.method === 'POST' ? new Response('protected details', { status: 403 }) : json(message));
  await assert.rejects(client.sendTrainingReply('test-token', mailResource, { text: '교육 안내', expectedRecipient: learner }),
    { code: 'OUTLOOK_HTTP_403', httpStatus: 403 });
});

test('mailbox verification reads the native SMTP address, even if the user principal is different', async () => {
  const { client, calls } = transport(() => json({ id: 'user-id', mail: mentor.toUpperCase(), userPrincipalName: learner }));
  assert.deepEqual(await client.mailboxIdentity('test-token'), { id: 'user-id', address: mentor });
  assert.deepEqual(calls, [{ path: '/v1.0/me', fields: 'id,mail', method: 'GET', body: undefined }]);

  const { client: missing } = transport(() => json({ id: 'user-id', userPrincipalName: learner }));
  await assert.rejects(missing.mailboxIdentity('test-token'), { code: 'OUTLOOK_IDENTITY' });
});

test('mail evidence uses the native sender and version and does not count quoted history as a handoff', async () => {
  const { client, calls } = transport(() => json(message));
  const evidence = await client.handoffEvidence('test-token', 'outlook-mail', mailResource);
  assert.equal(evidence.resourceId, mailResource);
  assert.equal(evidence.version, 'mail-change-1');
  assert.equal(evidence.actor, learner);
  assert.equal(evidence.actorRole, 'sender');
  assert.equal(evidence.text, '최종 인계 & 결과');
  assert.equal(evidence.url, message.webLink);
  assert.equal(evidence.metadata.record.conversationId, message.conversationId);
  assert.deepEqual(evidence.metadata.record.to, [mentor]);
  assert.equal(calls[0].path, mailPath);
  assert.match(calls[0].fields, /uniqueBody/);
  assert.equal(calls[0].method, 'GET');

  const { client: quoteOnly } = transport(() => json({ ...message, uniqueBody: { contentType: 'text', content: '' } }));
  await assert.rejects(quoteOnly.handoffEvidence('test-token', 'outlook-mail', mailResource), { code: 'OUTLOOK_EVIDENCE' });
});

test('calendar evidence reads organizer ownership, attendee response and native version without mutating the event', async () => {
  const { client, calls } = transport(() => json(event));
  const evidence = await client.handoffEvidence('test-token', 'outlook-calendar', eventResource);
  assert.equal(evidence.resourceId, eventResource);
  assert.equal(evidence.version, 'W/"event-version"');
  assert.equal(evidence.actor, mentor);
  assert.equal(evidence.actorRole, 'organizer');
  assert.equal(evidence.url, null);
  assert.equal(evidence.text, '합의한 내용');
  assert.deepEqual(evidence.metadata.record.start, event.start);
  assert.deepEqual(evidence.metadata.record.attendees, [
    { address: learner, name: null, type: 'required', response: 'accepted', respondedAt: '2026-11-28T02:00:00Z' },
  ]);
  assert.deepEqual(calls.map(call => [call.path, call.method]), [[eventPath, 'GET']]);
});

test('cancelled or unsent Outlook calendar changes and resources without a native version are rejected', async () => {
  for (const changes of [{ isCancelled: true }, { isDraft: true }, { '@odata.etag': undefined }, { organizer: null }]) {
    const { client } = transport(() => json({ ...event, ...changes }));
    await assert.rejects(client.handoffEvidence('test-token', 'outlook-calendar', eventResource), { code: 'OUTLOOK_EVIDENCE' });
  }
});
