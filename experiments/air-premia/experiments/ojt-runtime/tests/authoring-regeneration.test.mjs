import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.mjs';
import { createAuthoring } from '../src/authoring.mjs';

const companyId = 'regeneration-company';
const ids = ['OJT-01', 'OJT-02'];
const task = (code, evidence) => {
  const original = evidence.filter(e => e.resourceId === `source-${code}` && e.kind === 'original').at(-1);
  const ref = { evidenceId: original.id, resourceId: original.resourceId, version: original.version };
  return { code, sourceRefs: [ref], learnerBrief: `직접 확인하고 인계하세요. ${original.version}`,
    starter: { template: '확인 사항:\n기한:\n다음 담당:', containsAnswer: false },
    roles: [{ role: '요청자', trigger: 'start', text: '필요한 사실을 확인해 주세요.', sourceRefs: [ref] },
      { role: '수신자', trigger: 'accepted', text: '인계를 확인했습니다.', sourceRefs: [ref] }],
    rubric: [{ id: 'confirmed', label: '확인된 사실과 인계 조건이 명확하다.', sourceRefs: [ref] }],
    handoff: { action: 'message', pattern: '최종 인계', receiver: '수신자' },
    comparison: { text: '확인 가능한 실제 결과입니다.', sourceRefs: [ref] },
    successor: { text: '인수자의 실제 후속 업무 기록입니다.', sourceRefs: [ref] },
  };
};

async function fixture(t, options = {}) {
  const store = new Store(); t.after(() => store.close());
  const jobs = [], calls = [], versions = { 'OJT-01': 'v1', 'OJT-02': 'v1' };
  const connection = { id: 'approved', companyId, provider: 'slack', status: 'active',
    resourceIds: ['completed', 'training', ...ids.map(code => `source-${code}`), 'new-source'],
    approved: { read: true, transform: true, ai: true, disclose: true } };
  store.put('connections', connection);
  store.put('capabilities', { id: connection.id, companyId, connectionId: connection.id,
    practiceRead: true, post: true, handoff: true, verifiedAt: new Date().toISOString() });
  let generate = async ({ catalog, evidence }) => ({ tasks: catalog.filter(c => ids.includes(c.code)).map(c => task(c.code, evidence)), gaps: [] });
  const service = createAuthoring({ store,
    connectors: { collect: async () => ids.map(code => ({ resourceId: `source-${code}`, version: versions[code], text: `${code} 실제 기록 ${versions[code]}` })) },
    ai: { generate: async input => { calls.push(structuredClone(input)); return generate(input); } },
    enqueue: (type, payload, company, key) => jobs.push({ type, payload, companyId: company, key }),
  });
  if (options.generate) generate = options.generate;
  const project = await service.createProject(companyId, { connectionId: connection.id, resourceId: 'completed', runtime: { connectionId: connection.id, resourceId: 'training' } });
  await service.collectProject(companyId, project.id);
  await service.generateProject(companyId, project.id);
  const drafts = () => store.list('tasks', companyId).filter(t => t.projectId === project.id && t.status === 'draft');
  const gap = (code) => store.list('gaps', companyId).find(g => g.projectId === project.id && g.codes.includes(code));
  const answer = (gapId, text = '담당자가 실제 적용 범위를 확인했습니다.') => service.answerGap(companyId, project.id, gapId, { text, confirmedBy: '자료 담당자', educationApproved: true });
  return { store, service, project, jobs, calls, versions, drafts, gap, answer, setGenerate: value => { generate = value; } };
}

test('gap answer re-generates only its mapped tasks and preserves unrelated draft and open question byte-for-byte', async t => {
  const f = await fixture(t, { generate: async ({ catalog, evidence }) => ({ tasks: catalog.filter(c => ids.includes(c.code)).map(c => task(c.code, evidence)),
    gaps: ids.map(code => ({ code, fact: `${code} 적용 기준`, question: `${code}에서 적용한 기준은 무엇인가요?`, required: true })),
  }) });
  const untouched = f.drafts().find(t => t.code === 'OJT-02');
  const untouchedGap = f.gap('OJT-02');
  const answeredGap = f.gap('OJT-01');
  await f.answer(answeredGap.id);
  f.setGenerate(async ({ catalog, evidence }) => ({ tasks: catalog.map(c => task(c.code, evidence)), gaps: [] }));
  await f.service.generateProject(companyId, f.project.id);
  assert.deepEqual(f.calls.at(-1).catalog.map(c => c.code), ['OJT-01']);
  assert.deepEqual(f.drafts().find(t => t.code === 'OJT-02'), untouched);
  assert.deepEqual(f.store.get('gaps', untouchedGap.id, companyId), untouchedGap);
  assert.equal(f.store.get('gaps', answeredGap.id, companyId).status, 'resolved');
  const project = f.store.get('projects', f.project.id, companyId);
  assert.equal(project.status, 'needs_evidence'); assert.equal(project.draftCount, 2);
  assert.equal(project.generationSummary.mode, 'targeted');
  assert.deepEqual(project.generationSummary.codes, ['OJT-01']);
  assert.ok(!f.service.validatePublish(companyId, project.id).blockers.some(b => b.code === 'OJT-02' && b.field === 'version'));
});

test('a new original version regenerates dependent tasks, retaining published task and approval history', async t => {
  const f = await fixture(t);
  const publication = f.service.publish(companyId, f.project.id);
  const immutable = publication.tasks.map(t => f.store.get('tasks', t.id, companyId));
  f.versions['OJT-01'] = 'v2';
  await f.service.collectProject(companyId, f.project.id);
  await f.service.generateProject(companyId, f.project.id);
  assert.deepEqual(f.calls.at(-1).catalog.map(t => t.code), ['OJT-01']);
  assert.equal(f.drafts().length, 1); assert.equal(f.drafts()[0].version, 2);
  assert.ok(f.drafts()[0].learnerBrief.includes('v2'));
  for (const previous of immutable) assert.deepEqual(f.store.get('tasks', previous.id, companyId), previous);
  assert.equal(f.service.validatePublish(companyId, f.project.id).ready, true);
});

test('targeted missing evidence cannot supersede unrelated drafts', async t => {
  const f = await fixture(t, { generate: async ({ evidence }) => ({ tasks: ids.map(code => task(code, evidence)), gaps: [{ code: 'OJT-01', question: '확인할 기준이 필요합니다.', required: true }] }) });
  const original = f.drafts().find(t => t.code === 'OJT-02');
  await f.answer(f.gap('OJT-01').id);
  f.setGenerate(async () => ({ tasks: [], gaps: [{ code: 'OJT-01', question: '아직 원본을 확인하지 못했습니다.', required: true }] }));
  await f.service.generateProject(companyId, f.project.id);
  assert.deepEqual(f.drafts().map(t => t.code), ['OJT-02']);
  assert.deepEqual(f.drafts()[0], original);
  assert.equal(f.service.validatePublish(companyId, f.project.id).ready, false);
});

test('unmapped new approved material triggers full review instead of guessing dependencies', async t => {
  const f = await fixture(t);
  f.store.put('evidence', { id: 'new', companyId, projectId: f.project.id, connectionId: 'approved', resourceId: 'new-source', version: 'v1',
    text: '기존 과제와 관계가 확인되지 않은 새 완료 기록', contentHash: 'new-hash', status: 'collected', kind: 'original' });
  await f.service.generateProject(companyId, f.project.id);
  assert.equal(f.calls.at(-1).catalog.length, 28);
  assert.equal(f.store.get('projects', f.project.id, companyId).generationSummary.mode, 'full');
});

test('model output outside the targeted scope is rejected without changing existing drafts', async t => {
  const f = await fixture(t, { generate: async ({ evidence }) => ({ tasks: ids.map(code => task(code, evidence)), gaps: [{ code: 'OJT-01', question: '확인할 기준이 필요합니다.', required: true }] }) });
  const before = f.drafts(); await f.answer(f.gap('OJT-01').id);
  f.setGenerate(async ({ evidence }) => ({ tasks: [task('OJT-02', evidence)], gaps: [] }));
  await assert.rejects(f.service.generateProject(companyId, f.project.id), { code: 'invalid_ai_output' });
  assert.deepEqual(f.drafts(), before);
  assert.ok(f.service.validatePublish(companyId, f.project.id).blockers.some(b => b.code === 'OJT-01' && b.field === 'version'));
});

test('an answer arriving during a model call preserves both updates and rejects stale output', async t => {
  const f = await fixture(t, { generate: async ({ evidence }) => ({ tasks: ids.map(code => task(code, evidence)), gaps: ids.map(code => ({ code, question: `${code} 기준을 확인해 주세요.`, required: true })) }) });
  const before = f.drafts(); const gap1 = f.gap('OJT-01'), gap2 = f.gap('OJT-02');
  await f.answer(gap1.id);
  let release, started;
  const waitForStart = new Promise(resolve => { started = resolve; });
  f.setGenerate(async ({ catalog, evidence }) => { started(); await new Promise(resolve => { release = resolve; }); return { tasks: catalog.map(c => task(c.code, evidence)), gaps: [] }; });
  const pending = f.service.generateProject(companyId, f.project.id); await waitForStart;
  await f.answer(gap2.id); release();
  await assert.rejects(pending, { code: 'generation_outdated' });
  assert.deepEqual(f.drafts(), before);
  assert.deepEqual(f.store.get('projects', f.project.id, companyId).pendingGenerationCodes, ids);
  assert.equal(f.store.get('gaps', gap2.id, companyId).status, 'answered');
  assert.equal(f.jobs.at(-1).type, 'authoring.generate');
  f.setGenerate(async ({ catalog, evidence }) => ({ tasks: catalog.map(c => task(c.code, evidence)), gaps: [] }));
  await f.service.generateProject(companyId, f.project.id);
  assert.deepEqual(f.calls.at(-1).catalog.map(c => c.code), ids);
  assert.equal(f.service.validatePublish(companyId, f.project.id).ready, true);
});

test('one shared fact keeps every affected task when duplicate questions are merged', async t => {
  const f = await fixture(t, { generate: async ({ evidence }) => ({ tasks: ids.map(code => task(code, evidence)),
    gaps: ids.map(code => ({ code, fact: '공통 적용일', question: '두 업무에 적용한 기준일은 언제인가요?', required: true })),
  }) });
  const gaps = f.store.list('gaps', companyId);
  assert.equal(gaps.length, 1); assert.deepEqual(gaps[0].codes, ids);
  await f.answer(gaps[0].id);
  f.setGenerate(async ({ catalog, evidence }) => ({ tasks: catalog.map(c => task(c.code, evidence)), gaps: [] }));
  await f.service.generateProject(companyId, f.project.id);
  assert.deepEqual(f.calls.at(-1).catalog.map(c => c.code), ids);
  assert.equal(f.store.get('gaps', gaps[0].id, companyId).status, 'resolved');
});
