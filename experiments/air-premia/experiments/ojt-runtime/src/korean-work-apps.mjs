import { createHash } from 'node:crypto';

const worksOAuth = {
  prefix: 'NAVER_WORKS',
  authorize: 'https://auth.worksmobile.com/oauth2/v2.0/authorize',
  token: 'https://auth.worksmobile.com/oauth2/v2.0/token',
};

// Status reads use selected records. These installations do not enumerate the HR or finance office.
export const koreanWorkProviders = Object.freeze({
  'naver-works-approval': { ...worksOAuth, scope: 'businessSupport.approval.read', name: '네이버웍스 결재', locationHint: '결재 문서 링크 또는 문서 ID' },
  'naver-works-attendance': { ...worksOAuth, scope: 'businessSupport.attendance.read', name: '네이버웍스 근태', locationHint: '교육용 출퇴근 기록 ID' },
  'hiworks-approval': { prefix: 'HIWORKS', credentialEnv: 'HIWORKS_OFFICE_TOKEN', name: '하이웍스 전자결재', locationHint: '결재 문서 링크 또는 문서 번호' },
  'hiworks-expense': { prefix: 'HIWORKS_EXPENSE', credentialEnv: 'HIWORKS_EXPENSE_OFFICE_TOKEN', name: '하이웍스 지출결의', locationHint: '기준 월:문서 번호 (예시 202612:123456)' },
  dooray: { prefix: 'DOORAY', credentialEnv: 'DOORAY_API_TOKEN', name: '두레이 프로젝트', locationHint: '두레이 업무 링크 또는 프로젝트 ID:업무 ID' },
});

const fail = (message, code = 'CONNECTOR_INPUT', status = 400) => Object.assign(new Error(message), { code, status });
const text = (value, limit = 300) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const ID = /^[1-9]\d{0,24}$/;
const TIME_CARD = /^[A-Za-z0-9_-]{4,140}$/;
const APPROVAL_STATES = new Map([['IN-PROGRESS', 'pending'], ['APPROVED', 'approved'], ['REJECTED', 'rejected'], ['CANCELED', 'canceled']]);
const HIWORKS_STATES = new Map([['progress', 'pending'], ['complete', 'approved'], ['rejected', 'rejected'], ['canceled', 'canceled'], ['deleted', 'deleted']]);
const DOORAY_STATES = new Map([['registered', 'pending'], ['working', 'in_progress'], ['closed', 'completed']]);
const worksBase = 'https://www.worksapis.com/v1.0/business-support';
const hiworksBase = 'https://api.hiworks.com';
const doorayBase = 'https://api.dooray.com';
const checkedUrl = input => {
  const url = URL.parse(input);
  return url?.protocol === 'https:' && !url.port && !url.username && !url.password ? url : null;
};

export function koreanWorkResource(provider, value) {
  if (!Object.hasOwn(koreanWorkProviders, provider)) throw fail('지원하지 않는 업무앱입니다.');
  const raw = text(value, 2048);
  const url = checkedUrl(raw);
  let id = raw;
  if (provider === 'naver-works-approval') {
    if (url?.hostname === 'flow.worksmobile.com') id = url.pathname.match(/^\/user\/view\/doc\/([1-9]\d{0,24})\/?$/)?.[1];
    if (ID.test(id || '')) return id;
  }
  if (provider === 'naver-works-attendance' && TIME_CARD.test(raw)) return raw;
  if (provider === 'hiworks-approval') {
    if (url?.hostname === 'approval.office.hiworks.com') id = url.pathname.match(/^\/[A-Za-z0-9.-]+\/approval\/document\/view\/([1-9]\d{0,24})\/?$/)?.[1];
    if (ID.test(id || '')) return id;
  }
  if (provider === 'hiworks-expense' && /^20\d{2}(?:0[1-9]|1[0-2]):[1-9]\d{0,24}$/.test(raw)) return raw;
  if (provider === 'dooray') {
    const pair = /^(\d{1,24}):(\d{1,24})$/.exec(raw) ||
      (url && /^(?:[a-z0-9-]+\.)+dooray\.com$/i.test(url.hostname) && url.pathname.match(/^\/task\/(\d{1,24})\/(\d{1,24})\/?$/));
    if (pair && pair.slice(1).every(part => ID.test(part))) return pair.slice(1).join(':');
  }
  throw fail(koreanWorkProviders[provider].locationHint + '을 확인해 주세요.');
}

function preciseTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return undefined;
  const millis = Date.parse(value);
  return Number.isFinite(millis) ? millis : undefined;
}

function result(resourceId, title, details, metadata, url) {
  const version = createHash('sha256').update(JSON.stringify([title, details, metadata])).digest('hex');
  return { resourceId, version, title, text: [title, ...details.filter(Boolean)].join('\n'), metadata, ...(url && { url }) };
}
function invalidRecord() { return fail('요청한 리소스의 원문 또는 상태를 업무앱에서 확인하지 못했어요.', 'PROVIDER_RECORD', 409); }

export function createKoreanWorkApps({ fetchImpl = fetch } = {}) {
  async function request(url, accessToken, scheme = 'Bearer') {
    if (!accessToken) throw fail('업무앱 읽기 권한을 먼저 연결해 주세요.', 'PROVIDER_AUTH', 409);
    const response = await fetchImpl(url, {
      headers: { Authorization: scheme + ' ' + accessToken, Accept: 'application/json' },
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw fail('업무앱이 자료 조회를 허용하지 않았어요 (' + response.status + ').', 'PROVIDER_HTTP_' + response.status, 409);
    return response.json().catch(() => { throw invalidRecord(); });
  }

  async function read(provider, accessToken, value, { statusOnly = false } = {}) {
    const resourceId = koreanWorkResource(provider, value);
    if (provider === 'naver-works-approval') {
      const row = await request(worksBase + '/approval/documents/' + resourceId, accessToken);
      const status = APPROVAL_STATES.get(row?.status);
      if (String(row?.approvalDocumentId) !== resourceId || !status) throw invalidRecord();
      const actorId = text(row.userId, 140);
      // createdTime identifies when this author submitted the item. completedTime belongs to the upstream approval decision.
      const occurredAt = preciseTime(row.createdTime);
      const completedAt = preciseTime(row.completedTime);
      const url = checkedUrl(row.viewUrl || '');
      return result(resourceId, text(row.title) || '네이버웍스 결재 문서', ['문서 상태 ' + status],
        { progress: { status, terminal: status === 'approved', ...(actorId && { actorId }), occurredAt }, completedAt },
        url?.hostname === 'flow.worksmobile.com' && url.pathname === '/user/view/doc/' + resourceId ? url.href : null);
    }
    if (provider === 'naver-works-attendance') {
      const row = await request(worksBase + '/attendance/timecards/' + resourceId, accessToken);
      if (row?.timecardId !== resourceId) throw invalidRecord();
      const actorId = text(row.userId, 140);
      const clockIn = preciseTime(row.clockInTime);
      const clockOut = preciseTime(row.clockOutTime);
      const out = clockIn !== undefined && clockOut !== undefined && clockOut >= clockIn;
      const status = out ? 'clocked_out' : clockIn !== undefined && clockOut === undefined ? 'clocked_in' : 'unverified';
      return result(resourceId, '네이버웍스 교육용 출퇴근 기록', ['기록 상태 ' + status],
        { progress: { status, terminal: out, ...(actorId && { actorId }), occurredAt: out ? clockOut : clockIn } });
    }
    if (provider === 'hiworks-approval') {
      const row = (await request(hiworksBase + '/approval/v2/documents/' + resourceId, accessToken))?.data;
      const status = HIWORKS_STATES.get(row?.attributes?.state);
      if (String(row?.id) !== resourceId || !status) throw invalidRecord();
      return result(resourceId, '하이웍스 전자결재 문서', ['결재 상태 ' + status], { progress: { status, terminal: status === 'approved' } });
    }
    if (provider === 'hiworks-expense') {
      const [month, documentId] = resourceId.split(':');
      for (const [code, status] of [['C', 'approved'], ['P', 'pending']]) {
        const query = new URLSearchParams({ fixed_date: month, type: '', approval_status: code });
        const page = await request(hiworksBase + '/open/office/accounting/spending_report?' + query, accessToken);
        if (page?.code !== 'SUC' || !Array.isArray(page.data)) throw invalidRecord();
        const rows = page.data.filter(row => String(row?.document_no) === documentId);
        if (rows.length) {
          const accountingStates = [...new Set(rows.map(row => text(row.accounting_status, 12)).filter(value => /^[A-Z0-9]+$/.test(value)))].sort();
          // Approval status is not a payment confirmation. Financial and employee fields never enter OJT evidence.
          return result(resourceId, '하이웍스 지출결의', ['결재 상태 ' + status, accountingStates.length && '회계 상태 코드 ' + accountingStates.join(', ')],
            { progress: { status, terminal: status === 'approved' }, accountingStates });
        }
      }
      throw invalidRecord();
    }
    const [projectId, postId] = resourceId.split(':');
    const envelope = await request(doorayBase + '/project/v1/projects/' + projectId + '/posts/' + postId, accessToken, 'dooray-api');
    const row = envelope?.result;
    if (envelope?.header?.isSuccessful !== true || row?.id !== postId || row?.project?.id !== projectId) throw invalidRecord();
    const status = row.closed === true ? 'completed' : DOORAY_STATES.get(row.workflowClass) || 'unverified';
    return result(resourceId, text(row.subject) || '두레이 업무', ['업무 상태 ' + status, statusOnly ? '' : text(row.body?.content, 16000)], {
      progress: { status, terminal: status === 'completed' }, modifiedAt: preciseTime(row.updatedAt),
    });
  }

  return { read, list: async () => [] };
}
