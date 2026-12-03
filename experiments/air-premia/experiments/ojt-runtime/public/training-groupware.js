const documentTypes = {
  coordination: '업무협조전',
  training: '교육신청서',
  supplies: '비품 구매신청서',
};

const approvalRoutes = {
  operations: ['소속 팀장', '운영지원 담당'],
  service: ['소속 팀장', '고객지원 담당'],
  training: ['소속 팀장', '교육 담당'],
};

const notices = [
  {
    team: '교육',
    title: '신규 입사자 공통 OJT 안내',
    description: '온보딩 여정에서 첫 과제를 열고 업무 요청을 확인해 주세요. 연습용 문서의 제출 위치는 과제 안내에 표시됩니다.',
  },
  {
    team: '협업',
    title: '업무협조전 작성 안내',
    description: '요청할 업무와 원하는 회신 기한을 본문에 적어 주세요. 소속 팀장 확인 후 요청을 받을 부서를 결재선에 선택하세요.',
  },
];

export function groupwarePractice({ values = {}, submitted = false, escape }) {
  const isDraft = values.type === 'draft';
  const documentType = Object.hasOwn(documentTypes, values.documentType) ? values.documentType : 'coordination';
  const route = Object.hasOwn(approvalRoutes, values.approvalRoute) ? approvalRoutes[values.approvalRoute] : null;

  return `<div class="field">
    <label for="training-groupware-type">그룹웨어 메뉴</label>
    <select id="training-groupware-type" name="type">
      <option value="notices"${!isDraft ? ' selected' : ''}>공지 게시판</option>
      <option value="draft"${isDraft ? ' selected' : ''}>전자결재 · 기안하기</option>
    </select>
  </div>
  <fieldset class="training-panel" data-training-mode="notices"${isDraft ? ' hidden disabled' : ''}>
    <legend>최근 게시물</legend>
    ${notices.map(notice => `<details class="details">
      <summary><span class="badge">${notice.team}</span> ${notice.title}</summary>
      <p>${notice.description}</p>
    </details>`).join('')}
  </fieldset>
  <fieldset class="training-panel" data-training-mode="draft"${isDraft ? '' : ' hidden disabled'}>
    <legend>기안 문서 작성</legend>
    <div class="field">
      <label for="training-groupware-document">문서 양식</label>
      <select id="training-groupware-document" name="documentType">
        ${Object.entries(documentTypes).map(([id, label]) => `<option value="${id}"${id === documentType ? ' selected' : ''}>${label}</option>`).join('')}
      </select>
    </div>
    <div class="field">
      <label for="training-groupware-subject">기안 제목</label>
      <input id="training-groupware-subject" name="subject" required maxlength="100" value="${escape(values.subject ?? '')}" placeholder="예시 · 신규 입사자 교육 자료 협조 요청">
    </div>
    <div class="field">
      <label for="training-groupware-content">요청 내용</label>
      <textarea id="training-groupware-content" name="description" rows="3" required maxlength="500" placeholder="필요한 자료와 회신 기한을 적어 주세요.">${escape(values.description ?? '')}</textarea>
    </div>
    <div class="field">
      <label for="training-groupware-route">결재선</label>
      <select id="training-groupware-route" name="approvalRoute" required aria-describedby="training-groupware-route-help">
        <option value=""${route ? '' : ' selected'}>결재선을 선택하세요</option>
        ${Object.entries(approvalRoutes).map(([id, approvers]) => `<option value="${id}"${values.approvalRoute === id ? ' selected' : ''}>${approvers.join(' → ')}</option>`).join('')}
      </select>
      <small id="training-groupware-route-help" class="muted">소속 팀장 확인을 거쳐 선택한 담당자에게 전달돼요.</small>
    </div>
    <div class="row-actions"><button type="submit" class="btn btn-primary">연습 상신</button></div>
    ${submitted && route ? `<section class="notice info" role="status" data-training-result>
      <h3>연습 문서를 상신했어요</h3>
      <p>${documentTypes[documentType]} · ${escape(values.subject ?? '')}</p>
      <p>현재 상태 <strong>결재대기</strong></p>
      <ol aria-label="결재 진행 순서">
        <li>${route[0]} <span class="muted">결재대기</span></li>
        <li>${route[1]} <span class="muted">검토 예정</span></li>
      </ol>
    </section>` : ''}
  </fieldset>`;
}
