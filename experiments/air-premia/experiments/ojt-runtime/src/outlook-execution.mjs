import { microsoftWorkspaceResource } from './microsoft-workspace.mjs';

const graphRoot = 'https://graph.microsoft.com/v1.0';
const outlookOrigins = new Set(['https://outlook.office.com', 'https://outlook.office365.com', 'https://outlook.live.com']);
const mailboxPattern = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+$/i;
const fail = (message, code, details = {}) => Object.assign(new Error(message), { code, status: 409, ...details });

function mailbox(value) {
  return typeof value === 'string' && value.length <= 254 && mailboxPattern.test(value) ? value.toLowerCase() : null;
}

const address = recipient => mailbox(recipient?.emailAddress?.address);
const addresses = recipients => Array.isArray(recipients) ? recipients.map(address).filter(Boolean) : [];
const nonblank = value => typeof value === 'string' && value.trim() ? value : null;

function bodyText(body) {
  const content = nonblank(body?.content) || '';
  if (body?.contentType?.toLowerCase() !== 'html') return content.trim();
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return content.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:p|div|br|li|tr|h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
      const value = entity.toLowerCase();
      if (value[0] !== '#') return entities[value];
      const point = value[1] === 'x' ? Number.parseInt(value.slice(2), 16) : Number(value.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '';
    }).replace(/\n{3,}/g, '\n\n').trim();
}

function outlookLink(value) {
  try {
    const url = new URL(value);
    return outlookOrigins.has(url.origin) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function target(provider, requestedId) {
  if (provider !== 'outlook-mail' && provider !== 'outlook-calendar') {
    throw fail('Outlook 메일 또는 일정의 원본을 선택해 주세요.', 'OUTLOOK_PROVIDER');
  }
  const resourceId = microsoftWorkspaceResource(provider, requestedId);
  const id = resourceId.slice(resourceId.indexOf(':') + 1);
  const collection = provider === 'outlook-mail' ? 'messages' : 'events';
  return { resourceId, id, path: `/me/${collection}/${encodeURIComponent(id)}` };
}

function mailRecord(message) {
  const text = bodyText(message.uniqueBody);
  const record = {
    id: message.id, from: address(message.from), sender: address(message.sender),
    to: addresses(message.toRecipients), cc: addresses(message.ccRecipients),
    bcc: addresses(message.bccRecipients), replyTo: addresses(message.replyTo),
    sentAt: nonblank(message.sentDateTime), receivedAt: nonblank(message.receivedDateTime),
    conversationId: nonblank(message.conversationId), internetMessageId: nonblank(message.internetMessageId),
  };
  if (message.isDraft !== false || !record.sender || !record.from || !record.sentAt || !text) {
    throw fail('발송된 Outlook 원본 메일의 발신자와 작성 본문을 확인할 수 없습니다.', 'OUTLOOK_EVIDENCE');
  }
  return { text, record, actor: record.sender, actorRole: 'sender' };
}

function eventRecord(event) {
  const record = {
    id: event.id, organizer: address(event.organizer), start: event.start, end: event.end,
    attendees: (Array.isArray(event.attendees) ? event.attendees : []).flatMap(attendee => {
      const email = address(attendee);
      return email ? [{ address: email, name: nonblank(attendee.emailAddress.name), type: nonblank(attendee.type),
        response: nonblank(attendee.status?.response), respondedAt: nonblank(attendee.status?.time) }] : [];
    }),
    isOrganizer: typeof event.isOrganizer === 'boolean' ? event.isOrganizer : null,
    responseStatus: event.responseStatus || null,
    iCalUId: nonblank(event.iCalUId),
  };
  if (event.isCancelled !== false || event.isDraft !== false || !record.organizer ||
    !nonblank(event.start?.dateTime) || !nonblank(event.start?.timeZone) ||
    !nonblank(event.end?.dateTime) || !nonblank(event.end?.timeZone)) {
    throw fail('Outlook에 공개된 원본 일정의 주최자와 시간을 확인할 수 없습니다.', 'OUTLOOK_EVIDENCE');
  }
  return { text: bodyText(event.body), record, actor: record.organizer, actorRole: 'organizer' };
}

const replyFields = 'id,isDraft,from,sender,replyTo';
const mailFields = `${replyFields},subject,uniqueBody,toRecipients,ccRecipients,bccRecipients,sentDateTime,receivedDateTime,lastModifiedDateTime,conversationId,internetMessageId,changeKey,webLink`;
const eventFields = 'id,subject,body,organizer,attendees,start,end,isCancelled,isDraft,isOrganizer,responseStatus,iCalUId,lastModifiedDateTime,changeKey,webLink';

export function createOutlookExecution({ fetchImpl = fetch } = {}) {
  async function request(token, path, { fields, payload } = {}) {
    if (typeof token !== 'string' || !token.trim()) {
      throw fail('승인된 Outlook 교육 계정을 다시 연결해 주세요.', 'CREDENTIALS');
    }
    const url = new URL(graphRoot + path);
    if (fields) url.searchParams.set('$select', fields);
    const posting = payload !== undefined;
    const unconfirmed = () => fail('Outlook 회신 수락 여부를 확인할 수 없습니다.', 'OUTLOOK_SEND_UNCONFIRMED');
    let response;
    try {
      response = await fetchImpl(url, {
        method: posting ? 'POST' : 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Prefer: 'IdType="ImmutableId", outlook.body-content-type="text"',
          ...(posting && { 'Content-Type': 'application/json' }),
        },
        ...(posting && { body: JSON.stringify(payload) }),
        redirect: 'error', signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      if (posting) throw unconfirmed();
      throw fail('Outlook 원본 자료를 조회하지 못했습니다.', 'OUTLOOK_READ_FAILED', { cause: error });
    }
    if (posting && (response.status >= 500 || (response.ok && response.status !== 202))) throw unconfirmed();
    if (!response.ok) {
      throw fail(`Outlook ${posting ? '회신 요청' : '조회'}에 실패했습니다 (${response.status}).`,
        `OUTLOOK_HTTP_${response.status}`, { httpStatus: response.status });
    }
    if (posting) return;
    try {
      return await response.json();
    } catch {
      throw fail('Outlook 원본 응답을 확인할 수 없습니다.', 'OUTLOOK_FORMAT');
    }
  }

  async function mailboxIdentity(token) {
    const user = await request(token, '/me', { fields: 'id,mail' });
    const id = nonblank(user?.id);
    const email = mailbox(user?.mail);
    if (!id || !email) throw fail('연결된 Outlook 교육 계정의 기본 메일 주소를 확인할 수 없습니다.', 'OUTLOOK_IDENTITY');
    return { id, address: email };
  }

  async function sendTrainingReply(token, requestedId, { text, expectedRecipient, checkApproved } = {}) {
    const { id, resourceId, path } = target('outlook-mail', requestedId);
    if (!nonblank(text)) throw fail('Outlook 교육 회신에 사용할 내용을 입력해 주세요.', 'OUTLOOK_MESSAGE');
    const recipient = mailbox(expectedRecipient);
    if (!recipient) throw fail('승인된 Outlook 교육 수신자 주소를 확인해 주세요.', 'OUTLOOK_RECIPIENT');

    const message = await request(token, path, { fields: replyFields });
    if (message?.id !== id || message.isDraft !== false) {
      throw fail('회신할 Outlook 원본 메일을 확인할 수 없습니다.', 'OUTLOOK_EVIDENCE');
    }
    const { replyTo } = message;
    if (address(message.from) !== recipient || address(message.sender) !== recipient || !Array.isArray(replyTo) ||
      (replyTo.length > 0 && (replyTo.length !== 1 || address(replyTo[0]) !== recipient))) {
      throw fail('Outlook 원본 메일의 발신자 또는 회신 주소가 승인된 수신자와 일치하지 않습니다.', 'OUTLOOK_RECIPIENT');
    }
    checkApproved?.();
    await request(token, path + '/reply', { payload: { message: {
      body: { contentType: 'text', content: text },
      toRecipients: [{ emailAddress: { address: recipient } }], ccRecipients: [], bccRecipients: [],
    } } });
    return { resourceId, recipient, accepted: true };
  }

  async function handoffEvidence(token, provider, requestedId) {
    const { id, resourceId, path } = target(provider, requestedId);
    const mail = provider === 'outlook-mail';
    const data = await request(token, path, { fields: mail ? mailFields : eventFields });
    const version = nonblank(data?.changeKey) || nonblank(data?.['@odata.etag']);
    if (data?.id !== id || !version) throw fail('Outlook 원본의 ID와 버전을 확인할 수 없습니다.', 'OUTLOOK_EVIDENCE');
    const { actor, actorRole, record, text } = mail ? mailRecord(data) : eventRecord(data);
    return {
      provider, resourceId, version, actor, actorRole, text, url: outlookLink(data.webLink),
      title: nonblank(data.subject) || (mail ? 'Outlook 메일' : 'Outlook 일정'),
      metadata: { provider, actor, actorRole, record, modifiedAt: nonblank(data.lastModifiedDateTime) },
    };
  }

  return { mailboxIdentity, sendTrainingReply, handoffEvidence };
}
