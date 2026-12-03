const modeLabels = {
  attendance: '근태 기록',
  leave: '휴가 신청',
  certificate: '증명서 신청',
};

export function hrPractice({ values = {}, submitted = false, escape }) {
  const mode = Object.hasOwn(modeLabels, values.type) ? values.type : 'attendance';
  const value = name => escape(values[name] ?? '');
  const option = (name, label) => `<option${values[name] === label ? ' selected' : ''}>${label}</option>`;
  const inactive = name => mode !== name ? ' hidden disabled' : '';
  const receipts = {
    attendance: ['근태 정정 요청 접수', `12월 2일 퇴근 ${value('clockOut')} · 교육 담당 확인 대기`],
    leave: ['휴가 신청 접수', `${value('leaveDate')} · ${value('leaveUnit')} · 팀장 승인 대기`],
    certificate: ['증명서 신청 접수', `재직증명서 · ${value('language')} · ${value('purpose')} · 피플팀 확인 대기`],
  };
  const [receiptTitle, receiptDetail] = receipts[mode];

  return `
    <div class="field">
      <label for="training-hr-mode">실습 업무</label>
      <select id="training-hr-mode" name="type">
        ${Object.entries(modeLabels).map(([name, label]) => `<option value="${name}"${mode === name ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>

    <fieldset class="training-mode" data-training-mode="attendance"${inactive('attendance')}>
      <legend>근태 기록 확인 및 정정</legend>
      <p class="muted small">교육용 직원 서하늘의 근태 기록에서 누락된 퇴근 시간을 확인하세요.</p>
      <dl class="training-summary">
        <div><dt>근무일</dt><dd>12월 2일</dd></div>
        <div><dt>출근</dt><dd>09:02</dd></div>
        <div><dt>퇴근</dt><dd>기록 누락</dd></div>
      </dl>
      <div class="field">
        <label for="training-clock-out">정정할 퇴근 시간</label>
        <input id="training-clock-out" type="time" name="clockOut" min="09:02" value="${value('clockOut')}" required>
      </div>
      <div class="field">
        <label for="training-attendance-reason">정정 사유</label>
        <input id="training-attendance-reason" name="attendanceReason" value="${value('attendanceReason')}" placeholder="예: 퇴근 기록을 빠뜨렸어요" maxlength="100" required>
      </div>
      <div class="row-actions"><button type="submit" class="btn btn-primary">정정 요청</button></div>
    </fieldset>

    <fieldset class="training-mode" data-training-mode="leave"${inactive('leave')}>
      <legend>연차 신청</legend>
      <p class="muted small">연차 잔여 12일. 휴가 날짜와 사용 단위를 선택하세요.</p>
      <div class="field">
        <label for="training-leave-date">휴가 날짜</label>
        <input id="training-leave-date" name="leaveDate" type="date" value="${value('leaveDate')}" required>
      </div>
      <div class="field">
        <label for="training-leave-unit">사용 단위</label>
        <select id="training-leave-unit" name="leaveUnit">
          ${['하루 연차', '오전 반차', '오후 반차'].map(label => option('leaveUnit', label)).join('')}
        </select>
      </div>
      <div class="row-actions"><button type="submit" class="btn btn-primary">휴가 신청</button></div>
    </fieldset>

    <fieldset class="training-mode" data-training-mode="certificate"${inactive('certificate')}>
      <legend>재직증명서 신청</legend>
      <p class="muted small">발급 언어와 제출 용도를 선택하세요.</p>
      <div class="field">
        <label for="training-certificate-language">발급 언어</label>
        <select id="training-certificate-language" name="language">
          ${['국문', '영문'].map(label => option('language', label)).join('')}
        </select>
      </div>
      <div class="field">
        <label for="training-certificate-purpose">제출 용도</label>
        <select id="training-certificate-purpose" name="purpose" required>
          <option value="">선택</option>
          ${['금융기관 제출', '기관 제출', '개인 확인'].map(label => option('purpose', label)).join('')}
        </select>
      </div>
      <div class="row-actions"><button type="submit" class="btn btn-primary">증명서 신청</button></div>
    </fieldset>

  ${submitted ? `<section class="notice info" role="status"><strong>${receiptTitle}</strong><p>${receiptDetail}</p></section>` : ''}`;
}
