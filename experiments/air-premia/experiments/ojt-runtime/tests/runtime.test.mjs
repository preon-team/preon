import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntime } from '../src/runtime.mjs';
import { importDemoTask } from '../src/demo-task.mjs';
import { readFile } from 'node:fs/promises';

function setup(options = {}) {
  const collections = new Map();
  const copy=value=>value?structuredClone(value):value;
  const store={get:(c,id,companyId)=>copy(collections.get(c)?.get(`${companyId}:${id}`)||null),list:(c,companyId)=>[...(collections.get(c)?.values()||[])].filter(v=>v.companyId===companyId).map(copy),put:(c,v)=>{if(!collections.has(c))collections.set(c,new Map());collections.get(c).set(`${v.companyId}:${v.id}`,copy(v));return copy(v);},transaction:fn=>fn(),audit:()=>{}};
  const companyId='company-a';
  store.put('connections',{id:'slack',companyId,provider:'slack',resourceIds:['C123'],status:'active',approved:{read:true,transform:true,ai:true,disclose:true}});
  store.put('capabilities',{id:'slack',companyId,connectionId:'slack',practiceRead:true,post:true,handoff:true,verifiedAt:new Date().toISOString()});
  store.put('evidence',{id:'history',companyId,connectionId:'slack',resourceId:'C123',version:'v1',text:'PRIVATE HISTORIC ANSWER'});
  for(let i=1;i<=28;i++)store.put('tasks',{id:`task-${i}`,companyId,code:`OJT-${String(i).padStart(2,'0')}`,title:`업무 ${i}`,version:1,status:'published',publishedAt:'2026-11-27',sourceRefs:[{evidenceId:'history',resourceId:'C123',version:'v1'}],learnerBrief:'문서 작성 후 인계',starter:{template:'요약: __',containsAnswer:false},rubric:[{id:'r1',label:'담당자를 명시한다'}],roles:[{role:'요청자',trigger:'start',text:'요청합니다'},{role:'수신자',trigger:'accepted',text:'후속 작업을 진행합니다'}],runtime:{connectionId:'slack',resourceId:'C123'},handoff:{connectionId:'slack',resourceId:'C123',action:'message',pattern:'최종 인계',receiver:'다음 담당'},comparison:{text:'실제 결과'},successor:{text:'후속 업무'},disclosure:{approved:true}});
  let sent=0;const posts=[];const messages=new Map();const jobs=[];
  const connectors={assertAudience:async(c,r,actorId)=>({channel:r.split(':')[0],teamId:'T123',memberIds:[actorId,'UBOT'],botUserId:'UBOT'}),post:async(c,r,m)=>{posts.push({c,r,m});return{ts:`100.${String(++sent).padStart(6,'0')}`};},read:async(c,r)=>({resourceId:r,version:`thread-${r}`,text:'최종 인계: 다음 담당',title:r,metadata:{messages:messages.get(r)||[]}})};
  const ai={review:async({evidence})=>{assert(!evidence.some(e=>e.text==='PRIVATE HISTORIC ANSWER'),'historical answer must not reach feedback model');const ref=evidence.find(e=>(e.evidenceId||'').startsWith('work:'));return{judgement:'accepted',feedback:'인수 가능합니다.',sourceRefs:[ref],checks:[{rubricId:'r1',met:true,sourceRefs:[ref]}]};},help:async({evidence})=>({feedback:'담당자를 확인하세요',sourceRefs:[evidence[0]],held:false})};
  const runtime=createRuntime({store,connectors,ai,...options,enqueue:async(type,payload,c,key)=>{jobs.push({type,payload,c,key});return{type,payload};}});
  async function assigned(){const a=await runtime.assign(companyId,{learnerId:'신입',slackUserId:'U123',channelId:'C123'});await runtime.dispatch(companyId,a.id);return store.get('assignments',a.id,companyId);}
  function event(a,index=0,id='ev1',ts='200.000001') {const item=a.items[index];const text='최종 인계: 다음 담당';messages.set(item.resourceId,[{user:'U123',ts,text}]);return{id,connectionId:'slack',resourceId:item.resourceId,actorId:'U123',action:'message',text,messageTs:ts,version:ts,occurredAt:Number(ts)*1000};}
  return{store,companyId,connectors,ai,runtime,posts,messages,jobs,assigned,event};
}

test('all28 required, assignment idempotent, cards get distinct actual app threads',async()=>{const s=setup();const a=await s.assigned();assert.equal(a.items.length,28);assert.equal(new Set(a.items.map(i=>i.resourceId)).size,28);assert.equal(s.posts.filter(p=>p.m.text.includes('과제 안내')).length,28);const same=await s.runtime.assign(s.companyId,{learnerId:'신입',slackUserId:'U123',channelId:'C123'});assert.equal(same.id,a.id);await s.runtime.dispatch(s.companyId,a.id);assert.equal(s.posts.filter(p=>p.m.text.includes('과제 안내')).length,28);assert.equal(s.runtime.summary('other-company').length,0);});
test('cannot assign only27 or post without actual handoff capability',async()=>{const s=setup();const t=s.store.get('tasks','task-28',s.companyId);t.status='draft';s.store.put('tasks',t);await assert.rejects(s.assigned,/28/);t.status='published';s.store.put('tasks',t);const cap=s.store.get('capabilities','slack',s.companyId);cap.handoff=false;s.store.put('capabilities',cap);await assert.rejects(s.assigned,/인계 이벤트/);});
test('a single published assignment completes independently of the catalog', async () => {
  const s = setup();
  const input = { learnerId: '신입', slackUserId: 'U123', taskId: 'task-16' };
  const missing = s.store.get('tasks', 'task-28', s.companyId);
  s.store.put('tasks', { ...missing, status: 'draft' });
  await assert.rejects(s.runtime.assign(s.companyId, { ...input, taskId: missing.id }), { code: 'TASK_NOT_READY' });
  const a = await s.runtime.assign(s.companyId, input);
  assert.equal((await s.runtime.assign(s.companyId, input)).id, a.id);
  assert.equal(a.mode, 'single-task');
  assert.deepEqual(a.items.map(({ code }) => code), ['OJT-16']);
  assert.equal(s.posts.length, 0);
  await s.runtime.dispatch(s.companyId, a.id);
  const sent = s.store.get('assignments', a.id, s.companyId);
  const event = await s.runtime.handleEvent(s.companyId, s.event(sent));
  await s.runtime.processHandoff(s.companyId, event.id);
  assert.equal(s.store.get('assignments', a.id, s.companyId).status, 'completed');
});
test('the first sequential card has the scoped workspace and retries do not prepare future lessons', async () => {
  const opened = [];
  const s = setup({
    prepareLessonWorkspace: async (_assignment, item) => {
      opened.push(item.code);
      return {
        links: [{ label: 'Google Docs 작업본', url: 'https://docs.google.com/document/d/TestDocumentID/edit' }],
        workResources: [],
      };
    },
  });
  const id = 'training-sequential';
  const taskIds = s.store.list('tasks', s.companyId).map(task => {
    s.store.put('tasks', { ...task, mode: 'demo', reviewMode: 'manual', demoCourseId: id });
    return task.id;
  });
  s.store.put('demoCourses', { id, companyId: s.companyId, status: 'published', sequential: true, taskIds });
  const connection = s.store.get('connections', 'slack', s.companyId);
  s.store.put('connections', { ...connection, trainingResourceId: 'C123' });
  const assignment = await s.runtime.assign(s.companyId, { learnerId: '신입', slackUserId: 'U123' }, 'C123', id);
  await s.runtime.dispatch(s.companyId, assignment.id);
  await s.runtime.dispatch(s.companyId, assignment.id);
  assert.deepEqual(opened, ['OJT-01']);
  const cards = s.posts.filter(post => post.m.blocks?.[0]?.type === 'header');
  assert.equal(cards.length, 1);
  assert.match(JSON.stringify(cards[0].m.blocks), /TestDocumentID/);
  const task = s.runtime.learnerTask(s.companyId, { slack: 'U123', subject: 'user-test' }, assignment.id, 'OJT-01');
  assert.match(task.trainingLinks[0].url, /TestDocumentID/);
});
test('a question quoting the handoff phrase stays a question', async () => {
  const s = setup();
  const assignment = await s.assigned();
  await s.runtime.handleEvent(s.companyId, { ...s.event(assignment), text: '? 최종 인계는 어떻게 해요?' });
  assert.equal(s.jobs.filter(job => job.type === 'handoff').length, 0);
  assert.equal(s.jobs.filter(job => job.type === 'help').length, 1);
});

test('the newer education workflow keeps the model result private even after an accepted handoff', async () => {
  const s = setup();
  const task = s.store.get('tasks', 'task-1', s.companyId);
  task.projectId = 'guided-project';
  task.comparison = { text: 'ADMIN_ONLY_EXAMPLE' };
  s.store.put('projects', { id: task.projectId, companyId: s.companyId, status: 'published', reviewSources: true });
  s.store.put('tasks', task);
  const assignment = await s.assigned();
  const event = await s.runtime.handleEvent(s.companyId, s.event(assignment));
  const assessment = await s.runtime.processHandoff(s.companyId, event.id);
  assert.equal(assessment.result.judgement, 'accepted');
  assert.doesNotMatch(s.posts.map(post => post.m.text).join('\n'), /ADMIN_ONLY_EXAMPLE/);
  assert.match(s.posts.map(post => post.m.text).join('\n'), /인수 가능합니다/);
});

test('an exception closes training only when the approved rule and the actual handoff record agree', async () => {
  const s = setup();
  const task = s.store.get('tasks', 'task-1', s.companyId);
  task.exceptionRule = { text: '응답 지연을 운영 담당에게 넘기면 예외 종료 가능', sourceRefs: task.sourceRefs };
  s.store.put('tasks', task);
  const assignment = await s.assigned();
  s.ai.review = async ({ evidence, task: publicTask }) => {
    assert.match(publicTask.exceptionRule, /응답 지연/);
    return { judgement: 'exception_closed', feedback: '교육 기록을 확인했어요.', sourceRefs: [evidence[0]], checks: [] };
  };
  const incomplete = s.event(assignment, 0, 'exception-incomplete');
  const first = await s.runtime.handleEvent(s.companyId, incomplete);
  assert.equal((await s.runtime.processHandoff(s.companyId, first.id)).result.judgement, 'held');
  const next = s.event(assignment, 0, 'exception-complete', '202.000001');
  next.text = '최종 인계: 다음 담당\n보류 사유: 응답 지연\n다음 담당: 운영 담당\n재확인 시점: 내일 오전 10시';
  s.messages.set(next.resourceId, [{ ts: next.messageTs, user: next.actorId, text: next.text }]);
  const second = await s.runtime.handleEvent(s.companyId, next);
  const result = await s.runtime.processHandoff(s.companyId, second.id);
  assert.deepEqual(result.result.exceptionRecord, { reason: '응답 지연', nextOwner: '운영 담당', verifyAt: '내일 오전 10시' });
  assert.equal(result.result.judgement, 'exception_closed');
  assert.equal(s.store.get('assignments', assignment.id, s.companyId).completed, 1);
  assert.ok(s.posts.some(post => post.m.text.includes('교육용 예외 종료')));
  assert.ok(!s.posts.some(post => post.m.text.includes('후속 업무:')));
});

test('formal assignment remains unready when a required AI provider is not configured', async () => {
  const s = setup();
  s.ai.configured = () => false;
  assert.equal(s.runtime.readiness(s.companyId).filter(task => task.ready).length, 0);
  await assert.rejects(s.assigned, { code: 'AI_NOT_CONFIGURED' });
});

test('formal manual reviews work without AI and respect feature changes after handoff', async () => {
  let manualEnabled = false;
  const s = setup({ featureEnabled: key => key !== 'review' && (key !== 'manualReview' || manualEnabled) });
  s.ai.configured = () => false;
  s.ai.review = () => assert.fail('manual review must never call a model');
  for (const task of s.store.list('tasks', s.companyId)) s.store.put('tasks', { ...task, reviewMode: 'manual' });
  assert.equal(s.runtime.readiness(s.companyId).some(task => task.ready), false);
  manualEnabled = true;
  assert.equal(s.runtime.readiness(s.companyId).every(task => task.ready), true);
  const assignment = await s.assigned();
  assert.equal(assignment.mode, 'course');
  const record = await s.runtime.handleEvent(s.companyId, s.event(assignment));
  assert.equal((await s.runtime.processHandoff(s.companyId, record.id)).status, 'manual_pending');
  const review = { judgement: 'accepted', checked: ['r1'], feedback: '필수 내용을 모두 확인했습니다.' };
  manualEnabled = false;
  assert.throws(() => s.runtime.manualReview(s.companyId, record.id, review), { code: 'FEATURE_DISABLED' });
  manualEnabled = true;
  assert.equal((await s.runtime.manualReview(s.companyId, record.id, review)).result.reviewer, 'admin');
  assert.equal(s.runtime.summary(s.companyId)[0].completed, 1);
});
test('trainee reports before handing off, receives a revision, and completes on a new native signal', async () => {
  const s = setup();
  const task = s.store.get('tasks', 'task-1', s.companyId);
  task.runtime.reportPattern = '진행 공유';
  task.handoff.reportBeforeHandoff = true;
  task.roles.push({ role: '검토자', trigger: 'report', text: '수정한 위치를 알려 주세요.' });
  s.store.put('tasks', task);
  const assignment = await s.assigned();
  const item = assignment.items[0];
  assert.ok(s.posts.some(post => post.m.text.includes('1. 진행 공유:') && post.m.text.includes('2. 인계:')));
  const report = { ts: '150.000001', user: item.actorId, text: '진행 공유: 담당 확인 중' };
  const signal = (message, id, version = message.ts) => ({ id, connectionId: item.connectionId,
    resourceId: item.resourceId, actorId: item.actorId, action: 'message', text: message.text,
    messageTs: message.ts, version, occurredAt: Number(message.ts) * 1000 });
  s.messages.set(item.resourceId, [report]);
  await s.runtime.handleEvent(s.companyId, signal({ ...report, text: '진행 공유라는 표현을 써도 되나요?' }, 'quoted-report'));
  await s.runtime.handleEvent(s.companyId, signal(report, 'actual-report'));
  const replies = s.jobs.filter(job => job.type === 'roleReply');
  assert.equal(replies.length, 1);
  s.ai.help = async ({ evidence, question, task }) => {
    assert.deepEqual(evidence[0].metadata.messages.map(message => message.text), [report.text]);
    assert.match(question, /중간 보고/);
    assert.deepEqual(task.rubric, [{ id: 'r1', label: '담당자를 명시한다' }]);
    assert.equal(task.comparison, undefined);
    return { held: false, feedback: '담당을 수정한 위치를 확인할 수 있나요?', sourceRefs: [evidence[0]] };
  };
  const send = s.connectors.post;
  const attempts = [];
  s.connectors.post = async (connection, resourceId, message) => {
    if (message.text.includes('수정한 위치')) {
      attempts.push(message.idempotencyKey);
      if (attempts.length === 1) throw Object.assign(new Error('Slack rate limit'), { code: 'HTTP_429' });
    }
    return send(connection, resourceId, message);
  };
  await assert.rejects(s.runtime.roleReply(s.companyId, replies[0].payload), { code: 'HTTP_429' });
  await s.runtime.roleReply(s.companyId, replies[0].payload);
  await s.runtime.roleReply(s.companyId, replies[0].payload);
  assert.equal(attempts.length, 2);
  assert.equal(attempts[0], attempts[1]);
  assert.equal(s.posts.filter(post => post.m.text.includes('수정한 위치')).length, 1);
  assert.match(s.posts.at(-1).m.text, /\[교육용 AI · 검토자\].*\n읽은 위치:/);
  assert.equal(s.runtime.summary(s.companyId)[0].items[0].reportFeedback.outcome, 'grounded');

  const handoff = { ts: '200.000001', user: item.actorId, text: '최종 인계: 다음 담당' };
  s.messages.set(item.resourceId, [{ ...report, edited: { ts: '201.000001' } }, handoff]);
  const premature = await s.runtime.handleEvent(s.companyId, signal(handoff, 'premature'));
  assert.equal((await s.runtime.processHandoff(s.companyId, premature.id)).result.judgement, 'held');
  assert.equal(s.store.get('events', premature.id, s.companyId).holdCode, 'REPORT_REQUIRED');
  assert.equal(s.store.get('assignments', assignment.id, s.companyId).completed, 0);

  const acceptedReview = s.ai.review;
  s.ai.review = async args => ({ ...await acceptedReview(args), judgement: 'needs_revision', feedback: '기한을 넣어 주세요.' });
  const correctedReport = { ...report, ts: '210.000001' };
  const firstHandoff = { ...handoff, ts: '220.000001' };
  s.messages.set(item.resourceId, [correctedReport, firstHandoff]);
  const first = await s.runtime.handleEvent(s.companyId, signal(firstHandoff, 'first-valid'));
  assert.equal((await s.runtime.processHandoff(s.companyId, first.id)).result.judgement, 'needs_revision');
  assert.ok(s.posts.some(post => post.m.text.includes('실제 결과와 비교')));
  assert.ok(!s.posts.some(post => post.m.text.includes('후속 업무:')));
  assert.equal(s.store.get('assignments', assignment.id, s.companyId).completed, 0);

  s.ai.review = acceptedReview;
  const finalHandoff = { ...handoff, ts: '230.000001', text: '최종 인계: 다음 담당 · 기한 금요일' };
  s.messages.set(item.resourceId, [correctedReport, firstHandoff, finalHandoff]);
  const last = await s.runtime.handleEvent(s.companyId, signal(finalHandoff, 'resubmitted'));
  assert.equal((await s.runtime.processHandoff(s.companyId, last.id)).result.judgement, 'accepted');
  assert.ok(s.posts.some(post => post.m.text.includes('후속 업무:')));
  assert.equal(s.store.get('assignments', assignment.id, s.companyId).completed, 1);
});
test('published tasks stay unready when only a different channel is verified or source approval is revoked', async () => {
  const s = setup();
  const cap = s.store.get('capabilities', 'slack', s.companyId);
  s.store.put('capabilities', { ...cap, resources: [{ resourceId: 'COTHER', practiceRead: true, post: true, handoff: true }] });
  assert.equal(s.runtime.readiness(s.companyId).filter(row => row.ready).length, 0);
  await assert.rejects(s.assigned, /인계 이벤트/);
  s.store.put('capabilities', cap);
  assert.equal(s.runtime.readiness(s.companyId).filter(row => row.ready).length, 28);
  const source = s.store.get('evidence', 'history', s.companyId);
  s.store.put('evidence', { ...source, status: 'revoked' });
  assert.equal(s.runtime.readiness(s.companyId).filter(row => row.ready).length, 0);
  await assert.rejects(s.assigned, /근거/);
  assert.equal(s.store.list('assignments', s.companyId).length, 0);
});
test('imported OJT-10 waits for manual review and completes without any AI call', async () => {
  const s = setup();
  s.ai.review = async () => { assert.fail('OpenAI must not run in the demo'); };
  const connection = s.store.get('connections', 'slack', s.companyId);
  connection.trainingResourceId = 'C123';
  connection.approved.ai = false;
  s.store.put('connections', connection);
  const document = JSON.parse(await readFile(new URL('../docs/OJT-10-Codex-데모.json', import.meta.url), 'utf8'));
  const task = importDemoTask(s.store, s.companyId, document, connection);
  const assignment = await s.runtime.assign(s.companyId, { taskId: task.id, learnerId: '데모', slackUserId: 'U123' }, 'C123');
  await s.runtime.dispatch(s.companyId, assignment.id);
  const card = s.store.get('assignments', assignment.id, s.companyId);
  assert.equal(s.runtime.summary(s.companyId).find(a => a.id === assignment.id).items[0].status, 'in_progress');
  const signal = s.event(card);
  signal.text = '최종 인계 게시 담당: 교육 공지 본문';
  s.messages.set(signal.resourceId, [{ user: 'U123', ts: signal.messageTs, text: signal.text }]);
  const event = await s.runtime.handleEvent(s.companyId, signal);
  assert.equal((await s.runtime.processHandoff(s.companyId, event.id)).status, 'manual_pending');
  assert.throws(() => s.runtime.manualReview(s.companyId, event.id, { judgement: 'accepted', feedback: '확인했습니다.', checked: [] }), /모든 기준/);
  await s.runtime.manualReview(s.companyId, event.id, { judgement: 'accepted', feedback: '확인했습니다.', checked: task.rubric.map(rule => rule.id) });
  const complete = s.store.get('assignments', assignment.id, s.companyId);
  assert.equal(complete.status, 'completed');
  assert.equal(complete.completed, 1);
  assert.ok(s.posts.some(post => post.m.text.startsWith('[교육용 OJT · 운영자]')));
  assert.ok(s.posts.some(post => post.m.text.startsWith('[교육용 OJT · 요청자]')));
  assert.ok(s.posts.some(post => post.m.text.startsWith('[교육용 OJT · 수신자]')));
});

test('reviewer holds bad citations and suppresses replies to a report edited while the model runs', async () => {
  const s = setup();
  const assignment = await s.assigned();
  const item = assignment.items[0];
  const notify = async (ts) => {
    const signal = { ...s.event(assignment, 0, `report-${ts}`, ts), text: '중간 보고: 확인 중' };
    s.messages.set(item.resourceId, [{ ts, user: item.actorId, text: signal.text }]);
    const event = await s.runtime.handleEvent(s.companyId, signal);
    return { assignmentId: assignment.id, code: item.code, eventId: event.id };
  };
  s.ai.help = async ({ evidence }) => ({
    held: false, feedback: 'Unverified content', sourceRefs: [{ ...evidence[0], version: 'invented' }],
  });
  await s.runtime.roleReply(s.companyId, await notify('150.000001'));
  const outcome = s.runtime.summary(s.companyId)[0].items[0].reportFeedback;
  assert.equal(outcome.outcome, 'held');
  assert.equal(outcome.holdCode, 'AI_CITATION');
  assert.match(s.posts.at(-1).m.text, /검토를 보류/);
  assert.ok(!s.posts.some(post => post.m.text.includes('Unverified content')));

  const edited = await notify('151.000001');
  s.ai.help = async ({ evidence }) => {
    s.messages.get(item.resourceId)[0].edited = { ts: '152.000001' };
    return { held: false, feedback: 'Stale response', sourceRefs: [evidence[0]] };
  };
  const count = s.posts.length;
  await s.runtime.roleReply(s.companyId, edited);
  assert.equal(s.posts.length, count);
  assert.equal(s.runtime.summary(s.companyId)[0].items[0].status, 'in_progress');
});

test('advisor honors held and keeps prior comparison and receiver messages out of model input', async () => {
  const s = setup();
  const assignment = await s.assigned();
  const item = assignment.items[0];
  s.messages.set(item.resourceId, [
    { ts: '150.000001', user: 'UBOT', text: 'PRIVATE COMPARISON ALREADY REVEALED' },
    { ts: '151.000001', user: item.actorId, text: '? 기한 문의' },
    { ts: '152.000001', user: item.actorId, bot_id: 'B1', text: 'PRIVATE BOT PAYLOAD' },
  ]);
  s.ai.help = async ({ evidence }) => {
    assert.doesNotMatch(JSON.stringify(evidence), /PRIVATE/);
    assert.match(evidence[0].text, /기한 문의/);
    return { held: true, feedback: 'Unverified advice', sourceRefs: [evidence[0]] };
  };
  const outcome = await s.runtime.help(s.companyId, { assignmentId: assignment.id, code: item.code, actorId: item.actorId, question: '기한 문의' });
  assert.equal(outcome.status, 'held');
  assert.equal(outcome.holdCode, 'AI_HELD');
  assert.equal(s.runtime.summary(s.companyId)[0].items[0].advisorFeedback.status, 'held');
  assert.match(s.posts.at(-1).m.text, /답변을 보류/);
  assert.ok(!s.posts.some(post => post.m.text.includes('Unverified advice')));
});
test('integration assignment pins only the published OJT-10 and uses the configured training channel', async () => {
  const s = setup();
  const connection = s.store.get('connections', 'slack', s.companyId);
  s.store.put('connections', { ...connection, trainingResourceId: 'C123' });
  const input = { taskId: 'task-10', learnerId: '테스트 입사자', slackUserId: 'U123', channelId: 'COTHER' };
  await assert.rejects(s.runtime.assign(s.companyId, { ...input, taskId: 'task-09' }, 'C123'), { code: 'TEST_TASK_REQUIRED' });
  const assignment = await s.runtime.assign(s.companyId, input, 'C123');
  assert.equal(assignment.mode, 'integration-test');
  assert.deepEqual(assignment.items.map(item => [item.taskId, item.taskVersion, item.resourceId]), [['task-10', 1, 'C123']]);
  assert.equal((await s.runtime.assign(s.companyId, input, 'C123')).id, assignment.id);
  await s.runtime.dispatch(s.companyId, assignment.id);
  assert.equal(s.posts.filter(post => post.m.text.includes('과제 안내')).length, 1);
});
test('drafts wrong actors and unrelated resources never trigger grading',async()=>{const s=setup();const a=await s.assigned();const ev=s.event(a);const draft=await s.runtime.handleEvent(s.companyId,{...ev,id:'draft',text:'초안 저장'});assert.equal(draft.status,'ignored');const other=await s.runtime.handleEvent(s.companyId,{...ev,actorId:'U999'});assert.equal(other.status,'ignored');const outside=await s.runtime.handleEvent(s.companyId,{...ev,resourceId:'C999:1'});assert.equal(outside.status,'ignored');assert.equal(s.jobs.filter(j=>j.type==='handoff').length,0);});
test('valid native handoff rereads original, grades once, gates comparison and successor',async()=>{const s=setup();const a=await s.assigned();const ev=s.event(a);const accepted=await s.runtime.handleEvent(s.companyId,ev);await s.runtime.handleEvent(s.companyId,ev);assert.equal(s.jobs.filter(j=>j.type==='handoff').length,1);const result=await s.runtime.processHandoff(s.companyId,accepted.id);assert.equal(result.result.judgement,'accepted');const updated=s.store.get('assignments',a.id,s.companyId);assert.equal(updated.completed,1);assert.equal(updated.items[0].comparisonUnlocked,true);assert.equal(updated.items[0].successorUnlocked,true);const count=s.posts.length;await s.runtime.processHandoff(s.companyId,accepted.id);assert.equal(s.posts.length,count);assert.equal(s.store.list('assessments',s.companyId).length,1);assert(s.posts.some(p=>p.m.text.includes('실제 결과와 비교')));});
test('edited message and missing source never pass or reveal historical answers',async()=>{const s=setup();const a=await s.assigned();const ev=s.event(a);const accepted=await s.runtime.handleEvent(s.companyId,ev);s.messages.set(ev.resourceId,[{user:'U123',ts:ev.messageTs,text:ev.text,edited:{ts:'999.000000'}}]);const result=await s.runtime.processHandoff(s.companyId,accepted.id);assert.equal(result.result.judgement,'held');const updated=s.store.get('assignments',a.id,s.companyId);assert.equal(updated.completed,0);assert.equal(updated.items[0].comparisonUnlocked,undefined);assert(!s.posts.some(p=>p.m.text.includes('실제 결과와 비교')));});
test('new handoff invalidates in-flight older assessment and duplicate progress',async()=>{const s=setup();const a=await s.assigned();let unblock;const waiting=new Promise(resolve=>unblock=resolve);const review=s.ai.review;s.ai.review=async input=>{await waiting;return review(input);};const first=await s.runtime.handleEvent(s.companyId,s.event(a,0,'old','200.000001'));const processing=s.runtime.processHandoff(s.companyId,first.id);await new Promise(resolve=>setImmediate(resolve));const newer=await s.runtime.handleEvent(s.companyId,s.event(a,0,'new','201.000001'));unblock();await processing;assert.equal(s.store.get('events',first.id,s.companyId).status,'stale');assert.equal(s.store.get('assignments',a.id,s.companyId).items[0].currentEventId,newer.id);assert.equal(s.store.get('assignments',a.id,s.companyId).completed,0);});
test('exactly28 accepted completes,27 remains in progress; revision reopens completed',async()=>{const s=setup();const a=await s.assigned();for(let i=0;i<28;i++){const ev=await s.runtime.handleEvent(s.companyId,s.event(a,i,`ev-${i}`,`200.${String(i+1).padStart(6,'0')}`));await s.runtime.processHandoff(s.companyId,ev.id);if(i===26)assert.equal(s.store.get('assignments',a.id,s.companyId).status,'in_progress');}assert.equal(s.store.get('assignments',a.id,s.companyId).status,'completed');await s.runtime.handleEvent(s.companyId,s.event(a,0,'revision','300.000001'));const updated=s.store.get('assignments',a.id,s.companyId);assert.equal(updated.status,'in_progress');assert.equal(updated.completed,27);});
test('AI missing and invalid citation hold instead of synthetic successful outcome',async()=>{const s=setup();const a=await s.assigned();s.ai.review=async()=>{throw Object.assign(new Error('AI not configured'),{code:'AI_NOT_CONFIGURED'});};const ev=await s.runtime.handleEvent(s.companyId,s.event(a));const result=await s.runtime.processHandoff(s.companyId,ev.id);assert.equal(result.result.judgement,'held');assert.equal(s.store.get('events',ev.id,s.companyId).holdCode,'AI_NOT_CONFIGURED');});
test('unreadable linked documents cannot be accepted based on message alone',async()=>{const s=setup();const a=await s.assigned();const ev=s.event(a);ev.text+=' https://other-company.example/private.docx';s.messages.set(ev.resourceId,[{ts:ev.messageTs,user:'U123',text:ev.text}]);const record=await s.runtime.handleEvent(s.companyId,ev);const result=await s.runtime.processHandoff(s.companyId,record.id);assert.equal(result.result.judgement,'held');assert.match(result.result.feedback,/연결된 파일/);});
test('held native handoff retries same original and preserves earlier held attempt',async()=>{const s=setup();const a=await s.assigned();const review=s.ai.review;s.ai.review=async()=>{throw Error('temporary AI outage');};const event=await s.runtime.handleEvent(s.companyId,s.event(a));await s.runtime.processHandoff(s.companyId,event.id);s.ai.review=review;const retried=await s.runtime.retryHandoff(s.companyId,event.id);assert.equal(retried.retryCount,1);const result=await s.runtime.processHandoff(s.companyId,event.id);assert.equal(result.result.judgement,'accepted');assert.equal(result.attempts.length,2);assert.equal(result.attempts[0].result.judgement,'held');assert.equal(s.store.get('assignments',a.id,s.companyId).completed,1);});
test('signed edit/delete of latest native handoff reopens progress without grading an edit',async()=>{const s=setup();const a=await s.assigned();const original=s.event(a);const first=await s.runtime.handleEvent(s.companyId,original);await s.runtime.processHandoff(s.companyId,first.id);const retracted=await s.runtime.handleEvent(s.companyId,{...original,id:'edited',action:'message_changed'});assert.equal(retracted.holdCode,'SIGNAL_RETRACTED');assert.equal(s.store.get('assignments',a.id,s.companyId).completed,0);assert.equal(s.store.get('assignments',a.id,s.companyId).items[0].status,'held');assert.equal(s.store.list('assessments',s.companyId).length,1);});
test('revocation reconciles even previously accepted progress and keeps old assessment history',async()=>{const s=setup();const a=await s.assigned();const event=await s.runtime.handleEvent(s.companyId,s.event(a));await s.runtime.processHandoff(s.companyId,event.id);const connection=s.store.get('connections','slack',s.companyId);connection.approved.disclose=false;s.store.put('connections',connection);const summary=s.runtime.summary(s.companyId);assert.equal(summary[0].completed,0);assert.equal(summary[0].items[0].status,'held');assert.equal(s.store.get('assessments',event.id,s.companyId).result.judgement,'accepted');});
test('different learners cannot share a channel even when task threads differ',async()=>{const s=setup();await s.assigned();await assert.rejects(s.runtime.assign(s.companyId,{learnerId:'다른 신입',slackUserId:'U999',channelId:'C123'}),{code:'AUDIENCE_CONFLICT'});});
test('membership changes hold review and never post historical answers or help',async()=>{const s=setup();const a=await s.assigned();s.connectors.assertAudience=async()=>{throw Object.assign(Error('unexpected learner joined private channel'),{code:'AUDIENCE'});};const record=await s.runtime.handleEvent(s.companyId,s.event(a));const count=s.posts.length;const result=await s.runtime.processHandoff(s.companyId,record.id);assert.equal(result.result.judgement,'held');assert.equal(s.posts.length,count);assert.equal(s.store.get('assignments',a.id,s.companyId).items[0].comparisonUnlocked,undefined);await assert.rejects(s.runtime.help(s.companyId,{assignmentId:a.id,code:'OJT-01',actorId:'U123',question:'도움'}),{code:'AUDIENCE'});assert.equal(s.posts.length,count);});
