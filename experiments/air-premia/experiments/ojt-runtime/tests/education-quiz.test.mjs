import assert from 'node:assert/strict';
import test from 'node:test';
import { createEducationQuiz, hasCurrentQuizBank } from '../src/education-quiz.mjs';
import { Store } from '../src/store.mjs';

test('a slow quiz recommendation never overwrites a newer manual quiz or remains current after source review', async t => {
  const store = new Store();
  t.after(() => store.close());
  const companyId = 'quiz-test';
  const approved = { read: true, transform: true, disclose: true, ai: true };
  const ref = { evidenceId: 'original', resourceId: 'training-guide', version: 'v1' };
  const source = { id: ref.evidenceId, companyId, projectId: 'project', connectionId: 'docs',
    resourceId: ref.resourceId, version: ref.version, text: '중간 보고는 작업본 링크와 함께 공유한다.' };
  store.put('connections', { id: 'docs', companyId, status: 'active', resourceIds: [ref.resourceId], approved });
  store.put('evidence', source);
  const section = { component: 'quiz', text: '중간 보고 방법', sourceRefs: [ref] };
  const project = store.put('projects', { id: 'project', companyId, status: 'design', selectedEvidenceIds: [ref.evidenceId],
    design: { units: ['업무 보고'], components: ['quiz'] },
    unitsContent: { 0: { title: '업무 보고', sections: [section] } } });
  let finishRecommendation;
  const quiz = createEducationQuiz({ store, ai: { generateEducationQuiz: () => new Promise(resolve => { finishRecommendation = resolve; }) } });
  const manual = { prompt: '중간 보고에 함께 보낼 것은 무엇인가요?', options: ['작업본 링크', '완료된 모범 답안'], correctIndex: 0 };
  assert.deepEqual(quiz.getBank(companyId, project, 0), { questions: [], version: null });
  const recommendation = quiz.saveBank(companyId, project.id, 0, { expectedVersion: null });
  const saved = await quiz.saveBank(companyId, project.id, 0, { expectedVersion: null, questions: [manual] });
  finishRecommendation({ questions: [{ ...manual, prompt: '검토 요청은 어디에 남기나요?', sourceRefs: [ref] }] });
  await assert.rejects(recommendation, { code: 'QUIZ_CHANGED' });
  await assert.rejects(quiz.saveBank(companyId, project.id, 0, { expectedVersion: null, questions: [manual] }), { code: 'QUIZ_CHANGED' });
  assert.equal(quiz.getBank(companyId, project, 0).version, saved.version);
  assert.equal(hasCurrentQuizBank(store, companyId, project, 0), true);
  const review = { ...project, unitsContent: { 0: { title: '업무 보고', sections: [{ ...section, needsSourceReview: true }] } } };
  store.put('projects', review);
  assert.equal(hasCurrentQuizBank(store, companyId, review, 0), false);
  await assert.rejects(quiz.saveBank(companyId, review.id, 0, { questions: [manual] }), { code: 'QUIZ_UNIT_LOCKED' });
});
