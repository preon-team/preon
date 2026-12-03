const costCenters = {
  airport: '공항서비스',
  cabin: '객실서비스',
  operations: '운영지원',
};

const expenseTypes = {
  supplies: '현장 소모품',
  transport: '업무 교통비',
  travel: '출장 경비',
};

const receiptOptions = {
  card: '연습용 법인카드 영수증',
  personal: '연습용 개인 결제 영수증',
  invoice: '연습용 세금계산서',
};

const formatWon = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' });

function options(entries, selected) {
  return Object.entries(entries).map(([key, label]) =>
    `<option value="${key}"${selected === key ? ' selected' : ''}>${label}</option>`
  ).join('');
}

export function sapPractice({ values = {}, submitted = false, escape }) {
  const mode = values.type === 'expense' ? 'expense' : 'purchase';
  const inputValue = (field, expectedMode) => mode === expectedMode ? escape(values[field] ?? '') : '';
  const purchase = mode === 'purchase';
  const receipt = Object.hasOwn(receiptOptions, values.receipt) ? receiptOptions[values.receipt] : '';
  const expenseType = Object.hasOwn(expenseTypes, values.category) ? expenseTypes[values.category] : '';
  const costCenter = Object.hasOwn(costCenters, values.costCenter) ? costCenters[values.costCenter] : '';
  const amount = formatWon.format(Number(values.amount) || 0);

  return `<div class="field">
      <label for="sap-training-type">실습 업무</label>
      <select id="sap-training-type" name="type">
        <option value="purchase"${purchase ? ' selected' : ''}>구매 요청</option>
        <option value="expense"${purchase ? '' : ' selected'}>비용 처리</option>
      </select>
    </div>

    <div class="field">
      <label for="sap-training-cost-center">비용을 부담할 부서</label>
      <select id="sap-training-cost-center" name="costCenter" required>
        <option value="">부서 선택</option>
        ${options(costCenters, values.costCenter)}
      </select>
    </div>

    <fieldset class="training-panel" data-training-mode="purchase"${purchase ? '' : ' hidden disabled'}>
      <legend>구매 품목</legend>
      <div class="field">
        <label for="sap-training-item">품목명</label>
        <input id="sap-training-item" name="subject" placeholder="예시: 안내 데스크 헤드셋" value="${inputValue('subject', 'purchase')}" maxlength="100" required>
      </div>
      <div class="training-field-grid">
        <div class="field">
          <label for="sap-training-quantity">수량</label>
          <input id="sap-training-quantity" name="quantity" type="number" min="1" max="999" step="1" value="${inputValue('quantity', 'purchase')}" required>
        </div>
        <div class="field">
          <label for="sap-training-delivery">필요한 날짜</label>
          <input id="sap-training-delivery" name="deliveryDate" type="date" value="${inputValue('deliveryDate', 'purchase')}" required>
        </div>
      </div>
      <div class="field">
        <label for="sap-training-purchase-reason">구매 사유</label>
        <textarea id="sap-training-purchase-reason" name="purpose" rows="2" maxlength="300" placeholder="구매가 필요한 이유를 적어 주세요." required>${inputValue('purpose', 'purchase')}</textarea>
      </div>
    </fieldset>

    <fieldset class="training-panel" data-training-mode="expense"${purchase ? ' hidden disabled' : ''}>
      <legend>지출 내역</legend>
      <div class="field">
        <label for="sap-training-expense">지출 제목</label>
        <input id="sap-training-expense" name="subject" placeholder="예시: 현장 안내 표지 인쇄" value="${inputValue('subject', 'expense')}" maxlength="100" required>
      </div>
      <div class="field">
        <label for="sap-training-category">비용 유형</label>
        <select id="sap-training-category" name="category" required>
          <option value="">유형 선택</option>
          ${options(expenseTypes, values.category)}
        </select>
      </div>
      <div class="training-field-grid">
        <div class="field">
          <label for="sap-training-amount">결제 금액(원)</label>
          <input id="sap-training-amount" name="amount" type="number" inputmode="numeric" min="1" max="100000000" step="1" value="${inputValue('amount', 'expense')}" required>
        </div>
        <div class="field">
          <label for="sap-training-expense-date">결제일</label>
          <input id="sap-training-expense-date" name="expenseDate" type="date" value="${inputValue('expenseDate', 'expense')}" required>
        </div>
      </div>
      <div class="field">
        <label for="sap-training-receipt">교육용 증빙</label>
        <select id="sap-training-receipt" name="receipt" required>
          <option value="">증빙 선택</option>
          ${options(receiptOptions, values.receipt)}
        </select>
      </div>
    </fieldset>

    <div class="row-actions">
      <button type="submit" class="btn btn-primary">검토 요청 연습</button>
    </div>

    ${submitted ? `<section class="notice info" role="status" data-training-result>
      <h3>${purchase ? '구매 검토 대기' : '정산 검토 대기'}</h3>
      <p><strong>${escape(values.subject ?? '')}</strong> · ${costCenter}</p>
      <p>${purchase ? `수량 ${escape(values.quantity ?? '')}개 · 필요일 ${escape(values.deliveryDate ?? '')}`
        : `${expenseType} · ${amount} · 결제일 ${escape(values.expenseDate ?? '')}`}</p>
      ${purchase ? '<p>다음 단계에서 교육용 구매 담당자가 요청 사유와 납기일을 확인해요.</p>'
        : `<p>${receipt} · 다음 단계에서 교육용 정산 담당자가 증빙과 금액을 확인해요.</p>`}
    </section>` : ''}`;
}
