import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthoring } from '../src/authoring.mjs';
import { Store } from '../src/store.mjs';

const companyId = 'synthetic-unit-company';
const design = {
  topic: '공통 업무 기준', goal: '요청을 기록하고 담당자에게 전달한다', assessment: '관리자 확인',
  units: ['요청 접수', '업무 전달'], components: ['concepts', 'procedure'],
};
const ref = source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version });
const sections = (main, procedure = main) => [
  { component: 'concepts', text: '요청 접수 기준을 설명합니다.', sourceRefs: [ref(main)] },
  { component: 'procedure', text: '다음 담당자에게 처리 내용을 전달합니다.', sourceRefs: [ref(procedure)] },
];
function fixture(t, ai = {}) {
  const store = new Store();
  t.after(() => store.close());
  const authoring = createAuthoring({ store, connectors: {}, ai });
  const project = authoring.createFolderProject(companyId, { reviewSources: true }, {
    fingerprint: 'synthetic-folder', title: '완료한 프로젝트', errors: [], excluded: 0,
    documents: ['요청.md', '인계.md', '참고.md'].map((path, index) => ({ path, version: String(index + 1), text: path + '의 교육용 내용' })),
  });
  const sources = store.list('evidence', companyId);
  return { authoring, store, project, sources };
}

test('moving a unit and adjusting the selected originals preserves writing and blocks invalid publication', async t => {
  const { authoring, store, project, sources } = fixture(t);
  const [first, second, unused] = sources;
  const evidenceIds = sources.map(source => source.id);
  authoring.saveDesign(companyId, project.id, { ...design, evidenceIds });
  const intake = await authoring.generateUnit(companyId, project.id, 0, { sections: sections(first, second) });
  const handoff = await authoring.generateUnit(companyId, project.id, 1, { sections: sections(second) });
  const movedDesign = { ...design, units: [...design.units].reverse(), assessment: '작업 후 확인' };
  const moved = authoring.saveDesign(companyId, project.id, { ...movedDesign, evidenceIds: [...evidenceIds].reverse() });
  assert.equal(moved.unitsContent[0].revision, handoff.revision);
  assert.equal(moved.unitsContent[1].revision, intake.revision);
  assert.equal(authoring.validatePublish(companyId, project.id).ready, true);

  authoring.removeProjectSource(companyId, project.id, unused.id);
  assert.deepEqual(store.get('projects', project.id, companyId).unitsContent, moved.unitsContent);
  const reduced = authoring.saveDesign(companyId, project.id, { ...movedDesign, evidenceIds: [second.id] });
  assert.equal(reduced.unitsContent[0].revision, handoff.revision);
  const affected = reduced.unitsContent[1].sections.find(section => section.component === 'concepts');
  assert.equal(affected.text, intake.sections[0].text);
  assert.equal(affected.needsSourceReview, true);
  assert.deepEqual(affected.sourceRefs, []);
  assert.equal(authoring.validatePublish(companyId, project.id).ready, false);
  await assert.rejects(authoring.generateUnit(companyId, project.id, 1, { sections: sections(first) }), { code: 'UNIT_EVIDENCE' });
  await authoring.generateUnit(companyId, project.id, 1, { sections: sections(second) });
  assert.equal(authoring.validatePublish(companyId, project.id).ready, true);
  store.put('projects', { ...store.get('projects', project.id, companyId), collection: { errors: [
    { code: 'version_conflict', resourceId: second.resourceId, connectionId: second.connectionId, version: second.version },
  ] } });
  assert.ok(authoring.validatePublish(companyId, project.id).blockers.some(blocker => blocker.field === 'version'));
});

test('stale admin forms and in-flight AI generation cannot replace a newer unit', async t => {
  const generation = Promise.withResolvers();
  const { authoring, project, sources: [source] } = fixture(t, { generateEducationUnit: () => generation.promise });
  authoring.saveDesign(companyId, project.id, { ...design, evidenceIds: [source.id] });
  const started = authoring.generateUnit(companyId, project.id, 0, { expectedTitle: design.units[0], expectedRevision: null });
  const written = await authoring.generateUnit(companyId, project.id, 0, { sections: sections(source), expectedRevision: null });
  await assert.rejects(authoring.generateUnit(companyId, project.id, 0, { sections: sections(source), expectedRevision: null }), { code: 'unit_outdated' });
  generation.resolve({ sections: sections(source) });
  await assert.rejects(started, { code: 'unit_outdated' });
  const moved = authoring.saveDesign(companyId, project.id, { ...design, units: [...design.units].reverse(), evidenceIds: [source.id] });
  assert.equal(moved.unitsContent[1].revision, written.revision);
  await assert.rejects(authoring.generateUnit(companyId, project.id, 0, {
    sections: sections(source), expectedTitle: design.units[0], expectedRevision: null,
  }), { code: 'unit_outdated' });
});

test('changing the education goal preserves writing but requires every affected unit to be reviewed before publication', async t => {
  const { authoring, store, project, sources: [source] } = fixture(t);
  const input = { ...design, units: [design.units[0]], evidenceIds: [source.id] };
  const saved = authoring.saveDesign(companyId, project.id, { ...input, expectedRevision: null });
  const unit = await authoring.generateUnit(companyId, project.id, 0, { sections: sections(source) });
  const unchanged = authoring.saveDesign(companyId, project.id, { ...input, expectedRevision: saved.designRevision });
  assert.equal(unchanged.designRevision, saved.designRevision);
  assert.equal(unchanged.unitsContent[0].revision, unit.revision);
  assert.equal(authoring.validatePublish(companyId, project.id).ready, true);

  const latest = authoring.saveDesign(companyId, project.id, { ...input, goal: '다음 담당자에게 정확한 신호를 보낸다', expectedRevision: saved.designRevision });
  assert.deepEqual(latest.unitsContent[0].sections, unit.sections);
  assert.equal(latest.unitsContent[0].needsDesignReview, true);
  assert.ok(authoring.validatePublish(companyId, project.id).blockers.some(blocker => blocker.message.includes('바뀐 교육 주제와 목표')));
  assert.throws(() => authoring.saveDesign(companyId, project.id, { ...input, expectedRevision: saved.designRevision }), { code: 'design_outdated' });
  assert.throws(() => authoring.removeProjectSource(companyId, project.id, source.id, { expectedRevision: saved.designRevision }), { code: 'design_outdated' });
  assert.equal(store.get('evidence', source.id, companyId).status, 'collected');
  await assert.rejects(authoring.generateUnit(companyId, project.id, 0, { sections: sections(source), expectedDesignRevision: saved.designRevision }), { code: 'design_outdated' });
  await authoring.generateUnit(companyId, project.id, 0, { sections: sections(source), expectedDesignRevision: latest.designRevision });
  assert.equal(authoring.validatePublish(companyId, project.id).ready, true);
});

test('an AI recommendation cannot replace a more recent design confirmation', async t => {
  const recommendation = Promise.withResolvers();
  const { authoring, project, sources } = fixture(t, { planEducation: () => recommendation.promise });
  const started = authoring.recommendDesign(companyId, project.id, { topic: design.topic, evidenceIds: [sources[0].id], expectedRevision: null });
  authoring.saveDesign(companyId, project.id, { ...design, evidenceIds: [sources[1].id], expectedRevision: null });
  recommendation.resolve({ units: ['새로운 추천'] });
  await assert.rejects(started, { code: 'design_outdated' });
});

test('publication refuses approval for a unit changed after confirmation opened', async t => {
  const { authoring, store, project, sources: [source] } = fixture(t);
  authoring.saveDesign(companyId, project.id, { ...design, units: [design.units[0]], evidenceIds: [source.id] });
  await authoring.generateUnit(companyId, project.id, 0, { sections: sections(source) });
  const reviewed = authoring.validatePublish(companyId, project.id);
  const updated = sections(source);
  updated[0].text = '요청 범위와 담당자를 함께 설명합니다.';
  await authoring.generateUnit(companyId, project.id, 0, { sections: updated });
  assert.throws(() => authoring.publish(companyId, project.id, { approved: true, expectedReview: reviewed.reviewRevision }), { code: 'publish_outdated' });
  assert.equal(store.get('projects', project.id, companyId).status, 'collected');
  const latest = authoring.validatePublish(companyId, project.id);
  assert.notEqual(latest.reviewRevision, reviewed.reviewRevision);
  assert.equal(authoring.publish(companyId, project.id, { approved: true, expectedReview: latest.reviewRevision }).project.status, 'published');
});

test('content-only publication excludes previously drafted practice and requires learner disclosure', async t => {
  const { authoring, store, project, sources: [source] } = fixture(t);
  authoring.saveDesign(companyId, project.id, { ...design, units: [design.units[0]], evidenceIds: [source.id] });
  await authoring.generateUnit(companyId, project.id, 0, { sections: sections(source) });
  store.put('tasks', { id: 'old-practice-draft', projectId: project.id, companyId, status: 'draft', code: 'OJT-16' });
  store.put('evidence', { ...source, approved: { ...source.approved, disclose: false } });
  assert.ok(authoring.validatePublish(companyId, project.id).blockers.some(blocker => blocker.message.includes('공개')));
  store.put('evidence', source);
  const { validation, tasks } = authoring.publish(companyId, project.id, { approved: true });
  assert.equal(validation.ready, true);
  assert.deepEqual(tasks, []);
  assert.equal(store.get('tasks', 'old-practice-draft', companyId).status, 'superseded');
});
