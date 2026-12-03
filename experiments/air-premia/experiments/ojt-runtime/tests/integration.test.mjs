import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.mjs';
import { PostgresStore } from '../src/postgres-store.mjs';
import { randomUUID } from 'node:crypto';
import { createAuthoring } from '../src/authoring.mjs';
import { createRuntime } from '../src/runtime.mjs';
import { CATALOG } from '../src/catalog.mjs';

function fixture(t) {
  const postgresUrl = process.env.OJT_INTEGRATION_POSTGRES === '1' && process.env.OJT_TEST_DATABASE_URL;
  const store = postgresUrl ? new PostgresStore(postgresUrl) : new Store(); t.after(() => store.close());
  const companyId = postgresUrl ? randomUUID() : 'company-a';
  const jobs = [];
  const enqueue = async (type, payload, company, key) => jobs.push({ type,payload,companyId:company,key });
  const approved = { read:true, transform:true, ai:true, disclose:true };
  store.put('connections', { id:'source', companyId, provider:'notion', status:'active', resourceIds:['historic-page'], approved });
  store.put('connections', { id:'practice', companyId, provider:'slack', status:'active', resourceIds:['CTRAIN'], approved });
  store.put('capabilities', { id:'practice',companyId,connectionId:'practice',verifiedAt:new Date().toISOString(),
    resources:[{resourceId:'CTRAIN',sourceRead:true,practiceRead:true,post:true,handoff:true}] });
  const posts = [], reviewInputs = [], helpInputs = [], originals = new Map(), sent = new Map();
  let seq=0;
  const timestamp = () => `${Math.floor(Date.now()/1000)+seq++}.000001`;
  const connectors = {
    assertAudience:async(c,r,actorId)=>({channel:r.split(':')[0],teamId:'TTEST',memberIds:[actorId,'UBOT'],botUserId:'UBOT'}),
    collect:async()=>[{resourceId:'historic-page',version:'v1',text:'PRIVATE_HISTORICAL_ANSWER: original final artifact and subsequent recipient action.',title:'완료 프로젝트'}],
    read:async(connection,resourceId)=>({resourceId,version:`snapshot-${(originals.get(resourceId)||[]).length}`,title:resourceId,
      text:(originals.get(resourceId)||[]).map(m=>m.text).join('\n'),metadata:{messages:structuredClone(originals.get(resourceId)||[])}}),
    post:async(connection,resourceId,payload)=>{
      if(sent.has(payload.idempotencyKey))return sent.get(payload.idempotencyKey);
      const ts=timestamp(); const result={ts};sent.set(payload.idempotencyKey,result);
      posts.push({resourceId,text:payload.text,idempotencyKey:payload.idempotencyKey});
      const target=resourceId.includes(':')?resourceId:`${resourceId}:${ts}`;
      originals.set(target,[...(originals.get(target)||[]),{ts,user:'UBOT',text:payload.text}]);
      return result;
    },
  };
  const ai = {
    generate:async({evidence})=>{
      const ref={evidenceId:evidence[0].id,resourceId:evidence[0].resourceId,version:evidence[0].version};
      return {tasks:CATALOG.map(c=>({code:c.code,sourceRefs:[ref],learnerBrief:`${c.title} 업무를 직접 수행하세요.`,
        starter:{template:'작성할 내용:\n수신자:\n기한:',containsAnswer:false},
        roles:[{role:'요청자',trigger:'start',text:'교육용 요청입니다. 필요한 내용을 확인해 주세요.',sourceRefs:[ref]},
          {role:'검토자',trigger:'report',text:'현재 기록을 검토하고 필요한 부분을 다시 확인해 주세요.',sourceRefs:[ref]},
          {role:'수신자',trigger:'accepted',text:'교육용 인계 내용을 확인했습니다.',sourceRefs:[ref]}],
        rubric:[{id:'complete',label:'필수 정보와 다음 담당자가 명확하다.',sourceRefs:[ref]}],
        handoff:{action:'message',pattern:'최종 인계',receiver:'수신자'},
        comparison:{text:`PRIVATE_HISTORICAL_ANSWER ${c.code}`,sourceRefs:[ref]},
        successor:{text:`PRIVATE_SUCCESSOR ${c.code}`,sourceRefs:[ref]},disclosure:{approved:false},
      })),gaps:[]};
    },
    review:async(input)=>{
      reviewInputs.push(structuredClone(input));
      const e=input.evidence.find(e=>e.evidenceId?.startsWith('work:'));
      const ref={evidenceId:e.evidenceId,resourceId:e.resourceId,version:e.version};
      return {judgement:'accepted',feedback:'필수 항목이 확인되어 인수 가능합니다.',sourceRefs:[ref],checks:[{rubricId:'complete',met:true,reason:'기록에서 확인했습니다.',sourceRefs:[ref]}]};
    },
    help:async(input)=>{
      helpInputs.push(structuredClone(input));const e=input.evidence[0];
      return {feedback:'수신자와 기한이 명확한지 확인해 주세요.',held:false,sourceRefs:[{evidenceId:e.evidenceId,resourceId:e.resourceId,version:e.version}]};
    },
  };
  const authoring=createAuthoring({store,connectors,ai,enqueue});
  const runtime=createRuntime({store,connectors,ai,enqueue});
  async function ready() {
    const p=await authoring.createProject(companyId,{connectionId:'source',resourceId:'historic-page',runtime:{connectionId:'practice',resourceId:'CTRAIN'}});
    await authoring.collectProject(companyId,p.id);await authoring.generateProject(companyId,p.id);
    assert.equal(authoring.validatePublish(companyId,p.id).ready,true);
    const published=authoring.publish(companyId,p.id);assert.equal(published.tasks.length,28);
    const a=await runtime.assign(companyId,{learnerId:'입사자',slackUserId:'ULEARNER'});
    await runtime.dispatch(companyId,a.id);
    return {project:p,assignment:store.get('assignments',a.id,companyId)};
  }
  function signal(item,text='최종 인계 수신자 필수 정보와 기한을 전달합니다.') {
    const ts=timestamp();const message={ts,user:item.actorId,text};
    originals.set(item.resourceId,[...(originals.get(item.resourceId)||[]),message]);
    return {id:`event-${ts}`,connectionId:item.connectionId,resourceId:item.resourceId,actorId:item.actorId,action:'message',
      text,messageTs:ts,version:ts,occurredAt:Number(ts)*1000};
  }
  return {store,companyId,authoring,runtime,ready,signal,posts,jobs,originals,reviewInputs,helpInputs};
}

test('persistent services run source→28 publish→cards→actual-app handoff→28 accepted exactly once',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();
  assert.equal(new Set(assignment.items.map(i=>i.resourceId)).size,28);
  assert.equal(assignment.items.filter(i=>i.delivery.status==='sent').length,28);
  assert.equal(f.posts.filter(p=>p.text.includes('과제 안내')).length,28);
  assert.ok(f.posts.every(p=>!p.text.includes('PRIVATE_HISTORICAL_ANSWER')&&!p.text.includes('PRIVATE_SUCCESSOR')));
  const before=f.posts.length;await f.runtime.dispatch(f.companyId,assignment.id);assert.equal(f.posts.length,before);
  for(let index=0;index<28;index++) {
    const event=f.signal(assignment.items[index]);
    const received=await f.runtime.handleEvent(f.companyId,event);
    const result=await f.runtime.processHandoff(f.companyId,received.id);
    assert.equal(result.result.judgement,'accepted',`${assignment.items[index].code}: ${result.result.feedback}`);
    await f.runtime.handleEvent(f.companyId,event);await f.runtime.processHandoff(f.companyId,received.id);
    const summary=f.runtime.summary(f.companyId)[0];assert.equal(summary.completed,index+1);
    assert.equal(summary.status,index===27?'completed':'in_progress');
  }
  assert.equal(f.store.list('assessments',f.companyId).length,28);
  assert.equal(f.reviewInputs.length,28);
  assert.ok(f.reviewInputs.every(input=>!JSON.stringify(input).includes('PRIVATE_HISTORICAL_ANSWER')&&!JSON.stringify(input).includes('PRIVATE_SUCCESSOR')));
  assert.equal(f.posts.filter(p=>p.text.includes('실제 결과와 비교:')).length,28);
  assert.equal(f.posts.filter(p=>p.text.includes('후속 업무:')).length,28);
});

test('learner help stays in actual app and receives no hidden historical answer',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();const item=assignment.items[0];
  await f.runtime.help(f.companyId,{assignmentId:assignment.id,code:item.code,actorId:item.actorId,question:'기한은 어떻게 확인하나요?'});
  assert.equal(f.helpInputs.length,1);
  assert.ok(!JSON.stringify(f.helpInputs[0]).includes('PRIVATE_HISTORICAL_ANSWER'));
  assert.ok(!JSON.stringify(f.helpInputs[0]).includes('PRIVATE_SUCCESSOR'));
  assert.ok(f.posts.at(-1).text.includes('수신자와 기한'));
  assert.equal(f.runtime.summary(f.companyId)[0].completed,0);
});

test('save/draft/wrong actor/wrong tenant never starts final judgement',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();const item=assignment.items[0];
  const draft=f.signal(item,'초안 공유합니다.');assert.equal((await f.runtime.handleEvent(f.companyId,draft)).status,'ignored');
  const wrong=f.signal(item);wrong.actorId='UOTHER';assert.equal((await f.runtime.handleEvent(f.companyId,wrong)).status,'ignored');
  assert.equal((await f.runtime.handleEvent('company-b',f.signal(item))).status,'ignored');
  assert.equal(f.store.list('assessments',f.companyId).length,0);
  assert.equal(f.runtime.summary(f.companyId)[0].completed,0);
});

test('changed original version holds judgement and does not disclose comparison or progress',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();const item=assignment.items[0];const event=f.signal(item);
  const received=await f.runtime.handleEvent(f.companyId,event);
  const messages=f.originals.get(item.resourceId);messages.at(-1).edited={ts:'9999999999.000001'};
  const assessment=await f.runtime.processHandoff(f.companyId,received.id);
  assert.equal(assessment.result.judgement,'held');
  assert.equal(f.runtime.summary(f.companyId)[0].completed,0);
  assert.ok(!f.posts.at(-1).text.includes('PRIVATE_HISTORICAL_ANSWER'));
});

test('revoked source approval after assignment holds existing session, not only new assignment',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();const item=assignment.items[0];
  const c=f.store.get('connections','source',f.companyId);c.approved.ai=false;f.store.put('connections',c);
  const received=await f.runtime.handleEvent(f.companyId,f.signal(item));const assessment=await f.runtime.processHandoff(f.companyId,received.id);
  assert.equal(assessment.result.judgement,'held');assert.equal(f.runtime.summary(f.companyId)[0].completed,0);
});

test('revoked learner disclosure prevents historical reflection from existing published version',async(t)=>{
  const f=fixture(t);const {assignment}=await f.ready();const item=assignment.items[0];
  const c=f.store.get('connections','source',f.companyId);c.approved.disclose=false;f.store.put('connections',c);
  const before=f.posts.length;
  const received=await f.runtime.handleEvent(f.companyId,f.signal(item));const assessment=await f.runtime.processHandoff(f.companyId,received.id);
  assert.equal(assessment.result.judgement,'held');assert.equal(f.runtime.summary(f.companyId)[0].completed,0);
  assert.ok(f.posts.slice(before).every(p=>!p.text.includes('PRIVATE_HISTORICAL_ANSWER')&&!p.text.includes('PRIVATE_SUCCESSOR')));
});
