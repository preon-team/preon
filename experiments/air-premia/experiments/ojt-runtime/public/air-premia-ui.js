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
    if (active.some(connection => providers.includes(connection.provider))) return '연결됨';
    if (providers.some(id => authorized[id])) return '계정 승인됨';
    return '';
  };
  const status = program => {
    if (program.type === 'simulation') return '화면 체험';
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
  return `<section class="section air-premia-config" aria-labelledby="air-premia-admin-title">
    <div class="section-heading"><h2 id="air-premia-admin-title">에어프레미아 공통 OJT</h2></div>
    <p class="muted">설정에서 선택한 교육 항목과 연결한 업무앱을 보여줘요.</p>
    ${programGroup('업무앱', [...selected.filter(program => program.type === 'api'), ...otherApps])}
    ${programGroup('교육용 화면', selected.filter(program => program.type === 'simulation'))}
    <section class="air-premia-sample">
      <h3>${airPremiaBrief.title}</h3><p class="muted">${airPremiaBrief.description}</p>
      ${materials ? `<p>교육 계정 ${escape(materials.account)} · 폴더 ${materials.folders.length}개 준비</p><div class="row-actions">
        ${safeLink(materials.rootUrl, 'Google 교육 폴더')}${materials.reportUrl ? safeLink(materials.reportUrl, '보고서 양식') : ''}${materials.datasetUrl ? safeLink(materials.datasetUrl, '합성 데이터') : ''}</div>` : ''}
      <div class="row-actions">${authorized['google-training'] && info.selected.includes('google') ? '<button class="btn btn-primary" data-action="air-premia-prepare" type="button">Drive·Docs·Sheets 실습 자료 준비</button>' : ''}
      ${materials?.reportUrl && materials?.datasetUrl ? '<button class="btn btn-secondary" data-action="air-premia-assign" type="button">교육용 입사자에게 과제 배정</button>' : ''}</div>
      ${info.selected.includes('notion') && authorized.notion ? `<div class="row-actions"><button class="btn btn-secondary" data-action="air-premia-notion" type="button">Notion 보고 가이드 준비</button>
        ${info.notionGuide ? safeLink(info.notionGuide.url, 'Notion 보고 가이드 열기') : ''}</div>` : ''}
      ${info.slackChannelSetup && info.selected.includes('slack') && authorized.slack ? '<div class="row-actions"><button class="btn btn-secondary" data-action="air-premia-slack" type="button">Slack 비공개 교육 채널 준비</button></div>' : ''}
    </section>
  </section>`;
}

export function trainingLearnerMarkup(profile) {
  const programs = airPremiaPrograms.filter(program => profile.selected.includes(program.id));
  const names = new Map(programs.map(program => [program.id, program.name]));
  const demos = programs.filter(program => program.type === 'simulation');
  return `<section class="learner-block" aria-label="에어프레미아 실습 프로그램">
    <h2>에어프레미아 실습 프로그램</h2>
    <p class="muted">업무앱 링크와 제출 위치는 배정된 과제에서 확인하세요.</p>
    <details class="details"><summary>통합 실습 예시 · ${airPremiaBrief.title}</summary>
      <p>${airPremiaBrief.description}</p><ol>${profile.brief.steps.map(step => `<li><strong>${names.get(step.app)}</strong> · ${step.label}</li>`).join('')}</ol>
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
      select.value = button.dataset.trainingSwitch;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      showMode();
    }
  });
  dialog.addEventListener('input', () => {
    for (const receipt of dialog.querySelectorAll('[data-training-result], [role="status"]')) receipt.remove();
  });
  dialog.addEventListener('submit', event => {
    event.preventDefault();
    event.stopPropagation();
    const values = Object.fromEntries([...new FormData(event.target)].map(([name, value]) =>
      [name, typeof value === 'string' ? value : value.name]));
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
