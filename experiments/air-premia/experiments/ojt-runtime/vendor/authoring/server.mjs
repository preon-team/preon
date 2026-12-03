import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, bad, catalog, checks, clean, digest, draftFor, isRestricted, isRevoked, normalizeEvidence, now, publication, publicVersions } from './authoring.mjs';
import { readPublicEvidence } from './github.mjs';
import { contract, pilotMetrics, sourceKey } from './revised.mjs';
import { sampleUrl, stages } from './sample.mjs';
import { assessTransfer, labFixtures, practiceSummary, reportNotice, reviewException, reviewHandoff } from './practice.mjs';

const host = '127.0.0.1';
const port = Number(process.env.GCS9_OJT_PORT ?? 4379);
const folder = resolve(process.env.GCS9_OJT_DATA || fileURLToPath(new URL('./.data', import.meta.url)));
const database = resolve(folder, 'authoring.json');
const rubricName = 'ojt10-local-rules';

function readState() {
  try { return JSON.parse(readFileSync(database, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { drafts: {}, versions: {}, revoked: {}, sessions: {}, metrics: null };
  }
}

function writeState(state) {
  mkdirSync(folder, { recursive: true });
  const pending = database + '.tmp';
  writeFileSync(pending, JSON.stringify(state, null, 2), { flush: true });
  renameSync(pending, database);
}

function send(response, status, result) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  response.end(JSON.stringify(result));
}

async function json(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')) throw new ApiError(415, 'Content-Type은 application/json이어야 합니다.');
  let length = 0;
  const parts = [];
  for await (const part of request) {
    length += part.length;
    if (length > 300000) throw new ApiError(413, '요청이 너무 큽니다.');
    parts.push(part);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { bad('JSON 요청을 읽을 수 없어요.'); }
  if (!input || Array.isArray(input) || typeof input !== 'object') bad('JSON 객체가 필요합니다.');
  return input;
}

function entryFor(state, code, version) {
  const entry = state.versions[code]?.find((item) => item.bundle.assignment.version === version);
  if (!entry) throw new ApiError(404, '발행 버전을 찾을 수 없어요.');
  if (isRestricted(state, entry)) throw new ApiError(410, '승인이 철회된 자료가 포함된 버전입니다.');
  return entry;
}

function assertRevision(draft, revision) {
  if (revision !== (draft?.revision || 0)) throw new ApiError(409, '초안이 바뀌었어요. 최신 초안을 다시 조회하세요.');
}

const details = (state, code) => ({ draft: state.drafts[code] || null, issues: checks(state.drafts[code]), versions: publicVersions(state, code) });

async function taskApi(request, response, code, action, version) {
  const task = catalog.find((candidate) => candidate.code === code);
  if (!task) throw new ApiError(404, '과제를 찾을 수 없어요.');
  const method = request.method;
  if (method === 'GET') {
    const state = readState();
    if (action === 'versions' && version) return send(response, 200, entryFor(state, code, Number(version)).bundle);
    if (!action) return send(response, 200, details(state, code));
    throw new ApiError(405, '지원하지 않는 메서드입니다.');
  }
  if (!((method === 'PUT' && !action) || (method === 'POST' && ['collect', 'publish', 'revoke'].includes(action) && !version))) {
    throw new ApiError(405, '지원하지 않는 메서드입니다.');
  }
  const body = await json(request);
  let state = readState();
  let current = state.drafts[code];
  assertRevision(current, body.revision);
  if (method === 'PUT') {
    state.drafts[code] = draftFor(task, body, current, state);
    writeState(state);
    return send(response, 200, details(state, code));
  }
  if (action === 'collect') {
    if (code !== 'OJT-10' || current?.projectUrl !== sampleUrl) bad('지정된 OJT-10 공개 PR만 자동 수집할 수 있어요.');
    const { items, unavailable } = await readPublicEvidence();
    state = readState();
    current = state.drafts[code];
    assertRevision(current, body.revision);
    const known = new Set(current.evidence.map((row) => row.evidenceId));
    const added = items.map(normalizeEvidence).filter((row) => !known.has(row.evidenceId) && !isRevoked(state, row));
    if (current.evidence.length + added.length > 30) bad('근거 목록은 30개까지 등록할 수 있어요.');
    if (added.length) {
      current.evidence.push(...added);
      current.revision += 1;
      current.updatedAt = now();
      writeState(state);
    }
    return send(response, 200, { ...details(state, code), collected: added.length, unavailable });
  }
  if (action === 'revoke') {
    const row = current?.evidence.find((entry) => entry.evidenceId === body.evidenceId && entry.approved);
    if (!row || body.confirm !== true) bad('승인 철회할 자료를 확인하세요.');
    const key = sourceKey(row);
    state.revoked[key] = { at: now(), evidenceId: row.evidenceId };
    for (const draft of Object.values(state.drafts)) {
      const kept = draft.evidence.filter((entry) => sourceKey(entry) !== key);
      if (draft.evidence.length === kept.length) continue;
      draft.evidence = kept;
      draft.revision += 1;
      draft.updatedAt = now();
    }
    writeState(state);
    return send(response, 200, details(state, code));
  }
  if (body.confirm !== true || !current) bad('초안과 테스트 발행 확인이 필요합니다.');
  const issues = checks(current);
  if (issues.length) return send(response, 422, { error: '필수 근거나 구성을 보완하세요.', issues });
  const versions = state.versions[code] || [];
  const fingerprint = digest({
    projectId: current.id, evidence: current.evidence.filter((item) => item.approved).map((item) => item.evidenceId),
    scenario: current.scenario, plan: current.plan
  });
  const repeated = versions.find((entry) => entry.fingerprint === fingerprint);
  if (repeated) return send(response, 200, repeated.bundle);
  const bundle = publication(current, versions.length + 1);
  state.versions[code] = [...versions, { bundle, fingerprint, sourceMode: current.sourceMode, plan: current.plan }];
  writeState(state);
  return send(response, 201, bundle);
}

const actions = ['report', 'hint', 'handoff', 'transfer', 'exception'];
const outcome = (session) => session.final?.state || 'in_progress';

function viewSession(session, assignment) {
  const state = outcome(session);
  const accepted = state === 'accepted';
  return {
    id: session.id, code: session.code, version: session.version, revision: session.revision, state, evaluator: rubricName,
    identity: session.identity, starter: assignment.starter,
    brief: assignment.learnerBrief, materials: assignment.learnerMaterials,
    lastReport: session.report ? { revision: session.report.revision, checks: session.report.checks } : null,
    lastResult: session.final, hintsUsed: session.hints,
    comparison: ['revise', 'accepted'].includes(state) ? assignment.comparison.text : null,
    successor: accepted ? { historical: assignment.successor.text, training: assignment.roles.find((role) => role.trigger === 'accepted').text } : null,
    transferBrief: accepted ? assignment.education.transfer.brief : null,
    transferResult: session.transfer || null,
    managerSummary: state === 'exception' ? '예외 종료 · 다음 담당자와 재검토 시점 확인' : practiceSummary(session.final, session.transfer, session.hints)
  };
}

async function testSessionApi(request, response, id, action) {
  if (!id && request.method === 'POST') {
    const input = await json(request);
    if (input.code !== 'OJT-10' || !Number.isInteger(input.version)) bad('로컬 검수는 OJT-10 예제의 정수 버전을 사용하세요.');
    const state = readState();
    const entry = entryFor(state, input.code, input.version);
    if (entry.sourceMode !== 'sample') bad('규칙 기반 검수는 OJT-10 제공 예제에서 지원합니다.');
    const assignment = entry.bundle.assignment;
    const session = {
      id: randomUUID(), version: input.version, code: input.code, revision: 1, hints: 0,
      identity: { actor: 'learner', thread: 'assigned', signal: assignment.handoff.signal }
    };
    state.sessions[session.id] = session;
    writeState(state);
    return send(response, 201, viewSession(session, assignment));
  }
  if (!id || (!action && request.method !== 'GET') || (action && request.method !== 'POST')) {
    throw new ApiError(405, '지원하지 않는 메서드입니다.');
  }
  const body = action ? await json(request) : {};
  const state = readState();
  const session = Object.hasOwn(state.sessions, id) ? state.sessions[id] : null;
  if (!session) throw new ApiError(404, '검수 세션을 찾을 수 없어요.');
  const entry = entryFor(state, session.code, session.version);
  const assignment = entry.bundle.assignment;
  if (!action) return send(response, 200, viewSession(session, assignment));
  assertRevision(session, body.revision);
  const status = outcome(session);
  if (action !== 'transfer' && ['accepted', 'exception'].includes(status)) throw new ApiError(409, '종료된 세션입니다. 다시 시험하려면 새 검수 세션을 여세요.');
  let latest;
  if (action === 'report') {
    const report = reportNotice(clean(body.body, 10000), session.report?.revision);
    if (!report) bad('중간 보고에 작성한 초안 본문을 넣어 주세요.');
    session.report = { revision: report.revision, checks: report.checks };
  } else if (action === 'hint') {
    const hints = assignment.education.hints;
    const index = Math.min(session.hints, hints.length - 1);
    session.hints += 1;
    latest = { level: index + 1, text: hints[index] };
  } else if (action === 'handoff') {
    latest = reviewHandoff({
      message: clean(body.message, 10000), actor: body.actor ?? session.identity.actor, thread: body.thread ?? session.identity.thread,
      canRead: body.simulateUnreadable !== true, identity: session.identity, report: session.report
    });
    if (latest.state === 'ignored') return send(response, 200, { ...viewSession(session, assignment), outcome: latest });
    session.final = latest;
  } else if (action === 'transfer') {
    if (status !== 'accepted') throw new ApiError(409, '인수 가능 판정 후 재실습을 시작할 수 있어요.');
    if (!clean(body.body)) bad('새 공지 본문을 입력하세요.');
    session.transfer = assessTransfer(clean(body.body, 10000), entry.plan);
  } else if (action === 'exception') {
    latest = reviewException({ reason: clean(body.reason), owner: clean(body.owner), revisit: clean(body.revisit) }, entry.plan);
    if (latest.complete) session.final = { state: 'exception', notice: latest.notice };
  }
  session.revision += 1;
  writeState(state);
  return send(response, 200, { ...viewSession(session, assignment), outcome: latest });
}

export function getPublishedBundle(code, version) {
  return entryFor(readState(), code, version).bundle;
}

export function saveAuthoringInput(code, input, { preserveExisting = false } = {}) {
  const task = catalog.find(item => item.code === code);
  if (!task) throw new ApiError(404, '과제를 찾을 수 없어요.');
  const state = readState();
  const current = state.drafts[code];
  assertRevision(current, input.revision);
  const candidate = draftFor(task, input, current, state);
  if (preserveExisting && current) {
    const content = draft => ({ projectUrl: draft.projectUrl, evidence: draft.evidence.map(row => row.evidenceId), scenario: draft.scenario, plan: draft.plan });
    if (digest(content(current)) !== digest(content(candidate))) throw new ApiError(409, '기존 OJT-10 초안이 제작 자료와 달라요. 기존 초안을 보존했습니다.');
    return details(state, code);
  }
  state.drafts[code] = candidate;
  writeState(state);
  return details(state, code);
}

export async function handleAuthoring(request, response, mountedPath) {
  try {
    if (!mountedPath) {
      const bound = request.socket.localPort;
      const allowed = [host + ':' + bound, 'localhost:' + bound];
      if (!allowed.includes(request.headers.host) ||
          (request.headers.origin && !allowed.some((address) => request.headers.origin === 'http://' + address))) {
        throw new ApiError(403, '로컬 실행 환경에서만 사용할 수 있어요.');
      }
    }
    const path = mountedPath || new URL(request.url, 'http://' + host).pathname;
    if (request.method === 'GET') {
      if (path === '/' || path === '/api/health') return send(response, 200, { status: 'ok', edition: 'revised', environment: 'local-pilot' });
      if (path === '/api/contract') return send(response, 200, contract);
      if (path === '/api/examples/OJT-10') return send(response, 200, { projectUrl: sampleUrl, loadSample: true, draftBodies: labFixtures });
      if (path === '/api/catalog') {
        const store = readState();
        const state = Object.fromEntries(catalog.map(({ code }) => [code, {
          revision: store.drafts[code]?.revision || 0, versions: publicVersions(store, code)
        }]));
        const testPublished = Object.values(state).filter(({ versions }) => versions.some(({ restricted }) => !restricted)).length;
        return send(response, 200, { catalog, stages, state, testPublished, requiredCourseCount: 28, assignmentReady: false });
      }
    }
    if (path === '/api/metrics') {
      if (request.method === 'GET') return send(response, 200, readState().metrics || pilotMetrics());
      if (request.method !== 'PUT') throw new ApiError(405, '지원하지 않는 메서드입니다.');
      const value = pilotMetrics(await json(request));
      if (!value || !value.criterion) bad('공통 업무 기준과 0 이상의 측정값을 입력하세요.');
      const state = readState();
      state.metrics = value;
      writeState(state);
      return send(response, 200, value);
    }
    const task = /^\/api\/tasks\/(OJT-\d{2})(?:\/(collect|publish|revoke|versions)(?:\/(\d+))?)?$/.exec(path);
    if (task) return await taskApi(request, response, ...task.slice(1));
    const trial = /^\/api\/test-sessions(?:\/([0-9a-f-]{36})(?:\/([a-z]+))?)?$/.exec(path);
    if (trial && (!trial[2] || actions.includes(trial[2]))) return await testSessionApi(request, response, ...trial.slice(1));
    throw new ApiError(404, 'API 경로를 찾을 수 없어요.');
  } catch (error) {
    if (!(error instanceof ApiError)) console.error(error);
    if (!response.headersSent) send(response, error.status || 500, { error: error.status ? error.message : '저장 또는 처리에 실패했습니다.' });
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer((request, response) => handleAuthoring(request, response));
  server.listen(port, host, () => console.log('OJT Backend: http://' + host + ':' + server.address().port));
}
