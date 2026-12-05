import { createHash } from 'node:crypto';

export const microsoftWorkspaceProviders = {
  'outlook-mail': { name: 'Outlook 메일', scope: 'offline_access Mail.Read' },
  'outlook-calendar': { name: 'Outlook 일정', scope: 'offline_access Calendars.Read' },
  teams: { name: 'Microsoft Teams', scope: 'offline_access Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Read.All' },
  planner: { name: 'Microsoft Planner', scope: 'offline_access Tasks.Read' },
};
const ROOT = 'https://graph.microsoft.com/v1.0';
const opaque = /^[A-Za-z0-9_=+-]{1,1500}$/;
const guid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const channelId = /^19:[A-Za-z0-9_.=+-]{1,500}@thread\.(tacv2|skype)$/;
const fail = (message, code = 'MICROSOFT_WORKSPACE') => Object.assign(new Error(message), { code, status: 409 });
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const segment = encodeURIComponent;

export function microsoftWorkspaceResource(provider, value) {
  let raw = String(value || '').trim();
  if (provider === 'teams') {
    if (raw.startsWith('https://')) {
      const url = new URL(raw);
      const team = url.searchParams.get('groupId');
      const channel = url.pathname.match(/^\/l\/channel\/([^/]+)/)?.[1];
      if (url.hostname !== 'teams.microsoft.com' || !guid.test(team || '') || !channel) throw fail('Teams의 승인된 채널을 선택해 주세요.');
      const id = decodeURIComponent(channel);
      if (!channelId.test(id)) throw fail('Teams 채널 ID를 확인해 주세요.');
      raw = `channel:${team}:${Buffer.from(id).toString('base64url')}`;
    }
    const [, team, encoded, extra] = raw.split(':');
    const decoded = Buffer.from(encoded || '', 'base64url').toString();
    if (raw.startsWith('channel:') && !extra && guid.test(team || '') && /^[A-Za-z0-9_-]+$/.test(encoded || '') && Buffer.from(decoded).toString('base64url') === encoded && channelId.test(decoded)) return raw;
  }
  const prefix = { 'outlook-mail': 'message', 'outlook-calendar': 'event', planner: 'task' }[provider];
  if (prefix && raw.startsWith(prefix + ':') && opaque.test(raw.slice(prefix.length + 1))) return raw;
  throw fail('연결한 Microsoft 계정의 자료 목록에서 교육에 사용할 항목을 선택해 주세요.', 'MICROSOFT_RESOURCE');
}

// Graph bodies can be HTML. Convert only local text; never load images, scripts, attachments, or linked resources.
function bodyText(body) {
  const value = String(body?.content || '');
  if (String(body?.contentType).toLowerCase() !== 'html') return value.trim();
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
      if (entity.startsWith('#')) { const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)); return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''; }
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[entity.toLowerCase()];
    }).replace(/\n[ \t]+/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const address = value => value?.emailAddress ? { name: value.emailAddress.name || '', address: value.emailAddress.address || '' } : null;
const mailFields = 'id,subject,body,from,toRecipients,ccRecipients,sentDateTime,receivedDateTime,lastModifiedDateTime,conversationId,internetMessageId,isDraft,hasAttachments,webLink,changeKey';
const eventFields = 'id,subject,body,start,end,organizer,attendees,location,isCancelled,lastModifiedDateTime,webLink,changeKey,responseStatus';

export function createMicrosoftWorkspace({ fetchImpl = fetch } = {}) {
  async function get(pathOrUrl, token, query) {
    const url = new URL(pathOrUrl.startsWith('https://') ? pathOrUrl : ROOT + pathOrUrl);
    if (url.origin !== 'https://graph.microsoft.com' || !url.pathname.startsWith('/v1.0/')) throw fail('승인되지 않은 Microsoft 조회 주소입니다.', 'MICROSOFT_SCOPE');
    if (query) url.search = new URLSearchParams(query).toString();
    const response = await fetchImpl(url, { method: 'GET', headers: { Authorization: `Bearer ${token}`, Prefer: 'outlook.body-content-type="text", IdType="ImmutableId"' }, redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw fail(response.status === 429 ? 'Microsoft 호출 제한입니다. 같은 자료를 나중에 다시 확인해 주세요.' : `Microsoft 자료를 읽을 수 없습니다 (${response.status}). 선택한 자료와 해당 앱의 읽기 권한을 확인해 주세요.`, `MICROSOFT_HTTP_${response.status}`);
    return response.json();
  }
  async function pages(path, token, query, limit = 500) {
    const first = new URL(ROOT + path); const values = []; let next;
    for (let page = 0; ; page++) {
      const data = await get(next || path, token, next ? undefined : query);
      if (!Array.isArray(data.value)) throw fail('Microsoft 목록 응답을 확인할 수 없습니다.', 'MICROSOFT_FORMAT');
      values.push(...data.value);
      if (values.length > limit) throw fail('승인한 자료의 범위가 큽니다. 프로젝트 대화나 개별 업무 단위로 범위를 줄여 주세요.', 'MICROSOFT_LIMIT');
      next = data['@odata.nextLink']; if (!next) break;
      const url = new URL(next);
      if (url.origin !== first.origin || url.pathname !== first.pathname) throw fail('자료 목록이 승인한 조회 범위를 벗어났습니다.', 'MICROSOFT_SCOPE');
      if (page >= 19) throw fail('Microsoft 자료 목록의 페이지 한도를 넘었습니다.', 'MICROSOFT_LIMIT');
    }
    return values;
  }
  async function list(provider, token) {
    if (!microsoftWorkspaceProviders[provider]) throw fail('지원하는 Microsoft 업무 앱을 선택해 주세요.');
    if (provider === 'outlook-mail') {
      const data = await get('/me/messages', token, { '$top': '50', '$orderby': 'receivedDateTime desc', '$select': 'id,subject,from,receivedDateTime,isDraft' });
      return (data.value || []).filter(m => opaque.test(m.id) && !m.isDraft).map(m => ({ id: `message:${m.id}`, name: `${m.subject || '(제목 없음)'}${m.from?.emailAddress?.address ? ' / ' + m.from.emailAddress.address : ''}` }));
    }
    if (provider === 'outlook-calendar') {
      const data = await get('/me/calendarView', token, { startDateTime: new Date(Date.now() - 90 * 86400000).toISOString(), endDateTime: new Date(Date.now() + 90 * 86400000).toISOString(), '$top': '100', '$select': 'id,subject,start,isCancelled', '$orderby': 'start/dateTime' });
      return (data.value || []).filter(e => opaque.test(e.id) && !e.isCancelled).map(e => ({ id: `event:${e.id}`, name: `${e.start?.dateTime || ''} ${e.subject || '(제목 없음)'}`.trim() }));
    }
    if (provider === 'planner') return (await pages('/me/planner/tasks', token, undefined, 500)).filter(t => opaque.test(t.id)).map(t => ({ id: `task:${t.id}`, name: `${t.percentComplete === 100 ? '[완료] ' : ''}${t.title || t.id}` }));
    const teams = await pages('/me/joinedTeams', token, undefined, 30); const entries = [];
    for (const team of teams) {
      if (!guid.test(team.id)) continue;
      const channels = await pages(`/teams/${segment(team.id)}/channels`, token, { '$select': 'id,displayName,membershipType' }, 200);
      for (const channel of channels) if (channelId.test(channel.id)) entries.push({ id: `channel:${team.id}:${Buffer.from(channel.id).toString('base64url')}`, name: `${team.displayName || team.id} / ${channel.displayName || channel.id}` });
      if (entries.length > 500) throw fail('Teams 목록이 큽니다. 연결 계정의 프로젝트 팀 범위를 줄여 주세요.', 'MICROSOFT_LIMIT');
    }
    return entries;
  }
  async function read(provider, token, requestedId) {
    const resourceId = microsoftWorkspaceResource(provider, requestedId);
    const id = resourceId.slice(resourceId.indexOf(':') + 1);
    if (provider === 'outlook-mail') {
      const message = await get(`/me/messages/${segment(id)}`, token, { '$select': mailFields });
      const text = bodyText(message.body);
      if (message.id !== id || message.isDraft || !text) throw fail('발송된 원본 메일의 본문·ID를 확인할 수 없습니다.', 'MICROSOFT_EVIDENCE');
      const record = { id, subject: message.subject, from: address(message.from), to: (message.toRecipients || []).map(address), cc: (message.ccRecipients || []).map(address), sentAt: message.sentDateTime, receivedAt: message.receivedDateTime, body: text };
      return { resourceId, version: message.changeKey || message['@odata.etag'] || digest(record), title: message.subject || 'Outlook 메일', url: message.webLink,
        text: JSON.stringify(record), metadata: { provider, actor: record.from, modifiedAt: message.lastModifiedDateTime, messageId: id, conversationId: message.conversationId, internetMessageId: message.internetMessageId, hasAttachments: Boolean(message.hasAttachments), attachmentsRead: false, externalLinksRead: false, record } };
    }
    if (provider === 'outlook-calendar') {
      const event = await get(`/me/events/${segment(id)}`, token, { '$select': eventFields });
      if (event.id !== id || event.isCancelled || !event.start || !event.end) throw fail('취소되지 않은 원본 일정과 시간을 확인할 수 없습니다.', 'MICROSOFT_EVIDENCE');
      const record = { id, title: event.subject, body: bodyText(event.body), start: event.start, end: event.end, organizer: address(event.organizer), attendees: (event.attendees || []).map(a => ({ ...address(a), type: a.type, response: a.status?.response })), location: event.location?.displayName, response: event.responseStatus };
      return { resourceId, version: event.changeKey || event['@odata.etag'] || digest(record), title: event.subject || 'Outlook 일정', url: event.webLink, text: JSON.stringify(record), metadata: { provider, actor: record.organizer, modifiedAt: event.lastModifiedDateTime, eventId: id, externalLinksRead: false, record } };
    }
    if (provider === 'planner') {
      const path = `/planner/tasks/${segment(id)}`;
      const task = await get(path, token); const details = await get(path + '/details', token);
      const after = await get(path, token); const detailsAfter = await get(path + '/details', token);
      if (task.id !== id || details.id !== id || (task['@odata.etag'] || digest(task)) !== (after['@odata.etag'] || digest(after)) || (details['@odata.etag'] || digest(details)) !== (detailsAfter['@odata.etag'] || digest(detailsAfter))) throw fail('조회 중 업무나 상세 내용이 바뀌었습니다. 같은 위치를 다시 확인해 주세요.', 'VERSION_CHANGED');
      const assignedTo = Object.entries(task.assignments || {}).filter(([key, value]) => !key.startsWith('@') && value && typeof value === 'object' && !Array.isArray(value)).map(([key]) => key);
      const checklist = Object.entries(details.checklist || {}).filter(([key, value]) => !key.startsWith('@') && value && typeof value === 'object').map(([key, value]) => ({ id: key, title: value.title, checked: value.isChecked }));
      const record = { id, title: task.title, planId: task.planId, bucketId: task.bucketId, percentComplete: task.percentComplete, assignedTo, dueDateTime: task.dueDateTime, completedDateTime: task.completedDateTime, completedBy: task.completedBy, description: details.description || '', checklist, checklistItemCount: task.checklistItemCount, activeChecklistItemCount: task.activeChecklistItemCount };
      return { resourceId, version: digest({ task: task['@odata.etag'] || task, details: details['@odata.etag'] || details }), title: task.title || 'Planner 업무', text: JSON.stringify(record), metadata: { provider, taskId: id, planId: task.planId, taskETag: task['@odata.etag'], detailsETag: details['@odata.etag'], actor: task.completedBy, hasReferences: Object.keys(details.references || {}).length > 0, externalLinksRead: false, record } };
    }
    const [, team, encoded] = resourceId.split(':'); const channel = Buffer.from(encoded, 'base64url').toString();
    const path = `/teams/${segment(team)}/channels/${segment(channel)}/messages`;
    const roots = await pages(path, token, { '$top': '50' }, 200); const messages = [];
    for (const root of roots) {
      if (!/^\d{1,30}$/.test(root.id || '')) throw fail('Teams 원본 메시지 ID를 확인할 수 없습니다.', 'MICROSOFT_EVIDENCE');
      messages.push(root, ...await pages(`${path}/${segment(root.id)}/replies`, token, { '$top': '50' }, 500));
      if (messages.length > 1000) throw fail('Teams 대화가 큽니다. 교육용 프로젝트 채널의 범위를 줄여 주세요.', 'MICROSOFT_LIMIT');
    }
    if (!messages.length) throw fail('선택한 Teams 채널에서 읽을 수 있는 원문이 없습니다.', 'MICROSOFT_EVIDENCE');
    const record = messages.map(m => ({ id: m.id, replyToId: m.replyToId, actor: m.from?.user?.id || m.from?.application?.id, createdAt: m.createdDateTime, modifiedAt: m.lastModifiedDateTime, deletedAt: m.deletedDateTime, text: bodyText(m.body), hasAttachments: Boolean(m.attachments?.length) })).sort((a, b) => String(a.id).localeCompare(String(b.id)));
    return { resourceId, version: digest(record), title: 'Teams 프로젝트 대화', text: record.map(m => `[${m.id} ${m.actor || '시스템'}] ${m.deletedAt ? '(삭제된 메시지)' : m.text}`).join('\n'),
      metadata: { provider, teamId: team, channelId: channel, messages: record, attachmentsRead: false, externalLinksRead: false, modifiedAt: record.map(m => m.modifiedAt || m.createdAt).filter(Boolean).sort().at(-1) } };
  }
  return { list, read };
}
