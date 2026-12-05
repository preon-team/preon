const costCenters = {
  airport: 'ICN-210 공항서비스팀',
  cabin: 'CAB-320 객실서비스팀',
  operations: 'OPS-110 운영지원팀',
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

const trainingDate = '2026-12-04';
const purchaseCase = {
  quantity: 2,
  unitPrice: 48000,
  delivery: '2026-12-17',
};
const expenseCase = {
  amount: 24000,
  date: '2026-12-03',
};
const formatWon = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' });

function options(entries, selected) {
  return Object.entries(entries).map(([key, label]) =>
    `<option value="${key}"${selected === key ? ' selected' : ''}>${label}</option>`
  ).join('');
}

function validate(values, purchase) {
  const corrections = [];
  if (!values.subject?.trim()) corrections.push('품목명 또는 지출 제목을 입력하세요.');
  if (values.costCenter !== 'airport') corrections.push('비용센터를 ICN-210 공항서비스팀으로 지정하세요.');
  if (purchase) {
    if (Number(values.quantity) !== purchaseCase.quantity || Number(values.unitPrice) !== purchaseCase.unitPrice) {
      corrections.push('견적서의 수량 2개와 단가 48,000원을 입력하세요.');
    }
    if (values.deliveryDate !== purchaseCase.delivery) corrections.push('필요일을 2026년 12월 17일로 지정하세요.');
    if (!values.purpose?.trim()) corrections.push('공항서비스팀에서 해당 품목이 필요한 사유를 적으세요.');
  } else {
    if (values.category !== 'supplies') corrections.push('안내 표지 인쇄비는 현장 소모품으로 분류하세요.');
    if (Number(values.amount) !== expenseCase.amount || values.expenseDate !== expenseCase.date) {
      corrections.push('영수증의 승인 금액 24,000원과 승인일 2026년 12월 3일을 입력하세요.');
    }
    if (values.receipt !== 'card') corrections.push('실습 증빙에서 연습용 법인카드 영수증을 선택하세요.');
  }
  return corrections;
}

function result(values, purchase, escape) {
  const corrections = validate(values, purchase);
  if (corrections.length) {
    return `<section class="training-receipt" role="status" data-training-result data-training-state="needs-correction">
      <h4>제출 전 확인해 주세요</h4>
      <ul>${corrections.map(message => `<li>${message}</li>`).join('')}</ul>
    </section>`;
  }
  const amount = purchase ? Number(values.quantity) * Number(values.unitPrice) : Number(values.amount);
  const nextActor = purchase ? '공항서비스팀 비용 승인 담당' : '재무팀 법인카드 정산 담당';
  return `<section class="training-receipt" role="status" data-training-result data-training-state="accepted">
    <h4>${purchase ? '구매요청 접수' : '비용 정산 접수'}</h4>
    <dl class="training-ledger">
      <div><dt>실습 접수번호</dt><dd>${purchase ? 'PR-ICN-261204-017' : 'EX-ICN-261204-024'}</dd></div>
      <div><dt>상태</dt><dd>${purchase ? '비용 승인 대기' : '증빙 검토 대기'}</dd></div>
      <div><dt>다음 담당자</dt><dd>${nextActor}</dd></div>
      <div><dt>${purchase ? '요청 품목' : '지출 제목'}</dt><dd>${escape(values.subject)} · ${formatWon.format(amount)}</dd></div>
    </dl>
    <p>${purchase
      ? '비용 승인 후 구매 담당자가 견적과 납기를 확인해요.'
      : '정산 담당자가 증빙과 법인카드 승인 내역을 대조해요.'}</p>
  </section>`;
}

export function sapPractice({ values = {}, submitted = false, escape }) {
  const mode = values.type === 'expense' ? 'expense' : 'purchase';
  const inputValue = (field, expectedMode) => mode === expectedMode ? escape(values[field] ?? '') : '';
  const purchase = mode === 'purchase';
  const costCenterField = (id, active) => `<div class="field">
    <label for="${id}">비용센터</label>
    <select id="${id}" name="costCenter" required>
      <option value="">비용센터 선택</option>
      ${options(costCenters, active ? values.costCenter : '')}
    </select>
  </div>`;

  return `<div class="field">
      <label for="sap-training-type">실습 업무</label>
      <select id="sap-training-type" name="type">
        <option value="purchase"${purchase ? ' selected' : ''}>구매요청</option>
        <option value="expense"${purchase ? '' : ' selected'}>비용 정산</option>
      </select>
    </div>
    <fieldset class="training-panel" data-training-mode="purchase"${purchase ? '' : ' hidden disabled'}>
      <legend>구매요청서</legend>
      <section class="training-case">
        <h4>인천공항 체크인 카운터 헤드셋 교체</h4>
        <p>공항서비스팀이 체크인 카운터용 헤드셋 두 개를 교체하려고 해요. 견적과 필요일을 확인하고 구매요청서를 작성하세요.</p>
        <details>
          <summary>교육용 견적서 Q-261204-08</summary>
          <dl class="training-ledger">
            <div><dt>품목</dt><dd>체크인 카운터 유선 헤드셋</dd></div>
            <div><dt>수량 · 단가</dt><dd>2개 · 48,000원</dd></div>
            <div><dt>필요일</dt><dd>2026.12.17</dd></div>
            <div><dt>인도 장소</dt><dd>인천공항 여객서비스 사무실</dd></div>
          </dl>
        </details>
      </section>
      ${submitted && purchase ? result(values, true, escape) : ''}
      <div class="training-field-grid">
        ${costCenterField('sap-training-cost-center', purchase)}
        <div class="field">
          <label for="sap-training-delivery">필요일</label>
          <input id="sap-training-delivery" name="deliveryDate" type="date" min="${trainingDate}" value="${inputValue('deliveryDate', 'purchase')}" required>
        </div>
      </div>
      <section class="training-items">
        <h4>요청 품목</h4>
        <div class="training-field-grid training-sap-items">
          <div class="field">
            <label for="sap-training-item">품목명</label>
            <input id="sap-training-item" name="subject" value="${inputValue('subject', 'purchase')}" maxlength="100" required>
          </div>
          <div class="field">
            <label for="sap-training-quantity">수량 (개)</label>
            <input id="sap-training-quantity" name="quantity" type="number" inputmode="numeric" min="1" max="999" step="1" value="${inputValue('quantity', 'purchase')}" required>
          </div>
          <div class="field">
            <label for="sap-training-unit-price">견적 단가 (원)</label>
            <input id="sap-training-unit-price" name="unitPrice" type="number" inputmode="numeric" min="1" max="100000000" step="1" value="${inputValue('unitPrice', 'purchase')}" required>
          </div>
        </div>
      </section>
      <div class="field">
        <label for="sap-training-purchase-reason">구매 사유</label>
        <textarea id="sap-training-purchase-reason" name="purpose" rows="2" maxlength="300" required>${inputValue('purpose', 'purchase')}</textarea>
      </div>
      <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">구매요청 제출</button></div>
    </fieldset>

    <fieldset class="training-panel" data-training-mode="expense"${purchase ? ' hidden disabled' : ''}>
      <legend>비용 정산서</legend>
      <section class="training-case">
        <h4>인천공항 수하물 안내 표지 인쇄비</h4>
        <p>공항서비스팀이 체크인 카운터에 부착할 안내 표지 인쇄비를 법인카드로 결제했어요. 아래 증빙과 일치하는 정산서를 제출하세요.</p>
        <details>
          <summary>교육용 법인카드 영수증 확인</summary>
          <dl class="training-ledger">
            <div><dt>승인일</dt><dd>2026.12.03</dd></div>
            <div><dt>승인 금액</dt><dd>24,000원</dd></div>
            <div><dt>내역</dt><dd>수하물 안내 표지 12장</dd></div>
            <div><dt>비용 유형</dt><dd>현장 소모품</dd></div>
          </dl>
        </details>
      </section>
      ${submitted && !purchase ? result(values, false, escape) : ''}
      <div class="field">
        <label for="sap-training-expense">지출 제목</label>
        <input id="sap-training-expense" name="subject" value="${inputValue('subject', 'expense')}" maxlength="100" required>
      </div>
      <div class="training-field-grid">
        ${costCenterField('sap-training-expense-cost-center', !purchase)}
        <div class="field">
          <label for="sap-training-category">비용 유형</label>
          <select id="sap-training-category" name="category" required>
            <option value="">유형 선택</option>
            ${options(expenseTypes, values.category)}
          </select>
        </div>
        <div class="field">
          <label for="sap-training-amount">승인 금액 (원)</label>
          <input id="sap-training-amount" name="amount" type="number" inputmode="numeric" min="1" max="100000000" step="1" value="${inputValue('amount', 'expense')}" required>
        </div>
        <div class="field">
          <label for="sap-training-expense-date">승인일</label>
          <input id="sap-training-expense-date" name="expenseDate" type="date" max="${trainingDate}" value="${inputValue('expenseDate', 'expense')}" required>
        </div>
      </div>
      <div class="field">
        <label for="sap-training-receipt">교육용 증빙</label>
        <select id="sap-training-receipt" name="receipt" required>
          <option value="">증빙 선택</option>
          ${options(receiptOptions, values.receipt)}
        </select>
      </div>
      <div class="row-actions training-actions"><button type="submit" class="btn btn-primary">정산 검토 요청</button></div>
    </fieldset>`;
}
