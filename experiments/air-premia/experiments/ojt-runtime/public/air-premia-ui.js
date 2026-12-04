import { airPremiaPrograms, airPremiaBrief } from './air-premia-profile.js';

import { sapPractice } from './training-sap.js';
import { hrPractice } from './training-hr.js';
import { groupwarePractice } from './training-groupware.js';

const simulations = {
  sap: sapPractice,
  ehr: hrPractice,
  groupware: groupwarePractice,
};

export function trainingAdminMarkup(info, setup, authorized, connections, companyApps, escape, safeLink, providerName) {
  const programProviders = id => {
    if (['google-docs', 'google-sheets', 'google'].includes(id)) return ['google-training', 'google'];
    if (['gmail', 'google-calendar'].includes(id)) return [id, 'google-training-comms'];
    return [id];
  };
  const active = connections.filter(connection => connection.status === 'active');
  const connectionStatus = providers => {
    if (active.some(connection => providers.includes(connection.provider) && connection.capabilities?.sourceRead)) return '자료 확인됨';
    if (providers.some(id => authorized[id])) return '계정 승인됨';
    return '';
  };
  const status = program => {
    if (program.type === 'simulation') return '화면 체험';
    if ((program.id === 'google' && info.materials?.rootUrl) ||
      (program.id === 'google-docs' && info.materials?.reportUrl) ||
      (program.id === 'google-sheets' && info.materials?.datasetUrl)) return '실습 자료 준비됨';
    const providers = programProviders(program.id);
    return connectionStatus(providers) ||
      (providers.some(id => setup.documentOAuth?.[id]) || (program.id === 'slack' && setup.slackOAuthConfigured)
        ? '연결 가능' : '연결 설정 필요');
  };
  const materials = info.materials;
  const trainingProviders = new Set(airPremiaPrograms.filter(program => program.type === 'api').flatMap(program => programProviders(program.id)));
  const selected = airPremiaPrograms.filter(program => info.selected.includes(program.id) ||
    (program.type === 'api' && (companyApps.includes(program.id) || connectionStatus([program.id]))));
  const otherApps = [...new Set([...companyApps, ...Object.keys(authorized), ...active.map(connection => connection.provider)])]
    .filter(id => !trainingProviders.has(id) && providerName(id) !== id)
    .map(id => ({ id, name: providerName(id), use: '교육용 업무앱', type: 'api' }));
  const programGroup = (label, programs) => `<section class="air-premia-programs" aria-label="${label}">
    <h3>${label}</h3>
    ${programs.length ? `<div class="air-premia-grid">${programs.map(program => `<div class="air-premia-program">
      <span><strong>${escape(program.name)}</strong><small>${escape(program.use)}</small></span>
      ${program.type === 'simulation' ? `<button type="button" class="btn btn-secondary btn-small air-premia-practice-open" data-air-premia-simulation="${program.id}" aria-label="${escape(program.name)} 열기">체험하기</button>` : `<small class="air-premia-state">${status(program)}</small>`}
    </div>`).join('')}</div>` : '<p class="muted small">선택된 항목이 없어요.</p>'}
  </section>`;
  const pilot = info.pilot;
  const materialsReady = materials?.reportUrl && materials?.datasetUrl;
  const canPrepare = authorized['google-training'] && info.selected.includes('google');
  const next = pilot ? {
    label: pilot.pendingReview ? '최종 인계 검토' : '교육 현황 보기',
    help: pilot.pendingReview ? '입사자가 넘긴 최신 작업본과 수정 기록을 확인하세요.'
      : pilot.status === 'completed' ? '교육 담당자의 검토가 끝났어요.' : 'Slack 스레드에서 중간 보고와 최종 인계를 기다리고 있어요.',
    action: 'data-action="navigate" data-view="status"',
  } : materialsReady ? {
    label: '교육용 입사자에게 과제 배정',
    help: '지정한 비공개 Slack 스레드에서 입사자가 선임 요청을 확인해요.',
    action: 'data-action="air-premia-assign"',
  } : canPrepare ? {
    label: 'Drive·Docs·Sheets 실습 자료 준비',
    help: '교육 계정에 제출 폴더와 합성 문의 데이터, 빈 보고서 양식을 만들어요.',
    action: 'data-action="air-premia-prepare"',
  } : {
    label: '업무앱 연결 및 설정',
    help: 'Slack 교육 채널과 Google 교육 계정을 먼저 준비하세요.',
    action: 'data-action="settings"',
  };
  return `<section class="section air-premia-config" aria-labelledby="air-premia-admin-title">
    <section class="air-premia-sample" aria-label="지금 할 일">
      <div class="air-ojt-next-copy">
        <p class="air-ojt-action-label">지금 할 일${pilot ? ` <span>${pilot.completed}/${pilot.total} 완료</span>` : ''}</p>
        <h2 id="air-premia-admin-title">${airPremiaBrief.title}</h2>
        <p>${next.help}</p>
      </div>
      <button class="btn btn-primary" type="button" ${next.action}${info.preparing && next.action.includes('air-premia-prepare') ? ' disabled' : ''}>${next.label}</button>
    </section>
    <section class="air-ojt-process" aria-labelledby="air-ojt-process-title">
      <h3 id="air-ojt-process-title">입사자는 이렇게 진행해요</h3>
      <ol>
        <li><strong>요청 확인</strong><span>Slack에서 선임 요청을 받고 Notion의 VOC 기록을 읽어요.</span></li>
        <li><strong>초안과 중간 보고</strong><span>Sheets로 검산하고 Docs 초안을 같은 스레드에 공유해요.</span></li>
        <li><strong>피드백 반영과 인계</strong><span>수정 기록과 최신본을 교육 담당자에게 넘겨요.</span></li>
      </ol>
    </section>
    <details class="details air-ojt-preparation">
      <summary>교육 자료와 교육 채널</summary>
      <div class="row-actions">
        ${materials ? `${safeLink(materials.rootUrl, 'Drive 교육 폴더')}${materials.reportUrl ? safeLink(materials.reportUrl, 'Docs 보고서 양식') : ''}${materials.datasetUrl ? safeLink(materials.datasetUrl, 'Sheets 합성 데이터') : ''}` : ''}
        ${canPrepare && (pilot || materialsReady) ? '<button class="btn btn-secondary" data-action="air-premia-prepare" type="button">실습 자료 확인·준비</button>' : ''}
        ${info.selected.includes('notion') && authorized.notion ? '<button class="btn btn-secondary" data-action="air-premia-notion" type="button">Notion VOC 가이드 준비</button>' : ''}
        ${info.notionGuide ? safeLink(info.notionGuide.url, 'Notion VOC 가이드 열기') : ''}
        ${info.slackChannelSetup && info.selected.includes('slack') && authorized.slack ? '<button class="btn btn-secondary" data-action="air-premia-slack" type="button">Slack 비공개 교육 채널 준비</button>' : ''}
      </div>
    </details>
    ${programGroup('업무앱', [...selected.filter(program => program.type === 'api'), ...otherApps])}
    ${programGroup('사내 시스템 실습', selected.filter(program => program.type === 'simulation'))}
  </section>`;
}

export function trainingLearnerMarkup(profile) {
  const programs = airPremiaPrograms.filter(program => profile.selected.includes(program.id));
  const names = new Map(programs.map(program => [program.id, program.name]));
  const demos = programs.filter(program => program.type === 'simulation');
  return `<section class="learner-block" aria-label="에어프레미아 실습 프로그램">
    <h2>에어프레미아 실습 프로그램</h2>
    <p class="muted">실제 업무앱 위치는 배정 카드에서 열 수 있어요.</p>
    <details class="details"><summary>업무앱을 사용하는 순서</summary>
      <p>${airPremiaBrief.description}</p><ol class="air-ojt-tool-steps">${profile.brief.steps.map(step => {
        const format = airPremiaBrief.steps.find(entry => entry.app === step.app);
        return `<li><strong>${names.get(step.app) || ''} · ${format?.label || ''}</strong>
          ${format ? `<span>${format.destination}${format.optional ? ' · 필요할 때' : ''}</span><p>${format.instruction}</p>` : ''}</li>`;
      }).join('')}</ol>
    </details>
    ${demos.length ? `<div class="row-actions">${demos.map(program => `<button type="button" class="btn btn-secondary" data-air-premia-simulation="${program.id}">${program.name}</button>`).join('')}</div>` : ''}
  </section>`;
}

export function openTrainingSimulation(scope, id, escape, trigger) {
  const practice = simulations[id];
  const program = airPremiaPrograms.find(item => item.id === id);
  if (!program || typeof practice !== 'function' || scope.querySelector('.training-simulation[open]')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'training-simulation';
  dialog.dataset.system = id;
  dialog.setAttribute('aria-labelledby', 'air-premia-simulation-title');
  scope.append(dialog);
  const drafts = new Map();

  function formValues(form) {
    return Object.fromEntries([...new FormData(form)].map(([name, value]) =>
      [name, typeof value === 'string' ? value : value.name]));
  }

  function showMode() {
    const select = dialog.querySelector('[name="type"]');
    const mode = select.value;
    for (const button of dialog.querySelectorAll('[data-training-switch]')) {
      button.setAttribute('aria-pressed', String(button.dataset.trainingSwitch === mode));
    }
    dialog.querySelector('.practice-title').textContent = select.selectedOptions[0].text;
    for (const group of dialog.querySelectorAll('[data-training-mode]')) {
      group.hidden = group.dataset.trainingMode !== mode;
      group.disabled = group.hidden;
    }
  }

  function render(values = {}, submitted = false) {
    const heading = { sap: '구매·정산 업무', ehr: '임직원 셀프서비스', groupware: '사내 업무 포털' }[id];
    dialog.innerHTML = `<div class="practice-frame">
      <header class="practice-top">
        <div>
          <p class="practice-context">${heading}</p>
          <h2 id="air-premia-simulation-title">${escape(program.name)}</h2>
        </div>
        <div class="practice-top-actions"><span>교육용</span><button type="button" class="close-button" aria-label="닫기">×</button></div>
      </header>
      <div class="practice-layout">
        <div class="practice-navigation">
          ${id === 'ehr' ? '<div class="practice-profile"><strong>서하늘 님</strong><span>연차 잔여 <b>12일</b></span></div>' : ''}
          ${id === 'groupware' ? '<div class="practice-profile"><strong>서하늘</strong><span>공항 여객서비스</span></div>' : ''}
          <nav class="practice-switches" aria-label="실습 업무"></nav>
        </div>
        <section class="practice-workspace" aria-labelledby="practice-active-title">
          <h3 class="practice-title" id="practice-active-title"></h3>
          <form autocomplete="off">${practice({ values, submitted, escape })}</form>
        </section>
      </div>
    </div>`;
    const select = dialog.querySelector('[name="type"]');
    const navigation = dialog.querySelector('.practice-switches');
    for (const option of select.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.trainingSwitch = option.value;
      button.textContent = option.text;
      navigation.append(button);
    }
    showMode();
  }

  dialog.addEventListener('click', event => {
    if (event.target.closest('.close-button')) {
      dialog.close();
      return;
    }
    const button = event.target.closest('[data-training-switch]');
    if (!button) return;
    const select = dialog.querySelector('[name="type"]');
    if (select.value !== button.dataset.trainingSwitch) {
      const current = drafts.get(select.value);
      drafts.set(select.value, { values: formValues(dialog.querySelector('form')), submitted: current?.submitted || false });
      const next = drafts.get(button.dataset.trainingSwitch);
      render(next?.values || { type: button.dataset.trainingSwitch }, next?.submitted || false);
      dialog.querySelector('[aria-pressed="true"]')?.focus();
    }
  });
  dialog.addEventListener('input', () => {
    const mode = dialog.querySelector('[name="type"]').value;
    drafts.delete(mode);
    for (const receipt of dialog.querySelectorAll('[data-training-result], [role="status"]')) receipt.remove();
  });
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    event.stopPropagation();
    const values = formValues(event.target);
    drafts.set(values.type, { values, submitted: true });
    render(values, true);
    const receipt = dialog.querySelector('[role="status"]');
    if (receipt) {
      receipt.tabIndex = -1;
      receipt.focus();
    }
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger?.isConnected) trigger.focus();
  }, { once: true });
  render();
  dialog.showModal();
}
