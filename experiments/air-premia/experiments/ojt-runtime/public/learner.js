import { openTrainingSimulation, trainingLearnerMarkup } from './air-premia-ui.js';

export function mountLearner(scope, { apiPrefix = '', embedded = false, ojtCode = null, preview = false, practiceOnly = false } = {}) {
const lifetime = new AbortController();
const root = scope.querySelector('#learner-app');
const entryKey = embedded && !ojtCode && !practiceOnly ? location.hash.slice(1) : '';
let embeddedKey = entryKey;
let embeddedCode = ojtCode;
let openOnlyPractice = embedded && practiceOnly && !ojtCode;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const text = value => escape(value).replaceAll('\n', '<br>');
const formatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' });
const date = value => value && Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) : '';
const api = async (path, input) => {
  const response = await fetch(apiPrefix + '/api/learner/' + path, {
    signal: lifetime.signal, ...(input === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw Object.assign(new Error(data?.error || '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.'), { status: response.status });
  }
  return data;
};
const externalUrl = value => {
  const url = URL.canParse(value || '') ? new URL(value) : null;
  return url?.protocol === 'https:' && !url.username && !url.password ? url : null;
};
function cardLink(value, label) {
  const url = externalUrl(value);
  return url ? `<a class="btn btn-primary" href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>` : '';
}
const state = { codeSent: false, email: '', authenticated: false, selected: null, course: null, mentorOpen: true, navigation: 0 };
let trainingProfile = null;
let airPremia = false;
async function openLearnerSession() {
  if (airPremia && !ojtCode && !practiceOnly) {
    try { trainingProfile = await api('air-premia'); }
    catch (error) {
      if (error.status === 401 || lifetime.signal.aborted) throw error;
      trainingProfile = null;
    }
  }
  await openStart();
}
const statusLabels = {
  accepted: ['완료', 'complete'], exception_closed: ['예외 종료', 'complete'],
  assigned: ['배정됨', 'active'], in_progress: ['진행 중', 'active'],
  manual_pending: ['검토 대기', 'waiting'], reviewing: ['검토 중', 'waiting'],
  needs_revision: ['수정 필요', 'revision'], held: ['확인 필요', 'waiting'],
};
function statusMarkup(status, available = true) {
  const [label, tone] = available || status === 'held' ? statusLabels[status] || statusLabels.in_progress : ['시작 대기', 'waiting'];
  return `<span class="learner-task-status is-${tone}">${label}</span>`;
}
const taskKey = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/OJT-\d{2}$/i;
const courseKey = /^course\/([a-f0-9]{64})$/;
const stageLabels = { inspect: '자료 확인', edit: '작업본 작성', report: '중간 보고', revise: '수정·재보고', handoff: '최종 인계' };
const providerLabels = { slack: 'Slack', teams: 'Teams' };

function currentAction(task) {
  const provider = providerLabels[task.provider] || '업무앱';
  const location = task.provider === 'slack' ? 'Slack 스레드' : `${provider} 과제`;
  const open = `${location} 열기`;
  const record = `${location} 기록 보기`;
  switch (task.status) {
    case 'accepted':
      return { title: '실습을 완료했어요', body: '검토 결과와 업무 기록을 확인할 수 있어요.', label: record };
    case 'exception_closed':
      return { title: '예외 인계가 종료됐어요', body: '검토 결과와 업무 기록을 확인할 수 있어요.', label: record };
    case 'manual_pending':
    case 'reviewing':
      return { title: '최종 인계를 검토하고 있어요', body: '검토 결과가 나오면 이 화면에서 확인할 수 있어요.', label: record };
    case 'needs_revision':
      return { title: '검토 의견을 반영하고 다시 인계하세요', body: '작업본에서 바뀐 부분을 정리하고 최종 인계 위치에 수정본을 전달하세요.', label: open, stage: 'revise' };
    case 'held':
      return { title: '진행 상태를 확인하세요', body: task.holdReason || '배정된 업무앱에서 최근 기록을 확인해 주세요.', label: record };
    default:
      if (task.reportStatus === 'sent') return { title: '중간 보고에 달린 의견을 확인하세요', body: '보고에 달린 의견을 작업본에 반영하고 최종 인계를 준비하세요.', label: record, stage: 'revise' };
      if (task.reportStatus === 'failed' || task.reportStatus === 'uncertain') {
        return { title: '중간 보고 기록을 확인하세요', body: '배정된 업무앱에서 중간 보고와 답변을 확인하세요.', label: record, stage: 'report' };
      }
      return { title: '배정된 요청을 확인하세요', body: '업무앱에서 요청을 읽고 아래 실습 절차에 따라 작업을 진행하세요.', label: open };
  }
}
function layout(body) {
  const logout = state.authenticated && !preview ? '<button class="btn btn-plain" id="learner-logout">로그아웃</button>' : '';
  const brand = embedded ? '' : `<div class="brand"><div class="brand-symbol" aria-hidden="true">o</div><strong>${airPremia ? '에어프레미아 공통 OJT' : '공통 OJT'}</strong></div>`;
  root.innerHTML = `<a class="skip-link" href="#learner-main">본문 바로가기</a>
    ${brand || logout ? `<header class="learner-top">${brand}${logout}</header>` : ''}
    <main class="learner-main" id="learner-main" tabindex="-1"><p class="small error-text learner-status" id="learner-status" role="status"></p>${body}</main>`;
}
function login(configured) {
  if (!configured) return layout('<h1>입사자 교육</h1><p class="muted">입사자 이메일 인증이 아직 설정되지 않았어요.</p>');
  layout(`<section class="learner-login"><h1>내 교육 열기</h1><p class="muted">교육에 등록된 이메일로 로그인하세요.</p>
    <form id="learner-login"><div class="field"><label for="learner-email">이메일</label><input value="${escape(state.email)}" id="learner-email" type="email" name="email" required autocomplete="email" ${state.codeSent ? 'readonly' : ''}></div>
    ${state.codeSent ? '<div class="field"><label for="learner-code">인증 코드</label><input id="learner-code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" required></div>' : ''}
    <button class="btn btn-primary" type="submit">${state.codeSent ? '로그인' : '인증 코드 받기'}</button>
    ${state.codeSent ? '<button class="btn btn-plain" type="button" id="learner-change-email">이메일 다시 입력</button>' : ''}</form></section>`);
}
function turnsMarkup(turns) {
  return turns.map(turn => `<div class="learner-dialogue">
    <div class="learner-question"><strong>내 질문</strong><p>${text(turn.question)}</p></div>
    <div class="learner-answer"><strong>${turn.grounded === false ? '과제 안내' : '사수 답변'}</strong><p>${text(turn.answer)}</p></div>
  </div>`).join('');
}
function quizMarkup(quizzes, label) {
  return (quizzes || []).map(quiz => {
    const index = Number(quiz.unitIndex);
    const attempt = quiz.lastAttempt;
    return `<details class="learner-block learner-quiz"><summary>${escape(label || quiz.title || '이해도 확인')}</summary>
      <form class="learner-quiz-form" data-unit-index="${escape(index)}">
        ${quiz.questions.map((question, number) => `<fieldset><legend>${number + 1}. ${escape(question.prompt)}</legend>
          ${question.options.map((option, choice) => `<label><input type="radio" name="${escape(question.id)}" value="${choice}" required><span>${escape(option)}</span></label>`).join('')}
        </fieldset>`).join('')}
        <p class="small learner-quiz-result" role="status">${attempt ? `지난 결과 ${escape(attempt.correct)}/${escape(attempt.total)}문항 정답` : ''}</p>
        <p class="small error-text learner-form-error" role="alert"></p>
        <button class="btn btn-secondary" type="submit">답안 제출</button>
      </form></details>`;
  }).join('');
}
function stepsMarkup(task, currentStage) {
  const steps = task.steps?.filter(step => step.instruction || step.destination);
  if (steps?.length) return `<section class="learner-block" aria-labelledby="learner-steps-title">
    <h2 id="learner-steps-title">실습 절차</h2><ol class="learner-steps" role="list">
    ${steps.map((step, index) => `<li ${step.stage === currentStage ? 'aria-current="step"' : ''}>
      <span class="learner-stage-number" aria-hidden="true">${index + 1}</span>
      <div><h3>${escape(stageLabels[step.stage] || '실습 단계')}</h3>
        ${step.destination ? `<p class="learner-stage-destination">${text(step.destination)}</p>` : ''}
        ${step.instruction ? `<p>${text(step.instruction)}</p>` : ''}</div>
      </li>`).join('')}
    </ol></section>`;
  return task.guide ? `<section class="learner-block"><h2 id="learner-steps-title">실습 절차</h2><p>${text(task.guide)}</p></section>` : '';
}
function propertiesMarkup(rows, className) {
  const populated = rows.filter(([, value]) => value);
  return populated.length ? `<dl class="${className}">${populated.map(([label, value]) => `<div><dt>${label}</dt><dd>${text(value)}</dd></div>`).join('')}</dl>` : '';
}
function resourcesMarkup(links, communication) {
  const resources = [...(links || [])];
  if (communication?.apps?.includes('gmail')) resources.push({ url: 'https://mail.google.com/', label: '교육 메일 열기', app: 'Gmail' });
  if (communication?.apps?.includes('google-calendar')) resources.push({ url: 'https://calendar.google.com/', label: '검토 일정 열기', app: 'Google Calendar' });
  const rows = resources.map(({ url: value, label, app }) => {
    const url = externalUrl(value);
    if (!url) return '';
    const workspaceApp = { drive: 'Google Drive', document: 'Google Docs', spreadsheets: 'Google Sheets' };
    const workspaceType = url.hostname === 'drive.google.com' ? 'drive' : url.hostname === 'docs.google.com' && url.pathname.split('/')[1];
    const sourceApp = app || (Object.hasOwn(workspaceApp, workspaceType) && workspaceApp[workspaceType]) ||
      (/^(.+\.)?notion\.(so|site|com)$/.test(url.hostname) ? 'Notion' : url.hostname);
    const fullTitle = String(label || url.hostname);
    const duplicate = ' · ' + sourceApp;
    const title = fullTitle.endsWith(duplicate) ? fullTitle.slice(0, -duplicate.length) : fullTitle;
    return `<li><a href="${escape(url.href)}" target="_blank" rel="noopener noreferrer">
      <span><small>${escape(sourceApp)}</small><strong>${escape(title)}</strong></span><span aria-hidden="true">↗</span>
    </a></li>`;
  }).join('');
  if (!rows && !communication?.reference) return '';
  return `<section class="learner-block" aria-labelledby="learner-resources-title">
    <h2 id="learner-resources-title">배정된 작업 자료</h2>
    ${rows ? `<ul class="learner-resources" role="list">${rows}</ul>` : ''}
    ${communication?.reference ? `<p class="muted small">교육 메일에 회신하거나 검토 일정을 등록할 때 제목에 <strong>${escape(communication.reference)}</strong>를 넣으세요.</p>` : ''}
  </section>`;
}
function focusHeading(preservePosition = false) {
  const heading = root.querySelector('main h1') || root.querySelector('main h2');
  heading?.setAttribute('tabindex', '-1');
  heading?.focus({ preventScroll: preservePosition });
}
async function showAssignments(request = ++state.navigation) {
  const [assignmentResult, courseResult] = await Promise.allSettled([api('assignments'), practiceOnly ? Promise.resolve([]) : api('courses')]);
  if (request !== state.navigation) return;
  const unauthorized = [assignmentResult, courseResult].find(result => result.reason?.status === 401);
  if (unauthorized) throw unauthorized.reason;
  const returning = Boolean(state.selected);
  state.selected = null;
  state.course = null;
  const assignments = (assignmentResult.value || []).flatMap(assignment => {
    if (!embedded || !ojtCode) return [assignment];
    const items = assignment.items.filter(item => item.code === ojtCode);
    return items.length ? [{ ...assignment, items, total: 1, completed: items.filter(item => ['accepted', 'exception_closed'].includes(item.status)).length }] : [];
  });
  const courses = courseResult.value || [];
  const entry = new URL(location.href);
  const requestedCode = embedded ? embeddedCode : entry.searchParams.get('ojt');
  if ((requestedCode !== null || openOnlyPractice) && (embedded ? !embeddedKey : !entry.hash) && assignmentResult.status === 'fulfilled') {
    if (embedded) {
      embeddedCode = null;
      openOnlyPractice = false;
    } else {
      entry.searchParams.delete('ojt');
      history.replaceState(history.state, '', entry);
    }
    const available = assignments.flatMap(assignment => assignment.items
      .filter(item => item.available && (requestedCode === null || item.code === requestedCode))
      .map(item => assignment.id + '/' + item.code));
    if (available.length === 1 && taskKey.test(available[0])) {
      const [key] = available;
      try {
        await showTask(key, request);
        if (request === state.navigation) {
          if (embedded) embeddedKey = key;
          else history.replaceState(history.state, '', new URL('#' + key, entry));
        }
        return;
      } catch (error) {
        if (request !== state.navigation) return;
        if (![404, 409].includes(error.status)) throw error;
      }
    }
  }
  const failed = assignmentResult.status === 'rejected' || courseResult.status === 'rejected';
  const courseList = courses.length || courseResult.status === 'rejected' ? `<section class="learner-block"><h2>공통교육</h2>
    ${courseResult.status === 'rejected' ? '<p class="muted">공통교육을 불러오지 못했어요.</p>' : `<ul class="learner-tasks">${courses.map(course =>
    `<li><span><strong>${escape(course.title)}</strong><br><small>${escape(course.completed)}/${escape(course.total)} 완료</small></span><a class="btn btn-secondary btn-small"
      href="#course/${escape(course.id)}" aria-label="${escape(course.title)} 열기">교육 열기</a></li>`).join('')}</ul>`}</section>` : '';
  const assignmentList = assignments.length || assignmentResult.status === 'rejected' ? `<section class="learner-block learner-assignment-list">
    <h2>배정된 업무 실습</h2>
    ${assignmentResult.status === 'rejected' ? '<p class="muted">업무 실습을 불러오지 못했어요.</p>' : assignments.map(assignment => `<div class="learner-assignment">
      <div class="learner-assignment-summary">
        <strong>${escape(assignment.completed)}/${escape(assignment.total)} 완료</strong>
        ${date(assignment.schedule?.startsAt) ? `<span>시작 ${date(assignment.schedule.startsAt)}</span>` : ''}
        ${date(assignment.schedule?.dueAt) ? `<span>마감 ${date(assignment.schedule.dueAt)}</span>` : ''}
      </div>
      <ul class="learner-tasks learner-assignment-tasks" role="list">${assignment.items.map(item => `<li>
        <span class="learner-assignment-task-name"><small>${escape(item.code)}</small><strong>${escape(item.title)}</strong></span>
        ${statusMarkup(item.status, item.available)}
        ${item.available ? `<a class="btn btn-secondary btn-small" href="#${escape(assignment.id + '/' + item.code)}" aria-label="${escape(item.title)} 열기">과제 열기</a>` : ''}
      </li>`).join('')}</ul></div>`).join('')}</section>` : '';
  const retry = failed ? '<button class="btn btn-secondary" type="button" id="learner-list-retry">다시 불러오기</button>' : '';
  const title = embedded ? '' : '<h1>내 교육</h1>';
  layout(`${title || retry ? `<div class="learner-task-toolbar">${title}${retry}</div>` : ''}
    ${courseList}${assignmentList}${!courseList && !assignmentList ? `<p class="muted">${practiceOnly ? '아직 배정된 업무 실습이 없어요. 교육 담당자가 과제를 배정하면 여기에 표시돼요.' : '아직 배정된 교육이 없어요.'}</p>` : ''}${trainingProfile && !ojtCode && !practiceOnly ? trainingLearnerMarkup(trainingProfile) : ''}`);
  if (!embedded || returning) focusHeading();
}
async function openStart() {
  const key = embedded ? embeddedKey : location.hash.slice(1);
  const request = ++state.navigation;
  const course = courseKey.exec(key);
  if (taskKey.test(key) || course) {
    try {
      if (course) await showCourse(course[1], request);
      else await showTask(key, request);
      return;
    }
    catch (error) {
      if (request !== state.navigation) return;
      if (![403, 404, 409].includes(error.status)) throw error;
      await showAssignments(request);
      if (request === state.navigation) showError('이 교육을 열 수 없어요. 내 교육에서 배정된 항목을 선택해 주세요.');
      return;
    }
  }
  await showAssignments(request);
}
async function showCourse(id, request = ++state.navigation) {
  let course;
  try { course = await api('courses/' + id); }
  catch (error) {
    if (request === state.navigation) throw error;
    return;
  }
  if (request !== state.navigation) return;
  state.selected = 'course/' + id;
  renderCourse(course);
  focusHeading();
}
function renderCourse(course, justCompleted) {
  state.course = course;
  const completed = course.units.filter(unit => unit.completed).length;
  const next = course.units.find(unit => unit.available && !unit.completed);
  const labels = { concepts: '핵심 지식', procedure: '업무 절차', example: '실무 사례' };
  const action = completed === course.units.length ? '공통교육을 완료했어요' : next ? next.title : '교육 자료 상태를 확인해 주세요';
  layout(`<div class="learner-task-toolbar"><a href="#" class="btn btn-plain">← 내 교육</a></div>
    <article class="learner-course"><h1>${escape(course.title)}</h1>
    <section class="learner-current" aria-labelledby="learner-course-action">
      <p class="learner-step-label">${completed}/${course.units.length} 완료</p><h2 id="learner-course-action" tabindex="-1">${escape(action)}</h2>
      ${justCompleted ? `<p>${escape(justCompleted)} 단원을 완료했어요.</p>` : ''}
      ${next ? `<button class="btn btn-primary" type="button" data-open-unit="${escape(next.unitIndex)}">${next.quiz?.lastAttempt?.passed ? '단원 마치기' : '단원 열기'}</button>` : ''}
      ${!next && completed < course.units.length ? '<p>교육 담당자에게 자료 공개 상태를 확인해 주세요.</p>' : ''}
    </section>
    ${course.goal || course.duration ? `<div class="learner-course-intro"><p>${text(course.goal)}</p>${course.duration ? `<p class="small muted">예상 시간 · ${escape(course.duration)}</p>` : ''}</div>` : ''}
    ${course.units.map(unit => `<details class="learner-block learner-material" data-unit="${escape(unit.unitIndex)}" ${unit === next ? 'open' : ''}>
      <summary>${unit.unitIndex + 1}. ${escape(unit.title)}${unit.completed ? ' · 완료' : !unit.available ? ' · 열 수 없음' : ''}</summary>
      ${unit.available ? `${unit.sections.map(section => `<h3>${escape(labels[section.component])}</h3><p>${text(section.text)}</p>`).join('')}
        ${unit.quiz ? quizMarkup([unit.quiz], '이해도 확인') : ''}
        ${unit.completed ? '' : `<form class="learner-unit-form" data-unit-index="${unit.unitIndex}">
          <p class="small error-text learner-form-error" role="alert"></p>
          <button class="btn btn-primary" type="submit" ${unit.quiz && !unit.quiz.lastAttempt?.passed ? 'disabled' : ''}>단원 완료</button>
          ${unit.quiz && !unit.quiz.lastAttempt?.passed ? '<p class="small muted course-complete-hint">이해도 확인을 마치면 단원을 완료할 수 있어요.</p>' : ''}</form>`}
      ` : '<p class="muted">지금은 자료를 열 수 없어요. 교육 담당자에게 확인해 주세요.</p>'}
      </details>`).join('')}</article>`);
  if (justCompleted) root.querySelector('#learner-course-action').focus();
}
async function showTask(key, request = ++state.navigation) {
  let task;
  try { task = await api('assignments/' + key); }
  catch (error) {
    if (request === state.navigation) throw error;
    return;
  }
  if (request !== state.navigation) return;
  const revisiting = key === state.selected;
  const draft = revisiting ? root.querySelector('#learner-question')?.value : '';
  const quizDraft = new Map(revisiting
    ? [...root.querySelectorAll('.learner-quiz-form')].map(form => [form.dataset.unitIndex, {
      open: form.closest('details').open,
      choices: new FormData(form),
    }])
    : []);
  const action = currentAction(task);
  const workflow = task.workflow || {};
  const handoff = task.handoff || {};
  const receiver = handoff.receiver || workflow.handoffRecipient;
  const handoffLocation = task.provider === 'slack' ? '이 과제의 Slack 스레드' :
    task.steps?.find(step => step.stage === 'handoff')?.destination || providerLabels[task.provider];
  const handoffInstruction = handoff.signal || (handoff.pattern && [handoff.pattern, handoff.receiver].filter(Boolean).join(' '));
  const quiz = practiceOnly ? '' : quizMarkup(task.quizzes);
  const requestDetails = propertiesMarkup([
    [workflow.requester && workflow.requester === workflow.reportRecipient ? '요청 및 중간 검토' : '요청자', workflow.requester],
    ['중간 보고 대상', workflow.reportRecipient !== workflow.requester ? workflow.reportRecipient : ''],
    ['결과물', workflow.deliverable],
  ], 'learner-task-facts');
  const schedule = propertiesMarkup([
    ['중간 보고 시각', date(task.reportAt)], ['최종 인계 마감', date(task.deadline)],
  ], 'learner-schedule');
  const handoffDetails = propertiesMarkup([
    ['인수 담당', receiver], ['인계 위치', handoffLocation], ['인계 시작 문구', handoffInstruction],
  ], 'learner-task-facts');
  const taskSteps = stepsMarkup(task, action.stage);
  const workLink = cardLink(task.workUrl, action.label);
  const nextButton = workLink || `<button class="btn btn-primary" type="button" data-focus-section="${taskSteps ? 'learner-steps-title' : 'learner-request-title'}">${taskSteps ? '실습 절차 보기' : '업무 요청 보기'}</button>`;
  state.selected = key;
  state.course = null;
  layout(`<div class="learner-task-toolbar"><a href="#" class="btn btn-plain">${practiceOnly ? '← 배정 목록' : '← 내 교육'}</a><button type="button" class="btn btn-plain" id="learner-refresh">진행 새로고침</button></div>
  <div class="learner-grid ${task.mentorEnabled ? '' : 'learner-grid-wide'}">
    <article class="learner-task">
      <header class="learner-task-header">
        <div class="learner-task-meta"><span>${escape(task.code)}</span>${statusMarkup(task.status)}</div>
        <h1>${escape(task.title)}</h1>
        ${schedule}
      </header>
      <section class="learner-current" aria-labelledby="learner-current-title">
        <div class="learner-current-copy"><p class="learner-step-label">지금 할 일</p>
          <h2 id="learner-current-title">${escape(action.title)}</h2><p>${text(action.body)}</p>
          ${workLink ? '' : '<p class="small muted">배정된 업무앱 링크를 확인할 수 없어요.</p>'}
        </div>
        ${nextButton}
      </section>
      ${task.feedback ? `<section class="learner-feedback" aria-labelledby="learner-feedback-title"><h2 id="learner-feedback-title">받은 검토 의견</h2><p>${text(task.feedback)}</p></section>` : ''}
      <section class="learner-block" aria-labelledby="learner-request-title">
        <h2 id="learner-request-title">업무 요청</h2><p>${text(task.brief)}</p>
        ${requestDetails}
        ${task.conditions ? propertiesMarkup([['실습 조건', task.conditions]], 'learner-task-facts') : ''}
      </section>
      ${resourcesMarkup(task.trainingLinks, task.communication)}
      ${task.simulations?.length ? '<section class="learner-block"><h2>교육용 사내시스템 실습</h2><div class="row-actions">' +
        task.simulations.map(simulation => '<button type="button" class="btn btn-secondary" data-air-premia-simulation="' +
          escape(simulation.id) + '" data-simulation-mode="' + escape(simulation.mode) + '">' + escape(simulation.label) + '</button>').join('') +
        '</div></section>' : ''}
      ${taskSteps}
      ${task.starter ? `<details class="learner-block learner-template"><summary>작업본 양식</summary><p>${text(task.starter)}</p></details>` : ''}
      ${handoffDetails || task.rubric?.length ? `<section class="learner-block" aria-labelledby="learner-handoff-title">
        <h2 id="learner-handoff-title">최종 인계</h2>
        ${handoffDetails}
        ${task.rubric?.length ? `<h3>검토 기준</h3><ul class="learner-rubric">${task.rubric.map(rule => `<li>${escape(rule)}</li>`).join('')}</ul>` : ''}
      </section>` : ''}
      ${task.course?.units?.length ? `<section class="learner-block"><h2>교육 자료</h2>
        ${task.course.units.map(unit => `<details class="learner-material"><summary>${escape(unit.title)}</summary>${unit.sections.map(section => `<p>${text(section.text)}</p>`).join('')}</details>`).join('')}
      </section>` : ''}
      ${quiz ? `<section class="learner-block"><h2>이해도 확인</h2>${quiz}</section>` : ''}
    </article>
    ${task.mentorEnabled ? `<aside class="learner-panel" aria-labelledby="learner-mentor-title"><div class="learner-panel-title"><h2 id="learner-mentor-title">사수 안내</h2><button class="btn btn-plain" id="learner-toggle" aria-controls="learner-chat" aria-expanded="${state.mentorOpen}">${state.mentorOpen ? '닫기' : '열기'}</button></div>
      <div id="learner-chat" ${state.mentorOpen ? '' : 'hidden'}>
        <div id="learner-turns" class="learner-turns" role="log" aria-label="사수 대화" tabindex="0">${task.turns?.length ? turnsMarkup(task.turns) : '<p class="muted small">자료를 어디서 확인하는지, 다음에 무엇을 할지 물어보세요.</p>'}</div>
        <form id="learner-question-form"><label for="learner-question">질문</label><textarea id="learner-question" name="question" required maxlength="1200">${escape(draft)}</textarea>
          <p class="small error-text learner-form-error" role="alert"></p><button class="btn btn-secondary" type="submit">질문 보내기</button></form>
      </div>
    </aside>` : ''}
  </div>`);
  const transcript = root.querySelector('#learner-turns');
  if (transcript) transcript.scrollTop = transcript.scrollHeight;
  for (const form of root.querySelectorAll('.learner-quiz-form')) {
    const saved = quizDraft.get(form.dataset.unitIndex);
    if (!saved) continue;
    form.closest('details').open = saved.open;
    for (const input of form.querySelectorAll('input[type=radio]')) {
      input.checked = saved.choices.get(input.name) === input.value;
    }
  }
  focusHeading(revisiting);
}
function showError(message, form) {
  const status = (form?.isConnected && form.querySelector('.learner-form-error')) || root.querySelector('#learner-status');
  if (status) status.textContent = message;
  else layout(`<h1>입사자 교육</h1><p>${escape(message)}</p>`);
}
async function run(action, form) {
  try { await action(); }
  catch (error) {
    if (form && !form.isConnected) return;
    if (error.status === 401 && state.authenticated) {
      Object.assign(state, { authenticated: false, codeSent: false, selected: null, course: null });
      state.navigation++;
      login(true);
      showError('로그인이 만료됐어요. 이메일로 다시 로그인해 주세요.');
    } else showError(error.message, form);
  }
}
root.addEventListener('click', event => {
  if (event.target.closest('.skip-link')) {
    event.preventDefault();
    root.querySelector('#learner-main')?.focus();
    return;
  }
  const anchor = embedded && event.target.closest('a[href^="#"]');
  if (anchor) {
    event.preventDefault();
    embeddedKey = anchor.getAttribute('href').slice(1);
    void run(openStart);
    return;
  }
  const target = event.target.closest('button');
  if (!target) return;
  if (target.dataset.airPremiaSimulation) return openTrainingSimulation(root, target.dataset.airPremiaSimulation, escape, target, target.dataset.simulationMode);
  if (target.dataset.focusSection) {
    const heading = root.querySelector('#' + target.dataset.focusSection);
    heading?.setAttribute('tabindex', '-1');
    heading?.focus();
  }
  if (target.id === 'learner-list-retry') {
    target.disabled = true;
    void run(showAssignments).finally(() => { target.disabled = false; });
  }
  if (target.dataset.openUnit !== undefined) {
    const unit = [...root.querySelectorAll('[data-unit]')].find(item => item.dataset.unit === target.dataset.openUnit);
    if (!unit) return;
    unit.open = true;
    const completion = unit.querySelector('.learner-unit-form button:enabled');
    (target.textContent === '단원 마치기' && completion ? completion : unit.querySelector('summary')).focus();
  }
  if (target.id === 'learner-refresh' && state.selected) {
    if (root.querySelector('form[aria-busy=true]')) return;
    target.disabled = true;
    void run(openStart).finally(() => { target.disabled = false; });
  }
  if (target.id === 'learner-change-email') { state.codeSent = false; login(true); }
  if (target.id === 'learner-toggle') {
    state.mentorOpen = !state.mentorOpen;
    root.querySelector('#learner-chat').hidden = !state.mentorOpen;
    target.setAttribute('aria-expanded', String(state.mentorOpen));
    target.textContent = state.mentorOpen ? '닫기' : '열기';
  }
  if (target.id === 'learner-logout') void run(async () => {
    await api('logout', {});
    Object.assign(state, { authenticated: false, codeSent: false, email: '', selected: null, course: null });
    state.navigation++;
    embeddedKey = entryKey;
    embeddedCode = ojtCode;
    openOnlyPractice = embedded && practiceOnly && !ojtCode;
    trainingProfile = null;
    login(true);
  });
}, { signal: lifetime.signal });
if (!embedded) window.addEventListener('hashchange', () => { if (state.authenticated) void run(openStart); }, { signal: lifetime.signal });
root.addEventListener('submit', event => {
  if (event.target.closest('dialog')) return;
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('[type=submit]');
  if (button.disabled) return;
  const localError = form.querySelector('.learner-form-error');
  if (localError) localError.textContent = '';
  const label = button.textContent;
  button.disabled = true;
  button.textContent = form.id === 'learner-question-form' ? '답변 기다리는 중…' : '확인 중…';
  form.setAttribute('aria-busy', 'true');
  void run(async () => {
    try {
      if (form.id === 'learner-login') {
        if (!state.codeSent) {
          await api('login/code', data); state.email = data.email; state.codeSent = true; login(true);
          root.querySelector('#learner-code').focus();
        } else { await api('login', data); state.authenticated = true; await openLearnerSession(); }
      } else if (form.id === 'learner-question-form') {
        const key = state.selected;
        const turn = await api('assignments/' + key + '/mentor', data);
        if (!form.isConnected || state.selected !== key) return;
        const turns = root.querySelector('#learner-turns');
        if (!turns.querySelector('.learner-dialogue')) turns.replaceChildren();
        turns.insertAdjacentHTML('beforeend', turnsMarkup([turn]));
        turns.scrollTop = turns.scrollHeight;
        form.reset();
        form.querySelector('textarea').focus({ preventScroll: true });
      } else if (form.classList.contains('learner-quiz-form')) {
        const key = state.selected;
        const course = courseKey.exec(key);
        const unitIndex = Number(form.dataset.unitIndex);
        const answers = Object.fromEntries(Object.entries(data).map(([id, choice]) => [id, Number(choice)]));
        const result = await api((course ? 'courses/' + course[1] : 'assignments/' + key) + '/quiz', { unitIndex, answers });
        if (!form.isConnected || state.selected !== key) return;
        form.querySelector('.learner-quiz-result').textContent = `${result.correct}/${result.total}문항 정답 · ${result.passed ? '이해도 확인 완료' : '교육 자료를 확인하고 다시 풀어보세요.'}`;
        const quiz = state.course?.units.find(unit => unit.unitIndex === unitIndex)?.quiz;
        if (quiz) quiz.lastAttempt = result;
        const completion = form.closest('.learner-material')?.querySelector('.learner-unit-form');
        if (completion) {
          completion.querySelector('button').disabled = !result.passed;
          const hint = completion.querySelector('.course-complete-hint');
          if (hint) hint.hidden = result.passed;
          const action = root.querySelector('[data-open-unit]');
          if (Number(action?.dataset.openUnit) === unitIndex) action.textContent = result.passed ? '단원 마치기' : '단원 열기';
        }
      } else if (form.classList.contains('learner-unit-form')) {
        const course = courseKey.exec(state.selected);
        if (!course || !state.course) return;
        const request = state.navigation;
        const unitIndex = Number(form.dataset.unitIndex);
        const result = await api('courses/' + course[1] + '/complete', { unitIndex });
        if (!form.isConnected || request !== state.navigation || !result.completed) return;
        const unit = state.course.units.find(item => item.unitIndex === unitIndex);
        if (!unit) return;
        unit.completed = true;
        renderCourse(state.course, unit.title);
      }
    } finally {
      button.disabled = false;
      button.textContent = label;
      form.removeAttribute('aria-busy');
    }
  }, form);
}, { signal: lifetime.signal });
void run(async () => {
  const session = await api('session');
  airPremia = session.airPremia === true;
  state.authenticated = session.authenticated;
  if (session.authenticated) await openLearnerSession();
  else login(session.configured);
});
return () => { state.navigation++; lifetime.abort(); };
}

if (document.getElementById('learner-app')) mountLearner(document);
