import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { labFixtures } from './practice.mjs';
import { validateAssignment } from './revised.mjs';
import { sampleUrl } from './sample.mjs';

const task = '/api/tasks/OJT-10';

async function setup(context) {
  const storage = await mkdtemp(join(tmpdir(), 'ojt-backend-test-'));
  let child;
  let exited;
  context.after(async () => {
    if (child) {
      child.kill();
      await exited;
    }
    for (const file of ['authoring.json', 'authoring.json.tmp']) await rm(join(storage, file), { force: true });
    await rmdir(storage);
  });
  async function launch() {
    child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], {
      env: { ...process.env, GCS9_OJT_PORT: '0', GCS9_OJT_DATA: storage }, stdio: ['ignore', 'pipe', 'pipe']
    });
    exited = once(child, 'exit');
    const lines = createInterface({ input: child.stdout });
    try {
      return await Promise.race([
        once(lines, 'line').then(([line]) => line.replace('OJT Backend: ', '')),
        exited.then(([code]) => { throw new Error('Backend exited with code ' + code); })
      ]);
    } finally {
      lines.close();
    }
  }
  let url = await launch();
  return {
    async req(path, method = 'GET', value) {
      const response = await fetch(url + path, {
        method, headers: value ? { 'Content-Type': 'application/json' } : undefined,
        body: value ? JSON.stringify(value) : undefined, signal: AbortSignal.timeout(3500)
      });
      return { status: response.status, data: await response.json() };
    },
    async restart() {
      child.kill();
      await exited;
      url = await launch();
    }
  };
}

async function seed(api) {
  const seeded = await api.req(task, 'PUT', { projectUrl: sampleUrl, loadSample: true, revision: 0 });
  assert.equal(seeded.status, 200);
  assert.deepEqual(seeded.data.issues, []);
  return seeded.data.draft;
}

test('API-only authoring checks evidence, validates contract, and persists immutable versions', { timeout: 15000 }, async (context) => {
  const api = await setup(context);
  assert.deepEqual((await api.req('/')).data, { status: 'ok', edition: 'revised', environment: 'local-pilot' });
  assert.equal((await api.req('/api/catalog')).data.catalog.length, 28);
  assert.equal((await api.req('/compare')).status, 404);
  const original = await seed(api);
  const changed = await api.req(task, 'PUT', { ...original, evidence: original.evidence.filter((row) => row.stage !== 'result') });
  assert.equal(changed.data.issues[0].id, 'result');
  assert.equal((await api.req(task + '/publish', 'POST', { revision: changed.data.draft.revision, confirm: true })).status, 422);
  assert.equal((await api.req(task, 'PUT', original)).status, 409);
  const early = await api.req(task, 'PUT', { ...original, revision: changed.data.draft.revision, scenario: { ...original.scenario, learnerBrief: sampleUrl } });
  assert.equal(early.data.issues[0].id, 'early-comparison');
  const restore = await api.req(task, 'PUT', { ...original, revision: early.data.draft.revision });
  const revision = restore.data.draft.revision;
  const v1 = await api.req(task + '/publish', 'POST', { revision, confirm: true });
  assert.equal(v1.status, 201, JSON.stringify(v1.data));
  assert.equal(v1.data.assignmentReady, false);
  assert.deepEqual(validateAssignment(v1.data.assignment), []);
  assert.equal((await api.req(task + '/publish', 'POST', { revision, confirm: true })).data.assignment.id, v1.data.assignment.id);
  const edited = await api.req(task, 'PUT', { ...restore.data.draft, plan: { ...original.plan, hintSource: '업데이트된 도움' } });
  const v2 = await api.req(task + '/publish', 'POST', { revision: edited.data.draft.revision, confirm: true });
  assert.equal(v2.data.assignment.version, 2);
  assert.equal((await api.req('/api/catalog')).data.testPublished, 1);
  await api.restart();
  assert.deepEqual((await api.req(task + '/versions/1')).data, v1.data);
  assert.deepEqual((await api.req(task + '/versions/2')).data, v2.data);
});

test('Backend rehearsal checks submitted content, isolates disclosure, and honors source revocation', { timeout: 15000 }, async (context) => {
  const api = await setup(context);
  const draft = await seed(api);
  const { status } = await api.req(task + '/publish', 'POST', { revision: draft.revision, confirm: true });
  assert.equal(status, 201);
  const created = await api.req('/api/test-sessions', 'POST', { code: 'OJT-10', version: 1 });
  assert.equal(created.status, 201);
  let state = created.data;
  assert.equal(state.comparison, null);
  assert.equal(state.successor, null);
  assert.equal(state.transferBrief, null);
  assert.ok(state.materials.every((item) => !JSON.stringify(item).includes('https://')));
  const url = '/api/test-sessions/' + state.id;
  async function act(action, input = {}) {
    const result = await api.req(url + '/' + action, 'POST', { ...input, revision: state.revision });
    assert.equal(result.status, 200, JSON.stringify(result.data));
    state = result.data;
    return state;
  }
  const message = (kind) => state.identity.signal + '\n' + labFixtures[kind];
  assert.equal((await act('handoff', { message: message('ready') })).state, 'pending');
  assert.equal((await act('hint')).outcome.level, 1);
  assert.equal((await act('hint')).outcome.level, 2);
  assert.equal((await act('hint')).outcome.level, 3);
  const missing = await act('report', { body: labFixtures.missing });
  assert.match(missing.lastReport.checks[1].message, /비어 있어요/);
  const wrong = await act('report', { body: labFixtures.wrong });
  assert.match(wrong.lastReport.checks[1].message, /작성한 시행일/);
  assert.equal((await act('handoff', { message: message('ready'), actor: 'other' })).outcome.state, 'ignored');
  assert.equal((await act('handoff', { message: message('ready'), simulateUnreadable: true })).state, 'hold');
  assert.equal(state.comparison, null);
  assert.equal((await act('handoff', { message: message('wrong') })).state, 'revise');
  assert.ok(state.comparison);
  assert.equal(state.successor, null);
  assert.equal((await act('handoff', { message: message('ready') })).state, 'accepted');
  assert.ok(state.successor.historical && state.successor.training);
  const newNotice = '제목: 예약 양식 변경\n대상: 총무팀\n시행일: 2026-12-14\n지금 해야 할 일: 새 양식으로 신청\n문의처: 총무 담당자';
  assert.ok((await act('transfer', { body: newNotice })).transferResult.every((item) => item.ok));
  assert.match(state.managerSummary, /독립 수행/);
  assert.match(state.managerSummary, /도움을 받아 완료/);
  const source = draft.evidence.find((row) => row.stage === 'result');
  await api.req(task + '/revoke', 'POST', { revision: draft.revision, evidenceId: source.evidenceId, confirm: true });
  assert.equal((await api.req(task + '/versions/1')).status, 410);
  assert.equal((await api.req(url)).status, 410);
  const metrics = { criterion: '같은 공지 작성 기준', baseline: { days: 4 }, revised: { days: 2 }, authoring: 100 };
  assert.equal((await api.req('/api/metrics', 'PUT', metrics)).status, 200);
  assert.equal((await api.req('/api/metrics')).data.baseline.prepare, null);
  assert.equal((await api.req('/api/metrics')).data.authoring, 100);
});
