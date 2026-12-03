import { createHash } from 'node:crypto';

const drive = 'https://www.googleapis.com/drive/v3/files';
const docs = 'https://docs.googleapis.com/v1/documents';
const sheets = 'https://sheets.googleapis.com/v4/spreadsheets';
const documentMime = 'application/vnd.google-apps.document';
const sheetMime = 'application/vnd.google-apps.spreadsheet';
const folderMime = 'application/vnd.google-apps.folder';
const fileId = /^[A-Za-z0-9_-]{8,160}$/;
const practiceEmail = /^[a-z0-9][a-z0-9._+\-]*@[a-z0-9.-]+\.[a-z]{2,}$/;
const trainingError = (message, status = 409) => Object.assign(new Error(message), { status });
export const airPremiaReference = id => 'PREON-' + id.replaceAll('-', '').slice(0, 12).toUpperCase();
const folderNames = ['100. 공통교육 자료', '200. 업무 참고자료', '300. 실습 데이터', '400. 개인별 업무 폴더', '500. 과제 제출', '600. 완료된 프로젝트'];
const report = '고객 문의 현황 보고서 · 실습용 양식\n\n1. 보고 목적과 조사 범위\n\n2. 관찰한 문의 유형과 근거\n\n3. 우선 개선 사항과 이유\n\n4. 다음 조치와 담당자에게 확인할 사항\n';
const dataset = [
  ['문의 ID', '접수일', '분류', '채널', '처리 시간(분)', '재문의', '합성 문의 요약'],
  ['AP-101', '2026-11-23', '수하물', '웹', 24, true, '무료 수하물 기준을 찾기 어려움'],
  ['AP-102', '2026-11-23', '일정 변경', '전화', 47, true, '변경 수수료 안내가 서로 다름'],
  ['AP-103', '2026-11-24', '체크인', '웹', 9, false, '온라인 체크인 시작 시각 문의'],
  ['AP-104', '2026-11-24', '일정 변경', '이메일', 36, true, '신청 후 처리 상태를 알 수 없음'],
  ['AP-105', '2026-11-25', '수하물', '이메일', 18, false, '기내 반입 규격 확인'],
  ['AP-106', '2026-11-26', '환불', '전화', 58, true, '환불 진행 상태 안내 요청'],
  ['AP-107', '2026-11-26', '일정 변경', '웹', 32, false, '변경 가능 시간 문의'],
  ['AP-108', '2026-11-27', '체크인', '웹', 12, false, '좌석 선택과 체크인의 차이 문의'],
];

export function createAirPremiaGoogle({ fetchImpl = fetch, companyId, trainingEmail }) {
  const mark = createHash('sha256').update(companyId).digest('hex').slice(0, 24);
  async function request(token, address, { method = 'GET', payload, query } = {}) {
    const url = new URL(address);
    if (query) url.search = new URLSearchParams(query);
    const response = await fetchImpl(url, {
      method, redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { Authorization: 'Bearer ' + token, ...(payload && { 'Content-Type': 'application/json' }) },
      ...(payload && { body: JSON.stringify(payload) }),
    }).catch(() => { throw trainingError('Google 교육 API 연결을 확인해 주세요.', 503); });
    if (!response.ok) {
      const retry = response.status === 429 || response.status >= 500;
      throw trainingError(retry ? 'Google API가 일시 응답하지 않아요. 잠시 후 다시 시도해 주세요.' :
        `Google API 요청이 거절됐어요 (${response.status}). 교육 계정 권한과 Drive·Docs·Sheets API 사용 설정을 확인해 주세요.`, retry ? 503 : 409);
    }
    return response.json();
  }
  async function verifyAccount(token) {
    if (!trainingEmail) throw trainingError('서버에 허용된 Google 교육 운영 계정을 지정해 주세요.');
    const user = await request(token, 'https://openidconnect.googleapis.com/v1/userinfo');
    if (user.email_verified !== true || user.email?.toLowerCase() !== trainingEmail.toLowerCase()) {
      throw trainingError('지정한 Google 교육 운영 계정으로 다시 승인해 주세요.', 403);
    }
    return user.email;
  }
  async function item(token, key, name, mimeType, parent) {
    const query = { q: `trashed=false and appProperties has { key='preonTraining' and value='${mark}-${key}' }`,
      fields: 'nextPageToken,files(id,mimeType,parents)', pageSize: '10' };
    const found = await request(token, drive, { query });
    if (found.nextPageToken || found.files?.length > 1) throw trainingError('같은 교육 자료가 둘 이상 있어 관리자 확인이 필요해요.');
    const row = found.files?.[0] || await request(token, drive, {
      method: 'POST', query: { fields: 'id,mimeType,parents' },
      payload: { name, mimeType, ...(parent && { parents: [parent] }), writersCanShare: false, appProperties: { preonTraining: mark + '-' + key } },
    });
    if (!fileId.test(row.id) || row.mimeType !== mimeType || parent && !row.parents?.includes(parent)) {
      throw trainingError('교육 폴더의 지정 위치를 확인해 주세요.');
    }
    return row.id;
  }
  async function prepare(token, selected) {
    const account = await verifyAccount(token);
    const root = await item(token, 'root', 'Air Premia 공통 OJT · 합성 교육 자료', folderMime);
    const folders = [];
    for (const [index, name] of folderNames.entries()) {
      const id = await item(token, 'folder-' + index, name, folderMime, root);
      folders.push({ id, name, url: 'https://drive.google.com/drive/folders/' + id });
    }
    let reportUrl;
    let datasetUrl;
    if (selected.includes('google-docs')) {
      const id = await item(token, 'report', '고객 문의 현황 보고서 · 원본 양식', documentMime, folders[0].id);
      const document = await request(token, docs + '/' + id);
      const content = document.body?.content;
      if (!Array.isArray(content)) throw trainingError('보고서 양식의 현재 상태를 읽을 수 없어요.');
      const blank = content.every(row => row.sectionBreak || row.paragraph && row.paragraph.elements.every(element => !element.textRun?.content?.trim() && !element.inlineObjectElement));
      if (blank) {
        if (!document.revisionId) throw trainingError('보고서 양식 버전을 확인할 수 없어요.');
        await request(token, docs + '/' + id + ':batchUpdate', {
          method: 'POST', payload: { writeControl: { requiredRevisionId: document.revisionId },
            requests: [{ insertText: { location: { index: 1 }, text: report } }] },
        });
      }
      reportUrl = 'https://docs.google.com/document/d/' + id + '/edit';
    }
    if (selected.includes('google-sheets')) {
      const id = await item(token, 'dataset', '가상 고객 문의 데이터 · 실습 원본', sheetMime, folders[2].id);
      const range = sheets + '/' + id + '/values/A1:G9';
      const existing = await request(token, range, { query: { valueRenderOption: 'FORMULA' } });
      if (!existing.values?.length) {
        await request(token, range, { method: 'PUT', query: { valueInputOption: 'RAW' }, payload: { values: dataset } });
      }
      datasetUrl = 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
    }
    return { account, folders, rootUrl: 'https://drive.google.com/drive/folders/' + root, reportUrl, datasetUrl };
  }
  async function learnerSpace(token, materials, learnerEmail) {
    const account = await verifyAccount(token);
    if (!practiceEmail.test(learnerEmail || '') || account.toLowerCase() === learnerEmail) throw trainingError('별도의 Google 실습자 계정을 설정해 주세요.');
    const submissionRoot = materials.folders[4]?.id;
    if (!fileId.test(submissionRoot)) throw trainingError('Google 제출 폴더를 다시 준비해 주세요.');
    const suffix = createHash('sha256').update(learnerEmail).digest('hex').slice(0, 16);
    const folderId = await item(token, 'learner-' + suffix, '고객 문의 OJT · 실습자 제출', folderMime, submissionRoot);
    const permissionPath = drive + '/' + folderId + '/permissions';
    const { permissions = [] } = await request(token, permissionPath, { query: { fields: 'permissions(type,role,emailAddress)' } });
    const hasLearner = permissions.some(p => p.type === 'user' && p.role === 'writer' && p.emailAddress?.toLowerCase() === learnerEmail);
    if (permissions.some(p => p.type !== 'user' || ![account.toLowerCase(), learnerEmail].includes(p.emailAddress?.toLowerCase()))) {
      throw trainingError('실습자와 교육 운영자에게만 공유된 제출 폴더를 사용해 주세요.');
    }
    if (!hasLearner) await request(token, permissionPath, { method: 'POST', query: { sendNotificationEmail: 'false' },
      payload: { type: 'user', role: 'writer', emailAddress: learnerEmail } });
    async function copy(url, key, name, mime) {
      if (!url) return null;
      const sourceId = new URL(url).pathname.split('/')[3];
      if (!fileId.test(sourceId)) throw trainingError('준비된 교육용 원본부터 확인해 주세요.');
      const property = mark + '-' + key + '-' + suffix;
      const { files = [], nextPageToken } = await request(token, drive, { query: {
        q: `trashed=false and appProperties has { key='preonTraining' and value='${property}' }`,
        fields: 'nextPageToken,files(id,mimeType,parents)', pageSize: '10',
      } });
      if (files.length > 1 || nextPageToken) throw trainingError('실습 작업본이 중복되었어요. 폴더를 확인해 주세요.');
      const row = files[0] || await request(token, drive + '/' + sourceId + '/copy', {
        method: 'POST', query: { fields: 'id,mimeType,parents' },
        payload: { name, parents: [folderId], writersCanShare: false, appProperties: { preonTraining: property } },
      });
      if (!fileId.test(row.id) || row.mimeType !== mime || !row.parents?.includes(folderId)) throw trainingError('실습 작업본의 제출 위치를 확인해 주세요.');
      return row.id;
    }
    const doc = await copy(materials.reportUrl, 'work-doc', '내 고객 문의 현황 보고서', documentMime);
    const sheet = await copy(materials.datasetUrl, 'work-sheet', '내 고객 문의 분석', sheetMime);
    const resources = [{ label: '지정 제출 폴더', url: 'https://drive.google.com/drive/folders/' + folderId }];
    if (doc) resources.push({ label: '보고서 작업본 · Google Docs', url: 'https://docs.google.com/document/d/' + doc + '/edit' });
    if (sheet) resources.push({ label: '분석 작업본 · Google Sheets', url: 'https://docs.google.com/spreadsheets/d/' + sheet + '/edit' });
    return { folderId, doc, sheet, resources };
  }
  async function inspect(token, { folderId, doc, sheet }, learnerEmail) {
    const account = (await verifyAccount(token)).toLowerCase();
    if (![folderId, doc, sheet].every(id => fileId.test(id || ''))) throw trainingError('실습 파일과 폴더를 확인해 주세요.');
    const [docFile, sheetFile, sharing, document, spreadsheet] = await Promise.all([
      ...[doc, sheet].map(id => request(token, drive + '/' + id, { query: { fields: 'id,parents,trashed' } })),
      request(token, drive + '/' + folderId + '/permissions', { query: { fields: 'permissions(type,role,emailAddress),nextPageToken' } }),
      request(token, docs + '/' + doc),
      request(token, sheets + '/' + sheet + '/values/A1:AA200', { query: { valueRenderOption: 'FORMULA' } }),
    ]);
    const checks = [];
    checks.push({ id: 'location', label: '두 작업본이 지정 제출 폴더에 있어요',
      met: [docFile, sheetFile].every(file => !file.trashed && file.parents?.includes(folderId)) });
    checks.push({ id: 'sharing', label: '제출 폴더 공유 대상이 교육용 계정으로 제한돼요',
      met: !sharing.nextPageToken && Boolean(sharing.permissions?.some(p => p.type === 'user' && p.role === 'writer' && p.emailAddress?.toLowerCase() === learnerEmail)) &&
        sharing.permissions.every(p => p.type === 'user' && [account, learnerEmail].includes(p.emailAddress?.toLowerCase())) });
    const written = (document.body?.content || []).flatMap(row => row.paragraph?.elements || []).map(element => element.textRun?.content || '').join('').trim();
    checks.push({ id: 'report', label: '보고서 본문이 원본 양식에서 변경됐어요', met: Boolean(written && written !== report.trim()) });
    checks.push({ id: 'formula', label: 'Sheets의 확인 범위에 수식이 있어요',
      met: (spreadsheet.values || []).some(row => row.some(value => typeof value === 'string' && value.startsWith('='))) });
    return checks;
  }
  async function mentorEvidence(token, { folderId, doc, sheet }) {
    await verifyAccount(token);
    if (![folderId, doc, sheet].every(id => fileId.test(id || ''))) return [];
    const files = await Promise.all([doc, sheet].map(id => request(token, drive + '/' + id, {
      query: { fields: 'id,parents,trashed' },
    })));
    if (files.some(file => file.trashed || !file.parents?.includes(folderId))) return [];
    const [document, values] = await Promise.all([
      request(token, docs + '/' + doc),
      request(token, sheets + '/' + sheet + '/values/A1:K30', { query: { valueRenderOption: 'UNFORMATTED_VALUE' } }),
    ]);
    const report = (document.body?.content || []).flatMap(row => row.paragraph?.elements || []).map(element => element.textRun?.content || '').join('');
    const analysis = (values.values || []).map(row => row.map(value => String(value ?? '').slice(0, 100)).join(' · ')).join('\n');
    return [[doc, '지정 보고서 작업본', report], [sheet, '지정 분석 작업본', analysis]].filter(([, , text]) => text.trim())
      .map(([resourceId, title, content]) => {
        const text = content.slice(0, 6000);
        const version = createHash('sha256').update(text).digest('hex');
        return { resourceId, title, text, version, evidenceId: 'work:' + resourceId + ':' + version };
      });
  }
  const calendar = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  const gmail = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
  const reference = airPremiaReference;
  async function sendTrainingMail(token, assignment, learnerEmail, workUrl) {
    const account = (await verifyAccount(token)).toLowerCase();
    if (!practiceEmail.test(account) || !practiceEmail.test(learnerEmail || '') || account === learnerEmail) throw trainingError('메일을 받을 별도 교육용 계정을 지정해 주세요.');
    const tag = reference(assignment.id);
    const body = `공통 OJT 고객 문의 분석 실습입니다. Slack 교육 카드의 지시로 진행하고 최종 인계 후 이 계정에 보고서 링크를 보내 주세요.\n메일 제목과 검토 일정 제목에는 ${tag}를 적어 주세요.\n${workUrl}`;
    const encoded = ['From: ' + account, 'To: ' + learnerEmail, 'Subject: [' + tag + '] OJT assignment', 'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(body).toString('base64').match(/.{1,76}/g).join('\r\n')].join('\r\n');
    return request(token, gmail + '/send', { method: 'POST', payload: { raw: Buffer.from(encoded).toString('base64url') } });
  }
  async function reserveTrainingSlot(token, assignment) {
    await verifyAccount(token);
    const due = Date.parse(assignment.schedule?.dueAt);
    const starts = Math.max(Date.now() + 15 * 60_000, Date.parse(assignment.schedule?.startsAt) || 0);
    const end = starts + 30 * 60_000;
    if (!Number.isFinite(due) || end > due) throw trainingError('마감 전에 교육 담당자 일정으로 등록할 30분을 확보해 주세요.');
    const id = 'preon' + assignment.id.replaceAll('-', '');
    return request(token, calendar, { method: 'POST', query: { sendUpdates: 'none' }, payload: {
      id, summary: '[' + reference(assignment.id) + '] 교육 담당자 일정 예시',
      description: '나의 교육용 일정입니다. 실습자는 별도로 검토 일정을 등록합니다.',
      start: { dateTime: new Date(starts).toISOString() }, end: { dateTime: new Date(end).toISOString() },
      visibility: 'private', transparency: 'transparent', guestsCanInviteOthers: false,
    } });
  }
  async function checkComms(token, assignment, learnerEmail, doc) {
    const coach = (await verifyAccount(token)).toLowerCase();
    const tag = reference(assignment.id);
    const started = Date.parse(assignment.schedule?.startsAt) || Date.parse(assignment.createdAt);
    const mail = await request(token, gmail, { query: { q: `from:${learnerEmail} to:${coach} subject:${tag} after:${Math.floor(started / 1000)}`, maxResults: '15' } });
    const readText = part => [part?.mimeType === 'text/plain' && part.body?.data ? Buffer.from(part.body.data, 'base64url').toString('utf8') : '',
      ...(part?.parts || []).flatMap(readText)].filter(Boolean);
    const addresses = header => (header || '').toLowerCase().match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || [];
    let submitted = false;
    for (const { id } of mail.messages || []) {
      if (!/^[a-f0-9]{8,32}$/i.test(id || '')) continue;
      const content = await request(token, gmail + '/' + id, { query: { format: 'full' } });
      const headers = Object.fromEntries((content.payload?.headers || []).map(({ name, value }) => [name.toLowerCase(), value]));
      const from = addresses(headers.from);
      const recipients = [...addresses(headers.to), ...addresses(headers.cc), ...addresses(headers.bcc)];
      const reportUrl = 'https://docs.google.com/document/d/' + doc;
      if (Number(content.internalDate) >= started && from.length === 1 && from[0] === learnerEmail &&
        recipients.includes(coach) && recipients.every(email => [coach, learnerEmail].includes(email)) &&
        headers.subject?.includes(tag) && readText(content.payload).some(text => text.split(/\s+/).some(link => link === reportUrl || link.startsWith(reportUrl + '/')))) {
        submitted = true;
        break;
      }
    }
    const events = await request(token, calendar, { query: { q: tag, timeMin: new Date(started).toISOString(), maxResults: '25', singleEvents: 'true' } });
    const scheduled = (events.items || []).some(event => {
      const attendees = (event.attendees || []).map(entry => entry.email?.toLowerCase());
      const start = Date.parse(event.start?.dateTime);
      return event.status !== 'cancelled' && event.organizer?.email?.toLowerCase() === learnerEmail && event.summary?.includes(tag) &&
        start >= started && start <= Date.parse(assignment.schedule?.dueAt) && Date.parse(event.end?.dateTime) - start === 30 * 60_000 &&
        attendees.includes(coach) && attendees.every(email => [coach, learnerEmail].includes(email));
    });
    return [{ id: 'gmail', label: '교육 담당자에게 지정 보고서 링크가 도착했어요', met: submitted },
      { id: 'calendar', label: '입사자가 교육 계정만 포함한 30분 회의를 만들었어요', met: scheduled }];
  }
  return { prepare, learnerSpace, inspect, mentorEvidence, reference, sendTrainingMail, reserveTrainingSlot, checkComms };
}
