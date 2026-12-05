import assert from 'node:assert/strict';
import test from 'node:test';
import { createKoreanWorkApps, koreanWorkResource } from '../src/korean-work-apps.mjs';

function fixture(...responses) {
  const calls = [];
  const service = createKoreanWorkApps({ fetchImpl: async (url, options) => {
    calls.push([url, options.method, options.headers.Authorization, options.redirect]);
    const data = responses.shift();
    assert.notEqual(data, undefined, 'unexpected provider request');
    return Response.json(data);
  } });
  return { ...service, calls };
}

test('NAVER WORKS scopes each read to the selected record and separates approval timing from authorship', async () => {
  const service = fixture(
    { approvalDocumentId: 81, status: 'APPROVED', userId: 'learner', createdTime: '2026-11-30T10:10:00+09:00',
      completedTime: '2026-11-30T11:10:00+09:00', title: 'Training expense exercise', viewUrl: 'https://flow.worksmobile.com/user/view/doc/81',
      documentBody: { value: 'LEARNER FINANCIAL INFORMATION' }, userName: 'PERSON NAME' },
    { timecardId: 'day_81', userId: 'learner', clockInTime: '2026-11-30T09:00:00+09:00',
      clockOutTime: '2026-11-30T18:00:00+09:00', clockInLocation: 'PRIVATE BUILDING' },
  );
  const approval = await service.read('naver-works-approval', 'test-credential', 'https://flow.worksmobile.com/user/view/doc/81');
  assert.equal(approval.resourceId, '81');
  assert.deepEqual(approval.metadata.progress, { status: 'approved', actorId: 'learner', occurredAt: Date.parse('2026-11-30T10:10:00+09:00'), terminal: true });
  assert.equal(approval.metadata.completedAt, Date.parse('2026-11-30T11:10:00+09:00'));
  assert.equal(approval.url, 'https://flow.worksmobile.com/user/view/doc/81');
  const attendance = await service.read('naver-works-attendance', 'test-credential', 'day_81');
  assert.deepEqual(attendance.metadata.progress, { status: 'clocked_out', actorId: 'learner', occurredAt: Date.parse('2026-11-30T18:00:00+09:00'), terminal: true });
  assert.doesNotMatch(JSON.stringify([approval, attendance]), /PRIVATE BUILDING|FINANCIAL INFORMATION|PERSON NAME/);
  assert.deepEqual(service.calls, [
    ['https://www.worksapis.com/v1.0/business-support/approval/documents/81', 'GET', 'Bearer test-credential', 'error'],
    ['https://www.worksapis.com/v1.0/business-support/attendance/timecards/day_81', 'GET', 'Bearer test-credential', 'error'],
  ]);
  assert.deepEqual(await service.list('naver-works-attendance', 'test-credential'), []);
});

test('Hiworks reads approval and selected expense state with a server office token and minimizes financial fields', async () => {
  const service = fixture(
    { data: { id: '41', type: 'documents', attributes: { state: 'rejected' } } },
    { code: 'SUC', data: [{ document_no: '42', accounting_status: 'secret_other_row' }] },
    { code: 'SUC', data: [{ document_no: '41', accounting_status: 'W', account_num: 'PRIVATE BANK ACCOUNT', price: '1000000' }] },
  );
  const approval = await service.read('hiworks-approval', 'test-credential', 'https://approval.office.hiworks.com/example.org/approval/document/view/41');
  const expense = await service.read('hiworks-expense', 'test-credential', '202612:41');
  assert.deepEqual(approval.metadata.progress, { status: 'rejected', terminal: false });
  assert.deepEqual(expense.metadata.progress, { status: 'pending', terminal: false });
  assert.deepEqual(expense.metadata.accountingStates, ['W']);
  assert.doesNotMatch(JSON.stringify(expense), /BANK ACCOUNT|1000000|secret_other_row/);
  assert.deepEqual(service.calls, [
    ['https://api.hiworks.com/approval/v2/documents/41', 'GET', 'Bearer test-credential', 'error'],
    ['https://api.hiworks.com/open/office/accounting/spending_report?fixed_date=202612&type=&approval_status=C', 'GET', 'Bearer test-credential', 'error'],
    ['https://api.hiworks.com/open/office/accounting/spending_report?fixed_date=202612&type=&approval_status=P', 'GET', 'Bearer test-credential', 'error'],
  ]);
});

test('Dooray reads a selected project task and rejects another resource even on HTTP 200', async () => {
  const body = { header: { isSuccessful: true }, result: { id: '57', project: { id: '44' }, subject: 'Training issue',
    body: { mimeType: 'text/x-markdown', content: 'Only the selected approved source text' }, closed: true, workflowClass: 'closed',
    updatedAt: '2026-11-30T11:10:00+09:00' } };
  const service = fixture(body, body, { ...body, result: { ...body.result, project: { id: '45' } } });
  const actual = await service.read('dooray', 'test-credential', 'https://training.dooray.com/task/44/57');
  assert.equal(actual.resourceId, '44:57');
  assert.match(actual.text, /approved source text/);
  assert.deepEqual(actual.metadata.progress, { status: 'completed', terminal: true });
  assert.deepEqual(service.calls[0], ['https://api.dooray.com/project/v1/projects/44/posts/57', 'GET', 'dooray-api test-credential', 'error']);
  const status = await service.read('dooray', 'test-credential', '44:57', { statusOnly: true });
  assert.doesNotMatch(status.text, /approved source text/);
  assert.deepEqual(status.metadata.progress, actual.metadata.progress);
  await assert.rejects(service.read('dooray', 'test-credential', '44:57'), { code: 'PROVIDER_RECORD' });
});

test('input validation rejects foreign origins, path traversal, and unsupported expense periods', () => {
  assert.throws(() => koreanWorkResource('naver-works-approval', 'https://flow.worksmobile.com.example.org/user/view/doc/81'));
  assert.throws(() => koreanWorkResource('hiworks-approval', 'https://approval.office.hiworks.com:8080/example.org/approval/document/view/41'));
  assert.throws(() => koreanWorkResource('dooray', 'https://training.dooray.com@evil.example/task/44/57'));
  assert.throws(() => koreanWorkResource('naver-works-attendance', 'one/../secret'));
  assert.throws(() => koreanWorkResource('hiworks-expense', '202613:41'));
});
