const channel = { id: 'CPREVIEW', name: 'ojt-preview', is_private: true, is_member: true };
const driveFile = { id: 'preview-drive-guide', name: '교육 안내 예제', mimeType: 'application/vnd.google-apps.document', version: '1' };
const googleEvent = { id: 'preview-ojt', summary: '신입 OJT 회의 예제', start: { date: '2026-12-08' }, status: 'confirmed', etag: 'preview-v1' };
const mail = { id: 'a123b456c789', snippet: 'OJT 교육 요청 예제' };
const channels = {
  '/api/auth.test': { ok: true, team_id: 'TPREVIEW', user_id: 'UBOT' },
  '/api/conversations.list': { ok: true, channels: [channel] },
  '/api/conversations.info': { ok: true, channel },
  '/api/conversations.history': { ok: true, messages: [{ ts: '1000.001', user: 'UPREVIEW', text: 'OJT 안내 예제입니다.' }] },
  '/api/chat.postMessage': { ok: true, ts: '1000.002', channel: channel.id },
};

export function googleSlackPreviewResource(url) {
  const { origin, pathname } = url;
  if (origin === 'https://slack.com') {
    return Object.hasOwn(channels, pathname) ? Response.json(channels[pathname]) : null;
  }
  if (origin === 'https://www.googleapis.com') {
    if (pathname === '/drive/v3/files') return Response.json({ files: [driveFile] });
    if (pathname === '/drive/v3/files/' + driveFile.id) return Response.json(driveFile);
    if (pathname === '/drive/v3/files/' + driveFile.id + '/export') return new Response('신입 OJT 교육 안내 예제입니다.');
  }
  if (origin === 'https://gmail.googleapis.com') {
    const threads = '/gmail/v1/users/me/threads';
    if (pathname === threads) return Response.json({ threads: [mail] });
    if (pathname === threads + '/' + mail.id) return Response.json({
      ...mail, messages: [{ id: 'fake-message', payload: { mimeType: 'text/plain',
        headers: [{ name: 'Subject', value: mail.snippet }], body: { data: Buffer.from('교육 요청 메일 예제입니다.').toString('base64url') } } }],
    });
  }
  if (origin === 'https://www.googleapis.com') {
    const calendar = '/calendar/v3/calendars/primary/events';
    if (pathname === calendar) return Response.json({ items: [googleEvent] });
    if (pathname === calendar + '/' + googleEvent.id) return Response.json(googleEvent);
  }
  return null;
}
