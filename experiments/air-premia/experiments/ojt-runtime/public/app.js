import { AIR_PREMIA_COURSE_TITLE, AIR_PREMIA_LESSONS } from "../src/air-premia-course.mjs";
import { showExecutionStatus, unmountExecutionStatus } from './execution-status.jsx';
import { openConnectionModal, unmountConnectionModal, providerName, groupedConnections } from './admin-connections.jsx';
import { openTrainingSimulation, trainingAdminMarkup } from './air-premia-ui.js';

export function mountAdmin(scope, { apiPrefix = '', embedded = false, simulatedOAuth = false } = {}) {
const lifetime = new AbortController();
const listen = (target, type, handler) => target.addEventListener(type, handler, { signal: lifetime.signal });
const app = scope.querySelector('#app');
const modal = scope.querySelector('#modal');
const toast = scope.querySelector('#toast');
const state = { view: 'initial', data: null, project: null, authenticated: false, busy: false, connectionCategory: 'conversation', courseGroups: new Set([0]) };
let loginMethod, loginEmail;
const icons = {
  prepare: '<path d="M4 7h16M7 3v4m10-4v4M5 7v13h14V7M8 12h8m-8 4h5"/>',
  review: '<path d="M8 4H5v17h14V4h-3M9 3h6v4H9zM8 12h8m-8 4h5"/>',
  status: '<path d="M4 20h16M7 16v-5m5 5V4m5 12V8"/>',
  settings: '<path d="m9 3-1 3-3 1 1 4-2 2 2 3 3-1 2 3 3-1 1-3 3-1-1-4 2-2-2-3-3 1-2-3z"/><circle cx="11" cy="11" r="3"/>',
  link: '<path d="m9 15 6-6M7 13l-2 2a4 4 0 0 0 6 6l3-3M17 11l2-2a4 4 0 0 0-6-6l-3 3"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.prepare}</svg>`;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const text = (value) => value == null ? '' : typeof value === 'string' ? value : value?.text || value?.template || value?.summary || value?.message || value?.reason || value?.label || value?.question || JSON.stringify(value ?? '');
const list = (value) => Array.isArray(value) ? value : [];
const statusLabels = { draft: '검수 대기', published: '발행 완료', revoked: '발행 중지', active: '진행 중', ready: '준비 완료', complete: '완료', completed: '완료', accepted: '완료', in_progress: '진행 중', collecting: '자료를 읽는 중', collected: '자료 수집 완료', generating: '과제 만드는 중', generated: '검수 대기', queued: '처리 대기', running: '처리 중', failed: '확인 필요', blocked: '보완 필요', held: '보류', hold: '보류', needs_evidence: '근거 보완', needs_clarification: '내용 확인', collection_failed: '자료 연결 확인', generation_failed: '과제 생성 확인', needs_gaps: '근거 보완', partially_collected: '일부 수집', partial: '일부 수집', assigned: '배정 완료', sent: '발송 완료', uncertain: '발송 확인 필요', revision_required: '보완 요청', exception_closed: '예외 종료', pending: '대기', dispatched: '카드 발송 완료', open: '답변 대기', answered: '답변 완료', error: '연결 확인', unverified: '연결 확인 전', registered: '위치 등록', cancelled: '취소' };
function badge(status, custom) {
  const names = { needs_revision: '보완 필요', review: '검수 대기', processed: '처리 완료', stale: '이전 기록', ignored: '검토 대상 아님', succeeded: '처리 완료', sending: '발송 중' };
  const tone = /published|complete|accepted|ready|succeeded|answered/.test(status) ? 'ok' : /fail|error|revoked/.test(status) ? 'error' : /blocked|held|hold|needs|partial/.test(status) ? 'warn' : /running|generating|collecting|active/.test(status) ? 'blue' : '';
  return `<span class="badge ${tone}">${escape(custom || names[status] || statusLabels[status] || status || '대기')}</span>`;
}
function timestamp(value) { if (!value) return ''; const d = new Date(value); return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d); }
function safeLink(url, label) { try { const u = new URL(url); if (!['https:', 'http:'].includes(u.protocol)) throw new Error(); return `<a href="${escape(u.href)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`; } catch { return escape(label); } }
function showToast(message) { toast.textContent = message; toast.hidden = false; clearTimeout(showToast.timer); showToast.timer = setTimeout(() => { toast.hidden = true; }, 5000); }
async function api(path, options = {}) {
  const response = await fetch(apiPrefix + path, { credentials: 'same-origin', signal: lifetime.signal, headers: { 'Content-Type': 'application/json' }, ...options, ...(options.body ? { body: JSON.stringify(options.body) } : {}) });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== '/api/login') { state.authenticated = false; login(); }
  if (!response.ok) { const error = new Error(data.message || text(data.error) || `요청을 처리하지 못했어요 (${response.status})`); error.data = data; throw error; }
  if (simulatedOAuth && path === '/api/app-connections/notion/start' && data.url) {
    const state = new URL(data.url).searchParams.get('state');
    if (state) data.url = apiPrefix + '/demo/notion-consent?' + new URLSearchParams({ state });
  }
  return data;
}
const post = (path, body = {}) => api(path, { method: 'POST', body });
function login(message = '') {
  unmountExecutionStatus();
  const otp = loginMethod === 'email-otp';
  const field = otp ? loginEmail
    ? `<p>입력한 이메일로 받은 인증 코드를 확인하세요.</p><div class="field"><label for="code">인증 코드</label><input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" required></div>`
    : `<div class="field"><label for="email">관리자 이메일</label><input id="email" name="email" type="email" autocomplete="email" required></div>`
    : `<div class="field"><label for="password">관리자 비밀번호</label><input id="password" name="password" type="password" autocomplete="current-password" required></div>`;
  app.innerHTML = `<div class="login-page"><main class="login-panel" id="main"><div class="brand"><div class="brand-symbol" aria-hidden="true">o</div><div><strong>공통 OJT</strong><small>관리자</small></div></div><h1>교육 준비를 이어가세요</h1><p>자료를 연결하고, 과제를 확인하면<br>입사자의 업무앱으로 교육이 이어져요.</p><form id="login-form">${field}${message ? `<p class="error-text" role="alert">${escape(message)}</p>` : ''}<button class="btn btn-primary" type="submit">${otp && !loginEmail ? '인증 코드 받기' : '관리자 화면 열기'}</button>${otp && loginEmail ? '<button class="text-button" type="button" data-action="change-login-email">이메일 다시 입력</button>' : ''}</form></main></div>`;
}
function readyCount() { return Number(state.data?.summary?.ready || 0); }
function currentDemo() {
  return list(state.data.assignments).filter(a => a.mode === 'integration-test' && a.provider !== 'teams' && !a.demoCourseId && a.items?.some(i => list(state.data.tasks).find(t => t.id === i.taskId)?.mode === 'demo')).at(-1);
}
function demoCoursePanel() {
  const courses = list(state.data.demoCourses).filter(course => !course.sequential);
  const course = courses.find(c => c.id === state.demoCourseId) || courses.at(-1);
  if (!course) return '';
  const assignment = list(state.data.assignments).find(a => a.demoCourseId === course.id);
  const tasks = list(state.data.tasks).filter(t => t.demoCourseId === course.id);
  const sent = list(assignment?.items).filter(i => i.delivery?.status === 'sent').length;
  const pending = list(assignment?.items).filter(i => i.status === 'manual_pending').length;
  const failed = list(assignment?.items).filter(i => i.delivery?.error);
  const summary = assignment ? `Slack 발송 ${sent}/28 · 실습 ${assignment.completed || 0}/28 완료`
    : course.status === 'published' ? '28개 테스트 발행 완료' : '28개 초안 확인 가능';
  const action = assignment
    ? `<button type="button" class="btn btn-secondary" data-action="demo-course-detail" data-id="${escape(course.id)}">${pending ? '수동 검토 ' + pending + '개' : '카드·과제 보기'}</button>`
    : `<button type="button" class="btn btn-primary" data-action="demo-course-detail" data-id="${escape(course.id)}">${course.status === 'published' ? 'Slack 테스트 배정' : '초안 확인·테스트 발행'}</button>`;
  return `<section class="next-action"><div><h2>공통 OJT 데모</h2><p>${escape(summary)}</p>${failed.length ? `<p class="error-text">${failed.length}개 카드 확인 필요 · ${escape(failed[0].delivery.error)}</p>` : ''}</div><div class="row-actions">${action}${failed.some(i => i.delivery.status === 'failed') ? `<button type="button" class="btn btn-plain" data-action="retry-assignment" data-id="${escape(assignment.id)}">실패 카드 재시도</button>` : ''}</div><small class="hint" style="grid-column:1/-1">${tasks.length}개 실습 · 수동 검토</small></section>`;
}
function demoCourseDetail(id) {
  const course = list(state.data.demoCourses).find(c => c.id === id);
  if (!course) return showToast('공통 OJT 데모를 다시 불러와 주세요.');
  const tasks = list(state.data.tasks).filter(t => t.demoCourseId === id);
  const assignment = list(state.data.assignments).find(a => a.demoCourseId === id);
  const next = course.status === 'draft' ? 'publish' : 'assign';
  const action = next === 'publish' ? '28개 테스트 발행' : 'Slack에 28개 배정';
  const form = assignment ? '' : `<form id="demo-course-action" data-id="${escape(id)}" data-next="${next}"><label class="check-line"><input type="checkbox" name="approved" required><span>${next === 'publish' ? '공개할 실습 요청과 검토 기준을 확인했어요.' : '기존 비공개 테스트 채널에 과제 카드 28개를 발송해요.'}</span></label><div class="modal-actions"><button type="submit" class="btn btn-primary">${action}</button></div></form>`;
  openModal(`${modalHeader('공통 OJT 데모 · 28개')}<p class="small muted">연습용 채널에서 과제마다 스레드를 사용해요. 최종 인계는 운영자가 검토합니다.</p>
    ${form}<details class="details" ${assignment ? 'open' : ''}><summary>과제 28개 보기</summary><div class="catalog" style="margin-top:16px">${tasks.map(task => {
      const item = assignment?.items.find(i => i.taskId === task.id);
      const [channel, ts] = item?.resourceId?.split(':') || [];
      const link = ts && `https://app.slack.com/archives/${encodeURIComponent(channel)}/p${encodeURIComponent(ts.replace('.', ''))}`;
      return `<div class="task-row"><span class="task-code">${escape(task.code)}</span><button type="button" class="task-title" data-action="task" data-id="${escape(task.id)}">${escape(task.title)}</button><div>${item?.status === 'manual_pending' ? `<button type="button" class="text-button" data-action="demo-review" data-id="${escape(item.currentEventId)}">수동 검토</button>` : link ? safeLink(link, 'Slack 카드') : badge(item?.delivery?.status || task.status)}</div></div>`;
    }).join('')}</div></details>`);
}
function demoPanel() {
  const assignment = currentDemo();
  const item = assignment?.items[0];
  const event = list(state.data.events).find(e => e.id === item?.currentEventId);
  const disconnected = item && list(state.data.connections).some(c => c.id === item.connectionId && c.status === 'revoked');
  const label = !item ? '정식 28개 과정을 준비하기 전에 Slack에서 과제 한 건을 실습해 보세요.'
    : disconnected ? 'Slack 연결을 해제했어요. 새 실습을 시작하려면 교육 채널을 연결해 주세요.'
    : assignment.status === 'completed' ? '1/1 완료'
    : item.status === 'manual_pending' ? '인계를 받았어요. 데모 검토를 기다리고 있어요.'
    : item.status === 'needs_revision' ? '보완을 요청했어요. Slack에서 새 인계를 기다리고 있어요.'
    : item.status === 'held' ? '인계 확인이 보류됐어요. Slack에서 최종본을 다시 인계해 주세요.'
    : item.delivery?.status === 'sent' ? 'Slack에 카드를 보냈어요. 입사자의 인계를 기다리고 있어요.' : 'Slack 카드 발송을 기다리고 있어요.';
  return `<details class="quick-demo" ${item ? 'open' : ''}><summary>${item ? '진행 중인 데모' : '데모로 먼저 확인하기'}<span>${item ? escape(assignment.status === 'completed' ? '1/1 완료' : 'OJT-10') : '과제 한 건으로 연습'}</span></summary>
    <div class="project-row"><div class="row-main"><strong>사내 공지 작성</strong><p>${label}</p>${item?.delivery?.error ? `<p class="error-text">${escape(item.delivery.error)}</p>` : ''}</div>
    <div class="row-actions">${event?.status === 'manual_pending' ? `<button type="button" class="btn btn-secondary" data-action="demo-review" data-id="${escape(event.id)}">데모 검토</button>` : ''}
    ${item?.resourceId?.includes(':') ? `<a class="btn btn-secondary" target="_blank" rel="noopener noreferrer" href="https://app.slack.com/archives/${encodeURIComponent(item.resourceId.split(':')[0])}/p${encodeURIComponent(item.resourceId.split(':')[1].replace('.', ''))}">Slack 카드 열기</a>` : ''}
    <button type="button" class="btn btn-plain" data-action="demo-import">${item ? '다른 데모 불러오기' : '데모 시작하기'}</button></div></div></details>`;
}
function shell(content) {
  unmountExecutionStatus();
  const ready = readyCount();
  const connections = list(state.data?.connections);
  const readable = connections.filter(c => c.status === 'active' && (c.capabilities?.sourceRead || c.capabilities?.practiceRead));
  const connected = new Set([...Object.keys(state.data?.authorizedApps || {}), ...readable.map(c => c.provider)]).size;
  const entries = [['prepare', '교육자료 제작'], ['review', '검수·발행'], ['status', '교육 현황']];
  if (state.data?.airPremia) entries.push(['air-premia', '공통교육 설정']);
  const navigation = entries.map(([key, label]) => `<button type="button" data-action="navigate" data-view="${key}" ${state.view === key || state.view === 'project' && key === 'prepare' ? 'aria-current="page"' : ''}>${svg(key)}<span>${label}</span></button>`).join('');
  const indicator = `<span class="connection-state"><i class="state-dot ${connected ? 'ok' : ''}" aria-hidden="true"></i>${connected ? `업무앱 ${connected}개 연결` : '업무앱 연결 전'}</span>`;
  const main = `<main id="main" class="content" tabindex="-1">${content}</main>`;
  app.innerHTML = embedded
    ? `<div class="embedded-admin"><div class="embedded-operations"><nav class="nav" aria-label="OJT 운영">${navigation}</nav><div class="row-actions">${indicator}<button type="button" class="btn btn-secondary" data-action="settings">업무앱 연결 및 설정</button></div></div>${main}</div>`
    : `<div class="shell"><aside class="sidebar"><div class="brand"><div class="brand-symbol" aria-hidden="true">o</div><div><strong>공통 OJT</strong><small>교육 운영 공간</small></div></div><nav class="nav" aria-label="관리자 메뉴">${navigation}</nav><div class="sidebar-bottom"><div class="course-progress"><div class="progress-caption"><span>과정 준비</span><strong>${ready}/28 준비</strong></div><progress value="${ready}" max="28" aria-label="과정 준비 ${ready}/28"></progress></div><button type="button" class="settings-button" data-action="settings" aria-label="연결 및 설정">${svg('settings')}<span>연결 및 설정</span></button></div></aside><div class="main-wrap"><header class="topbar"><span>실제 업무에서 배우는 28개 과제</span><div class="row-actions"><a class="topbar-link" href="/authoring">과제 제작 프로그램</a>${indicator}</div></header>${main}</div></div>`;
}
function heading(title, description, action = '') { return `<div class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`; }
function jobsSection() {
  const jobs = list(state.data?.jobs).filter(j => !['completed', 'succeeded', 'cancelled'].includes(j.status)).slice(0, 5);
  if (!jobs.length) return '';
  return `<section class="section"><div class="section-heading"><h2>진행 및 확인할 작업</h2><span class="hint">화면을 닫아도 계속 처리해요</span></div>${jobs.map(j => `<div class="job-row"><div class="row-main"><strong>${escape(({ collect: '프로젝트 자료 읽기', generate: '실습 과제 만들기', dispatch: '과제 카드 보내기', handoff: '인계 검토', 'publish-assign': '자동 발행·배정' })[String(j.type).replace(/^.*\./, '')] || j.label || '백엔드 작업')}</strong>${j.error ? `<p>${escape(text(j.error))}</p>` : ''}</div><div class="row-actions">${badge(j.status)}${j.status === 'failed' ? `<button type="button" class="btn btn-secondary btn-small" data-action="retry-job" data-id="${escape(j.id)}">다시 시도</button>` : ''}</div></div>`).join('')}</section>`;
}
const activeConnections = () => list(state.data.connections).filter(c => c.status === 'active');
const sourceConnections = () => activeConnections().filter(c => c.approved?.read && c.approved?.transform &&
  c.approved?.ai && (!state.data.airPremia || state.data.airPremia.selected.includes(c.provider)));
const trainingConnections = () => activeConnections().filter(c => c.provider === 'slack' && c.approved?.read &&
  c.approved?.disclose && c.trainingResourceId && list(c.resourceIds).includes(c.trainingResourceId));
const connectionLabel = c => [c.name || providerName(c.provider), c.sourceLabel].filter(Boolean).join(' · ');
const resourceCapability = (connection, resourceId) => list(connection.capabilities?.resources).find(r => r.resourceId === resourceId) || connection.capabilities;
const folderExtensions = /\.(txt|md|csv|tsv|json|docx|xlsx)$/i;
const mib = 1024 * 1024;

function trainingLocationField(id, runtime, emptyLabel, required = false) {
  const choices = trainingConnections();
  const selected = choices.find(c => c.id === runtime?.connectionId && c.trainingResourceId === runtime?.resourceId);
  return `<div class="field"><label for="${id}">교육용 실습 공간</label><select id="${id}" name="runtimeConnectionId" ${required ? 'required' : ''}>
    <option value="">${escape(choices.length ? emptyLabel : '연결 및 설정에서 Slack 교육 공간을 먼저 추가하세요')}</option>
    ${choices.map(c => `<option value="${escape(c.id)}" ${c === selected ? 'selected' : ''}>${escape(connectionLabel(c))} (${escape(c.trainingResourceId)})${resourceCapability(c, c.trainingResourceId)?.handoff ? '' : ' · 인계 확인 필요'}</option>`).join('')}
    </select></div>`;
}
function selectedTrainingLocation(fields) {
  const connection = trainingConnections().find(c => c.id === fields.runtimeConnectionId);
  return connection && { connectionId: connection.id, resourceId: connection.trainingResourceId };
}
function workLocations(project) {
  return sourceConnections().filter(c => c.provider !== 'slack' && c.approved?.disclose).flatMap(connection =>
    list(connection.resourceIds).filter(resourceId =>
      (list(connection.capabilities?.resources).length
        ? connection.capabilities.resources.find(r => r.resourceId === resourceId)?.practiceRead
        : connection.capabilities?.practiceRead) &&
      (connection.id !== project.connectionId || resourceId !== project.resourceId)).map(resourceId => ({
      connection, resourceId, value: JSON.stringify([connection.id, resourceId]),
    })));
}
function workLocationField(project) {
  const current = list(project.runtime?.workResources)[0];
  return `<div class="field"><label for="project-work-location">별도 연습용 작업본 <span class="help">선택</span></label>
    <select id="project-work-location" name="workLocation"><option value="">과제 카드의 빈 작업본 사용</option>
      ${workLocations(project).map(({ connection, resourceId, value }) =>
        `<option value="${escape(value)}" ${current?.connectionId === connection.id && current.resourceId === resourceId ? 'selected' : ''}>${escape(connectionLabel(connection))} (${escape(resourceId)})</option>`).join('')}
    </select></div>`;
}
function connectionOptionsMarkup(choices, placeholder, selectedId = '') {
  return `<option value="">${escape(placeholder)}</option>${groupedConnections(choices).map(([name, records]) => `<optgroup label="${escape(name)}">${records.map(c =>
    `<option value="${escape(c.id)}" ${c.id === selectedId ? 'selected' : ''}>${escape(connectionLabel(c))}</option>`).join('')}</optgroup>`).join('')}`;
}
function projectLocationField(prefix, selectName, locationName, choices, required) {
  return `<div class="field"><label for="${prefix}-connection">${required ? '자료를 읽을 앱' : '추가 자료를 읽을 앱'}</label>
    <select id="${prefix}-connection" name="${selectName}" data-project-source="${prefix}" ${required ? 'required' : ''}>${connectionOptionsMarkup(choices, '앱과 승인 위치 선택', required && choices.length === 1 ? choices[0].id : '')}</select></div>
    <div class="field" id="${prefix}-location-field" hidden><label for="${prefix}-location">자료 링크 또는 위치</label>
    <input id="${prefix}-location" name="${locationName}" disabled placeholder="Slack 스레드 링크 또는 승인된 자료 위치"><small class="help"></small></div>
    <details class="details"><summary>수집 기간 선택</summary><div class="row-actions">
      <div class="field"><label>시작일 <input type="date" name="${selectName}-from"></label></div>
      <div class="field"><label>종료일 <input type="date" name="${selectName}-to"></label></div>
    </div><p class="help">한국 시간 기준이며 날짜가 확인되는 자료만 가져와요.</p></details>`;
}
function syncProjectLocation(select) {
  const field = select.form.querySelector('#' + select.dataset.projectSource + '-location-field');
  const input = field.querySelector('input');
  const source = sourceConnections().find(c => c.id === select.value);
  const show = Boolean(source && (source.provider === 'slack' || list(source.resourceIds).length !== 1));
  input.value = '';
  input.disabled = !show;
  input.required = show;
  field.hidden = !show;
  if (show) {
    field.querySelector('small').textContent = source.provider === 'slack' ? '읽을 스레드 링크를 붙여 넣으세요. 채널 전체가 필요하면 승인한 채널 ID를 입력하세요.' : '연결에서 승인한 위치나 링크를 입력하세요.';
  }
}
function approvedProjectLocation(connectionId, location) {
  const source = sourceConnections().find(c => c.id === connectionId);
  if (!source) throw new Error('자료를 읽을 앱을 선택하세요.');
  const selected = location?.trim() || (source.provider !== 'slack' && list(source.resourceIds).length === 1 ? source.resourceIds[0] : '');
  if (!selected) throw new Error('승인된 자료의 링크 또는 위치를 입력해 주세요.');
  return selected;
}
function openProjectForm(sourceType) {
  const upload = sourceType === 'files';
  const choices = sourceConnections();
  const sourcePicker = '<button type="button" class="btn btn-plain" data-action="connect-project-source">앱 연결하기</button>';
  const selectedProviders = state.data.airPremia?.selected;
  const blocked = new Set(activeConnections().filter(c => !choices.includes(c)).map(c =>
    providerName(c.provider) + ' · ' + (!c.approved?.read ? '자료 읽기 권한 필요' :
      !c.approved?.transform || !c.approved?.ai ? '교육자료 제작 사용 승인 필요' :
      selectedProviders && !selectedProviders.includes(c.provider) ? '공통교육 설정에서 앱 선택 필요' : '연결 설정 확인')));
  const help = blocked.size ? `<details class="details"><summary>선택할 수 없는 연결 보기</summary><ul class="source-list">
    ${[...blocked].map(reason => `<li>${escape(reason)}</li>`).join('')}</ul></details>` : '';
  if (!upload && !choices.length) {
    return openModal(`${modalHeader('연결된 앱에서 가져오기')}<p class="muted">교육자료 제작이 승인된 위치를 연결하세요.</p>${help}<div class="modal-actions">${sourcePicker}</div>`);
  }
  const fields = upload ? `
    <div class="field"><label for="project-files">교육자료 파일</label><input id="project-files" type="file" multiple accept=".txt,.md,.csv,.tsv,.json,.docx,.xlsx" aria-describedby="project-folder-formats project-folder-status"></div>
    <details class="details"><summary>폴더도 선택하기</summary><div class="field"><label for="project-folder">완료 프로젝트 폴더</label><input id="project-folder" type="file" webkitdirectory multiple aria-describedby="project-folder-formats project-folder-status"></div></details>
    <p id="project-folder-formats" class="help">TXT, MD, CSV, TSV, JSON, DOCX, XLSX · 최대 80개, 파일당 4MiB, 전체 8MiB</p>
    <p id="project-folder-status" class="help" role="status">파일이나 폴더를 선택하세요.</p>
    <details id="project-folder-preview" class="details" hidden><summary>전송할 파일 보기</summary><ul class="source-list folder-paths"></ul></details>
    <label class="check-line"><input type="checkbox" name="approved" required><span>선택한 파일을 교육자료 제작에 사용해도 돼요.</span></label>`
    : projectLocationField('project', 'connectionId', 'location', choices, true) + help + sourcePicker;
  const extra = choices.length ? `<details class="details"><summary>연결된 앱 자료 더 가져오기</summary><div data-extra-sources></div><button type="button" class="btn btn-secondary btn-small" data-action="add-project-source">자료 위치 추가</button></details>` : '';
  openModal(`${modalHeader(upload ? '파일 올리기' : '연결된 앱에서 가져오기')}
    <form id="${upload ? 'project-folder-form' : 'project-form'}">
      ${fields}${extra}
      <div class="field"><label for="project-title">프로젝트 이름 <span class="help">선택</span></label><input id="project-title" name="title" maxlength="160" ${upload ? 'placeholder="비워두면 파일 또는 폴더 이름 사용"' : ''}></div>
      <details class="details"><summary>제작 옵션</summary>
        <label class="check-line"><input type="checkbox" name="fromOriginal"><span>외부 AI 없이 정리된 Markdown 원본으로 초안 만들기</span></label>
        <div class="field"><label for="project-owner">자료 확인 담당 <span class="help">선택</span></label><input id="project-owner" name="owner" maxlength="120"></div>
        ${trainingLocationField('create-training-location', null, upload ? '초안 검토할 때 선택' : '자료 연결의 기본 교육 공간 사용')}
      </details>
      <div class="modal-actions"><button type="submit" class="btn btn-primary" ${upload ? 'disabled' : ''}>등록하고 자료 수집</button></div>
    </form>`);
  if (!upload) syncProjectLocation(modal.querySelector('#project-connection'));
}
function readFolderSelection(form) {
  const uploads = [...(form.querySelector('#project-files')?.files || [])];
  const folder = [...(form.querySelector('#project-folder')?.files || [])];
  const originalRoot = folder[0]?.webkitRelativePath.split('/')[0];
  const mix = uploads.length > 0 && Boolean(originalRoot);
  const files = [
    ...uploads.filter(file => folderExtensions.test(file.name)).map(file => ({ file, path: '교육자료/' + file.name })),
    ...folder.filter(file => folderExtensions.test(file.name) && file.webkitRelativePath.includes('/')).map(file => ({
      file, path: (mix ? '교육자료/' : '') + file.webkitRelativePath,
    })),
  ];
  const bytes = files.reduce((size, { file }) => size + file.size, 0);
  let error = '';
  if (!files.length) error = '읽을 수 있는 파일이나 폴더를 선택해 주세요.';
  else if (files.length > 80) error = '지원 형식의 파일을 80개 이하로 줄여 주세요.';
  else if (files.some(({ file }) => file.size > 4 * mib)) error = '파일 한 개의 크기를 4MiB 이하로 줄여 주세요.';
  else if (bytes > 8 * mib) error = '지원 형식의 파일 전체 크기를 8MiB 이하로 줄여 주세요.';
  else if (new Set(files.map(({ path }) => path.normalize('NFC'))).size !== files.length) error = '같은 이름의 파일을 한 번만 선택해 주세요.';
  return { files, bytes, excluded: uploads.length + folder.length - files.length, error, title: originalRoot || uploads[0]?.name.replace(folderExtensions, '') };
}
const relativePath = path => path.split('/').slice(1).join('/');
function fileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reader.onabort = () => reject(new Error(`${file.name} 파일을 읽지 못했어요. 파일을 다시 선택해 주세요.`));
    reader.readAsDataURL(file);
  });
}
function preparePage() {
  const projects = list(state.data.projects).filter(project => project.status !== 'revoked');
  const projectIds = new Set(projects.map(project => project.id));
  const drafts = list(state.data.tasks).filter(task => task.status === 'draft' && projectIds.has(task.projectId));
  const blocked = projects.find(project => /failed|needs_gaps|needs_evidence|held|blocked/.test(project.status));
  const inProgress = list(state.data.jobs).find(job => job.type?.startsWith('authoring.') && ['queued', 'running'].includes(job.status));
  const needsDraft = projects.find(project => ['collected', 'partial', 'partially_collected'].includes(project.status) &&
    !drafts.some(task => task.projectId === project.id));
  const next = blocked ? { title: '자료 확인이 필요해요', body: text(blocked.error || blocked.lastError) || '빠진 근거나 읽을 수 없는 자료를 확인하세요.', id: blocked.id, action: '프로젝트 확인' }
    : drafts.length ? { title: `검수할 초안 ${drafts.length}개`, body: '입사자가 볼 요청, 작업본, 보고와 인계 방법을 확인하세요.', view: 'review', action: '초안 검수' }
    : needsDraft ? { title: '등록한 자료로 교육 만들기', body: '자료를 확인한 뒤 단원이나 실습 초안을 준비하세요.', id: needsDraft.id, action: '제작 이어가기' }
    : null;
  const progress = inProgress && !next ? `<div class="notice info"><strong>자료를 처리하고 있어요</strong><p>준비가 끝나면 프로젝트 상태가 자동으로 갱신돼요.</p></div>` : '';
  shell(`${heading('교육자료 제작', '완료 프로젝트의 요청, 초안, 피드백과 최종본을 모아 실습을 만드세요.')}
    ${next ? `<section class="next-action"><div><h2>${escape(next.title)}</h2><p>${escape(next.body)}</p></div>
      <button type="button" class="btn btn-primary" ${next.id ? `data-action="project" data-id="${escape(next.id)}"` : `data-action="navigate" data-view="${next.view}"`}>${escape(next.action)}</button></section>` : ''}
    ${progress}
    <section class="section"><div class="section-heading"><h2>자료 등록</h2></div>
      <div class="row-actions project-start-actions"><button type="button" class="btn ${next ? 'btn-secondary' : 'btn-primary'}" data-action="register-files">파일 올리기</button>
        <button type="button" class="btn btn-secondary" data-action="register-connected">연결된 앱에서 가져오기</button></div>
    </section>
    <section class="section"><div class="section-heading"><h2>프로젝트<span class="count">${projects.length}</span></h2></div>
      ${projects.length ? projects.map(project => projectRow(project)).join('') : '<p class="muted">등록한 프로젝트가 없어요.</p>'}
    </section>
    ${state.data.airPremia ? '<p class="muted small">준비된 에어프레미아 교육자료 28개는 <button type="button" class="text-button" data-action="navigate" data-view="review">검수·발행</button>에서 볼 수 있어요.</p>'
      : `<details class="details"><summary>테스트 교육자료</summary><button type="button" class="btn btn-secondary btn-small" data-action="demo-course-import">공통 교육자료 불러오기</button>${demoCoursePanel()}${demoPanel()}</details>`}
    ${jobsSection()}`);
}
function projectRow(p, action = "상세 보기") {
  const documents = Number(p.collection?.read || 0);
  const hasDraft = list(state.data.tasks).some(task => task.projectId === p.id && task.status === 'draft');
  const stage = action === '검수 열기' && documents && !hasDraft && !['generating', 'collecting'].includes(p.status)
    ? `자료 ${documents}개 수집 · 초안 확인` : undefined;
  return `<div class="project-row"><div class="row-main"><h3>${escape(p.title || p.name || '완료 프로젝트')}</h3><p>${safeLink(p.location || p.url, p.sourceProvider === 'local-folder' ? '등록한 폴더 자료' : p.location || p.url || p.resourceId || '프로젝트 위치 확인')}</p>${p.error || p.lastError ? `<p class="error-text">${escape(text(p.error || p.lastError))}</p>` : ''}</div><div class="row-actions">${badge(p.status, stage)}<button class="btn btn-plain btn-small" type="button" data-action="project" data-id="${escape(p.id)}">${escape(action)}</button></div></div>`;
}
function assignmentForTask(task) {
  return list(state.data.assignments).findLast(assignment =>
    assignment.status !== 'revoked' && assignment.items?.some(item => item.taskId === task.id));
}
function reviewTaskRow(task) {
  const assignment = assignmentForTask(task);
  const item = assignment?.items.find(item => item.taskId === task.id);
  const readiness = list(state.data.readiness).find(row => row.taskId === task.id);
  const pilot = assignment?.airPremiaPilot;
  const test = task.mode === 'demo';
  const label = item?.delivery?.status === 'sent' ? '배정·발송 완료' : assignment ? '배정됨' : test ? '테스트 발행 완료' : undefined;
  const assign = task.status === 'published' && !test && readiness?.ready;
  return `<div class="task-row"><span class="task-code">${escape(task.code)}</span><div>
    <button type="button" class="task-title" data-action="task" data-id="${escape(task.id)}">${escape(task.title || task.code)}</button>
    <p>버전 ${escape(task.version || 1)}${task.status === 'published' && !test && readiness?.reason ? ` · ${escape(readiness.reason)}` : ''}</p>
    </div><div class="row-actions">${badge(task.status, label)}
      ${assignment ? `<button type="button" class="btn btn-plain btn-small" data-action="assignment-detail" data-id="${escape(assignment.id)}">배정 내역</button>` : ''}
      ${pilot && state.data.setup?.localMvp ? '<button type="button" class="btn btn-secondary btn-small" data-action="mvp-confirm">자료 다시 보내기</button>' : ''}
      ${assign ? `<button type="button" class="btn btn-secondary btn-small" data-action="assign-task" data-id="${escape(task.id)}">입사자에게 배정</button>` : ''}
      ${task.status === 'published' && test && !assignment && task.projectTestPublication && task.projectId
        ? `<button type="button" class="btn btn-plain btn-small" data-action="project" data-id="${escape(task.projectId)}">테스트 배정 열기</button>` : ''}
    </div></div>`;
}
function reviewPage() {
  const airPremia = state.data.airPremia;
  const courseId = airPremiaCourseId();
  const archivedTaskIds = new Set(airPremia
    ? list(state.data.assignments).filter(assignment => assignment.airPremiaPilot).flatMap(assignment => assignment.items?.map(item => item.taskId) || [])
    : []);
  const tasks = list(state.data.tasks).filter(task => ['draft', 'published'].includes(task.status) &&
    !archivedTaskIds.has(task.id) && (!courseId || task.demoCourseId !== courseId));

  const projects = list(state.data.projects).filter(project => project.status !== 'revoked');
  const published = tasks.filter(task => task.status === 'published');
  const catalog = list(state.data.catalog);
  const missing = airPremia ? [] : catalog.filter(entry => !tasks.some(task => task.code === entry.code));
  const projectActions = projects.filter(project => project.status !== 'published' || tasks.some(task => task.projectId === project.id && task.status === 'draft'));
  const publishedCourses = projects.filter(project => project.status === 'published' && project.reviewSources && !educationHasPractice(project));
  const draftsWithoutProject = tasks.filter(task => task.status === 'draft' && !projects.some(project => project.id === task.projectId));
  shell(`${heading('검수·발행', '초안을 확인하고 발행한 다음 입사자에게 배정하세요.')}
    ${airPremia ? airPremiaCoursePanel() : ''}
    <section class="section"><div class="section-heading"><h2>초안 검수</h2></div>
      ${projectActions.map(project => projectRow(project, '검수 열기')).join('')}
      ${draftsWithoutProject.map(reviewTaskRow).join('')}
      ${!projectActions.length && !draftsWithoutProject.length ? '<p class="muted">추가 검수할 프로젝트 초안이 없어요.</p>' : ''}
    </section>
    <section class="section"><div class="section-heading"><h2>발행본 및 배정</h2>
      ${!airPremia && readyCount() === 28 ? '<button type="button" class="btn btn-secondary" data-action="assign">28개 일괄 배정</button>' : ''}</div>
      ${publishedCourses.map(project => projectRow(project, '발행본 열기')).join('')}
      ${published.length ? `<div class="catalog">${published.map(reviewTaskRow).join('')}</div>` : publishedCourses.length ? '' : '<p class="muted">발행한 과제가 여기에 표시돼요.</p>'}
    </section>
    ${missing.length ? `<details class="details"><summary>카탈로그 · ${catalog.length}개 과제</summary>
      <p class="muted small">전체 과정 일괄 배정 준비 ${readyCount()}/${catalog.length}</p>
      <div class="catalog">${missing.map(entry => `<div class="task-row"><span class="task-code">${escape(entry.code)}</span><div>${escape(entry.title)}</div>${badge('pending', '등록된 과제 없음')}</div>`).join('')}</div>
    </details>` : ''}`);
}
function airPremiaCourseId() {
  return state.data.airPremia?.sequentialCourseId || list(state.data.demoCourses).findLast(course => course.sequential)?.id;
}
function airPremiaSequentialAssignment() {
  const courseId = airPremiaCourseId();
  return list(state.data.assignments).findLast(assignment => assignment.sequential && assignment.status !== 'revoked' &&
    assignment.demoCourseId === courseId);
}

const curriculumGroups = [
  ['요청·연락', 1, 6], ['회의·문서', 7, 11], ['표·설문·보고', 12, 16],
  ['공유·보안', 17, 19], ['사내 신청', 20, 22], ['협조·인계', 23, 28],
];
function airPremiaCoursePanel() {
  const assignment = airPremiaSequentialAssignment();
  return `<section class="section"><div class="section-heading"><h2>${AIR_PREMIA_COURSE_TITLE}</h2>
    <span class="muted small">${assignment ? (assignment.completed || 0) + '/28 완료' : '자료 28개 준비 · 미배정'}</span></div>
    ${curriculumGroups.map(([label, first, last], index) => {
      const lessons = AIR_PREMIA_LESSONS.slice(first - 1, last);
      return `<details class="details ojt-curriculum" data-course-group="${index}" ${state.courseGroups.has(index) ? 'open' : ''}>
        <summary>${label} OJT · ${lessons.length}개</summary><div class="catalog">${lessons.map(lesson => {
          const item = assignment?.items.find(entry => entry.code === lesson.code);
          const { label: status, tone } = lessonStatus(item, assignment);
          return `<div class="task-row"><span class="task-code">${lesson.code}</span>
            <button class="task-title" type="button" data-action="air-premia-lesson" data-id="${lesson.code}">${escape(lesson.title)}</button>
            ${badge(tone, status)}</div>`;
        }).join('')}</div></details>`;
    }).join('')}
    </section>`;
}
function lessonStatus(item, assignment) {
  if (!assignment) return { tone: 'pending', label: '미배정' };
  if (['accepted', 'exception_closed'].includes(item?.status)) return { tone: 'complete', label: '완료' };
  if (item?.status === 'manual_pending') return { tone: 'needs_review', label: '인계 검토 대기' };
  if (item?.status === 'needs_revision') return { tone: 'needs_review', label: '보완 요청' };
  if (item?.delivery?.status === 'uncertain') return { tone: 'needs_review', label: '발송 여부 확인' };
  if (item?.delivery?.status === 'failed' || item?.status === 'held') return { tone: 'held', label: '확인 필요' };
  if (item?.delivery?.status === 'sent') return { tone: 'active', label: '실습 중' };
  return { tone: 'pending', label: '순서 대기' };
}
function sequentialSetup() {
  const setup = state.data.airPremia?.sequenceSetup;
  if (setup) return setup;
  const channel = list(state.data.connections).find(item => item.id === state.data.setup?.slackTestConnectionId);
  return { ready: false, problems: ['순차 배정을 시작하려면 새 서버 코드로 실행해 주세요.'], channel: channel && { label: channel.name, id: channel.trainingResourceId } };
}
function openAirPremiaLesson(code) {
  const lesson = AIR_PREMIA_LESSONS.find(item => item.code === code);
  if (!lesson) return;
  const tools = [
    'Slack', 'Google Drive', 'Google Docs',
    ...(lesson.tools.sheet ? ['Google Sheets'] : []),
    ...(lesson.tools.gmail ? ['Gmail'] : []),
    ...(lesson.tools.calendar ? ['Google Calendar'] : []),
    ...(lesson.tools.notion ? ['Notion'] : []),
    ...(lesson.tools.jira ? ['Jira Service Management'] : []),
  ];
  openModal(`${modalHeader(lesson.code + ' · ' + lesson.title)}
    <section class="detail-block"><h3>선임 요청</h3><p>${escape(lesson.scenario)}</p>${safeLink(lesson.source.url, lesson.source.label)}</section>
    <section class="detail-block"><h3>사용할 업무앱</h3><p>${escape(tools.join(' · '))}</p>
      ${list(lesson.tools.simulations).map(({ id, mode, label }) => `<p><a href="/employee/practice/${escape(id)}?mode=${escape(mode)}" target="_blank" rel="noopener noreferrer">${escape(label)} 미리보기</a></p>`).join('')}
    </section>
    <section class="detail-block"><h3>실습 순서</h3><ol class="project-sequence">${lesson.steps.map(step => `<li>${escape(step.instruction)}</li>`).join('')}</ol></section>
    <section class="detail-block"><h3>빈 작업본</h3><pre>${escape(lesson.starter)}</pre></section>
    <section class="detail-block"><h3>검수 기준</h3><p>${escape(lesson.check)}</p></section>`);
}
function openSequentialAssignment() {
  const setup = sequentialSetup();
  const destination = setup.channel;
  openModal(`${modalHeader('순차 일괄 배정')}
    <form id="sequential-assignment-form" data-channel="${escape(destination?.id || '')}">
      <p><strong>첫 과제</strong> OJT-01 · 모호한 요청 접수</p>
      <p><strong>채널</strong> ${escape(destination?.label || '연결 확인 필요')}${destination?.id ? ` · ${escape(destination.id)}` : ''}</p>
      <p><strong>수신자</strong> ${escape(setup.recipient || '교육 채널의 테스트 입사자')}</p>
      <p class="muted small">시작하면 첫 카드 한 건을 보냅니다. 검토에서 완료를 누르면 다음 과제를 발행해요.</p>
      ${setup.ready && setup.requiresRecipientEmail ? '<div class="field"><label for="sequence-learner-email">Google 실습자 이메일</label><input id="sequence-learner-email" name="learnerEmail" type="email" autocomplete="off" required><p class="help">이 주소에만 작업본 편집 권한을 부여해요. 교육 운영 계정과 다른 주소를 입력하세요.</p></div>' : ''}
      ${setup.ready ? `<details class="details"><summary>시작일·마감 지정</summary>${scheduleFields()}</details>
        <label class="check-line"><input type="checkbox" name="confirmed" required>이 채널과 수신자로 시작할게요.</label>`
        : `<div class="notice"><strong>배정 전에 확인할 것</strong>${list(setup.problems).map(problem => `<p>${escape(problem)}</p>`).join('')}</div>`}
      <div class="modal-actions"><button class="btn btn-plain" type="button" data-action="close-modal">닫기</button>
        ${setup.ready ? '<button class="btn btn-primary" type="submit">첫 과제 배정 및 발송</button>' : '<button class="btn btn-primary" type="button" data-action="settings">업무앱 연결 및 설정</button>'}
      </div></form>`);
}
function statusPage() {
  shell(`<div id="execution-status"></div>${state.data.airPremia ? `<details class="details"><summary>처리 기록</summary>${jobsSection()}</details>` : jobsSection()}`);
  showExecutionStatus(scope.querySelector('#execution-status'), {
    assignments: state.data.assignments, events: state.data.events, ready: readyCount(), timestamp,
    airPremia: Boolean(state.data.airPremia), sequential: airPremiaSequentialAssignment(), sequenceSetup: sequentialSetup(),
    actions: { assign: state.data.airPremia ? openSequentialAssignment : () => assignForm(), details: assignmentDetail, manualReview: openManualReview,
      review: () => { state.view = 'review'; state.project = null; render(); scope.querySelector('#main')?.focus(); },
      retry: id => void run(null, () => retryEvent(id)), retryDelivery: retryAssignmentDelivery },
  });
}
function confirmMvpAssignment() {
  openModal(`${modalHeader('교육 자료 보내기')}
    <p>이미 배정된 OJT-16의 자료 링크를 지정된 교육용 입사자에게 Slack과 Gmail로 보냅니다. 여러 번 보내면 새 메시지가 도착해요.</p>
    <form id="mvp-confirm-form"><div class="modal-actions"><button type="button" class="btn btn-plain" data-action="close-modal">취소</button>
    <button class="btn btn-primary" type="submit">자료 발송</button></div></form>`);
}
function sendMvpAssignment(retryId) {
  void run(null, async () => {
    openModal(`${modalHeader('업무앱에 과제를 보내는 중')}<p role="status">교육 자료를 확인하고 있어요.</p>`);
    let result;
    try { result = await post('/api/local-mvp/assignment', retryId ? { retryId } : {}); }
    catch (error) {
      return openModal(`${modalHeader('발송 설정 확인')}<p role="alert">${escape(error.message)}</p>`);
    }
    const sent = result.slack === 'sent' && result.gmail === 'sent';
    const status = value => value === 'sent' ? '발송됨' : '발송 확인 필요';
    openModal(`${modalHeader(sent ? '과제를 보냈어요' : '발송 결과를 확인해 주세요')}
      <p>Slack ${status(result.slack)} · Gmail ${status(result.gmail)}</p>
      <div class="row-actions">${safeLink(result.slackUrl, 'Slack 교육 스레드')}${result.links.map(([label, url]) => safeLink(url, label)).join('')}</div>
      ${sent ? '' : `<div class="modal-actions"><button type="button" class="btn btn-primary" data-action="mvp-retry" data-id="${escape(result.id)}">실패한 발송만 다시 시도</button></div>`}`);
  });
}
async function projectPage(id) {
  const detail = await api(`/api/projects/${encodeURIComponent(id)}`);
  state.project = detail;
  state.view = 'project';
  renderProject();
}
function gapCard(g) {
  const projectId = escape(state.project.project.id);
  const gapId = escape(g.id);
  const owner = g.routing?.status === 'assigned' ? g.owner : null;
  const ownerForm = owner ? `<p class="small muted">확인 담당 · ${escape(owner)}</p>`
    : `<form class="gap-owner-form" data-project="${projectId}" data-gap="${gapId}">
      <div class="field"><label>확인 담당<input class="input" name="owner" required maxlength="120" placeholder="자료 담당자 이름 또는 ID"></label></div>
      <button class="btn btn-secondary" type="submit">담당 지정</button>
    </form>`;
  return `<div class="gap"><h3>${escape(g.question || g.title || '근거 확인')}</h3><p>${escape(g.reason || g.impact || '이 사실을 확인하면 과제 제작을 이어갈 수 있어요.')}</p>${ownerForm}
    <form class="gap-form" data-project="${projectId}" data-gap="${gapId}">
      <div class="field" style="margin:0"><label>확인한 사실<input class="input" name="text" required placeholder="필요한 사실만 짧게 입력하세요"></label></div>
      <div class="field" style="margin:0"><label>확인자<input class="input" name="confirmedBy" value="${escape(owner || '')}" required placeholder="자료를 확인한 담당자 이름 또는 ID"></label></div>
      <label class="check-line"><input type="checkbox" name="educationApproved" required><span>이 답변을 교육용 근거로 사용하도록 승인했어요.</span></label>
      <label class="check-line"><input type="checkbox" name="learnerDisclosureApproved"><span>이 답변을 승인된 단계에서 입사자에게 공개해도 돼요.</span></label>
      <button class="btn btn-secondary" type="submit">답변 저장</button>
    </form></div>`;
}
function renderProject() {
  const { project: p, tasks = [], evidence = [], gaps = [], validation = {} } = state.project;
  const id = escape(p.id);
  const folder = p.sourceProvider === 'local-folder';
  const blockers = list(validation.blockers || validation.errors);
  const openGaps = gaps.filter(g => !['answered', 'resolved', 'closed'].includes(g.status));
  const hasDraft = tasks.some(t => t.status === 'draft');
  const published = p.status === 'published' && !hasDraft;
  const collecting = p.status === 'collecting' || (p.status === 'queued' && !evidence.length);
  const generating = p.status === 'generating' || (p.status === 'queued' && evidence.length > 0);
  const canPublish = !collecting && !generating && (validation.ready === true || validation.valid === true) && !blockers.length;
  const title = p.title || p.name || '완료 프로젝트';
  const runtime = trainingConnections().find(c => c.id === p.runtime?.connectionId);
  const canTest = runtime?.id && runtime.id === state.data.setup?.slackTestConnectionId;
  const canUseOriginal = p.projectWorkflow && !published && evidence.some(e => /\.md$/i.test(e.title || ''));
  const extraSources = list(p.additionalSources || (p.additionalSource ? [p.additionalSource] : []));
  const practiceSelected = educationHasPractice(p);
  const stages = [['registration', '프로젝트 등록'], ['sources', '자료 수집'],
    ...(p.reviewSources ? [['design', '교육 설계·단원']] : []),
    ...(practiceSelected ? [['drafts', '초안 검수']] : []), ['publication', '발행·배정']];
  const next = published ? 'publication' : !evidence.length || collecting ? 'sources' : p.reviewSources &&
    (!p.design || p.design.units.some((_, index) => !educationUnitComplete(p, index)) || blockers.some(blocker => ['units', 'quiz'].includes(blocker.field))) ? 'design' :
    practiceSelected ? 'drafts' : 'publication';
  const currentStage = stages.findIndex(([anchor]) => anchor === next) + 1;
  const nextLabels = {
    sources: '수집 자료 확인', design: '수업 구성 확인', drafts: hasDraft ? '입사자용 초안 확인' : '실습 초안 만들기',
    publication: published ? '발행본과 배정 확인' : '발행 전 확인',
  };
  const draftingDisabled = !evidence.length || collecting || generating || !practiceSelected ||
    (p.reviewSources ? !p.selectedEvidenceIds?.length : extraSources.length && !p.collection?.allSourcesRead);
  const testTasks = tasks.filter(t => t.status === 'published' && t.projectTestPublication);
  const testRows = testTasks.map(task => {
    const assignment = list(state.data.assignments).find(a => a.mode === 'integration-test' && a.items?.some(i => i.taskId === task.id));
    const item = assignment?.items.find(i => i.taskId === task.id);
    const thread = item?.delivery?.status === 'sent' && /^([CG][A-Z0-9]+):(\d+)\.(\d+)$/.exec(item.resourceId);
    const card = thread && `https://app.slack.com/archives/${thread[1]}/p${thread[2]}${thread[3]}`;
    const progress = item ? `${assignment.completed || 0}/${assignment.items.length} 완료` : '';
    const review = item?.status === 'manual_pending' && item.currentEventId
      ? `<button type="button" class="btn btn-primary btn-small" data-action="demo-review" data-id="${escape(item.currentEventId)}">수동 검토</button>` : '';
    const button = card ? safeLink(card, 'Slack 카드 열기') : item ? badge(item.delivery?.status) :
      `<button type="button" class="btn btn-primary btn-small" data-action="project-test-assign" data-id="${escape(task.id)}">테스트 입사자에게 배정</button>`;
    const error = item?.delivery?.error || item?.holdReason;
    return `<div class="task-row"><span class="task-code">${escape(task.code)}</span><div>${escape(task.title)}${progress ? `<p>${escape(progress)}</p>` : ''}${error ? `<p class="error-text">${escape(error)}</p>` : ''}</div><div class="row-actions">${review}${item ? workProgressControl(assignment, item) : ''}${button}${item?.delivery?.status === 'failed' ? `<button type="button" class="btn btn-plain btn-small" data-action="retry-assignment" data-id="${escape(assignment.id)}">다시 보내기</button>` : ''}</div></div>`;
  }).join('');
  const testDrafts = tasks.filter(task => task.status === 'draft' &&
    !(validation.taskBlockers?.[task.id] ?? blockers).length);
  const testPublication = canTest && !collecting && !generating && testDrafts.length ? `<details class="details"><summary>테스트 발행</summary>
    <p class="muted">교육용 테스트 환경에서만 배정할 수 있는 버전을 저장해요.</p>
    <div class="row-actions">${testDrafts.map(task => `<button type="button" class="btn btn-secondary btn-small" data-action="publish" data-mode="test"
      data-id="${id}" data-task="${escape(task.id)}">${escape(task.code)} 테스트 발행</button>`).join('')}
      ${canPublish && testDrafts.length > 1 ? `<button type="button" class="btn btn-secondary btn-small" data-action="publish" data-mode="test"
        data-id="${id}">전체 초안 테스트 발행</button>` : ''}</div>
  </details>` : '';
  const draftRows = tasks.filter(t => t.status === 'draft').map(task => {
    const reasons = validation.taskBlockers?.[task.id] ?? blockers;
    const reason = reasons[0];
    const ready = !collecting && !generating && !reason;
    const stage = reason && (['runtime', 'handoff', 'starter'].includes(reason.field) ? '#publication' :
      reason.field === 'gap' ? '#publication-gaps' : ['units', 'quiz'].includes(reason.field) ? '#design' : '#sources');
    return `<div class="task-row"><span class="task-code">${escape(task.code)}</span>
      <div><button type="button" class="task-title" data-action="task" data-id="${escape(task.id)}">${escape(task.title)}</button>
        ${reason ? `<p>${escape(text(reason))}</p>` : ''}</div>
      <div class="row-actions">${ready
        ? `<button type="button" class="btn btn-primary btn-small" data-action="publish" data-id="${id}" data-task="${escape(task.id)}">발행하기</button>`
        : stage ? `<a class="btn btn-secondary btn-small" href="${stage}">보완하기</a>` : badge('generating')}</div></div>`;
  }).join('');
  const regularPublishedRows = tasks.filter(t => t.status === 'published' && t.mode !== 'demo').map(reviewTaskRow).join('');
  const location = folder ? '등록한 폴더 자료' : safeLink(p.location || p.url, p.location || p.url || p.resourceId || '');
  const trainForm = p.projectWorkflow && practiceSelected && !published && p.status !== 'revoked' && trainingConnections().length
    ? `<details class="details"><summary>${p.runtime ? '교육용 실습 공간 변경' : '교육용 실습 공간 선택'}</summary>
        <form id="project-training-location-form" data-project="${id}">${trainingLocationField('project-training-location', p.runtime, '승인된 교육 공간 선택', true)}
          ${workLocationField(p)}
          <button type="submit" class="btn btn-secondary btn-small" ${collecting || generating ? 'disabled' : ''}>교육 공간 저장</button>
        </form></details>`
    : '';

  shell(`<button type="button" class="back" data-action="navigate" data-view="prepare">${svg('back')}프로젝트 목록</button>
    <div class="detail-lead" id="registration">${badge(p.status)}<h1>${escape(title)}</h1><p>${location}</p>${p.owner ? `<p>자료 확인 담당 ${escape(p.owner)}</p>` : ''}</div>
    <ol class="project-stages" aria-label="프로젝트 제작 단계">${stages.map(([anchor, label], index) =>
      `<li>${index + 1 < currentStage || published ? '<span class="stage-done" aria-hidden="true">✓</span>' : ''}<a href="#${anchor}" ${!published && index + 1 === currentStage ? 'aria-current="step"' : ''}>${label}</a></li>`).join('')}</ol>
    <div class="notice info"><strong>${published ? '발행 완료' : '다음 할 일'}</strong>
      <p><a href="#${next}">${nextLabels[next]}</a></p></div>
    ${p.error || p.lastError || p.generationError ? `<div class="notice error"><strong>처리 중 확인할 내용</strong><p>${escape(text(p.error || p.lastError || p.generationError))}</p></div>` : ''}
    <section id="sources" class="section">
      <div class="section-heading"><h2>자료 수집<span class="count">${evidence.length}</span></h2>
        ${folder && !extraSources.length ? '' : `<button type="button" class="btn btn-secondary btn-small" data-action="collect" data-id="${id}" ${collecting ? 'disabled' : ''}>${evidence.length ? '자료 다시 수집' : '자료 수집'}</button>`}</div>
      ${evidence.length ? `<ul class="source-list">${evidence.map(e => {
        const path = e.metadata?.path;
        const label = path || e.title || e.resourceId || '원문';
        const remove = p.reviewSources && !published && e.kind === 'approved_copy' && e.connectionId === p.connectionId && folder
          ? `<button type="button" class="btn btn-plain btn-small" data-action="remove-upload" data-id="${escape(e.id)}">삭제</button>` : '';
        return `<li>${safeLink(e.url, label)}<small>버전 ${escape(e.version || '확인 필요')}</small><div class="row-actions"><button type="button" class="btn btn-plain btn-small" data-action="preview-source" data-id="${escape(e.id)}">내용 보기</button>${remove}</div></li>`;
      }).join('')}</ul>` : `<p class="muted small">${collecting ? '승인된 자료를 읽고 있어요.' : '수집을 완료한 자료가 여기에 표시돼요.'}</p>`}
      ${list(p.collection?.errors).length ? `<details class="details"><summary>수집하지 못한 자료 ${p.collection.errors.length}개</summary>
        <ul class="source-list">${p.collection.errors.map(error => `<li>${escape(error.path || error.resourceId || '')}<small>${escape(text(error))}</small></li>`).join('')}</ul></details>` : ''}
    </section>
    ${p.reviewSources ? educationDesignPanel(p, evidence, published, collecting || generating) : ''}
    ${practiceSelected ? `<section id="drafts" class="section">
      <div class="section-heading"><h2>초안 검수<span class="count">${tasks.filter(task => task.status === 'draft').length}</span></h2>
        <div class="row-actions">${canUseOriginal ? `<button type="button" class="btn btn-secondary btn-small" data-action="generate" data-mode="original" data-id="${id}" ${draftingDisabled ? 'disabled' : ''}>원본으로 초안 만들기</button>` : ''}${!published && p.draftMethod !== 'original' ? `<button type="button" class="btn btn-secondary btn-small" data-action="generate" data-id="${id}" ${draftingDisabled ? 'disabled' : ''}>${tasks.length ? '초안 다시 만들기' : '초안 만들기'}</button>` : ''}</div></div>
      ${draftRows || (published ? '' : `<p class="muted small">${generating ? '자료를 바탕으로 실습 초안을 만드는 중이에요.' : evidence.length ? '자료가 있어요. 초안을 만들면 입사자 실습과 인계 내용을 확인할 수 있어요.' : '수집한 자료를 바탕으로 초안을 만들 수 있어요.'}</p>`)}
    </section>` : ''}
    <section id="publication" class="section">
      <div class="section-heading"><h2>발행·배정</h2>
        ${published ? badge('published', testTasks.length && !regularPublishedRows ? '테스트 발행 완료' : undefined)
          : canPublish && (!practiceSelected || tasks.filter(t => t.status === 'draft').length > 1)
            ? `<button type="button" class="btn btn-secondary" data-action="publish" data-id="${id}">${practiceSelected ? '전체 초안 발행' : '발행하기'}</button>` : ''}
      </div>
      ${regularPublishedRows}${testRows}
      ${published && p.reviewSources && !practiceSelected ? '<button type="button" class="btn btn-primary" data-action="education-enrollments" data-id="' + id + '">입사자에게 교육 배정</button>' : ''}
      ${!regularPublishedRows && !testRows && !published && practiceSelected ? '<p class="muted small">검수한 초안을 발행하면 여기에서 입사자에게 배정할 수 있어요.</p>' : ''}
      ${trainForm}
      ${testPublication}
      ${blockers.length && !published ? `<details class="details"><summary>발행 전 확인 항목 ${blockers.length}개</summary>${blockers.map(b => `<p>${b.code ? escape(b.code) + ' · ' : ''}${escape(text(b))}</p>`).join('')}</details>` : ''}
      ${openGaps.length ? `<div id="publication-gaps"><h3>근거·승인 확인 ${openGaps.length}개</h3>${openGaps.map(gapCard).join('')}</div>` : ''}
    </section>${jobsSection()}`);
}
const educationComponents = { concepts: '개념 및 핵심 지식', procedure: '실제 업무 절차', example: '실무 사례',
  quiz: '이해도 평가', practice: '실습 과제', simulation: 'AI 실무 시뮬레이션' };
const educationHasPractice = project => !project.reviewSources || project.design?.components.some(component => ['practice', 'simulation'].includes(component));
function educationReviewModes() {
  const features = state.data.educationFeatures || {};
  return [
    ...(features.review !== false && state.data.setup?.aiConfigured ? [['ai', 'AI 결과물 평가']] : []),
    ...(features.manualReview !== false ? [['manual', '담당자 직접 평가']] : []),
  ];
}
const educationSources = evidence => evidence.filter(source => !source.gapId && source.approved?.read !== false &&
  source.approved?.transform !== false && source.approved?.ai !== false);
const educationUnitRevision = unit => unit?.revision || unit?.updatedAt || null;
function educationUnitComplete(project, index) {
  const unit = project.unitsContent?.[index];
  return unit?.title === project.design.units[index] && !unit.needsDesignReview && project.design.components.every(component =>
    unit.sections.some(section => section.component === component && !section.needsSourceReview && section.text && section.sourceRefs?.length));
}
function educationDesignPanel(project, evidence, published, busy) {
  const { design } = project;
  const action = published ? '' : `<button type="button" class="btn btn-secondary btn-small" data-action="open-education-design" ${!educationSources(evidence).length || busy ? 'disabled' : ''}>${design ? '자료·목차 수정' : '자료 선택하고 목차 만들기'}</button>`;
  return `<section id="design" class="section"><div class="section-heading"><h2>교육 설계·단원</h2>${action}</div>
    ${design ? `<h3>${escape(design.topic)}</h3><p class="muted small">${escape(design.goal)} · ${escape(design.assessment)}</p>` : '<p class="muted small">교육에 쓸 자료와 구성 항목을 고른 뒤 목차를 확정하세요.</p>'}
    ${list(design?.units).map((title, index) => {
      const unit = project.unitsContent?.[index];
      const complete = educationUnitComplete(project, index);
      const quiz = !unit?.needsDesignReview && unit?.sections.some(section => section.component === 'quiz' && !section.needsSourceReview) && design.components.includes('quiz')
        ? `<button type="button" class="btn btn-plain btn-small" data-action="open-education-quiz" data-id="${index}">평가 문항</button>` : '';
      const status = complete ? '내용 작성 완료' : unit?.needsDesignReview ? '바뀐 교육 목표 확인 필요' : unit ? '내용 보완 필요' : '작성 전';
      return `<div class="project-row"><div><strong>${escape(title)}</strong><p class="muted small">${status}</p></div><div class="row-actions"><button type="button" class="btn btn-plain btn-small" data-action="open-education-unit" data-id="${index}">${published ? '내용 보기' : unit ? '내용 수정' : '직접 작성'}</button>${quiz}${!published ? `<button type="button" class="btn btn-secondary btn-small" data-action="generate-education-unit" data-id="${index}" ${busy ? 'disabled' : ''}>${unit ? 'AI로 다시 만들기' : 'AI로 만들기'}</button>` : ''}</div></div>`;
    }).join('')}</section>`;
}
function openEducationDesign() {
  const { project, evidence } = state.project;
  const draft = project.design || {};
  return openModal(`${modalHeader('교육 자료와 목차')}<form id="education-design-form" data-revision="${escape(project.designRevision || '')}">
    <fieldset class="details"><legend>사용할 자료</legend>${educationSources(evidence).map(source => `<label class="check-line"><input type="checkbox" name="evidence" value="${escape(source.id)}" ${(!project.selectedEvidenceIds || project.selectedEvidenceIds.includes(source.id)) ? 'checked' : ''}><span>${escape(source.metadata?.path || source.title)} <small class="muted">버전 ${escape(source.version)}</small></span></label>`).join('')}</fieldset>
    <div class="field"><label for="education-topic">교육 주제</label><input id="education-topic" name="topic" maxlength="160" value="${escape(draft.topic || project.title)}" required></div>
    <div class="field"><label for="education-goal">교육 목표</label><textarea id="education-goal" name="goal" required maxlength="1000">${escape(draft.goal || '')}</textarea></div>
    <div class="field"><label for="education-duration">예상 시간</label><input id="education-duration" name="duration" maxlength="80" value="${escape(draft.duration || '')}"></div>
    <div class="field"><label for="education-assessment">교육 유형 및 평가 방식</label><input id="education-assessment" name="assessment" required maxlength="160" value="${escape(draft.assessment || '')}"></div>
    <fieldset class="details"><legend>교육에 넣을 항목</legend>${Object.entries(educationComponents).map(([value, label]) => `<label class="check-line"><input type="checkbox" name="component" value="${value}" ${list(draft.components || ['practice']).includes(value) ? 'checked' : ''}><span>${label}</span></label>`).join('')}</fieldset>
    <div class="field"><label for="education-units">목차 (한 줄에 한 단원)</label><textarea id="education-units" name="units" required>${escape(list(draft.units).join('\n'))}</textarea><p class="help">줄을 추가·삭제하거나 순서를 변경할 수 있어요.</p></div>
    <p id="education-suggestions" class="help" role="status"></p><div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="recommend-education-design">AI로 목차 추천</button><button type="submit" class="btn btn-primary">자료와 목차 확정</button></div></form>`);
}
function openEducationUnit(index) {
  const { project, evidence } = state.project;
  const title = project.design?.units[index];
  if (!title) return;
  const published = project.status === 'published';
  const unit = project.unitsContent?.[index];
  const sources = educationSources(evidence).filter(source => project.selectedEvidenceIds?.includes(source.id));
  return openModal(`${modalHeader(title)}<form id="education-unit-form" data-index="${escape(index)}" data-title="${escape(title)}" data-revision="${escape(educationUnitRevision(unit) || '')}" data-design-revision="${escape(project.designRevision || '')}">
    ${unit?.needsDesignReview ? '<p class="notice">교육 주제나 목표가 바뀌었어요. 이 단원의 내용이 맞는지 확인하고 다시 저장해 주세요.</p>' : ''}
    ${project.design.components.map(component => {
    const section = unit?.sections.find(entry => entry.component === component);
    const cited = new Set(list(section?.sourceRefs).map(ref => ref.evidenceId));
    const sourceLabel = source => `${escape(source.metadata?.path || source.title || source.resourceId)} <small class="muted">버전 ${escape(source.version)}</small>`;
    const sourceControls = published ? `<ul class="source-list">${sources.filter(source => cited.has(source.id)).map(source => `<li>${sourceLabel(source)}</li>`).join('')}</ul>`
      : `<details class="details" ${section?.needsSourceReview || (!cited.size && sources.length !== 1) ? 'open' : ''}><summary>${section?.needsSourceReview ? '이 항목의 원문 다시 확인' : '이 항목의 원문 선택'}</summary>
        <fieldset><legend>실제로 참고한 자료</legend>${sources.map(source => `<label class="check-line"><input type="checkbox"
          name="source-${component}" value="${escape(source.id)}" ${cited.has(source.id) || (!section && sources.length === 1) ? 'checked' : ''}><span>${sourceLabel(source)}</span></label>`).join('')}</fieldset></details>`;
    return `<div class="field"><label for="unit-${component}">${educationComponents[component]}</label><textarea id="unit-${component}" name="${component}" ${published ? 'readonly' : 'required'} maxlength="8000">${escape(section?.text || '')}</textarea>${sourceControls}</div>`;
  }).join('')}${published ? '' : '<div class="modal-actions"><button type="submit" class="btn btn-primary">단원 저장</button></div>'}</form>`);
}
const educationQuizPath = (projectId, index) => `/api/projects/${encodeURIComponent(projectId)}/units/${encodeURIComponent(index)}/quiz`;
function educationQuestionFields(question = {}) {
  return `<fieldset class="details" data-education-question ${question.sourceRefs ? `data-refs="${escape(JSON.stringify(question.sourceRefs))}"` : ''}>
    <legend>평가 문항</legend>
    <label class="field">질문<textarea name="prompt" required maxlength="800">${escape(question.prompt || '')}</textarea></label>
    <label class="field">보기 (2~5개, 한 줄에 하나)<textarea name="options" rows="3" required>${escape(list(question.options).join('\n'))}</textarea></label>
    <div class="row-actions"><label>정답 번호 <select name="correctIndex" aria-label="정답 번호">${Array.from({ length: 5 }, (_, index) =>
      `<option value="${index}" ${index === (question.correctIndex ?? 0) ? 'selected' : ''}>${index + 1}번</option>`).join('')}</select></label>
      <button type="button" class="btn btn-plain btn-small" data-action="remove-education-question">이 문항 삭제</button></div></fieldset>`;
}
async function openEducationQuiz(index, savedBank) {
  const { project } = state.project;
  const title = project.design?.units[index];
  if (!title) return;
  const quiz = savedBank || await api(educationQuizPath(project.id, index));
  if (state.view !== 'project' || state.project?.project.id !== project.id) return;
  const questions = list(quiz.questions);
  const header = modalHeader(`${title} · 이해도 평가`);
  if (project.status === 'published') return openModal(`${header}${questions.length ? `<ol>${questions.map(question =>
    `<li><strong>${escape(question.prompt)}</strong><ol>${question.options.map((option, index) =>
      `<li>${escape(option)}${index === question.correctIndex ? ' (정답)' : ''}</li>`).join('')}</ol></li>`).join('')}</ol>` :
    '<p class="muted small">표시할 평가 문항이 없어요.</p>'}`);
  return openModal(`${header}<form id="education-quiz-form" data-index="${escape(index)}" data-version="${escape(quiz.version || '')}">
    <p class="muted small">단원의 이해도 평가에 선택한 원문으로 질문과 보기를 작성하세요.</p>
    <div data-education-questions>${(questions.length ? questions : [{}]).map(educationQuestionFields).join('')}</div>
    <button type="button" class="btn btn-plain btn-small" data-action="add-education-question">문항 추가</button>
    <div class="modal-actions"><button type="button" class="btn btn-secondary" data-action="generate-education-quiz" data-id="${escape(index)}">${questions.length ? 'AI로 문항 다시 만들기' : 'AI로 문항 만들기'}</button>
      <button type="submit" class="btn btn-primary">문항 저장</button></div></form>`);
}
function render() {
  if (!state.authenticated) return login();
  if (!state.data) return;
  if (state.view === 'initial') state.view = state.data.airPremia ? 'status' : 'prepare';
  if (state.view === 'air-premia' && state.data.airPremia) {
    shell(trainingAdminMarkup(state.data.airPremia, state.data.setup, state.data.authorizedApps, state.data.connections, list(state.data.companyApps), escape, safeLink, providerName));
  } else if (state.view === 'review') reviewPage();
  else if (state.view === 'status') statusPage();
  else if (state.view === 'project' && state.project) renderProject();
  else preparePage();
}
async function refreshEducationProject(projectId) {
  if (state.view !== 'project' || state.project?.project.id !== projectId) return false;
  const detail = await api(`/api/projects/${encodeURIComponent(projectId)}`);
  if (state.view !== 'project' || state.project?.project.id !== projectId) return false;
  state.project = detail;
  renderProject();
  return true;
}
async function refresh(renderAfter = true) {
  const data = await api('/api/overview');
  state.data = data;
  if (state.view === 'project' && state.project) state.project = await api(`/api/projects/${encodeURIComponent(state.project.project.id)}`);
  if (renderAfter) render();
  return data;
}
function openModal(content, size) { unmountConnectionModal(); modal.innerHTML = `<div class="modal-body">${content}</div>`; modal.style.maxWidth = size || '620px'; if (!modal.open) modal.showModal(); }
function showConnectionsModal(route, intent) {
  openConnectionModal(modal, route, {
    embedded,
    category: state.connectionCategory,
    data: state.data,
    api,
    post,
    refresh,
    showToast,
    onCategoryChange: (category) => { state.connectionCategory = category; },
    onLocationRegistered: intent && (() => {
      try { sessionStorage.removeItem('ojt-connection-intent'); } catch { /* Continue without browser storage. */ }
      if (intent.progressAssignment && intent.progressCode) openWorkProgress(intent.progressAssignment, intent.progressCode);
      else if (intent.fromProject) openProjectForm('connected');
    }),
    onLogout: simulatedOAuth ? null : () => { state.authenticated = false; login(); },
  });
}
const modalHeader = (title) => `<header><h2 id="modal-title">${escape(title)}</h2><button type="button" class="close-button" data-action="close-modal" aria-label="창 닫기">×</button></header>`;
function settings() { showConnectionsModal({ view: 'settings' }); }
function showAuthorizedApp(provider, installId) {
  if (state.data?.authorizedApps?.[provider]?.installId !== installId) return;
  let intent;
  try { intent = JSON.parse(sessionStorage.getItem('ojt-connection-intent') || 'null'); } catch { /* An expired navigation may have no intent. */ }
  const view = intent ? (provider === 'slack' ? 'slack-channels' : 'document-resource') : 'account-connected';
  showConnectionsModal({ view, provider, installId }, intent);
}
function connectionPicker(intent) {
  try {
    if (intent) sessionStorage.setItem('ojt-connection-intent', JSON.stringify(intent));
    else sessionStorage.removeItem('ojt-connection-intent');
  } catch { /* A direct visit can still use the app picker. */ }
  showConnectionsModal({ view: 'picker', providers: intent?.providers }, intent);
}
const projectStages = {
  inspect: '요청과 작업본 확인', edit: '작업본 작성', report: '중간 보고', revise: '피드백 반영', handoff: '최종 인계',
  request: '요청', draft: '초안', feedback: '피드백', revision: '수정',
};
function stepSources(refs, evidence) {
  const labels = list(refs).map(ref => {
    const source = evidence.find(e => e.id === ref.evidenceId);
    return [source?.metadata?.path || source?.title || ref.resourceId || ref.evidenceId, ref.version && `버전 ${ref.version}`].filter(Boolean).join(' · ');
  }).filter(Boolean);
  return labels.length ? `<p class="small muted">근거 ${escape([...new Set(labels)].join(' / '))}</p>` : '';
}
function taskProjectSections(task) {
  const steps = list(task.practiceSteps);
  const history = list(task.projectHistory);
  const evidence = list(state.project?.evidence);
  return {
    practice: steps.length ? `<section class="detail-block"><h3>입사자 실습 단계</h3><ol class="project-sequence">${steps.map(step =>
      `<li><strong>${escape(projectStages[step.stage] || step.stage)}</strong><p>${escape(step.instruction)}</p>
        ${step.destination ? `<p class="small muted">작업 위치 ${escape(text(step.destination))}</p>` : ''}
        ${stepSources(step.sourceRefs, evidence)}</li>`).join('')}</ol></section>` : '',
    history: history.length ? `<section class="detail-block"><details class="details project-history"><summary>관리자용 실제 프로젝트 기록</summary>
      <ol class="project-sequence">${history.map(item =>
        `<li><strong>${escape(projectStages[item.stage] || item.stage)}</strong><p>${escape(item.summary)}</p>
          ${stepSources(item.sourceRefs, evidence)}</li>`).join('')}</ol></details></section>` : '',
  };
}
function taskDetail(id) {
  const t = list(state.data.tasks).find(t => t.id === id) || list(state.project?.tasks).find(t => t.id === id);
  if (!t) return showToast('과제 정보를 새로 불러온 뒤 다시 열어주세요.');
  const { practice, history } = taskProjectSections(t);
  openModal(`${modalHeader(t.title || t.code)}<div class="badge-row"><span class="badge">${escape(t.code)}</span>${badge(t.status)}<span class="badge">버전 ${escape(t.version || 1)}</span></div><section class="detail-block" style="border:0;margin-top:15px"><h3>받을 업무 요청</h3><p>${escape(text(t.learnerBrief || t.brief || '요청 내용 확인 필요'))}</p></section><section class="detail-block"><h3>작업할 파일과 작성 내용</h3><p>${escape(text(t.starter || '빈 작업본 확인 필요'))}</p></section>${practice}<details class="details"><summary>교육용 AI 역할</summary>${list(t.roles).length ? list(t.roles).map(r => `<p><strong>${escape(r.role || r.name || '역할')}</strong> · ${escape(r.trigger || '시작 시')}</p><p style="margin:5px 0 16px">${escape(r.text || r.message || '')}</p>`).join('') : '<p>역할 대화 확인 필요</p>'}</details><section class="detail-block"><h3>최종 인계</h3><p>${escape(t.handoff?.action || '인계 행동 확인 필요')}${t.handoff?.pattern ? ` · ${escape(t.handoff.pattern)}` : ''}</p><p class="muted small">${escape(t.handoff?.resourceId || '')}</p></section>${t.exceptionRule?.text ? `<section class="detail-block"><h3>회사 예외 종료 기준</h3><p>${escape(t.exceptionRule.text)}</p><p class="small muted">보류 사유·다음 담당·재확인 시점이 실제 인계에 필요해요.</p></section>` : ''}<section class="detail-block"><h3>검토 기준</h3><ul>${list(t.rubric).map(r => `<li>${escape(r.label || r.criterion || text(r))}</li>`).join('') || '<li>근거와 연결된 검토 기준 확인 필요</li>'}</ul></section><section class="detail-block"><h3>실제 결과와 후속 공개</h3><p class="small muted">${(t.disclosure?.comparison === 'admin_only' || list(state.data.projects).some(project => project.id === t.projectId && project.reviewSources)) ? '모범 결과물은 관리자만 확인해요. 입사자는 평가 피드백과 승인된 후속 업무를 받아요.' : '실제 결과는 첫 유효 판정 뒤, 후속 업무는 인수 가능 판정 뒤에 공개해요.'}</p><details class="details"><summary>관리자용 실제 결과 확인</summary><pre>${escape(text(t.comparison || '실제 결과 근거 확인 필요'))}</pre></details><details class="details"><summary>관리자용 후속 업무 확인</summary><pre>${escape(text(t.successor || '후속 업무 근거 확인 필요'))}</pre></details></section>${history}<details class="details"><summary>근거와 실제 앱 연결 정보</summary><pre>${escape(JSON.stringify({ sourceRefs: t.sourceRefs, runtime: t.runtime, handoff: t.handoff, disclosure: t.disclosure }, null, 2))}</pre></details>${t.status === 'published' && !t.demoCourseId ? `<div class="modal-actions"><button type="button" class="btn btn-danger" data-action="revoke" data-id="${escape(t.id)}">발행 중지</button></div>` : ''}`);
}
function assignForm(taskId) {
  const task = taskId && list(state.data.tasks).find(row => row.id === taskId && row.status === 'published' && row.mode !== 'demo');
  if (taskId && !task) return showToast('배정할 발행 과제를 다시 선택해 주세요.');
  if (!task && readyCount() < 28) return showToast('28개 과제를 모두 발행한 뒤 배정할 수 있어요.');
  openModal(`${modalHeader(task ? '입사자에게 과제 배정' : '입사자에게 28개 과제 배정')}<p class="muted small" style="margin-bottom:24px">발행된 버전으로 카드를 보내고, 실제 업무앱에서 진행을 확인해요. 입사자별 비공개 교육 채널 또는 DM을 사용하세요. 여러 입사자가 함께 보는 채널은 사용할 수 없어요.</p>${task ? `<p><strong>${escape(task.code)} · ${escape(task.title)}</strong> · 버전 ${escape(task.version || 1)}</p>` : ''}<form id="assign-form" data-task="${escape(task?.id || '')}"><div class="field"><label for="learner-id">입사자 식별자</label><input id="learner-id" name="learnerId" required placeholder="예: 회사 사번 또는 이메일"></div><div class="field"><label for="slack-user">업무앱 사용자 ID</label><input id="slack-user" name="slackUserId" required placeholder="예: Slack U0123456789"><span class="help">실제 작성자와 인계자를 확인하는 데 사용해요.</span></div><details class="details"><summary>교육용 발송 위치 지정</summary><div class="field"><label for="assign-channel">채널 ID</label><input id="assign-channel" name="channelId" placeholder="승인된 교육 채널 ID"><span class="help">입사자별 비공개 교육 채널 또는 DM을 사용하세요. 여러 입사자가 함께 보는 채널은 사용할 수 없어요. 비워두면 과제의 교육 위치를 사용해요.</span></div></details><details class="details"><summary>시작일·중간 보고·마감 설정</summary>${scheduleFields()}</details><div class="modal-actions"><button type="button" class="btn btn-plain" data-action="close-modal">취소</button><button type="submit" class="btn btn-primary">${task ? "배정 및 발송" : "28개 배정 및 발송"}</button></div></form>`);
}
function scheduleFields(schedule = {}) {
  return [
    ['startsAt', '시작일'], ['reportAt', '중간 보고 시점'], ['dueAt', '마감일'],
  ].map(([field, label]) => {
    const time = schedule?.[field] ? new Date(Date.parse(schedule[field]) + 9 * 3600000).toISOString().slice(0, 16) : '';
    return `<div class="field"><label for="schedule-${field}">${label}</label><input type="datetime-local" id="schedule-${field}" name="${field}" value="${escape(time)}"></div>`;
  }).join('') + `<div class="field"><label for="schedule-conditions">실습 조건</label><textarea id="schedule-conditions" name="conditions" maxlength="1000">${escape(schedule?.conditions || '')}</textarea></div><p class="help">시간은 한국 시간 기준이에요.</p>`;
}
function scheduleValues(fields) {
  const date = name => fields[name] ? fields[name] + ':00+09:00' : undefined;
  return { startsAt: date('startsAt'), reportAt: date('reportAt'), dueAt: date('dueAt'), conditions: fields.conditions };
}
function agentFeedbackStatus(item) {
  const report = item.reportFeedback;
  const advisor = item.advisorFeedback;
  const status = [
    report?.status === 'held' || report?.outcome === 'held' ? '중간 보고 검토 · 근거 확인 필요'
      : report?.outcome === 'grounded' ? '중간 보고 검토 · 원문 확인'
        : report?.outcome === 'fallback' ? '중간 보고 검토 · 준비된 회신' : '',
    advisor?.status === 'held' ? '사수 질문 · 근거 확인 필요' : '',
  ].filter(Boolean);
  return status.length ? `<p class="small muted">${status.join(' / ')}</p>` : '';
}
const workProgressStatus = { awaiting: '업무 완료 대기', received: '완료 기록 확인됨', held: '기록 확인 필요', stale: '이전 기록', pending: '확인 중' };
const workProgressReason = {
  WORK_STATUS_PENDING: '완료 조건을 충족하면 다시 확인해요.', WORK_ACTOR_UNVERIFIED: '입사자가 처리한 기록을 확인할 수 없어요.',
  WORK_DATE_UNVERIFIED: '배정 이후의 처리 시각을 확인할 수 없어요.', WORK_RESUBMISSION_UNVERIFIED: '반려 후 다시 올린 이력을 확인할 수 없어요.',
  WORK_EVIDENCE_UNVERIFIED: '자동 확인에 필요한 인계 근거가 부족해요.',
  WORK_MANAGEMENT_ACCESS_REVOKED: '업무앱에서 이 위치의 읽기 승인이 해제됐어요. 다시 연결하거나 교육 스레드로 인계받으세요.',
  WORK_APPLICATION_REQUIRED: '출퇴근 기록을 읽었어요. 휴가·외근·출장 과제는 해당 신청서를 연결해 주세요.',
};
function workProgressProviders(item) {
  const task = list(state.data.tasks).find(t => t.id === item.taskId);
  return list(task?.progressProviders || state.data.progressProviders?.[item.code]);
}
function workProgressOptions(item) {
  const providers = workProgressProviders(item);
  const task = list(state.data.tasks).find(t => t.id === item.taskId);
  return list(state.data.connections).filter(c => providers.includes(c.provider) && c.status === 'active' &&
    c.approved?.read && c.approved?.disclose && (c.approved?.ai || task?.reviewMode === 'manual') && list(c.resourceIds).length > 0);
}
function workProgressControl(assignment, item) {
  if (assignment.status === 'revoked' || item.delivery?.status !== 'sent') return '';
  const binding = item.workProgress || item.microsoftHandoff;
  const status = binding ? `<p class="small muted">${escape(providerName(binding.provider))} · ${escape(workProgressStatus[binding.status] || '연결됨')}${binding.observedStatus ? ' · ' + escape(binding.observedStatus) : ''}</p>${binding.reason ? `<p class="small muted">${escape(workProgressReason[binding.reason] || '연결 권한과 선택한 기록을 확인해 주세요.')}</p>` : ''}` : '';
  if (['accepted', 'exception_closed'].includes(item.status)) return status;
  const actions = `data-id="${escape(assignment.id)}" data-code="${escape(item.code)}"`;
  const connect = workProgressProviders(item).length ? `<button type="button" class="btn btn-secondary btn-small" data-action="work-progress" ${actions}>${binding ? '연결 변경' : '업무 연결'}</button>` : '';
  const disconnect = binding ? `<button type="button" class="btn btn-plain btn-small" data-action="disconnect-work-progress" ${actions} data-binding="${escape(binding.id)}">교육 스레드로 인계 받기</button>` : '';
  return status + connect + disconnect;
}
function workProgressOptionsAttrs(options, current) {
  return options.map(connection => {
    const resources = list(connection.resourceIds);
    return resources.map(resourceId => {
      const value = JSON.stringify([connection.id, resourceId]);
      const label = [providerName(connection.provider), connection.sourceLabel || resources.length > 1 && resourceId || connection.name || resourceId].filter(Boolean).join(' · ');
      const selected = current?.connectionId === connection.id && current.resourceId === resourceId;
      return `<option value="${escape(value)}" data-provider="${escape(connection.provider)}" ${selected ? 'selected' : ''}>${escape(label)}</option>`;
    }).join('');
  }).join('');
}
function syncProgressIdentity(select) {
  const provider = select.selectedOptions[0]?.dataset.provider;
  const emailRecipient = provider === 'outlook-mail';
  const actor = select.form.elements.actorId;
  const recipient = select.form.elements.recipient;
  const hint = provider?.startsWith('outlook-') ? '입사자 Outlook 이메일'
    : provider === 'planner' ? '입사자 Microsoft 사용자 ID'
    : ['jira', 'jira-service-management'].includes(provider) ? '입사자 Atlassian 계정 ID'
    : provider === 'asana' ? '입사자 Asana 사용자 ID' : '입사자의 업무앱 계정 ID';
  actor.placeholder = hint;
  recipient.closest('.field').hidden = !emailRecipient;
  recipient.required = emailRecipient;
  recipient.disabled = !emailRecipient;
}
function openWorkProgress(id, code) {
  const item = list(state.data.assignments).find(a => a.id === id)?.items.find(value => value.code === code);
  if (!item || !workProgressProviders(item).length) return;
  const current = item.workProgress || item.microsoftHandoff;
  const options = workProgressOptions(item);
  if (!options.length) {
    const names = workProgressProviders(item).map(providerName).join(', ');
    return openModal(`${modalHeader(code + ' 업무 연결')}<p class="muted">지원 앱에서 교육용 기록을 먼저 승인하세요.</p>
      <p>${escape(names)}</p><div class="modal-actions"><button type="button" class="btn btn-primary" data-action="connect-progress-app" data-providers="${escape(workProgressProviders(item).join(','))}" data-id="${escape(id)}" data-code="${escape(code)}">업무앱 연결하기</button></div>`);
  }
  openModal(`${modalHeader(code + ' 업무 연결')}
    <p class="small muted">이 입사자가 실습하는 기록을 연결하면, 확인된 결과를 검토로 넘겨 교육 진도에 반영해요.</p>
    <form id="work-progress-form" data-id="${escape(id)}" data-code="${escape(code)}">
      <div class="field"><label for="progress-resource">교육용 업무 기록</label><select id="progress-resource" name="target" required><option value="">기록 선택</option>${workProgressOptionsAttrs(options, current)}</select></div>
      <div class="field"><label for="progress-actor">입사자 업무앱 계정</label><input id="progress-actor" name="actorId" value="${escape(current?.actorId || '')}" required maxlength="254"></div>
      <div class="field"><label for="progress-recipient">교육용 받는 사람 이메일</label><input id="progress-recipient" name="recipient" type="email" value="${escape(current?.recipient || '')}" maxlength="254"></div>
      <label class="check-line"><input type="checkbox" name="approved" required><span>선택한 입사자의 교육 기록을 진도 확인에 사용해도 돼요.</span></label>
      <div class="modal-actions"><button type="button" class="btn btn-plain" data-action="assignment-detail" data-id="${escape(id)}">돌아가기</button><button type="submit" class="btn btn-primary">업무 연결</button></div>
    </form>`);
  syncProgressIdentity(modal.querySelector('#progress-resource'));
}
function slackThreadLink(item) {
  const thread = item?.delivery?.status === 'sent' && /^([CGD][A-Z0-9]+):(\d+)\.(\d{6})$/.exec(item.resourceId || '');
  return thread ? 'https://app.slack.com/archives/' + thread[1] + '/p' + thread[2] + thread[3] : null;
}
function retryAssignmentDelivery(id) {
  return run(null, async () => {
    await post(`/api/assignments/${encodeURIComponent(id)}/retry`);
    modal.close();
    await refresh();
    showToast('실패한 카드 발송을 다시 시도해요.');
  });
}
function assignmentDetail(id) {
  const assignment = list(state.data.assignments).find(row => row.id === id);
  if (!assignment) return;
  const items = list(assignment.items || assignment.deliveries || assignment.tasks);
  const current = assignment.sequential && items.find(item => !['accepted', 'exception_closed'].includes(item.status));
  const visible = current ? [current] : assignment.sequential ? [] : items;
  const rest = current ? items.filter(item => item !== current) : items;
  const row = item => {
    const status = assignment.sequential ? lessonStatus(item, assignment) : { tone: item.status };
    const thread = slackThreadLink(item);
    const files = list(item.lessonWorkspace?.links).filter(link => typeof link.url === 'string' && link.url.startsWith('https://docs.google.com/'));
    return `<div class="task-row"><span class="task-code">${escape(item.code || item.taskCode || '')}</span>
      <div><strong>${escape(item.title || '과제')}</strong>${agentFeedbackStatus(item)}${workProgressControl(assignment, item)}
      ${item.delivery?.error ? `<p class="error-text">${escape(item.delivery.error)}</p>` : ''}
      ${thread || files.length ? `<p>${thread ? safeLink(thread, 'Slack 스레드') : ''}${files.map(link => ' · ' + safeLink(link.url, link.label)).join('')}</p>` : ''}</div>
      ${badge(status.tone, status.label)}</div>`;
  };
  const verify = assignment.airPremiaPilot ? `<button type="button" class="btn btn-secondary" data-action="air-premia-check" data-id="${escape(id)}">Google 작업본 확인</button>
    ${state.data.authorizedApps?.['google-training-comms'] ? `<button type="button" class="btn btn-secondary" data-action="air-premia-comms" data-id="${escape(id)}">교육 메일·일정 준비</button>` : ''}` : '';
  openModal(`${modalHeader((assignment.learnerName || assignment.learnerId) + ' 교육 현황')}
    <p>${assignment.completed || 0}/${items.length} 완료</p>
    ${visible.length ? `<div class="catalog">${visible.map(row).join('')}</div>` : ''}
    ${assignment.sequential && rest.length ? `<details class="details"><summary>전체 과제 순서</summary><div class="catalog">${rest.map(row).join('')}</div></details>` : ''}
    <div class="modal-actions">${verify}
      ${current?.status === 'manual_pending' && current.currentEventId
        ? `<button type="button" class="btn btn-primary" data-action="manual-review" data-id="${escape(current.currentEventId)}">인계 검토</button>` : ''}
      ${items.some(item => item.delivery?.status === 'failed') && assignment.status !== 'revoked'
        ? `<button type="button" class="btn btn-secondary" data-action="retry-assignment" data-id="${escape(id)}">실패한 카드 다시 보내기</button>` : ''}
      ${!['completed', 'revoked'].includes(assignment.status)
        ? `<button type="button" class="btn btn-plain" data-action="assignment-schedule" data-id="${escape(id)}">배정 일정 수정</button>` : ''}
      <button type="button" class="btn btn-plain" data-action="review-history" data-id="${escape(id)}">검토 기록</button>
    </div>`);
}
const enrollmentPath = id => `/api/projects/${encodeURIComponent(id)}/enrollments`;
async function openEducationEnrollments(id) {
  const rows = await api(enrollmentPath(id));
  openModal(`${modalHeader('입사자에게 교육 배정')}
    <p class="muted">입사자가 등록된 이메일로 <a href="${embedded ? '/employee/ojt' : '/learner'}" target="_blank" rel="noopener">내 교육</a>에 로그인하면 과정이 표시돼요.</p>
    <form id="education-enrollment-form" data-project="${escape(id)}">
      <div class="field"><label for="enrollment-email">등록된 입사자 이메일</label>
      <input id="enrollment-email" name="email" type="email" autocomplete="off" maxlength="254" required></div>
      <div class="modal-actions"><button type="submit" class="btn btn-primary">교육 배정</button></div>
    </form>
    ${rows.length ? `<section class="detail-block"><h3>배정 현황</h3><ul class="source-list">
      ${rows.map(row => `<li><span>${escape(row.email)}</span><small>${row.status === 'revoked' ? '배정 해제됨' : `${row.completed}/${row.total} 완료`}</small>
      ${row.status === 'revoked' ? '' : `<button type="button" class="btn btn-plain btn-small" data-action="revoke-education-enrollment" data-id="${escape(id)}" data-enrollment="${escape(row.id)}" aria-label="${escape(row.email)} 배정 해제">배정 해제</button>`}</li>`).join('')}
      </ul></section>` : ''}`);
}
async function run(button, operation) {
  if (state.busy) return;
  state.busy = true;
  const label = button?.textContent;
  if (button) { button.disabled = true; button.textContent = '처리 중…'; }
  try { await operation(); }
  catch (error) { showToast(error.message); }
  finally { state.busy = false; if (button?.isConnected) { button.disabled = false; button.textContent = label; } }
}
async function retryEvent(id) {
  await post(`/api/events/${encodeURIComponent(id)}/retry`);
  await refresh();
  showToast('실제 업무앱 기록으로 검토를 다시 시작해요.');
}
function openManualReview(id) {
  const handoff = state.data.events.find(e => e.id === id && e.status === 'manual_pending');
  const assignment = handoff && state.data.assignments.find(a => a.id === handoff.assignmentId);
  const item = assignment?.items.find(i => i.currentEventId === id);
  const task = item && state.data.tasks.find(t => t.id === item.taskId && t.reviewMode === 'manual');
  if (!task) return showToast('현재 검토할 인계를 다시 확인해 주세요.');
  const next = assignment.sequential && assignment.items[assignment.items.indexOf(item) + 1];
  return openModal(`${modalHeader(task.code + ' 수동 검토')}<div class="notice"><strong>${escape(handoff.nativeProvider ? providerName(handoff.nativeProvider) : handoff.microsoftBindingId ? 'Microsoft' : 'Slack')} 최종 인계</strong><p style="white-space:pre-wrap">${escape(handoff.manualReviewText)}</p></div>
    ${slackThreadLink(item) ? safeLink(slackThreadLink(item), 'Slack에서 스레드 확인') : ''}
    <form id="manual-review-form" data-event="${escape(id)}">
      ${task.rubric.map(rule => `<label class="check-line"><input type="checkbox" name="checked" value="${escape(rule.id)}"><span>${escape(rule.label)}</span></label>`).join('')}
      <div class="field"><label for="manual-feedback">입사자에게 보낼 피드백</label><textarea id="manual-feedback" name="feedback" required maxlength="1500"></textarea></div>
      <div class="modal-actions"><button class="btn btn-secondary" type="submit" value="needs_revision">보완 요청</button><button class="btn btn-primary" type="submit" value="accepted">${next ? '완료하고 다음 과제 발행' : '완료 처리'}</button></div>
    </form>`);
}
scope.addEventListener('toggle', (event) => {
  const group = event.target;
  if (!group.matches?.('[data-course-group]') || !group.isConnected) return;
  const index = Number(group.dataset.courseGroup);
  if (group.open) state.courseGroups.add(index);
  else state.courseGroups.delete(index);
}, { capture: true, signal: lifetime.signal });
listen(scope, 'click', (event) => {
  const trainingTrigger = event.target.closest('[data-air-premia-simulation]');
  if (trainingTrigger) {
    openTrainingSimulation(app, trainingTrigger.dataset.airPremiaSimulation, escape, trainingTrigger);
    return;
  }
  if (embedded) {
    const anchor = event.target.closest('a[href^="#"]')?.getAttribute('href')?.slice(1);
    const target = anchor && scope.getElementById(anchor);
    if (target) { event.preventDefault(); target.scrollIntoView({ block: 'start' }); return; }
  }
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const { action, id } = button.dataset;
  if (action === 'air-premia-lesson') return openAirPremiaLesson(id);
  if (action === 'retry-assignment') return retryAssignmentDelivery(id);
  if (action === 'manual-review') return openManualReview(id);
  if (action === 'assign-task') return assignForm(id);
  if (action === 'mvp-confirm') return confirmMvpAssignment();
  if (action === 'mvp-retry') return sendMvpAssignment(id);
  if (action === 'air-premia-prepare') return openModal(`${modalHeader('Google 실습 자료 준비')}
    <form id="air-premia-materials-form"><p>승인된 교육 계정의 Drive에 합성 자료를 만듭니다. 공유 권한은 교육용 계정에 직접 지정하세요.</p>
    <label class="check-line"><input type="checkbox" name="confirmed" required>교육 계정에만 가상 자료를 만드는 것을 확인했어요.</label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">교육 자료 만들기</button></div></form>`);
  if (action === 'air-premia-assign') return openModal(`${modalHeader('에어프레미아 공통 실습 배정')}
    <form id="air-premia-assignment-form"><p>서버에 지정한 교육용 입사자와 Slack 비공개 교육 채널에 과제를 배정해요. 시작일을 두지 않으면 바로 발송합니다.</p>
    ${scheduleFields()}
    <label class="check-line"><input type="checkbox" name="confirmed" required>합성 자료만 공유하고 교육 채널에 발송하는 것을 승인해요.</label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">실습 배정</button></div></form>`);
  if (action === 'air-premia-notion') return openModal(`${modalHeader('Notion 보고 가이드 준비')}
    <form id="air-premia-notion-form"><p>승인한 교육 전용 상위 페이지에 합성 보고 가이드 한 페이지를 만듭니다.</p>
    <label class="check-line"><input type="checkbox" name="confirmed" required>지정된 교육 공간에만 가이드를 만들어요.</label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">가이드 만들기</button></div></form>`);
  if (action === 'air-premia-slack') return openModal(`${modalHeader('Slack 비공개 교육 채널 준비')}
    <form id="air-premia-slack-form"><p>지정된 교육 워크스페이스에 비공개 채널을 열고 테스트 입사자와 교육 봇만 추가합니다. 채널을 만든 운영자는 교육 참관자로 남아요.</p>
    <label class="check-line"><input type="checkbox" name="confirmed" required>교육 공간에만 채널을 만드는 것을 승인해요.</label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">교육 채널 준비</button></div></form>`);
  if (action === 'air-premia-check') return run(button, async () => {
    const result = await post('/api/air-premia/assignments/' + encodeURIComponent(id) + '/check');
    openModal(`${modalHeader('Google 작업본 자동 확인')}<p class="muted">파일 상태를 확인한 결과입니다. 분석의 정확성과 인계 내용은 담당자가 검토합니다.</p>
      <ul class="source-list">${result.checks.map(check => `<li>${escape(check.label)} · <strong>${check.met ? '확인됨' : '미확인'}</strong></li>`).join('')}</ul>`);
  });
  if (action === 'air-premia-comms') return openModal(`${modalHeader('교육 메일·일정 준비')}
    <form id="air-premia-comms-form" data-assignment="${escape(id)}"><p>선택한 프로그램에 따라 지정된 교육 입사자에게 메일을 보내고 교육 운영자 캘린더에 예시 일정을 등록합니다.</p>
    <label class="check-line"><input type="checkbox" name="confirmed" required>교육 계정에만 안내하는 것을 확인했어요.</label>
    <div class="modal-actions"><button class="btn btn-primary" type="submit">교육 안내 보내기</button></div></form>`);
  if (action === 'add-project-source') {
    const container = modal.querySelector('[data-extra-sources]');
    const index = container.querySelectorAll('[data-project-source]').length;
    if (index >= 8) return showToast('추가 자료 위치는 최대 8곳까지 선택할 수 있어요.');
    container.insertAdjacentHTML('beforeend', projectLocationField('project-extra-' + index,
      'additionalConnection-' + index, 'additionalLocation-' + index, sourceConnections(), false));
    container.querySelectorAll('[data-project-source]').item(index)?.focus();
    return;
  }
  if (action === 'open-education-design') return openEducationDesign();
  if (action === 'open-education-unit') return openEducationUnit(id);
  if (action === 'open-education-quiz') return run(button, () => openEducationQuiz(id));
  if (action === 'add-education-question') {
    const rows = modal.querySelector('[data-education-questions]');
    if (rows.children.length >= 12) return showToast('문항은 최대 12개까지 넣을 수 있어요.');
    rows.insertAdjacentHTML('beforeend', educationQuestionFields());
    rows.lastElementChild.querySelector('textarea').focus();
    return;
  }
  if (action === 'remove-education-question') {
    const row = button.closest('[data-education-question]');
    if (row.parentElement.children.length <= 1) return showToast('문항을 한 개 이상 작성해 주세요.');
    row.remove();
    modal.querySelector('[data-action="add-education-question"]').focus();
    return;
  }
  if (action === 'assignment-schedule') {
    const assignment = list(state.data.assignments).find(row => row.id === id);
    if (!assignment) return;
    return openModal(`${modalHeader('배정 일정 수정')}<form id="assignment-schedule-form" data-id="${escape(id)}">${scheduleFields(assignment.schedule)}<div class="modal-actions"><button type="submit" class="btn btn-primary">일정 저장</button></div></form>`);
  }
  if (action === 'close-modal') return modal.close();
  if (action === 'change-login-email') { loginEmail = null; return login(); }
  if (action === 'navigate') { state.view = button.dataset.view; state.project = null; modal.close(); render(); scope.querySelector('#main')?.focus({ preventScroll: true }); return; }
  if (action === 'settings') return settings();
  if (action === 'add-connection') return connectionPicker();
  if (action === 'register-files' || action === 'register-connected') return openProjectForm(action === 'register-files' ? 'files' : 'connected');
  if (action === 'connect-project-source') return connectionPicker({ fromProject: true });
  if (action === 'task') return taskDetail(id);
  if (action === 'demo-course-detail') return demoCourseDetail(id);
  if (action === 'demo-course-import') return openModal(`${modalHeader('공통 OJT 교육자료 불러오기')}
    <p class="muted small">교육자료 Markdown 파일 하나로 OJT-01~28 데모 초안을 만들어요. 최종 검토는 수동으로 진행합니다.</p>
    <form id="demo-course-import-form"><div class="field"><label for="demo-course-file">공통 OJT 교육자료 파일</label><input id="demo-course-file" name="document" type="file" accept=".md,text/markdown" required></div>
      <div class="modal-actions"><button type="submit" class="btn btn-primary">28개 초안 만들기</button></div></form>`);
  if (action === 'assign') return assignForm();
  if (action === 'assignment-detail') return assignmentDetail(id);
  if (action === 'work-progress') return openWorkProgress(id, button.dataset.code);
  if (action === 'education-enrollments') return run(button, () => openEducationEnrollments(id));
  if (action === 'revoke-education-enrollment') return run(button, async () => {
    await post(`${enrollmentPath(id)}/${encodeURIComponent(button.dataset.enrollment)}/revoke`);
    await openEducationEnrollments(id);
    showToast('교육 배정을 해제했어요.');
  });
  if (action === 'review-history') return run(button, async () => {
    const data = await api(`/api/assignments/${encodeURIComponent(id)}/review-history`);
    const scores = list(state.data.quizAttempts).filter(score => score.assignmentId === id).slice(-12).reverse();
    openModal(`${modalHeader('평가 이력')}
      ${data.repeated.length ? `<h3>여러 번 수정한 항목</h3><ul>${data.repeated.map(row => `<li>${escape(row.code)} · ${escape(row.label)} · ${row.count}회</li>`).join('')}</ul>` : ''}
      <h3>최근 실습 평가</h3>
      ${data.history.length ? `<div class="catalog">${data.history.map(row => `<div class="task-row"><span class="task-code">${escape(row.code)}</span><div><p>${escape(timestamp(row.at))}</p>${row.checks.length ? `<p>${escape(row.checks.join(' · '))}</p>` : ''}</div>${badge(row.judgement)}</div>`).join('')}</div>` : '<p class="muted">검토를 마친 실습이 아직 없어요.</p>'}
      ${scores.length ? `<h3>이해도 평가 결과</h3><ul>${scores.map(row => `<li>${escape(row.code)} · ${row.unitIndex + 1}단원 · ${row.correct}/${row.total} 정답</li>`).join('')}</ul>` : ''}
      <div class="modal-actions"><button type="button" class="btn btn-plain" data-action="assignment-detail" data-id="${escape(id)}">교육 현황으로 돌아가기</button></div>`);
  });
  if (action === 'disconnect-work-progress') return run(button, async () => {
    await post(`/api/assignments/${encodeURIComponent(id)}/items/${encodeURIComponent(button.dataset.code)}/work-progress/disconnect`, { bindingId: button.dataset.binding });
    await refresh();
    assignmentDetail(id);
    showToast('이제 교육 스레드에서 새 최종 인계를 받습니다.');
  });
  if (action === 'connect-progress-app') return connectionPicker({ progressAssignment: id, progressCode: button.dataset.code, providers: button.dataset.providers.split(',') });
  if (action === 'demo-import') return openModal(`${modalHeader('OJT-10 데모 배정')}
    <p>파일을 선택하거나 기본 Codex 자료를 불러와 Slack 테스트 채널에 배정하세요.</p>
    <form id="demo-import-form">
      <div class="field"><label for="demo-file">데모 JSON (선택)</label><input id="demo-file" name="document" type="file" accept=".json,application/json"></div>
      <label class="check-line"><input type="checkbox" name="approved" required><span>테스트 채널에 이 자료로 데모 카드 한 건을 보냅니다.</span></label>
      <div class="modal-actions"><button type="submit" class="btn btn-primary">불러오고 배정</button></div>
    </form>`);
  if (action === 'demo-review') return openManualReview(id);
  run(button, async () => {
    const projectId = state.project?.project.id;
    if (action === 'preview-source') {
      const source = await api(`/api/projects/${encodeURIComponent(projectId)}/sources/${encodeURIComponent(id)}`);
      return openModal(`${modalHeader(source.title)}<p>${safeLink(source.url, '원본 위치 열기')}</p><pre style="white-space:pre-wrap">${escape(source.text)}</pre>`);
    }
    if (action === 'remove-upload') {
      const { project, evidence } = state.project;
      const source = evidence.find(entry => entry.id === id);
      return openModal(`${modalHeader('업로드한 자료 삭제')}<p>이 프로젝트에서 ${escape(source?.title || '선택한 자료')}을 빼요.</p><form id="remove-upload-form" data-id="${escape(id)}" data-revision="${escape(project.designRevision || '')}"><div class="modal-actions"><button type="submit" class="btn btn-danger">삭제</button></div></form>`);
    }
    if (action === 'recommend-education-design') {
      const form = modal.querySelector('#education-design-form');
      const data = new FormData(form);
      const evidenceIds = data.getAll('evidence');
      const result = await post(`/api/projects/${encodeURIComponent(projectId)}/design/recommend`,
        { topic: data.get('topic'), evidenceIds, expectedRevision: form.dataset.revision || null });
      if (!modal.open || !form.isConnected) return;
      if (JSON.stringify(new FormData(form).getAll('evidence')) !== JSON.stringify(evidenceIds)) {
        form.querySelector('#education-suggestions').textContent = '자료 선택이 바뀌었어요. 새로 선택한 자료로 다시 추천받을 수 있어요.';
        return;
      }
      for (const field of ['topic', 'goal', 'duration', 'assessment', 'units']) {
        const value = field === 'units' ? list(result.units).join('\n') : result[field];
        if (value && form.elements[field].value === data.get(field)) form.elements[field].value = value;
      }
      const classifications = { procedure: '절차', example: '실무 사례', project: '프로젝트 기록', discussion: '대화·검토' };
      const matches = list(result.matches);
      const suggested = new Map(matches.map(match => [match.id, classifications[match.category]]));
      for (const checkbox of form.querySelectorAll('[name=evidence]')) {
        const label = checkbox.nextElementSibling;
        label.querySelector('[data-source-suggestion]')?.remove();
        if (suggested.has(checkbox.value)) label.insertAdjacentHTML('beforeend', ` <small data-source-suggestion class="muted">추천 · ${escape(suggested.get(checkbox.value))}</small>`);
      }
      form.querySelector('#education-suggestions').textContent = list(result.missing).join(' · ');
    }
    if (action === 'generate-education-unit') {
      const { project } = state.project;
      const startingModal = modal.firstElementChild;
      await post(`/api/projects/${encodeURIComponent(projectId)}/units/${encodeURIComponent(id)}`,
        { expectedTitle: project.design.units[id], expectedRevision: educationUnitRevision(project.unitsContent?.[id]),
          expectedDesignRevision: project.designRevision || null });
      const currentProject = await refreshEducationProject(projectId);
      if (currentProject && !modal.open && modal.firstElementChild === startingModal) openEducationUnit(id);
    }
    if (action === 'generate-education-quiz') {
      const form = button.form;
      const currentFields = () => JSON.stringify([...new FormData(form)]);
      const before = currentFields();
      const savedBank = await post(educationQuizPath(projectId, id), { expectedVersion: form.dataset.version || null });
      if (!await refreshEducationProject(projectId) || !modal.open || !form.isConnected) return;
      if (currentFields() !== before) {
        form.dataset.version = savedBank.version;
        showToast('AI 문항을 만들었어요. 지금 입력한 내용을 저장하면 작성한 문항이 반영돼요.');
        return;
      }
      await openEducationQuiz(id, savedBank);
      showToast('문항을 만들었어요. 질문과 정답을 확인해 주세요.');
    }
    if (action === 'project') await projectPage(id);
    if (action === 'retry-event') await retryEvent(id);
    if (action === 'retry-job') { await post(`/api/jobs/${encodeURIComponent(id)}/retry`); await refresh(); showToast('실패한 작업을 다시 시작해요.'); }
    if (action === 'collect' || action === 'generate') {
      await post(`/api/projects/${encodeURIComponent(id)}/${action}`, action === 'generate' ? { fromOriginal: button.dataset.mode === 'original' } : {});
      showToast(action === 'collect' ? '서버에서 자료를 읽기 시작했어요.' : '서버에서 과제를 만들기 시작했어요.');
      await refresh();
    }
    if (action === 'publish') {
      const p = state.project.project;
      const reviewed = escape(state.project.validation?.reviewRevision || '');
      const task = list(state.project.tasks).find(row => row.id === button.dataset.task && row.status === 'draft');
      if (button.dataset.task && !task) return showToast('최신 초안을 다시 열어 주세요.');
      if (button.dataset.mode === 'test') {
        return openModal(`${modalHeader('테스트 발행')}<p>${task ? escape(task.code + ' · ' + task.title) + '을 ' : '검수한 과제를 '}Slack 테스트 입사자에게 배정할 수 있는 버전으로 저장해요.</p><form id="publish-form" data-mode="test" data-project="${escape(id)}" data-task="${escape(task?.id || '')}" data-review="${reviewed}"><label class="check-line"><input type="checkbox" name="approved" required><span>실습 내용과 테스트 채널에 공개할 범위를 확인했습니다.</span></label><div class="modal-actions"><button type="submit" class="btn btn-primary">테스트 발행 승인</button></div></form>`);
      }
      const practice = educationHasPractice(p);
      const modes = practice ? educationReviewModes().sort(([a], [b]) => Number(b === 'manual') - Number(a === 'manual')) : [];
      const reviewChoice = practice && (modes.length ? `<div class="field"><label for="publish-review-mode">결과물 평가 방식</label>
        <select id="publish-review-mode" name="reviewMode" required>${modes.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></div>`
        : '<p class="notice">연결 및 설정에서 담당자 직접 평가를 켜거나 AI 결과물 평가를 설정해 주세요.</p>');
      openModal(`${modalHeader('최종 확인 후 발행')}<p>${practice ? '확인한 초안을 입사자에게 배정할 수 있는 버전으로 고정해요.' : '확인한 단원을 발행 버전으로 고정해요.'}</p><div class="notice info"><strong>${escape(task ? task.code + ' · ' + task.title : p.title || p.name || '완료 프로젝트')}</strong><p>${practice ? '실습 단계, 작업본, 인계 조건, 공개 범위와 시점을 확인하세요.' : '단원별 내용과 원문 공개 범위를 확인하세요.'}</p></div><form id="publish-form" data-project="${escape(id)}" data-task="${escape(task?.id || '')}" data-review="${reviewed}">${reviewChoice || ''}<label class="check-line"><input type="checkbox" name="approved" required><span>공개 범위를 확인하고 이 버전의 발행을 승인합니다.</span></label><div class="modal-actions"><button type="button" class="btn btn-plain" data-action="close-modal">돌아가기</button><button type="submit" class="btn btn-primary" ${practice && !modes.length ? 'disabled' : ''}>${practice ? '확인한 과제 발행' : '확인한 교육자료 발행'}</button></div></form>`);
    }
    if (action === 'project-test-assign') {
      await post(`/api/projects/${encodeURIComponent(state.project.project.id)}/test-assign`, { taskId: id });
      await refresh();
      showToast('테스트 입사자에게 배정했어요. Slack으로 과제 카드를 보내고 있어요.');
    }
    if (action === 'revoke') openModal(`${modalHeader('과제 발행 중지')}<p class="muted small">이 과제를 사용하는 배정과 진행 상태도 다시 확인해요.</p><form id="revoke-form" data-task="${escape(id)}" style="margin-top:22px"><div class="field"><label for="revoke-reason">중지 이유</label><textarea id="revoke-reason" name="reason" required placeholder="예: 회사 기준 변경으로 재검토 필요"></textarea></div><div class="modal-actions"><button type="button" class="btn btn-plain" data-action="close-modal">취소</button><button type="submit" class="btn btn-danger">발행 중지</button></div></form>`);

  });
});
listen(scope, 'change', (event) => {
  const input = event.target;
  if (input.id === 'progress-resource') return syncProgressIdentity(input);
  if (input.dataset.projectSource) return syncProjectLocation(input);
  if (!['project-folder', 'project-files'].includes(input.id)) return;
  const selection = readFolderSelection(input.form);
  const status = input.form.querySelector('#project-folder-status');
  const preview = input.form.querySelector('#project-folder-preview');
  const count = selection.files.length;
  const excluded = selection.excluded ? ` · 제외 ${selection.excluded}개` : '';
  const size = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(selection.bytes / mib);
  status.textContent = selection.error || `전송할 파일 ${count}개 · 전체 ${size}MiB${excluded}`;
  status.classList.toggle('error-text', Boolean(selection.error));
  preview.hidden = Boolean(selection.error);
  preview.querySelector('ul').innerHTML = selection.error ? '' : selection.files.map(({ path }) => `<li>${escape(relativePath(path))}</li>`).join('');
  input.form.elements.approved.checked = false;
  input.form.querySelector('[type="submit"]').disabled = Boolean(selection.error);
});
listen(scope, 'submit', (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || form.closest('[data-react-modal]')) return;
  event.preventDefault();
  if (form.id === 'mvp-confirm-form') return sendMvpAssignment();
  const fields = Object.fromEntries(new FormData(form));
  const button = event.submitter || form.querySelector('[type="submit"]');
  run(button, async () => {
    if (form.id === 'air-premia-materials-form') {
      await post('/api/air-premia/google-materials', { confirmed: Boolean(fields.confirmed) });
      modal.close();
      await refresh();
      showToast('Google 교육 자료를 준비했어요.');
      return;
    }
    if (form.id === 'sequential-assignment-form') {
      await post('/api/air-premia/sequential-assignment', { confirmed: Boolean(fields.confirmed), channelId: form.dataset.channel || undefined,
        learnerEmail: fields.learnerEmail?.trim() || undefined, schedule: scheduleValues(fields) });
      modal.close();
      await refresh();
      showToast('배정했어요. 교육 현황에서 첫 카드 발송 상태를 확인할 수 있어요.');
    }
    if (form.id === 'air-premia-assignment-form') {
      const assignment = await post('/api/air-premia/pilot-assignment', { confirmed: Boolean(fields.confirmed), schedule: scheduleValues(fields) });
      modal.close();
      state.view = 'status';
      await refresh();
      showToast(assignment.existing ? '이미 만든 실습 배정을 열었어요.' : '실습을 배정했어요. 교육 현황에서 발송 상태를 확인하세요.');
      return;
    }
    if (form.id === 'air-premia-notion-form') {
      await post('/api/air-premia/notion-guide', { confirmed: Boolean(fields.confirmed) });
      modal.close();
      await refresh();
      showToast('Notion 교육용 보고 가이드를 준비했어요.');
      return;
    }
    if (form.id === 'air-premia-slack-form') {
      await post('/api/air-premia/slack-channel', { confirmed: Boolean(fields.confirmed) });
      modal.close();
      await refresh();
      showToast('비공개 교육 채널을 준비했어요. 업무앱 연결 및 설정에서 인계 확인을 마쳐 주세요.');
      return;
    }
    if (form.id === 'air-premia-comms-form') {
      const result = await post('/api/air-premia/assignments/' + encodeURIComponent(form.dataset.assignment) + '/google-comms', { confirmed: Boolean(fields.confirmed) });
      openModal(`${modalHeader('교육 안내 결과')}<p>${result.status === 'sent' ? '교육 메일과 일정의 요청을 처리했어요.' : '실제 Gmail·Calendar에서 처리 여부를 확인해 주세요.'}</p><p>실습 번호 <strong>${escape(result.reference)}</strong></p>`);
      await refresh(false);
      return;
    }
    if (form.id === 'login-form') {
      try {
        if (loginMethod === 'email-otp' && !loginEmail) {
          await post('/api/login/code', { email: fields.email });
          loginEmail = fields.email;
          login();
          scope.querySelector('#code')?.focus();
          return;
        }
        await post('/api/login', loginMethod === 'email-otp' ? { email: loginEmail, code: fields.code } : { password: fields.password });
        loginEmail = null;
        state.authenticated = true;
        await refresh();
        if (location.hash === '#notion-connect') openNotionPicker();
      }
      catch (error) { login(error.message); }
    }
    if (form.id === 'demo-course-import-form') {
      if (!fields.document?.size || fields.document.size > 300_000) throw new Error('300KB 이하의 교육자료 파일을 선택해 주세요.');
      const course = await post('/api/demo/courses', { markdown: await fields.document.text() });
      state.demoCourseId = course.id;
      await refresh();
      demoCourseDetail(course.id);
      showToast(course.status === 'published' ? '이미 테스트 발행한 자료를 불러왔어요.' : '데모 초안 28개를 만들었어요.');
    }
    if (form.id === 'demo-course-action') {
      const id = form.dataset.id;
      const next = form.dataset.next;
      await post('/api/demo/courses/' + encodeURIComponent(id) + '/' + next, { approved: Boolean(fields.approved) });
      await refresh();
      if (next === 'publish') demoCourseDetail(id);
      else modal.close();
      showToast(next === 'publish' ? '28개 데모 과제를 테스트 발행했어요.' : '테스트 채널에 카드 28개를 순서대로 보내고 있어요.');
    }
    if (form.id === 'demo-import-form') {
      const file = fields.document;
      if (file?.size > 100000) throw new Error('100KB 이하의 데모 JSON을 선택해 주세요.');
      const document = file?.size ? JSON.parse(await file.text()) : undefined;
      await post('/api/demo/ojt10', { approved: Boolean(fields.approved), document });
      modal.close(); await refresh(); showToast('OJT-10 데모를 배정했어요.');
    }
    if (form.id === 'manual-review-form') {
      const event = list(state.data.events).find(row => row.id === form.dataset.event);
      const assignment = event && list(state.data.assignments).find(row => row.id === event.assignmentId);
      const next = assignment?.sequential && assignment.items[assignment.items.findIndex(item => item.currentEventId === event.id) + 1];
      const result = await post('/api/reviews/' + encodeURIComponent(form.dataset.event), { judgement: button.value, checked: new FormData(form).getAll('checked'), feedback: fields.feedback });
      modal.close(); await refresh();
      showToast(result.result?.judgement === 'accepted' ? (next ? '완료했어요. 다음 과제 발송을 준비하고 있어요.' : '이 과제를 완료했어요.') : result.result?.judgement === 'needs_revision' ? '보완을 요청했어요.' : '인계 원문을 다시 확인해 주세요.');
    }
    if (form.id === 'project-form' || form.id === 'project-folder-form') {
      const runtime = selectedTrainingLocation(fields);
      const title = fields.title.trim() || undefined;
      const owner = fields.owner.trim() || undefined;
      const folder = form.id === 'project-folder-form';
      const fromOriginal = fields.fromOriginal === 'on';
      const additionalSources = Object.entries(fields).filter(([key, value]) => /^additionalConnection-\d+$/.test(key) && value)
        .map(([key, connectionId]) => ({
          connectionId, location: approvedProjectLocation(connectionId, fields[key.replace('Connection', 'Location')]),
          period: { from: fields[key + '-from'], to: fields[key + '-to'] },
        }));
      let result;
      if (folder) {
        const selection = readFolderSelection(form);
        if (selection.error) throw new Error(selection.error);
        if (fields.approved !== 'on') throw new Error('선택한 파일을 교육자료 제작에 사용하도록 승인해 주세요.');
        const files = await Promise.all(selection.files.map(async ({ file, path }) => ({ path, base64: await fileBase64(file) })));
        result = await post('/api/projects/from-folder', { files, approved: true, fromOriginal, reviewSources: true, additionalSources, runtime, owner, title: title || selection.title });
      } else {
        const location = approvedProjectLocation(fields.connectionId, fields.location);
        result = await post('/api/projects', { projectWorkflow: true, fromOriginal, reviewSources: true, location, connectionId: fields.connectionId,
          period: { from: fields['connectionId-from'], to: fields['connectionId-to'] }, additionalSources, runtime, owner, title });
      }
      const project = result.project || result;
      modal.close();
      await refresh(false);
      await projectPage(project.id);
      scope.querySelector('#main')?.focus();
      showToast(project.status === 'collected' ? '자료를 등록했어요. 교육 구성을 이어서 설정할 수 있어요.'
        : '프로젝트를 등록했어요. 자료 수집 상태를 확인할 수 있어요.');
    }
    if (['education-design-form', 'education-unit-form', 'education-quiz-form', 'remove-upload-form'].includes(form.id)) {
      const { project, evidence } = state.project;
      const base = `/api/projects/${encodeURIComponent(project.id)}`;
      if (form.id === 'education-design-form') {
        const data = new FormData(form);
        await post(base + '/design', { ...fields, units: fields.units.split('\n').map(line => line.trim()).filter(Boolean),
          components: data.getAll('component'), evidenceIds: data.getAll('evidence'), expectedRevision: form.dataset.revision || null });
      } else if (form.id === 'education-unit-form') {
        const data = new FormData(form);
        const sources = new Map(educationSources(evidence).map(source => [source.id, source]));
        const sections = project.design.components.map(component => {
          const sourceRefs = data.getAll(`source-${component}`).map(id => sources.get(id)).filter(Boolean)
            .map(source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version }));
          if (!sourceRefs.length) throw new Error(`‘${educationComponents[component]}’에서 참고한 원문을 선택해 주세요.`);
          return { component, text: fields[component], sourceRefs };
        });
        await post(base + '/units/' + encodeURIComponent(form.dataset.index), { sections,
          expectedTitle: form.dataset.title, expectedRevision: form.dataset.revision || null,
          expectedDesignRevision: form.dataset.designRevision || null });
      } else if (form.id === 'education-quiz-form') {
        const questions = [...form.querySelectorAll('[data-education-question]')].map(row => {
          const options = row.querySelector('[name="options"]').value.split('\n').map(line => line.trim()).filter(Boolean);
          const correctIndex = Number(row.querySelector('[name="correctIndex"]').value);
          if (options.length < 2 || options.length > 5 || correctIndex >= options.length) throw new Error('문항마다 보기 2~5개와 정답 번호를 확인해 주세요.');
          return { prompt: row.querySelector('[name="prompt"]').value, options, correctIndex,
            ...(row.dataset.refs && { sourceRefs: JSON.parse(row.dataset.refs) }) };
        });
        await post(educationQuizPath(project.id, form.dataset.index), { questions, expectedVersion: form.dataset.version || null });
      } else {
        await post(base + '/sources/' + encodeURIComponent(form.dataset.id) + '/remove', { expectedRevision: form.dataset.revision || null });
      }
      modal.close();
      await projectPage(project.id);
      showToast('변경 내용을 반영했어요.');
    }
    if (form.id === 'project-training-location-form') {
      const runtime = selectedTrainingLocation(fields);
      if (!runtime) throw new Error('승인된 교육 공간을 선택해 주세요.');
      const selected = workLocations(state.project.project).find(option => option.value === fields.workLocation);
      const workLocation = selected ? { connectionId: selected.connection.id, resourceId: selected.resourceId } : null;
      await post(`/api/projects/${encodeURIComponent(form.dataset.project)}/training-location`, { ...runtime, workLocation });
      await projectPage(form.dataset.project);
      showToast('교육용 실습 공간을 저장했어요.');
    }
    if (form.classList.contains('gap-owner-form')) {
      await post(`/api/projects/${encodeURIComponent(form.dataset.project)}/gaps/${encodeURIComponent(form.dataset.gap)}`, { action: 'assign_owner', owner: fields.owner.trim() });
      await projectPage(form.dataset.project);
      showToast('확인 담당을 지정했어요.');
    }
    if (form.classList.contains('gap-form')) { await post(`/api/projects/${encodeURIComponent(form.dataset.project)}/gaps/${encodeURIComponent(form.dataset.gap)}`, { text: fields.text.trim(), confirmedBy: fields.confirmedBy.trim(), educationApproved: Boolean(fields.educationApproved), learnerDisclosureApproved: Boolean(fields.learnerDisclosureApproved) }); await projectPage(form.dataset.project); showToast('답변을 저장했어요. 필요한 부분을 다시 확인해요.'); }
    if (form.id === 'publish-form') {
      const testOnly = form.dataset.mode === 'test';
      const practice = educationHasPractice(state.project.project);
      await post(`/api/projects/${encodeURIComponent(form.dataset.project)}/publish`,
        { approved: fields.approved === 'on', testOnly, ...(form.dataset.task && { taskId: form.dataset.task }), ...(fields.reviewMode && { reviewMode: fields.reviewMode }),
          ...(form.dataset.review && { expectedReview: form.dataset.review }) });
      modal.close();
      await refresh();
      showToast(testOnly ? '테스트 발행했어요.' : practice ? '확인한 과제를 발행했어요.' : '확인한 교육자료를 발행했어요.');
    }
    if (form.id === 'revoke-form') { await post(`/api/tasks/${encodeURIComponent(form.dataset.task)}/revoke`, { reason: fields.reason.trim() }); modal.close(); await refresh(); showToast('발행을 중지했어요.'); }
    if (form.id === 'education-enrollment-form') {
      const id = form.dataset.project;
      await post(enrollmentPath(id), { email: fields.email.trim() });
      await openEducationEnrollments(id);
      showToast('입사자의 내 교육에 과정을 추가했어요.');
    }
    if (form.id === 'work-progress-form') {
      const { id, code } = form.dataset;
      const [connectionId, resourceId] = JSON.parse(fields.target || '[]');
      const item = list(state.data.assignments).find(a => a.id === id)?.items.find(value => value.code === code);
      const connection = item && workProgressOptions(item).find(c => c.id === connectionId && c.resourceIds.includes(resourceId));
      if (!connection) throw new Error('진도를 확인할 교육용 업무를 선택해 주세요.');
      const result = await post(`/api/assignments/${encodeURIComponent(id)}/items/${encodeURIComponent(code)}/work-progress`, {
        connectionId, resourceId, actorId: fields.actorId.trim(), recipient: fields.recipient?.trim(), approved: fields.approved === 'on',
      });
      await refresh();
      assignmentDetail(id);
      showToast(result.status === 'received' ? '완료 기록을 확인했어요. 검토를 시작합니다.' : '업무를 연결했어요. 완료 기록을 자동으로 확인합니다.');
    }
    if (form.id === 'assign-form') { await post('/api/assignments', { ...(form.dataset.task ? { taskId: form.dataset.task } : {}), learnerId: fields.learnerId.trim(), slackUserId: fields.slackUserId.trim(), schedule: scheduleValues(fields), ...(fields.channelId?.trim() ? { channelId: fields.channelId.trim() } : {}) }); modal.close(); await refresh(); showToast('배정했어요. 지정한 시작일에 과제 카드를 보내요.'); }
    if (form.id === 'assignment-schedule-form') {
      await post('/api/assignments/' + encodeURIComponent(form.dataset.id) + '/schedule', scheduleValues(fields));
      await refresh();
      assignmentDetail(form.dataset.id);
      showToast('배정 일정을 저장했어요.');
    }
  });
});
listen(modal, 'close', () => {
  unmountConnectionModal();
  if (!modal.open && modal.querySelector('#project-folder-form')) modal.replaceChildren();
});
listen(modal, 'click', (event) => { if (event.target === modal) { const bounds = modal.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) modal.close(); } });
const refreshTimer = setInterval(async () => {
  if (!state.authenticated || state.busy || modal.open || document.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(scope.activeElement?.tagName)) return;
  try { const previous = JSON.stringify(state.data); await refresh(false); if (JSON.stringify(state.data) !== previous) render(); } catch { /* Explicit user actions surface network failures. */ }
}, 4000);
function openNotionPicker() {
  history.replaceState(history.state, '', location.pathname + location.search);
  state.connectionCategory = 'documents';
  connectionPicker();
}
async function initialize() {
try {
  const session = await api('/api/session'); state.authenticated = Boolean(session.authenticated); loginMethod = session.loginMethod;
  if (state.authenticated) {
    await refresh();
    if (location.hash === '#notion-connect') openNotionPicker();
    const result = new URLSearchParams(location.hash.slice(1));
    if (['slack-install', 'slack-error', 'document-install', 'document-error'].some(key => result.has(key))) history.replaceState(history.state, '', location.pathname + location.search);
    if (result.has('slack-install')) showAuthorizedApp('slack', result.get('slack-install'));
    if (result.has('slack-error')) showToast('Slack 승인을 마치지 못했어요. 연결 및 설정에서 다시 시도해 주세요.');
    if (result.get('provider') === 'google-training' && result.has('document-install')) showToast('Google 교육 계정 승인 완료. 교육 자료 준비를 눌러 주세요.');
    else if (result.get('provider') === 'google-training-comms' && result.has('document-install')) showToast('Google 교육 메일·일정의 권한을 승인했어요.');
    else if (result.has('document-install')) showAuthorizedApp(result.get('provider'), result.get('document-install'));
    if (result.has('document-error')) showToast('앱 승인을 마치지 못했어요. 연결 및 설정에서 다시 시도해 주세요.');
  } else login();
}
catch (error) { if (lifetime.signal.aborted) return; app.innerHTML = `<main id="main" class="error-screen"><h1>관리자 서버에 연결하지 못했어요</h1><p>${escape(error.message)}</p><button type="button" class="btn btn-primary" id="reload">다시 연결</button></main>`; listen(scope.querySelector('#reload'), 'click', initialize); }
}
void initialize();
return () => { clearInterval(refreshTimer); clearTimeout(showToast.timer); lifetime.abort(); unmountConnectionModal(); unmountExecutionStatus(); };
}

if (document.getElementById('app') && document.getElementById('modal')) mountAdmin(document);
