const documents = {
  coordination: {
    name: '업무협조전',
    title: '인천공항 수하물 안내 문구 검토',
    instruction: '카운터에 부착할 수하물 안내 문구의 한·영 표현을 고객지원팀에 검토 요청하세요.',
    date: '2026-12-09',
    attachment: 'baggage',
    route: 'service',
  },
  training: {
    name: '교육신청서',
    title: '비정상 운항 여객 안내 교육',
    instruction: '공항서비스 신입 직원의 교육 참석 가능 여부를 교육운영팀에 확인하세요.',
    date: '2026-12-10',
    attachment: 'course',
    route: 'training',
  },
  supplies: {
    name: '비품 구매신청서',
    title: '체크인 카운터 안내 거치대 교체',
    instruction: '파손된 카운터 거치대를 교체할 수 있도록 운영지원팀에 구매 검토를 요청하세요.',
    date: '2026-12-15',
    attachment: 'quote',
    route: 'operations',
  },
};

const approvalRoutes = {
  operations: '운영지원팀',
  service: '고객지원팀',
  training: '교육운영팀',
};

const attachments = {
  baggage: '수하물 안내 문구 검토본',
  course: '비정상 운항 안내 교육 일정',
  quote: '카운터 안내 거치대 견적서',
};

const notices = [
  {
    team: '공항서비스팀',
    date: '2026-12-04',
    title: '인천공항 체크인 카운터 안내 문구 검토',
    description: '수하물 안내 표지 교체 전 고객지원팀에 한·영 문구를 검토 요청하세요. 전자결재의 업무협조전에서 교육용 문구 검토본을 첨부할 수 있어요.',
  },
  {
    team: '교육운영팀',
    date: '2026-12-03',
    title: '비정상 운항 여객 안내 교육 신청',
    description: '공항서비스 신입 직원 대상 교육의 참석 가능 여부를 확인 중이에요. 교육신청서에 연습용 일정과 회신 기한을 포함해 주세요.',
  },
  {
    team: '운영지원팀',
    date: '2026-12-02',
    title: '체크인 카운터 비품 교체 신청',
    description: '안내 거치대가 파손된 경우 카운터 현장과 교체 사유를 작성하고 교육용 견적서를 첨부해 주세요.',
  },
];

const returnedDraft = {
  documentType: 'coordination',
  subject: '인천공항 수하물 안내 문구 검토 요청',
  description: '체크인 카운터에 부착할 수하물 안내 표지의 한·영 문구를 검토해 주세요.',
  approvalRoute: 'service',
  attachment: '',
  replyDate: '',
};

const returnedNumber = 'AP-GW-261203-018';

function result(values, documentType, isReturned, escape) {
  const document = documents[documentType];
  const corrections = [];
  if (!values.subject?.trim() || !values.description?.trim()) corrections.push('문서 제목과 요청 내용을 작성하세요.');
  if (values.approvalRoute !== document.route) corrections.push(`결재선을 공항서비스팀장 → ${approvalRoutes[document.route]} 경로로 지정하세요.`);
  if (values.replyDate !== document.date) corrections.push(`회신 기한을 ${document.date}로 지정하세요.`);
  if (values.attachment !== document.attachment) corrections.push(`교육용 첨부에서 ‘${attachments[document.attachment]}’을 선택하세요.`);
  if (corrections.length) {
    return `<section class="training-receipt" role="status" data-training-result data-training-state="needs-correction">
      <h4>상신 전 확인해 주세요</h4><ul>${corrections.map(message => `<li>${message}</li>`).join('')}</ul>
    </section>`;
  }

  return `<section class="training-receipt" role="status" data-training-result data-training-state="accepted">
    <h4>${isReturned ? '수정한 문서를 재상신했어요' : '문서를 상신했어요'}</h4>
    <dl class="training-ledger">
      <div><dt>실습 문서번호</dt><dd>${isReturned ? returnedNumber : 'AP-GW-261204-021'}${isReturned ? ' · 2차' : ''}</dd></div>
      <div><dt>문서 제목</dt><dd>${escape(values.subject)}</dd></div>
      <div><dt>현재 상태</dt><dd>결재 대기</dd></div>
    </dl>
    <ol class="training-route" aria-label="결재 진행 순서">
      <li><strong>공항서비스팀장</strong><span>결재 대기</span></li>
      <li><strong>${approvalRoutes[document.route]}</strong><span>검토 예정</span></li>
    </ol>
  </section>`;
}

function caseMarkup(documentType, document) {
  return `<section class="training-case" data-document-case="${documentType}">
    <h4>${document.title}</h4>
    <p>${document.instruction}</p>
    <dl class="training-ledger">
      <div><dt>회신 기한</dt><dd>${document.date}</dd></div>
      <div><dt>교육용 첨부</dt><dd>${attachments[document.attachment]}</dd></div>
    </dl>
  </section>`;
}

function draftFields(values, isReturned, submitted, escape) {
  const documentType = Object.hasOwn(documents, values.documentType) ? values.documentType : 'coordination';
  const id = field => isReturned ? `training-groupware-return-${field}` : `training-groupware-${field}`;
  const value = name => escape(values[name] ?? '');
  return `
    ${isReturned
      ? `<section class="training-return-note">
          <h4>1차 반려 이력 · <span>${returnedNumber}</span></h4>
          <p><strong>공항서비스팀장</strong>의 검토 의견</p>
          <p>회신 기한과 문구 검토본이 빠졌어요. 고객지원팀에 12월 9일까지 회신을 요청하고 수하물 안내 문구 검토본을 첨부해 주세요.</p>
        </section>
        <input type="hidden" name="documentType" value="coordination">`
      : `<div class="training-document-picker">
          <div class="field">
            <label for="${id('document')}">문서 양식</label>
            <select id="${id('document')}" name="documentType">
              ${Object.entries(documents).map(([key, document]) => `<option value="${key}"${key === documentType ? ' selected' : ''}>${document.name}</option>`).join('')}
            </select>
          </div>
          ${Object.entries(documents).map(([key, document]) => caseMarkup(key, document)).join('')}
        </div>`}
    ${submitted ? result(values, documentType, isReturned, escape) : ''}
    <div class="field">
      <label for="${id('subject')}">문서 제목</label>
      <input id="${id('subject')}" name="subject" required maxlength="100" value="${value('subject')}">
    </div>
    <div class="field">
      <label for="${id('content')}">요청 내용</label>
      <textarea id="${id('content')}" name="description" rows="3" required maxlength="500">${value('description')}</textarea>
    </div>
    <div class="training-field-grid">
      <div class="field">
        <label for="${id('reply-date')}">회신 기한</label>
        <input id="${id('reply-date')}" name="replyDate" type="date" min="2026-12-04" value="${value('replyDate')}" required>
      </div>
      <div class="field">
        <label for="${id('attachment')}">교육용 첨부</label>
        <select id="${id('attachment')}" name="attachment" required>
          <option value="">첨부 선택</option>
          ${Object.entries(attachments).map(([key, label]) => `<option value="${key}"${key === values.attachment ? ' selected' : ''}>${label}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="field">
      <label for="${id('route')}">결재선</label>
      <select id="${id('route')}" name="approvalRoute" required aria-describedby="${id('route-help')}">
        <option value="">결재선 선택</option>
        ${Object.entries(approvalRoutes).map(([key, actor]) => `<option value="${key}"${key === values.approvalRoute ? ' selected' : ''}>공항서비스팀장 → ${actor}</option>`).join('')}
      </select>
      <small id="${id('route-help')}" class="muted">공항서비스팀장 결재 후 선택한 부서가 검토해요.</small>
    </div>
    <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">${isReturned ? '수정 문서 재상신' : '기안 상신'}</button></div>`;
}

export function groupwarePractice({ values = {}, submitted = false, escape }) {
  const mode = ['draft', 'returned'].includes(values.type) ? values.type : 'notices';
  const inactive = name => mode !== name ? ' hidden disabled' : '';

  return `<div class="field">
    <label for="training-groupware-type">그룹웨어 메뉴</label>
    <select id="training-groupware-type" name="type">
      <option value="notices"${mode === 'notices' ? ' selected' : ''}>공지 게시판</option>
      <option value="draft"${mode === 'draft' ? ' selected' : ''}>전자결재 · 기안하기</option>
      <option value="returned"${mode === 'returned' ? ' selected' : ''}>반려 문서</option>
    </select>
  </div>
  <fieldset class="training-panel" data-training-mode="notices"${inactive('notices')}>
    <legend>공항서비스 업무 공지</legend>
    <div class="training-notices">
      ${notices.map(notice => `<details class="training-notice-row">
        <summary>
          <span class="training-notice-team">${notice.team}</span>
          <strong>${notice.title}</strong>
          <time datetime="${notice.date}">${notice.date}</time>
        </summary>
        <p>${notice.description}</p>
      </details>`).join('')}
    </div>
  </fieldset>
  <fieldset class="training-panel" data-training-mode="draft"${inactive('draft')}>
    <legend>기안 문서 작성</legend>
    ${draftFields(mode === 'draft' ? values : {}, false, submitted && mode === 'draft', escape)}
  </fieldset>
  <fieldset class="training-panel" data-training-mode="returned"${inactive('returned')}>
    <legend>반려 문서 수정</legend>
    ${draftFields(mode === 'returned' ? { ...returnedDraft, ...values } : returnedDraft, true, submitted && mode === 'returned', escape)}
  </fieldset>`;
}
