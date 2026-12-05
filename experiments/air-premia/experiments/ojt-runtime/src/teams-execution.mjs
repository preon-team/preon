import { randomUUID } from 'node:crypto';
import { microsoftWorkspaceResource } from './microsoft-workspace.mjs';

const graphOrigin = 'https://graph.microsoft.com';
const graphRoot = `${graphOrigin}/v1.0`;
const teamsOrigin = 'https://teams.microsoft.com';
const guid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const messageId = /^\d{1,30}$/;
const entities = { amp: '&', apos: "'", gt: '>', lt: '<', nbsp: ' ', quot: '"' };
const replacements = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = value => value.replace(/[&<>"']/g, match => replacements[match]);
const fail = (message, code, props = {}) => Object.assign(new Error(message), { code, status: 409, ...props });

function decodeEntities(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);/gi, (_, match) => {
    const entity = match.toLowerCase();
    if (entity[0] !== '#') return entities[entity];
    const point = entity[1] === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
  });
}

function browserLink(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function teamsLink(value) {
  const url = browserLink(value);
  return url?.origin === teamsOrigin ? url.href : null;
}

function channelPath(resourceId) {
  const [, team, encoded] = microsoftWorkspaceResource('teams', resourceId).split(':');
  const id = Buffer.from(encoded, 'base64url').toString();
  return { id, path: `/teams/${team}/channels/${encodeURIComponent(id)}` };
}

function threadPath(path, threadTs) {
  if (typeof threadTs !== 'string' || !messageId.test(threadTs)) {
    throw fail('Teams 과제 스레드의 메시지 ID를 확인해 주세요.', 'TEAMS_MESSAGE_ID');
  }
  return `${path}/messages/${threadTs}/replies`;
}

function textParts(text) {
  const parts = [];
  let cursor = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'\x60]+/gi)) {
    const value = match[0].replace(/[.,;!?]+$/, '');
    const url = browserLink(value);
    if (!url) continue;
    if (match.index > cursor) parts.push({ text: text.slice(cursor, match.index) });
    parts.push({ text: value, url: url.href });
    cursor = match.index + value.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

function htmlMessage(text) {
  return textParts(text).map(part => {
    const label = escapeHtml(part.text).replace(/\r\n?|\n/g, '<br>');
    return part.url ? `<a href="${escapeHtml(part.url)}">${label}</a>` : label;
  }).join('');
}

function adaptiveCardMessage(text) {
  const id = randomUUID().replaceAll('-', '');
  const body = text.split(/\r\n?|\n/).filter(line => line.trim()).map((line, index) => ({
    type: 'RichTextBlock',
    spacing: index === 0 ? 'default' : 'small',
    inlines: textParts(line).map(part => ({
      type: 'TextRun',
      text: part.text,
      ...(index === 0 && { weight: 'bolder' }),
      ...(part.url && { selectAction: { type: 'Action.OpenUrl', url: part.url } }),
    })),
  }));
  const card = { $schema: 'http://adaptivecards.io/schemas/adaptive-card.json', type: 'AdaptiveCard', version: '1.2', body };
  return {
    body: { contentType: 'html', content: `<attachment id="${id}"></attachment>` },
    attachments: [{ id, contentType: 'application/vnd.microsoft.card.adaptive', content: JSON.stringify(card) }],
  };
}

function replyText(body) {
  const content = String(body?.content || '');
  if (body?.contentType?.toLowerCase() !== 'html') return content.trim();
  const removeTags = text => text.replace(/<[^>]*>/g, '');
  return decodeEntities(content.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi, (_, attrs, inner) => {
      const href = attrs.match(/\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/i);
      const rawUrl = href && (href[1] ?? href[2] ?? href[3]);
      const label = removeTags(inner).trim();
      const link = rawUrl && decodeEntities(rawUrl);
      if (!browserLink(link)) return label;
      if (decodeEntities(label) === link) return `${label} `;
      return `${label ? label + ' ' : ''}${escapeHtml(link)} `;
    })
    .replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ''))
    .replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function nextPage(value, initial) {
  try {
    const next = new URL(value);
    const segments = url => url.pathname.split('/').map(value => encodeURIComponent(decodeURIComponent(value))).join('/');
    if (next.origin === initial.origin && !next.username && !next.password && !next.hash &&
      segments(next) === segments(initial)) return next;
  } catch {
    // An invalid URL cannot describe another page of the approved endpoint.
  }
  throw fail('Teams 목록이 승인된 조회 범위를 벗어났습니다.', 'TEAMS_SCOPE');
}

export function createTeamsExecution({ fetchImpl = fetch } = {}) {
  async function request(accessToken, url, payload) {
    if (typeof accessToken !== 'string' || !accessToken.trim()) {
      throw fail('승인된 Microsoft Teams 교육 계정을 다시 연결해 주세요.', 'CREDENTIALS');
    }
    const posting = payload !== undefined;
    const response = await fetchImpl(url, {
      method: posting ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${accessToken}`, ...(posting && { 'Content-Type': 'application/json' }) },
      ...(posting && { body: JSON.stringify(payload) }),
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      const message = response.status === 429
        ? 'Microsoft Teams 호출 제한입니다. 잠시 후 다시 확인해 주세요.'
        : `Microsoft Teams ${posting ? '게시' : '조회'}에 실패했습니다 (${response.status}). 승인된 교육 계정과 채널 권한을 확인해 주세요.`;
      throw fail(message, `TEAMS_HTTP_${response.status}`, { httpStatus: response.status });
    }
    return response.json();
  }

  async function pages(accessToken, path, query) {
    const initial = new URL(graphRoot + path);
    if (query) initial.search = new URLSearchParams(query).toString();
    const values = [];
    let url = initial;
    for (let page = 0; page < 20; page++) {
      const data = await request(accessToken, url);
      if (!Array.isArray(data?.value)) throw fail('Teams 목록 응답을 확인할 수 없습니다.', 'TEAMS_FORMAT');
      values.push(...data.value);
      if (values.length > 1000) break;
      if (!data['@odata.nextLink']) return values;
      url = nextPage(data['@odata.nextLink'], initial);
    }
    throw fail('Teams 교육 채널의 조회 범위를 줄여 주세요.', 'TEAMS_LIMIT');
  }

  async function post(accessToken, resourceId, payload) {
    const { path } = channelPath(resourceId);
    const text = String(payload?.text || '').trim();
    if (!text) throw fail('게시할 Teams 교육 메시지를 입력해 주세요.', 'TEAMS_MESSAGE');
    const threadTs = payload.thread_ts ?? payload.threadTs;
    const endpoint = threadTs === undefined ? path + '/messages' : threadPath(path, threadTs);
    const message = payload.card || payload.blocks?.length
      ? adaptiveCardMessage(text)
      : { body: { contentType: 'html', content: htmlMessage(text) } };
    const data = await request(accessToken, new URL(graphRoot + endpoint), message);
    if (typeof data?.id !== 'string' || !messageId.test(data.id) ||
      (data.replyToId && data.replyToId !== threadTs)) {
      throw fail('Teams가 게시한 메시지 ID를 확인할 수 없습니다.', 'TEAMS_FORMAT');
    }
    return { ts: data.id, webUrl: teamsLink(data.webUrl) };
  }

  async function replies(accessToken, resourceId, threadTs) {
    const { id, path } = channelPath(resourceId);
    const messages = await pages(accessToken, threadPath(path, threadTs), { $top: '50' });
    const result = [];
    for (const message of messages) {
      if (typeof message?.id !== 'string' || !messageId.test(message.id) ||
        (message.replyToId && message.replyToId !== threadTs) ||
        (message.channelIdentity?.channelId && message.channelIdentity.channelId !== id)) {
        throw fail('Teams 과제 스레드의 답글을 확인할 수 없습니다.', 'TEAMS_FORMAT');
      }
      const user = message.from?.user?.id;
      const deleted = Boolean(message.deletedDateTime);
      if (message.messageType && message.messageType !== 'message') continue;
      if (!user && !deleted) continue;
      const editedAt = message.lastEditedDateTime || null;
      const changedAt = Date.parse(message.deletedDateTime || editedAt);
      result.push({
        ts: message.id,
        thread_ts: threadTs,
        user: user?.toLowerCase(),
        text: deleted ? '' : replyText(message.body),
        version: Number.isFinite(changedAt) ? String(changedAt) : message.id,
        createdAt: message.createdDateTime || null,
        modifiedAt: message.lastModifiedDateTime || null,
        editedAt,
        deleted,
      });
    }
    return result;
  }

  async function channelInfo(accessToken, resourceId) {
    const { id, path } = channelPath(resourceId);
    const url = new URL(graphRoot + path);
    url.searchParams.set('$select', 'id,membershipType,webUrl');
    const data = await request(accessToken, url);
    if (data?.id !== id || !['standard', 'private', 'shared'].includes(data.membershipType)) {
      throw fail('Teams 교육 채널 유형을 확인할 수 없습니다.', 'TEAMS_FORMAT');
    }
    return { id, membershipType: data.membershipType, webUrl: teamsLink(data.webUrl) };
  }

  async function identity(accessToken) {
    const url = new URL(graphRoot + '/me');
    url.searchParams.set('$select', 'id');
    const data = await request(accessToken, url);
    if (typeof data?.id !== 'string' || !guid.test(data.id)) {
      throw fail('Teams 교육 계정의 사용자 ID를 확인할 수 없습니다.', 'TEAMS_FORMAT');
    }
    return { id: data.id.toLowerCase() };
  }

  async function members(accessToken, resourceId) {
    const { path } = channelPath(resourceId);
    const result = new Map();
    for (const member of await pages(accessToken, path + '/allMembers')) {
      if (typeof member?.userId !== 'string' || !guid.test(member.userId)) {
        throw fail('Teams 교육 채널의 참가자 정보를 확인할 수 없습니다.', 'TEAMS_FORMAT');
      }
      const id = member.userId.toLowerCase();
      result.set(id, { id, name: member.displayName || id });
    }
    return [...result.values()];
  }

  return { post, replies, channelInfo, identity, members };
}
