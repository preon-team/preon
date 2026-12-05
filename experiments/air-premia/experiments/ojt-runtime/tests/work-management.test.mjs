import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkManagement, workManagementResource } from '../src/work-management.mjs';

const siteId = '0abc1234-aaaa-4444-9999-111111111111';
const siteUrl = 'https://training.atlassian.net';
const jiraId = siteId + ':OJT-34';
const testAt = '2026-01-12T10:10:00.000Z';
const testTime = Date.parse(testAt);

function fixture(routes) {
  const calls = [];
  const api = createWorkManagement({ async fetchImpl(value, options) {
    const url = new URL(value);
    assert.ok(['https://api.atlassian.com', 'https://app.asana.com'].includes(url.origin));
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer synthetic-access');
    calls.push(url);
    const result = routes[url.pathname];
    assert.notEqual(result, undefined, url.pathname);
    return Response.json(typeof result === 'function' ? result(url) : result);
  } });
  return { api, calls, token: 'synthetic-access' };
}

const approvedSites = '/oauth/token/accessible-resources';
const jiraPrefix = '/ex/jira/' + siteId;
const wikiPrefix = '/ex/confluence/' + siteId;
const issueApi = jiraPrefix + '/rest/api/3/issue/OJT-34';
const requestApi = jiraPrefix + '/rest/servicedeskapi/request/OJT-34';
const changelogApi = issueApi + '/changelog';
const atlassian = { id: siteId, url: siteUrl, scopes: ['read:jira-work', 'read:servicedesk-request', 'read:page:confluence'] };
const issue = { key: 'OJT-34', fields: { summary: 'Synthetic original', updated: testAt,
  description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '제출용 합성 근거' }] }] },
  status: { id: '3', name: '완료', statusCategory: { key: 'done' } },
} };
const changelog = { id: '44', author: { accountId: 'learner-id' }, created: testAt,
  items: [{ fieldId: 'status', fromString: '진행 중', toString: '완료', to: '3' }] };

test('Jira resolves only exact approved tenant origin and sends HTTPS 3LO reads to the Atlassian gateway', async () => {
  const { api, calls, token } = fixture({
    [approvedSites]: [atlassian, { id: 'fabc1234-aaaa-4444-9999-111111111111', url: 'https://wiki-only.atlassian.net', scopes: ['read:page:confluence'] }],
    [jiraPrefix + '/rest/api/3/search/jql']: { issues: [{ key: 'OJT-34', fields: { summary: 'Synthetic original' } }] },
    [issueApi]: issue,
    [changelogApi](url) {
      return url.searchParams.get('startAt') === '0' ? { values: [{ id: '43', items: [] }], total: 2 } : { values: [changelog], total: 2 };
    },
    [issueApi + '/comment']: { comments: [{ body: '수정 확인', created: testAt }] },
  });
  assert.equal(await api.resolve('jira', token, siteUrl + '/browse/OJT-34'), jiraId);
  assert.equal(await api.resolve('jira', token, 'OJT-34', siteId), jiraId);
  await assert.rejects(api.resolve('jira', token, 'https://wikI-only.atlassian.net/browse/OJT-34'), { code: 'WORK_MANAGEMENT_SCOPE' });
  await assert.rejects(api.resolve('jira', token, 'https://training.atlassian.net.attacker.example/browse/OJT-34'));
  assert.throws(() => workManagementResource('jira', jiraId + '::confused'));
  assert.deepEqual(await api.list('jira', token), [{ id: jiraId, name: 'OJT-34 Synthetic original' }]);
  const original = await api.read('jira', token, jiraId);
  assert.match(original.text, /제출용 합성 근거[\s\S]*수정 확인/);
  assert.deepEqual(original.metadata.progress, { status: '완료', actorId: 'learner-id', occurredAt: testTime, terminal: true });
  const status = await api.read('jira', token, jiraId, { statusOnly: true });
  assert.deepEqual(status.metadata.progress, original.metadata.progress);
  assert.equal(calls.filter(url => url.pathname.endsWith('/comment')).length, 1);
  assert.equal(calls.filter(url => url.pathname.endsWith('/changelog')).length, 4);
});

test('Atlassian distinguishes lost site access from failed history or incomplete site-list decoding', async () => {
  let sites = [atlassian];
  let incompleteHistory = false;
  let networkDown = false;
  const { api, calls, token } = fixture({
    [approvedSites]() {
      if (networkDown) throw new Error('synthetic network interruption');
      return sites;
    },
    [issueApi]: issue,
    [changelogApi]: () => ({ values: [changelog], isLast: !incompleteHistory }),
  });
  assert.equal((await api.read('jira', token, jiraId, { statusOnly: true })).metadata.progress.terminal, true);
  incompleteHistory = true;
  await assert.rejects(api.read('jira', token, jiraId, { statusOnly: true }), { code: 'WORK_MANAGEMENT_SCOPE' });
  const callsBefore = calls.length;
  networkDown = true;
  await assert.rejects(api.read('jira', token, jiraId, { statusOnly: true }), { code: 'WORK_MANAGEMENT_NETWORK' });
  networkDown = false;
  sites = [{ id: siteId, url: siteUrl }];
  await assert.rejects(api.read('jira', token, jiraId, { statusOnly: true }), { code: 'WORK_MANAGEMENT_RESPONSE' });
  sites = [{ ...atlassian, scopes: ['read:page:confluence'] }];
  await assert.rejects(api.read('jira', token, jiraId, { statusOnly: true }), { code: 'WORK_MANAGEMENT_ACCESS_REVOKED' });
  sites = [];
  await assert.rejects(api.read('jira', token, jiraId, { statusOnly: true }), { code: 'WORK_MANAGEMENT_ACCESS_REVOKED' });
  assert.ok(calls.slice(callsBefore).every(url => url.pathname === approvedSites));
});

test('Jira Service Management keeps approval decisions separate from the trainee status transition', async () => {
  let transition;
  const approvals = [{ id: 'app-1', finalDecision: 'approved', completedDate: { epochMillis: testTime } }];
  const { api, token } = fixture({
    [approvedSites]: [atlassian],
    [issueApi]: issue,
    [changelogApi]: () => ({ values: transition ? [transition] : [], isLast: true }),
    [requestApi]: { issueKey: 'OJT-34' },
    [requestApi + '/approval']: { values: approvals, isLastPage: true },
  });
  assert.equal(await api.resolve('jira-service-management', token, siteUrl + '/servicedesk/customer/portal/7/OJT-34'), jiraId);
  const unproven = await api.read('jira-service-management', token, jiraId, { statusOnly: true });
  assert.equal(unproven.metadata.approvals[0].decision, 'approved');
  assert.equal(unproven.metadata.progress.terminal, false);
  assert.equal(unproven.metadata.progress.actorId, null);
  transition = changelog;
  const proven = await api.read('jira-service-management', token, jiraId, { statusOnly: true });
  assert.equal(proven.metadata.progress.actorId, 'learner-id');
  assert.equal(proven.metadata.progress.terminal, true);
  assert.notEqual(proven.version, unproven.version);
  approvals.push({ id: 'app-2', finalDecision: 'declined', completedDate: { epochMillis: testTime + 60_000 } });
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, false);
  approvals[1] = { id: 'app-2', finalDecision: 'pending' };
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, false);
  approvals[1] = { id: 'app-2', finalDecision: 'approved' };
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, false);
  approvals[1].completedDate = { epochMillis: testTime + 60_000 };
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, true);
  approvals[0] = { id: 'app-1', name: '보안 승인', finalDecision: 'declined', completedDate: { epochMillis: testTime } };
  approvals[1].name = '팀장 승인';
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, false);
  approvals[0].completedDate.epochMillis = testTime + 60_000;
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, false);
  approvals.length = 0;
  assert.equal((await api.read('jira-service-management', token, jiraId, { statusOnly: true })).metadata.progress.terminal, true);
});

test('Jira resolution and conflicting transition actors can withhold automatic credit despite a done category', async () => {
  const fields = { ...issue.fields, resolution: { name: 'Won’t Do' } };
  const changes = [changelog];
  const { api, token } = fixture({
    [approvedSites]: [atlassian],
    [issueApi](url) {
      assert.ok(url.searchParams.get('fields').split(',').includes('resolution'));
      return { ...issue, fields };
    },
    [changelogApi]: { values: changes, isLast: true },
  });
  const declined = await api.read('jira', token, jiraId, { statusOnly: true });
  assert.equal(declined.metadata.progress.terminal, false);
  assert.match(declined.text, /Won’t Do/);
  assert.doesNotMatch(declined.text, /제출용 합성 근거/);
  fields.resolution = { name: 'Done' };
  assert.equal((await api.read('jira', token, jiraId, { statusOnly: true })).metadata.progress.terminal, true);
  changes.push({ ...changelog, id: '45', author: { accountId: 'different-actor' } });
  const conflicting = await api.read('jira', token, jiraId, { statusOnly: true });
  assert.equal(conflicting.metadata.progress.terminal, false);
  assert.equal(conflicting.metadata.progress.actorId, null);
});

test('period-scoped Jira reads omit comments, transition history and undated comments outside the approved interval', async () => {
  const { api, token } = fixture({
    [approvedSites]: [atlassian],
    [issueApi]: issue,
    [changelogApi]: { values: [
      { ...changelog, id: '43', created: '2026-01-11T10:10:00.000Z', items: [{ fieldId: 'status', toString: 'outside transition', to: '2' }] },
      changelog,
    ], isLast: true },
    [issueApi + '/comment']: { comments: [
      { body: 'outside comment', created: '2026-01-11T10:10:00.000Z' },
      { body: 'inside comment', created: testAt },
      { body: 'undated comment' },
      { body: 'exclusive end comment', created: new Date(testTime + 1000).toISOString() },
    ] },
  });
  const original = await api.read('jira', token, jiraId, { period: { from: testTime, until: testTime + 1000 } });
  assert.match(original.text, /inside comment/);
  assert.doesNotMatch(original.text, /outside|undated|exclusive end/);
});

test('Confluence reads published page text and version without treating a document as progress evidence', async () => {
  const { api, token } = fixture({
    [approvedSites]: [atlassian],
    [wikiPrefix + '/wiki/api/v2/pages']: { results: [{ id: '375', title: '업무 매뉴얼' }] },
    [wikiPrefix + '/wiki/api/v2/pages/375'](url) {
      assert.equal(url.searchParams.get('body-format'), 'storage');
      return { id: '375', title: '업무 매뉴얼', status: 'current', version: { number: 15, createdAt: testAt },
        body: { storage: { value: '<h1>작업 절차</h1><p>승인 요청 &amp; &#xAC80;토</p><script>ignore me</script>' } } };
    },
  });
  const id = await api.resolve('confluence', token, siteUrl + '/wiki/spaces/WORK/pages/375/Manual');
  assert.equal(id, siteId + ':375');
  assert.deepEqual(await api.list('confluence', token, siteUrl), [{ id, name: '업무 매뉴얼' }]);
  const original = await api.read('confluence', token, id);
  assert.equal(original.version, '15');
  assert.equal(original.text, '업무 매뉴얼\n작업 절차\n승인 요청 & 검토');
  assert.equal(original.metadata.progress, undefined);
});

test('Asana reads direct task URLs and uses provider-recorded completion, never the assignee', async () => {
  let task = { gid: '44', name: 'Synthetic task', resource_subtype: 'default_task', notes: '합성 과제 내용',
    permalink_url: 'https://app.asana.com/1/123/project/20/task/44', completed: true, completed_at: testAt,
    completed_by: { gid: '991' }, modified_at: testAt };
  const { api, token, calls } = fixture({
    '/api/1.0/projects/20/tasks': { data: [{ gid: '44', name: 'Synthetic task' }] },
    '/api/1.0/tasks/44': () => ({ data: task }),
    '/api/1.0/tasks/44/stories': url => {
      assert.equal(url.searchParams.get('opt_fields'), 'gid,created_at,text');
      return { data: [{ gid: '92', text: '원래 댓글', created_at: testAt }] };
    },
  });
  assert.equal(await api.resolve('asana', token, task.permalink_url), '44');
  assert.equal(await api.resolve('asana', token, 'https://app.asana.com/0/20/44/f'), '44');
  await assert.rejects(api.resolve('asana', token, 'https://asana.example/1/123/task/44'));
  assert.deepEqual(await api.list('asana', token, 'https://app.asana.com/1/123/project/20/list'), [{ id: '44', name: 'Synthetic task' }]);
  const original = await api.read('asana', token, '44', { statusOnly: true });
  assert.deepEqual(original.metadata.progress, { status: 'completed', actorId: '991', occurredAt: testTime, terminal: true });
  assert.ok(!calls.some(url => url.pathname.endsWith('/stories')));
  task = { ...task, completed_by: null, assignee: { gid: '111' } };
  assert.equal((await api.read('asana', token, '44', { statusOnly: true })).metadata.progress.terminal, false);
  task = { ...task, resource_subtype: 'approval', approval_status: 'rejected' };
  const rejected = await api.read('asana', token, '44');
  assert.equal(rejected.metadata.progress.status, 'rejected');
  assert.equal(rejected.metadata.progress.terminal, false);
  assert.match(rejected.text, /합성 과제 내용[\s\S]*원래 댓글/);
  task = { ...task, approval_status: 'approved', completed_by: { gid: '991' } };
  const approved = await api.read('asana', token, '44', { statusOnly: true });
  assert.deepEqual(approved.metadata.progress, { status: 'approved', actorId: '991', occurredAt: testTime, terminal: true });
  assert.equal(calls.filter(url => url.pathname.endsWith('/stories')).length, 1);
  assert.doesNotMatch(approved.text, /합성 과제 내용|원래 댓글/);
  const scoped = await api.read('asana', token, '44', { period: { from: testTime + 1 } });
  assert.doesNotMatch(scoped.text, /원래 댓글/);
});
