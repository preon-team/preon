import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuthoring } from '../src/authoring.mjs';
import { CATALOG } from '../src/catalog.mjs';

class MemoryStore {
  constructor() { this.rows = new Map(); }
  get(col, id, companyId) { const v = this.rows.get(`${col}:${id}`); return v?.companyId === companyId ? structuredClone(v) : null; }
  list(col, companyId) { return [...this.rows].filter(([key,v]) => key.startsWith(`${col}:`) && v.companyId === companyId).map(([,v]) => structuredClone(v)); }
  put(col, value) { this.rows.set(`${col}:${value.id}`, structuredClone(value)); return value; }
  transaction(fn) { const previous = structuredClone(this.rows); try { return fn(); } catch (e) { this.rows = previous; throw e; } }
  audit() {}
}

function fixture(overrides = {}) {
  const store = new MemoryStore();
  const jobs = [];
  store.put('connections', { id: 'slack-a', companyId: 'a', provider: 'slack', status: 'active',
    resourceIds: ['historic', 'training'], approved: { read:true, transform:true, ai:true, disclose:true } });
  store.put('capabilities', { id: 'slack-a', connectionId:'slack-a', companyId:'a', practiceRead:true, post:true, handoff:true, sourceRead:true, verifiedAt:new Date().toISOString() });
  const defaultConnectors = { collect:async () => [{ resourceId:'historic', version:'v1', text:'실제 요청과 인계된 최종 결과 및 후속 업무', title:'완료 사례' }] };
  const defaultAi = { generate: async ({ evidence }) => ({ tasks: [draft(evidence[0])], gaps:[] }) };
  const service = createAuthoring({ store, connectors:overrides.connectors || defaultConnectors,
    ai:overrides.ai || defaultAi, enqueue:(...args) => jobs.push(args) });
  return { store, jobs, service };
}

function draft(evidence) {
  const ref = { evidenceId:evidence.id, resourceId:evidence.resourceId, version:evidence.version };
  return { code:'OJT-01', learnerBrief:'목적과 기한을 확인해 요청자에게 회신하세요.',
    sourceRefs:[ref], starter:{ template:'목적:\n결과물:\n기한:', containsAnswer:false },
    roles:[{role:'requester',trigger:'start',text:'[교육용 AI · 요청자] 확인 후 알려주세요.',sourceRefs:[ref]},
      {role:'receiver',trigger:'accepted',text:'[교육용 AI · 수신자] 인계 내용을 확인했습니다.',sourceRefs:[ref]}],
    rubric:[{id:'scope',label:'결과물과 기한이 확인되어 있다.',sourceRefs:[ref]}],
    handoff:{action:'message',pattern:'최종 인계',receiver:'요청자'},
    comparison:{text:'실제 팀은 목적과 기한을 확인하고 회신했습니다.',sourceRefs:[ref]},
    successor:{text:'수신자가 합의된 기한에 따라 다음 업무를 시작했습니다.',sourceRefs:[ref]},
    disclosure:{approved:true},
  };
}

async function prepared(options = {}) {
  const f = fixture(options);
  const p = await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic',runtime:{connectionId:'slack-a',resourceId:'training'}, ...options.project});
  await f.service.collectProject('a',p.id);
  await f.service.generateProject('a',p.id);
  return { ...f, projectId:p.id };
}

test('canonical catalogue has precisely all 28 real tasks', () => {
  assert.equal(CATALOG.length,28);
  assert.deepEqual(CATALOG.map(t => t.code),Array.from({length:28},(_,i) => `OJT-${String(i+1).padStart(2,'0')}`));
  assert.equal(CATALOG[27].title,'업무 종료와 기록 보관');
});

test('project creation checks tenant, individual approvals and resource scope', async () => {
  const {service,store} = fixture();
  await assert.rejects(service.createProject('b',{connectionId:'slack-a',resourceId:'historic'}),{status:404});
  await assert.rejects(service.createProject('a',{connectionId:'slack-a',resourceId:'other'}),{status:403});
  const c=store.get('connections','slack-a','a'); c.approved.ai=false; store.put('connections',c);
  await assert.rejects(service.createProject('a',{connectionId:'slack-a',resourceId:'historic'}),{code:'approval_required'});
});

test('normal route queues collection and generation; source + version retries deduplicate evidence', async () => {
  const f=fixture();
  const p=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'});
  assert.equal(f.jobs[0][0],'authoring.collect');
  const same=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'});
  assert.equal(p.id,same.id);
  await f.service.collectProject('a',p.id); await f.service.collectProject('a',p.id);
  assert.equal(f.store.list('evidence','a').length,1);
  assert.equal(f.jobs.filter(j=>j[0]==='authoring.generate').length,2);
});

test('partial collection preserves successes, distinguishes technical errors from business gaps', async () => {
  const f=fixture({connectors:{collect:async()=>({items:[{resourceId:'historic',version:'v1',text:'최종 결과'}],errors:[{resourceId:'missing',code:'rate_limit'}]})}});
  const p=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'});
  const result=await f.service.collectProject('a',p.id);
  assert.equal(result.status,'partial'); assert.equal(result.collection.read,1);
  assert.equal(f.store.list('gaps','a').length,0);
});

test('unapproved linked resources are excluded, never sent to AI', async () => {
  const f=fixture({connectors:{collect:async()=>[{resourceId:'historic',version:'1',text:'승인 원문'},{resourceId:'private',version:'2',text:'개인 대화'}]}});
  const p=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'});
  const result=await f.service.collectProject('a',p.id);
  assert.equal(result.collection.excluded,1); assert.equal(f.store.list('evidence','a').length,1);
});

test('missing AI persists failed state without synthesizing success or gap questions', async () => {
  const f=fixture({ai:{generate:async()=>{throw Object.assign(new Error('not set'),{code:'ai_not_configured'});}}});
  const p=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'}); await f.service.collectProject('a',p.id);
  await assert.rejects(f.service.generateProject('a',p.id),{code:'ai_not_configured'});
  assert.equal(f.store.get('projects',p.id,'a').status,'generation_failed');
  assert.equal(f.store.list('tasks','a').length,0); assert.equal(f.store.list('gaps','a').length,0);
});

test('publish freezes exact versions and batch retries do not duplicate', async () => {
  const f=await prepared();
  assert.equal(f.service.validatePublish('a',f.projectId).ready,true);
  const result=f.service.publish('a',f.projectId);
  assert.equal(result.tasks[0].status,'published');
  assert.equal(result.tasks[0].disclosure.approved,true);
  assert.equal(result.tasks[0].disclosure.approvalMethod,'administrator_publish');
  assert.equal(result.tasks[0].runtime.resourceId,'training');
  assert.equal(result.tasks[0].handoff.resourceId,'training');
  assert.equal(f.service.publish('a',f.projectId).alreadyPublished,true);
  await f.service.generateProject('a',f.projectId);
  assert.equal(f.store.list('tasks','a').length,1);
  assert.equal(f.service.validatePublish('a',f.projectId).publishedCount,1);
});

test('publication blocks untested handoff even if link opening or posting succeeds', async () => {
  const f=await prepared(); const cap=f.store.get('capabilities','slack-a','a');cap.handoff=false;f.store.put('capabilities',cap);
  assert.equal(f.service.validatePublish('a',f.projectId).ready,false);
  assert.throws(()=>f.service.publish('a',f.projectId),{code:'publish_blocked'});
});

test('source revocation blocks publication and source references cannot point across tenants', async () => {
  const f=await prepared();const e=f.store.list('evidence','a')[0];e.status='revoked';f.store.put('evidence',e);
  assert.equal(f.service.validatePublish('a',f.projectId).ready,false);
  const c=f.store.get('connections','slack-a','a');c.approved.ai=false;f.store.put('connections',c);
  await assert.rejects(f.service.generateProject('a',f.projectId),{code:'evidence_required'});
});

test('historical source never becomes a training destination by default', async () => {
  const f=fixture();const p=await f.service.createProject('a',{connectionId:'slack-a',resourceId:'historic'});
  await f.service.collectProject('a',p.id); await f.service.generateProject('a',p.id);
  const task=f.store.list('tasks','a')[0]; assert.equal(task.runtime,null); assert.equal(task.handoff,null);
  assert.equal(f.service.validatePublish('a',p.id).ready,false);
});

test('owner confirmation is not treated as a historical artifact', async () => {
  const f=await prepared();const task=f.store.list('tasks','a')[0];const e=f.store.list('evidence','a')[0];e.kind='owner_confirmation';f.store.put('evidence',e);
  const result=f.service.validateTask('a',task);
  assert.ok(result.some(b=>b.field==='comparison'));assert.ok(result.some(b=>b.field==='successor'));
});

test('gap answers require provenance and reopen if the same essential fact remains missing', async () => {
  const f=await prepared({ai:{generate:async({evidence})=>({tasks:[draft(evidence[0])],gaps:[{question:'적용한 기준은 무엇인가요?',codes:['OJT-01'],required:true}]})}});
  const gap=f.store.list('gaps','a')[0];
  await assert.rejects(f.service.answerGap('a',f.projectId,gap.id,{text:'기준 확인'}),{code:'confirmation_required'});
  await f.service.answerGap('a',f.projectId,gap.id,{text:'아직 확인 중입니다.',confirmedBy:'자료 담당자',educationApproved:true});
  await f.service.generateProject('a',f.projectId);
  assert.equal(f.store.get('gaps',gap.id,'a').status,'open');
  assert.equal(f.service.validatePublish('a',f.projectId).ready,false);
});

test('new collected version invalidates prior final confirmation until regeneration', async () => {
  let version='v1';
  const f=await prepared({connectors:{collect:async()=>[{resourceId:'historic',version,text:'실제 결과 원문'}]}});
  assert.equal(f.service.validatePublish('a',f.projectId).ready,true);
  version='v2';await f.service.collectProject('a',f.projectId);
  assert.ok(f.service.validatePublish('a',f.projectId).blockers.some(b=>b.field==='version'));
  await f.service.generateProject('a',f.projectId);
  assert.equal(f.service.validatePublish('a',f.projectId).ready,true);
});

test('AI output cannot set runtime destination, company, status or public approval', async () => {
  const f=await prepared({ai:{generate:async({evidence})=>({tasks:[{...draft(evidence[0]),companyId:'victim',status:'published',version:99,runtime:{connectionId:'private',resourceId:'secret'},disclosure:{approved:true}}],gaps:[]})}});
  const task=f.store.list('tasks','a')[0];
  assert.equal(task.companyId,'a');assert.equal(task.status,'draft');assert.equal(task.version,1);
  assert.equal(task.runtime.connectionId,'slack-a');assert.equal(task.disclosure.approved,false);
});

test('training capability success is checked per resource instead of unrelated connection failures', async () => {
  const f=await prepared();
  f.store.put('capabilities',{id:'slack-a',companyId:'a',connectionId:'slack-a',verifiedAt:new Date().toISOString(),
    practiceRead:false,post:false,handoff:false,resources:[{resourceId:'historic',practiceRead:true,post:false,handoff:false},{resourceId:'training',practiceRead:true,post:true,handoff:true}]});
  assert.equal(f.service.validatePublish('a',f.projectId).ready,true);
});

test('publication requires each education role to match its executable trigger', async () => {
  const f = await prepared();
  const task = f.store.list('tasks', 'a')[0];
  const [requester, receiver] = task.roles;
  for (const roles of [
    [{ ...requester, trigger: 'arbitrary' }, receiver],
    [requester, { ...receiver, trigger: 'start' }],
    [requester, receiver, { ...requester, role: '실제 팀장', trigger: 'report' }],
    [requester, receiver, null],
  ]) {
    f.store.put('tasks', { ...task, roles });
    assert.ok(f.service.validatePublish('a', f.projectId).blockers.some(blocker => blocker.field === 'roles'));
    assert.throws(() => f.service.publish('a', f.projectId), { code: 'publish_blocked' });
  }
  const reviewer = { role: '검토자', trigger: 'report', text: '빠진 근거가 있는지 한번 검토해 주세요.', sourceRefs: requester.sourceRefs };
  const reportTask = { ...task, handoff: { ...task.handoff, reportBeforeHandoff: true } };
  assert.ok(f.service.validateTask('a', reportTask).some(blocker => blocker.field === 'roles'));
  assert.deepEqual(f.service.validateTask('a', { ...reportTask, roles: [requester, reviewer, receiver] }), []);
  assert.ok(f.service.validateTask('a', { ...reportTask, roles: [requester, reviewer, receiver],
    runtime: { ...task.runtime, reportPattern: task.handoff.pattern } }).some(blocker => blocker.field === 'roles'));
});

test('published role snapshots use the verified destination and guard unreleased material', async () => {
  const f = await prepared({ ai: { generate: async ({ evidence }) => {
    const candidate = draft(evidence[0]);
    candidate.roles[0] = { ...candidate.roles[0], roleId: 'external-user', disclosure: 'anytime', destination: { resourceId: 'historic' } };
    return { tasks: [candidate], gaps: [] };
  } } });
  const task = f.store.list('tasks', 'a')[0];
  const [requester, receiver] = task.roles;
  assert.deepEqual(requester.destination, { connectionId: 'slack-a', resourceId: 'training' });
  assert.equal(requester.roleId, 'requester');
  assert.equal(requester.disclosure, 'at_task_start');
  assert.equal(requester.onMissingEvidence, 'hold');
  assert.ok(f.service.validateTask('a', { ...task, roles: [{ ...requester, disclosure: 'anytime' }, receiver] }).some(blocker => blocker.field === 'roles'));
  const beforeAcceptance = { ...task, roles: [requester, receiver, { role: 'reviewer', trigger: 'report',
    text: `뒤의 단계: ${task.successor.text}`, sourceRefs: requester.sourceRefs }] };
  assert.ok(f.service.validateTask('a', beforeAcceptance).some(blocker => blocker.field === 'roles'));
  const afterAcceptance = { ...task, roles: [requester, { ...receiver, text: task.successor.text }] };
  assert.deepEqual(f.service.validateTask('a', afterAcceptance), []);
  f.store.put('tasks', afterAcceptance);
  const result = f.service.publish('a', f.projectId);
  assert.equal(result.tasks[0].roles[1].disclosure, 'after_accepted');
});

test('gap cards route only to the project owner or an operator-approved assignee', async () => {
  const ai = { generate: async ({ evidence }) => {
    const task = draft(evidence[0]);
    const ref = task.sourceRefs[0];
    return { tasks: [task], gaps: [
      { fact: ' 적용한   기준 ', question: '어떤 기준인가요?', code: 'OJT-01', owner: '모델이 고른 사람',
        checkedSourceRefs: [ref, { ...ref, version: 'wrong' }], neededEvidence: '적용 기준을 확인할 승인 기록', required: true },
      { fact: '적용한 기준', question: '같은 자료를 다시 요청', code: 'OJT-01', required: true },
      { fact: '정확한 시각', question: '정확히 몇 분인가요?', code: 'OJT-01', required: false },
    ] };
  } };
  const projectOwner = await prepared({ ai, project: { owner: ' 담당자 A ' } });
  const assigned = projectOwner.store.list('gaps', 'a');
  assert.equal(assigned.length, 1);
  assert.equal(assigned[0].owner, '담당자 A');
  assert.equal(assigned[0].routing.source, 'project_owner');
  assert.deepEqual(assigned[0].checkedSourceRefs, projectOwner.store.list('tasks', 'a')[0].sourceRefs);
  assert.equal(assigned[0].neededEvidence, '적용 기준을 확인할 승인 기록');

  const unresolved = await prepared({ ai });
  const [unassigned] = unresolved.store.list('gaps', 'a');
  assert.equal(unassigned.owner, null);
  const route = input => unresolved.service.answerGap('a', unresolved.projectId, unassigned.id, input);
  const manual = await route({ action: 'assign_owner', owner: '담당자 B' });
  assert.deepEqual(manual.routing, { status: 'assigned', source: 'operator' });
  await assert.rejects(route({ action: 'assign_owner', owner: '다른 담당자' }), { code: 'gap_owner_unavailable' });
  await assert.rejects(route({ text: '내용', confirmedBy: '다른 담당자', educationApproved: true }), { code: 'gap_owner_required' });
  const answer = { text: '사업팀에서 8월에 사용한 적용 기준입니다.', confirmedBy: '담당자 B', scope: '사업팀 8월', educationApproved: true };
  const accepted = await route(answer);
  assert.deepEqual(await route(answer), accepted);
  const evidence = unresolved.store.get('evidence', accepted.evidenceId, 'a');
  assert.equal(evidence.kind, 'owner_confirmation');
  assert.equal(evidence.confirmedBy, '담당자 B');
  assert.deepEqual(evidence.scope, { codes: ['OJT-01'], description: '사업팀 8월' });
  assert.deepEqual(evidence.approved, { read: true, transform: true, ai: true, disclose: false });
  const task = unresolved.store.list('tasks', 'a')[0];
  const reference = { evidenceId: evidence.id, resourceId: evidence.resourceId, version: evidence.version };
  const withConfirmation = { ...task, sourceRefs: [...task.sourceRefs, reference] };
  assert.deepEqual(unresolved.service.validateTask('a', withConfirmation), []);
  assert.ok(unresolved.service.validateTask('a', { ...withConfirmation, code: 'OJT-02' }).some(blocker => blocker.field === 'sourceRefs'));
  assert.ok(unresolved.service.validateTask('a', { ...task, roles: [{ ...task.roles[0], sourceRefs: [reference] }, task.roles[1]] }).some(blocker => blocker.field === 'roles'));

  await unresolved.service.generateProject('a', unresolved.projectId);
  const reopened = unresolved.store.get('gaps', unassigned.id, 'a');
  assert.equal(reopened.owner, '담당자 B');
  assert.equal(reopened.reopenReason, 'required_fact_still_unconfirmed');
  assert.deepEqual(reopened.evidenceIds, [accepted.evidenceId]);
});
