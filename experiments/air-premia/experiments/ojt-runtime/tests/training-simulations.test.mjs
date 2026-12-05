import assert from 'node:assert/strict';
import test from 'node:test';
import { sapPractice } from '../public/training-sap.js';
import { hrPractice } from '../public/training-hr.js';
import { groupwarePractice } from '../public/training-groupware.js';

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value).replace(/[&<>"']/g, character => entities[character]);
const render = (practice, values, submitted = true) => practice({ values, submitted, escape });
const accepted = /data-training-state="accepted"/;
const correction = /data-training-state="needs-correction"/;

test('SAP requires correction before routing a purchase and retains the entered data', () => {
  const purchase = {
    type: 'purchase',
    costCenter: 'airport',
    subject: '체크인 <헤드셋>',
    quantity: '3',
    unitPrice: '48000',
    deliveryDate: '2026-12-17',
    purpose: '인천공항 카운터 헤드셋 교체',
  };
  const rejected = render(sapPractice, purchase);
  assert.match(rejected, correction);
  assert.match(rejected, /수량 2개와 단가 48,000원/);
  assert.match(rejected, /name="quantity".*value="3"/);
  assert.doesNotMatch(rejected, accepted);

  const receipt = render(sapPractice, { ...purchase, quantity: '2' });
  assert.match(receipt, accepted);
  assert.match(receipt, /PR-ICN-261204-017/);
  assert.match(receipt, /공항서비스팀 비용 승인 담당/);
  assert.match(receipt, /체크인 &lt;헤드셋&gt; · ₩96,000/);
});

test('SAP expense reconciles the amount and evidence before routing to finance', () => {
  const expense = {
    type: 'expense',
    costCenter: 'airport',
    subject: '수하물 안내 표지 인쇄비',
    category: 'supplies',
    amount: '24000',
    expenseDate: '2026-12-03',
    receipt: 'invoice',
  };
  assert.match(render(sapPractice, expense), correction);
  const receipt = render(sapPractice, { ...expense, receipt: 'card' });
  assert.match(receipt, accepted);
  assert.match(receipt, /재무팀 법인카드 정산 담당/);
  assert.match(receipt, /data-training-mode="purchase" hidden disabled/);
});

test('e-HR identifies coverage for an afternoon absence and shows the balance after approval', () => {
  const leave = { type: 'leave', leaveDate: '2026-12-11', leaveUnit: '오전 반차' };
  assert.match(render(hrPractice, leave), correction);
  const receipt = render(hrPractice, { ...leave, leaveUnit: '오후 반차' });
  assert.match(receipt, accepted);
  assert.match(receipt, /공항서비스팀장/);
  assert.match(receipt, /11\.5일/);
  assert.match(receipt, /data-training-mode="attendance" hidden disabled/);
});

test('groupware returns an incorrect approval route or gives the original document number at resubmission', () => {
  const revision = {
    type: 'returned',
    documentType: 'coordination',
    subject: '인천공항 수하물 안내 문구 검토 요청',
    description: '체크인 카운터 부착용 수하물 안내 문구 검토를 요청합니다.',
    replyDate: '2026-12-09',
    attachment: 'baggage',
    approvalRoute: 'training',
  };
  const draft = render(groupwarePractice, { type: 'returned' }, false);
  assert.match(draft, /검토 의견/);
  assert.match(draft, /수정 문서 재상신/);
  assert.doesNotMatch(draft, accepted);

  const rejected = render(groupwarePractice, revision);
  assert.match(rejected, correction);
  assert.match(rejected, /공항서비스팀장 → 고객지원팀/);
  const receipt = render(groupwarePractice, { ...revision, approvalRoute: 'service' });
  assert.match(receipt, accepted);
  assert.match(receipt, /AP-GW-261203-018 · 2차/);
  assert.match(receipt, /공항서비스팀장<\/strong><span>결재 대기/);
  assert.match(receipt, /고객지원팀<\/strong><span>검토 예정/);
});
