import { createHash } from 'node:crypto';

const driveMime = "mimeType='application/vnd.google-apps.folder' or mimeType='application/vnd.google-apps.document' or mimeType='application/vnd.google-apps.spreadsheet'";
const fileNames = ['docx', 'xlsx', 'txt', 'csv', 'md'].map(ext => "name contains '."+ext+"'").join(' or ');
const calendarId = /^[A-Za-z0-9_.@%+-]{1,254}$/;
const eventId = /^[A-Za-z0-9_-]{1,1024}$/;
const gmailId = /^[a-f0-9]{8,32}$/i;
const error = (message, code = 'GOOGLE_WORKSPACE') => Object.assign(new Error(message), { code, status: 409 });
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function googleWorkspaceResource(provider, resourceId) {
  if (provider === 'gmail' && gmailId.test(resourceId)) return resourceId.toLowerCase();
  if (provider === 'google-calendar') {
    const parts = resourceId.split(':');
    if (parts.length === 2 && calendarId.test(parts[0]) && eventId.test(parts[1])) return resourceId;
  }
  throw error('교육용 메일 스레드 또는 일정 ID를 확인해 주세요.');
}

export function createGoogleWorkspace({ fetchImpl = fetch } = {}) {
  async function get(url, token, query = {}) {
    const target = new URL(url);
    target.search = new URLSearchParams(query);
    const response = await fetchImpl(target, { headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      if (response.status === 403) {
        const { error: details } = await response.json().catch(() => ({}));
        if ((Array.isArray(details?.details) && details.details.some(item => item?.reason === 'SERVICE_DISABLED')) ||
          (Array.isArray(details?.errors) && details.errors.some(item => item?.reason === 'accessNotConfigured'))) {
          throw error('Google Cloud에서 이 앱의 API를 사용 설정한 뒤 다시 시도해 주세요.', 'GOOGLE_API_DISABLED');
        }
      }
      throw error(`Google API 조회 실패 (${response.status}). API 사용 설정, 계정 권한과 자료 위치를 확인해 주세요.`);
    }
    return response.json();
  }

  const gmail = 'https://gmail.googleapis.com/gmail/v1/users/me/threads';
  const calendar = 'https://www.googleapis.com/calendar/v3/calendars/';

  async function list(provider, token) {
    if (provider === 'gmail') {
      const data = await get(gmail, token, { maxResults: '25', fields: 'threads(id,snippet)' });
      return (data.threads || []).filter(t => gmailId.test(t.id)).map(t => ({ id: t.id, name: t.snippet || t.id }));
    }
    if (provider === 'google-calendar') {
      const data = await get(calendar + 'primary/events', token, { maxResults: '25', singleEvents: 'true', orderBy: 'startTime',
        timeMin: new Date(Date.now() - 30 * 86400000).toISOString(), fields: 'items(id,summary,start,status)' });
      return (data.items || []).filter(e => e.status !== 'cancelled' && eventId.test(e.id)).map(e => ({
        id: 'primary:' + e.id, name: [e.start?.dateTime || e.start?.date, e.summary || e.id].filter(Boolean).join(' · '),
      }));
    }
    const data = await get('https://www.googleapis.com/drive/v3/files', token, {
      q: `trashed=false and (${driveMime} or ${fileNames})`, pageSize: '100', orderBy: 'folder,modifiedTime desc',
      fields: 'files(id,name,webViewLink)', includeItemsFromAllDrives: 'true', supportsAllDrives: 'true',
    });
    return data.files || [];
  }

  function plainText(part) {
    if (!part || part.filename) return [];
    if (part.mimeType === 'text/plain' && part.body?.data) return [Buffer.from(part.body.data, 'base64url').toString('utf8')];
    return (part.parts || []).flatMap(plainText);
  }

  async function read(provider, token, requestedId) {
    const resourceId = googleWorkspaceResource(provider, requestedId);
    if (provider === 'gmail') {
      const data = await get(gmail + '/' + resourceId, token, { format: 'full' });
      const messages = (data.messages || []).filter(m => !m.labelIds?.some(l => ['DRAFT', 'TRASH', 'SPAM'].includes(l))).map(m => {
        const headers = Object.fromEntries((m.payload?.headers || []).filter(h => /^(subject|from|to)$/i.test(h.name)).map(h => [h.name.toLowerCase(), h.value]));
        const body = plainText(m.payload).join('\n');
        return { id: m.id, date: m.internalDate, headers, body };
      });
      if (data.id !== resourceId || !messages.length || messages.some(m => !m.body.trim())) throw error('승인한 Gmail 스레드의 일반 텍스트 본문을 모두 확인할 수 없어요.');
      return { resourceId, version: digest(messages), title: messages[0].headers.subject || 'Gmail 스레드',
        text: messages.map(m => `[${m.id}] ${m.headers.from || ''}\n${m.body}`).join('\n\n'),
        metadata: { provider, messageIds: messages.map(m => m.id) } };
    }
    const [calendarKey, eventKey] = resourceId.split(':');
    const event = await get(calendar + encodeURIComponent(calendarKey) + '/events/' + encodeURIComponent(eventKey), token);
    if (event.id !== eventKey || event.status === 'cancelled' || !event.summary || !event.start) throw error('승인한 일정의 제목과 시간을 확인할 수 없어요.');
    const attendees = (event.attendees || []).map(a => ({ email: a.email, status: a.responseStatus }));
    const record = { title: event.summary, description: event.description, start: event.start, end: event.end, status: event.status, attendees };
    return { resourceId, version: event.etag || digest(record), title: event.summary, text: JSON.stringify(record),
      url: event.htmlLink, metadata: { provider, eventId: event.id, changedAt: event.updated } };
  }

  return { list, read };
}
