const modeLabels = {
  attendance: '근태 정정',
  leave: '휴가 신청',
  certificate: '재직증명서 신청',
};

const leaveUnits = ['하루 연차', '오전 반차', '오후 반차'];
const leaveDebits = { '하루 연차': 1, '오전 반차': 0.5, '오후 반차': 0.5 };
const languages = ['국문', '영문'];
const certificatePurposes = ['금융기관 제출', '기관 제출', '개인 확인'];
const leaveBalance = 12;
const attendanceDate = '2026-12-02';
const leaveDate = '2026-12-11';

function receipt(mode, values, escape) {
  let correction = '';
  const details = [];
  let title;
  let number;
  let actor;
  let status;
  let next;
  if (mode === 'attendance') {
    correction = values.clockOut !== '18:10' ? '마감 인수인계에 기록된 퇴근 시각 18:10을 입력하세요.' : '';
    if (!correction && !values.attendanceReason?.trim()) correction = '퇴근 기록이 누락된 경위를 적으세요.';
    title = '근태 정정 요청 접수';
    number = 'HR-AT-261204-005';
    actor = '공항서비스팀 근태 담당';
    status = '근태 확인 대기';
    next = '근태 담당자가 인수인계 기록을 확인한 뒤 12월 2일 근태 기록에 반영해요.';
    details.push(['정정 요청', `${attendanceDate} · 퇴근 ${escape(values.clockOut ?? '')}`]);
  } else if (mode === 'leave') {
    const debit = leaveDebits[values.leaveUnit];
    if (values.leaveDate !== leaveDate || values.leaveUnit !== '오후 반차') {
      correction = '근무표에서 인수인계가 끝나는 12월 11일 오후를 확인하고 오후 반차로 수정하세요.';
    }
    title = '휴가 신청 접수';
    number = 'HR-LV-261204-012';
    actor = '공항서비스팀장';
    status = '팀장 승인 대기';
    next = '팀장 승인 후 연차 잔여 일수와 근무표에 반영돼요.';
    details.push(['신청 일정', `${escape(values.leaveDate ?? '')} · ${escape(values.leaveUnit ?? '')}`]);
    details.push(['승인 후 예상 잔여', `${leaveBalance - debit}일`]);
  } else {
    if (values.language !== '영문' || values.purpose !== '기관 제출') {
      correction = '교육기관 제출 안내를 확인하고 발급 언어와 제출 용도를 수정하세요.';
    }
    title = '재직증명서 신청 접수';
    number = 'HR-CE-261204-009';
    actor = '피플팀 증명서 담당';
    status = '발급 확인 대기';
    next = '피플팀 발급이 끝나면 신청 내역에서 다운로드할 수 있어요.';
    details.push(['신청 내역', `재직증명서 · ${escape(values.language ?? '')} · ${escape(values.purpose ?? '')}`]);
  }
  if (correction) {
    return `<section class="training-receipt" role="status" data-training-result data-training-state="needs-correction">
      <h4>신청 내용을 확인해 주세요</h4><p>${correction}</p>
    </section>`;
  }
  return `<section class="training-receipt" role="status" data-training-result data-training-state="accepted">
    <h4>${title}</h4>
    <dl class="training-ledger">
      <div><dt>실습 접수번호</dt><dd>${number}</dd></div>
      <div><dt>상태</dt><dd>${status}</dd></div>
      <div><dt>다음 담당자</dt><dd>${actor}</dd></div>
      ${details.map(([label, detail]) => `<div><dt>${label}</dt><dd>${detail}</dd></div>`).join('')}
    </dl>
    <p>${next}</p>
  </section>`;
}

export function hrPractice({ values = {}, submitted = false, escape }) {
  const mode = Object.hasOwn(modeLabels, values.type) ? values.type : 'attendance';
  const value = name => escape(values[name] ?? '');
  const options = (name, labels) => labels.map(label => `<option${values[name] === label ? ' selected' : ''}>${label}</option>`).join('');
  const inactive = name => mode !== name ? ' hidden disabled' : '';
  const result = name => submitted && mode === name ? receipt(mode, values, escape) : '';

  return `
    <div class="field">
      <label for="training-hr-mode">실습 업무</label>
      <select id="training-hr-mode" name="type">
        ${Object.entries(modeLabels).map(([name, label]) => `<option value="${name}"${mode === name ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>

    <fieldset class="training-mode" data-training-mode="attendance"${inactive('attendance')}>
      <legend>출퇴근 기록</legend>
      <section class="training-case">
        <h4>공항서비스팀 카운터 지원 근무</h4>
        <p>서하늘 님의 12월 2일 퇴근 기록이 비어 있어요. 마감 인수인계를 확인하고 정정 요청을 보내세요.</p>
        <div class="training-table-wrap">
          <table class="training-table">
            <caption>12월 2일 출퇴근 기록</caption>
            <thead><tr><th scope="col">근무일</th><th scope="col">출근</th><th scope="col">퇴근</th></tr></thead>
            <tbody><tr><td>2026.12.02</td><td>09:02</td><td><strong class="training-flag">기록 누락</strong></td></tr></tbody>
          </table>
        </div>
        <details><summary>마감 인수인계 확인</summary><p>체크인 카운터 마감 인수인계 18:10 완료. 직원이 퇴근 등록을 누락했어요.</p></details>
      </section>
      ${result('attendance')}
      <div class="training-field-grid">
        <div class="field">
          <label for="training-clock-out">정정할 퇴근 시각</label>
          <input id="training-clock-out" type="time" name="clockOut" min="09:03" value="${value('clockOut')}" required>
        </div>
        <div class="field">
          <label for="training-attendance-reason">정정 사유</label>
          <input id="training-attendance-reason" name="attendanceReason" value="${value('attendanceReason')}" maxlength="100" required>
        </div>
      </div>
      <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">정정 요청</button></div>
    </fieldset>

    <fieldset class="training-mode" data-training-mode="leave"${inactive('leave')}>
      <legend>연차 신청서</legend>
      <section class="training-case">
        <h4>12월 11일 카운터 지원 근무</h4>
        <p>오전 카운터 근무와 인수인계를 마치고 해당일 오후에 휴가를 사용하려고 해요. 근무표와 연차 잔여를 확인한 뒤 신청하세요.</p>
        <dl class="training-ledger">
          <div><dt>연차 잔여</dt><dd>${leaveBalance}일</dd></div>
          <div><dt>12월 11일 오전</dt><dd>인천공항 카운터 지원</dd></div>
          <div><dt>12월 11일 오후</dt><dd>인수자 배정 완료</dd></div>
        </dl>
      </section>
      ${result('leave')}
      <div class="training-field-grid">
        <div class="field">
          <label for="training-leave-date">휴가 날짜</label>
          <input id="training-leave-date" name="leaveDate" type="date" min="2026-12-04" value="${value('leaveDate')}" required>
        </div>
        <div class="field">
          <label for="training-leave-unit">사용 단위</label>
          <select id="training-leave-unit" name="leaveUnit" required>
            <option value="">사용 단위 선택</option>
            ${options('leaveUnit', leaveUnits)}
          </select>
        </div>
      </div>
      <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">휴가 신청</button></div>
    </fieldset>

    <fieldset class="training-mode" data-training-mode="certificate"${inactive('certificate')}>
      <legend>증명서 발급 신청서</legend>
      <section class="training-case">
        <h4>공항서비스 해외 연수 과정 등록</h4>
        <p>외부 교육기관에서 재직 사실을 확인할 수 있는 영문 서류를 요청했어요. 피플팀에 재직증명서 발급을 신청하세요.</p>
      </section>
      ${result('certificate')}
      <div class="training-field-grid">
        <div class="field">
          <label for="training-certificate-language">발급 언어</label>
          <select id="training-certificate-language" name="language" required>
            <option value="">발급 언어 선택</option>
            ${options('language', languages)}
          </select>
        </div>
        <div class="field">
          <label for="training-certificate-purpose">제출 용도</label>
          <select id="training-certificate-purpose" name="purpose" required>
            <option value="">제출 용도 선택</option>
            ${options('purpose', certificatePurposes)}
          </select>
        </div>
      </div>
      <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">증명서 신청</button></div>
    </fieldset>`;
}
