import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.mjs';
import { importAuthoringPublication } from '../src/authoring-bridge.mjs';
import { catalog, draftFor, publication } from '../vendor/authoring/authoring.mjs';
import { sampleUrl } from '../vendor/authoring/sample.mjs';

test('supplied authoring backend publishes a version consumable by the Slack demo', t => {
  const store = new Store();
  t.after(() => store.close());
  const draft = draftFor(catalog.find(row => row.code === 'OJT-10'), { projectUrl: sampleUrl, loadSample: true }, null, { revoked: {} });
  const bundle = publication(draft, 1);
  const connection = { id: 'slack', trainingResourceId: 'CTEST' };
  const task = importAuthoringPublication(store, 'test-company', bundle, connection);
  assert.equal(task.reviewMode, 'manual');
  assert.equal(task.authoringPublication.id, bundle.assignment.id);
  assert.equal(task.handoff.reportBeforeHandoff, true);
  assert.equal(task.handoff.signal, '최종 인계 게시 담당');
  assert.equal(task.runtime.resourceId, 'CTEST');
  assert.ok(task.learnerBrief.includes('2026-12-07'));
  assert.ok(!task.learnerBrief.includes('문서 동결 추적'));
  assert.equal(importAuthoringPublication(store, 'test-company', bundle, connection).id, task.id);
  assert.throws(() => importAuthoringPublication(store, 'test-company', { ...bundle, evidence: [] }, connection), /승인 근거/);
});
