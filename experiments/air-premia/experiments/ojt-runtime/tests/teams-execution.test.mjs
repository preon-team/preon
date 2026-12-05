import test from 'node:test';
import assert from 'node:assert/strict';
import { createTeamsExecution } from '../src/teams-execution.mjs';

const teamId = '11111111-2222-3333-4444-555555555555';
const channelId = '19:private_ojt_channel@thread.tacv2';
const resourceId = `channel:${teamId}:${Buffer.from(channelId).toString('base64url')}`;
const senderId = 'aaaaaaaa-2222-3333-4444-555555555555';
const learnerId = 'bbbbbbbb-2222-3333-4444-555555555555';
const channelPath = `/v1.0/teams/${teamId}/channels/${encodeURIComponent(channelId)}`;
const channelLink = `https://teams.microsoft.com/l/channel/${encodeURIComponent(channelId)}/OJT?groupId=${teamId}`;
const threadId = '1716989753153';
const editedAt = '2026-11-29T01:00:00Z';
const createdAt = '2026-11-29T00:00:00Z';
const deletedAt = '2026-11-29T02:00:00Z';

function stub(respond) {
  const calls = [];
  const teams = createTeamsExecution({ fetchImpl: async (url, options) => {
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.headers.Authorization, 'Bearer approved-token');
    assert.equal(options.redirect, 'error');
    calls.push([url, options]);
    return respond(url, options, calls.length);
  } });
  return { teams, calls };
}

test('Teams publishes an Adaptive Card with complete literal text and safe clickable links', async () => {
  const { teams, calls } = stub(() => Response.json({ id: threadId }, { status: 201 }));
  const link = 'https://ojt.example/task?code=10&mode=learning';
  const result = await teams.post('approved-token', resourceId, {
    text: `[교육용 OJT · 과제 안내]\nOJT-10 **담당자**\n<img src=x onerror=alert(1)>\n${link}`,
    blocks: [{ type: 'header' }],
  });
  assert.equal(result.ts, threadId);
  const [[url, options]] = calls;
  assert.equal(url.pathname, channelPath + '/messages');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers['Content-Type'], 'application/json');
  const message = JSON.parse(options.body);
  const [attachment] = message.attachments;
  assert.equal(message.body.content, `<attachment id="${attachment.id}"></attachment>`);
  assert.equal(attachment.contentType, 'application/vnd.microsoft.card.adaptive');
  const card = JSON.parse(attachment.content);
  assert.equal(card.type, 'AdaptiveCard');
  assert.equal(card.version, '1.2');
  assert.deepEqual(card.body.flatMap(line => line.inlines.map(part => part.text)), [
    '[교육용 OJT · 과제 안내]', 'OJT-10 **담당자**', '<img src=x onerror=alert(1)>', link,
  ]);
  assert.deepEqual(card.body[3].inlines[0].selectAction, { type: 'Action.OpenUrl', url: link });
});

test('Teams sends safe HTML replies to the given thread and supports the same approved channel link', async () => {
  const { teams, calls } = stub(() => Response.json({ id: '200', replyToId: threadId }));
  const result = await teams.post('approved-token', channelLink, {
    text: '[교육용 AI] "피드백" <script>alert(1)</script>\nhttps://ojt.example/result?a=1&b=2. javascript:alert(1)',
    thread_ts: threadId,
  });
  assert.equal(result.ts, '200');
  const [[url, options]] = calls;
  assert.equal(url.pathname, `${channelPath}/messages/${threadId}/replies`);
  assert.deepEqual(JSON.parse(options.body), { body: {
    contentType: 'html',
    content: '[교육용 AI] &quot;피드백&quot; &lt;script&gt;alert(1)&lt;/script&gt;<br><a href="https://ojt.example/result?a=1&amp;b=2">https://ojt.example/result?a=1&amp;b=2</a>. javascript:alert(1)',
  } });
});

test('Teams polls reply pages and distinguishes user messages, edits, deletions and reaction-only updates', async () => {
  const { teams, calls } = stub((url, options, page) => {
    assert.equal(options.method, 'GET');
    const rawPath = decodeURIComponent(url.pathname);
    assert.equal(rawPath, `${decodeURIComponent(channelPath)}/messages/${threadId}/replies`);
    if (page === 1) {
      assert.equal(url.searchParams.get('$top'), '50');
      return Response.json({
        value: [
          { id: '200', replyToId: threadId, from: { user: { id: learnerId } }, createdDateTime: createdAt, lastModifiedDateTime: editedAt, body: { contentType: 'html', content: '<p>최종 인계 &amp; 확인</p><script>skip()</script><a href="https://ojt.example/record?a=1&amp;b=2">작업본</a><a href="javascript:alert(1)">안내</a>' } },
          { id: '201', from: { application: { id: 'automation' } } },
          { id: '202', messageType: 'systemEventMessage', from: { user: { id: learnerId } } },
        ],
        '@odata.nextLink': url.origin + rawPath + '?$skiptoken=page2',
      });
    }
    assert.equal(url.searchParams.get('$skiptoken'), 'page2');
    return Response.json({
      value: [
        { id: '300', from: { user: { id: learnerId } }, lastEditedDateTime: editedAt, body: { contentType: 'text', content: '수정 완료' } },
        { id: '400', deletedDateTime: deletedAt, body: { contentType: 'text', content: '삭제된 내용' } },
      ],
    });
  });
  const replies = await teams.replies('approved-token', resourceId, threadId);
  assert.equal(calls.length, 2);
  assert.deepEqual(replies, [
    {
      ts: '200', user: learnerId, text: '최종 인계 & 확인\n작업본 https://ojt.example/record?a=1&b=2 안내', thread_ts: threadId,
      createdAt, modifiedAt: editedAt, editedAt: null, deleted: false, version: '200',
    },
    {
      ts: '300', user: learnerId, text: '수정 완료', thread_ts: threadId,
      createdAt: null, modifiedAt: null, editedAt, deleted: false, version: String(Date.parse(editedAt)),
    },
    {
      ts: '400', user: undefined, text: '', thread_ts: threadId,
      createdAt: null, modifiedAt: null, editedAt: null, deleted: true, version: String(Date.parse(deletedAt)),
    },
  ]);
});

test('Teams reads the posting identity and the channel audience using delegated Graph endpoints', async () => {
  const { teams, calls } = stub(url => {
    if (url.pathname === '/v1.0/me') return Response.json({ id: senderId.toUpperCase() });
    if (url.pathname === channelPath + '/allMembers') return Response.json({
      value: [
        { id: 'opaque-membership', userId: senderId, displayName: '교육 계정' },
        { id: 'other-opaque-membership', userId: learnerId, displayName: '입사자' },
        { id: 'duplicate', userId: learnerId, displayName: '입사자' },
      ],
    });
    return Response.json({ id: channelId, membershipType: 'private', webUrl: channelLink });
  });
  assert.deepEqual(await teams.identity('approved-token'), { id: senderId });
  assert.deepEqual(await teams.channelInfo('approved-token', resourceId), {
    id: channelId, membershipType: 'private', webUrl: channelLink,
  });
  assert.deepEqual(await teams.members('approved-token', resourceId), [
    { id: senderId, name: '교육 계정' }, { id: learnerId, name: '입사자' },
  ]);
  assert.equal(calls[0][0].searchParams.get('$select'), 'id');
  assert.equal(calls[1][0].searchParams.get('$select'), 'id,membershipType,webUrl');
});

test('Teams refuses another Graph path, an encoded separator and external continuation links', async () => {
  const threadPath = `${channelPath}/messages/${threadId}/replies`;
  for (const nextLink of [
    `https://offsite.example${threadPath}`,
    `https://graph.microsoft.com${channelPath}/messages/30/replies`,
    `https://graph.microsoft.com${threadPath.replace('/replies', '%2Freplies')}`,
    `https://someone@graph.microsoft.com${threadPath}`,
  ]) {
    const { teams, calls } = stub(() => Response.json({ value: [], '@odata.nextLink': nextLink }));
    await assert.rejects(teams.replies('approved-token', resourceId, threadId), { code: 'TEAMS_SCOPE' });
    assert.equal(calls.length, 1);
  }
});

test('Teams rejects invalid resource paths, invalid message IDs and uncertain audience results', async () => {
  const { teams, calls } = stub(url => {
    if (url.pathname.endsWith('/allMembers')) return Response.json({ value: [{ id: 'opaque-no-user' }] });
    if (url.pathname.endsWith('/replies')) return Response.json({ value: [{ id: '300', replyToId: 'other-root' }] });
    return new Response('sensitive upstream error details', { status: 403 });
  });
  await assert.rejects(teams.post('approved-token', 'https://offsite.example/', { text: '텍스트' }));
  await assert.rejects(teams.replies('approved-token', resourceId, '../injected'), { code: 'TEAMS_MESSAGE_ID' });
  assert.equal(calls.length, 0);
  await assert.rejects(teams.members('approved-token', resourceId), { code: 'TEAMS_FORMAT' });
  await assert.rejects(teams.replies('approved-token', resourceId, threadId), { code: 'TEAMS_FORMAT' });
  await assert.rejects(teams.post('approved-token', resourceId, { text: '[교육용 OJT] 안내' }), error =>
    error.code === 'TEAMS_HTTP_403' && error.httpStatus === 403 && !error.message.includes('sensitive upstream error details'));
});
