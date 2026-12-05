import { createHash, randomUUID } from 'node:crypto';
import { CATALOG } from './catalog.mjs';
import { historyStages, practiceStages } from './practice-plan.mjs';
import { generateOriginalDraft } from './original-draft.mjs';
import { buildMentorKnowledge } from './mentor-knowledge.mjs';
import { educationDesign } from './education-design.mjs';
import { hasCurrentQuizBank } from './education-quiz.mjs';
import { isResourceAllowed as approvedResource } from './connectors.mjs';

const stamp = () => new Date().toISOString();
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (status, code, message, details) => { throw Object.assign(new Error(message), { status, code, details }); };
const present = (v) => typeof v === 'string' && v.trim().length > 0;
const refsOf = (value) => Array.isArray(value?.sourceRefs) ? value.sourceRefs : [];
const permissions = (c) => c?.approved?.read && c?.approved?.transform && c?.approved?.ai;
const active = (c) => c && c.status === 'active' && permissions(c);
const isFinal = (t) => ['published', 'revoked'].includes(t.status);
const generationFingerprint = (evidence, project) => digest({
  sources: evidence.map(e => [e.id, e.contentHash]).sort(), runtime: project.runtime || null, handoff: project.handoff || null,
  ...(project.projectWorkflow && { projectWorkflow: true }),
  ...(project.design && { design: project.design }),
});
const snapshotOf = (evidence) => evidence.map(e => ({
  id: e.id, contentHash: e.contentHash, resourceId: e.resourceId, connectionId: e.connectionId, gapId: e.gapId || null,
  ...(e.gapId && Array.isArray(e.scope?.codes) ? { scope: { codes: e.scope.codes } } : {}),
}));
const runtimeFingerprint = (project) => digest({ runtime: project.runtime || null, handoff: project.handoff || null });
const taskReferences = (task) => [task, task.starter, task.comparison, task.successor, task.exceptionRule, ...(task.roles || []), ...(task.rubric || []), ...(task.practiceSteps || []), ...(task.projectHistory || [])]
  .flatMap(value => refsOf(value)).concat(refsOf({ sourceRefs: task.learnerSourceRefs }));
const validCodes = (codes) => [...new Set((Array.isArray(codes) ? codes : []).filter(code => CATALOG.some(t => t.code === code)))];
const roleRules = [
  { id: 'requester', label: '요청자', trigger: 'start', disclosure: 'at_task_start', purpose: 'explain_request' },
  { id: 'reviewer', label: '검토자', trigger: 'report', disclosure: 'after_verified_report', purpose: 'review_progress' },
  { id: 'receiver', label: '수신자', trigger: 'accepted', disclosure: 'after_accepted', purpose: 'acknowledge_handoff' },
];
const roleRule = name => roleRules.find(rule => rule.id === name || rule.label === name);
const roleDestination = runtime => runtime?.connectionId && runtime?.resourceId
  ? { connectionId: runtime.connectionId, resourceId: runtime.resourceId } : null;
const roleContract = (rule, runtime) => ({
  roleId: rule.id, stage: rule.trigger, disclosure: rule.disclosure, purpose: rule.purpose,
  destination: roleDestination(runtime), onMissingEvidence: 'hold',
});
const textKey = value => typeof value === 'string' ? value.normalize('NFKC').replace(/\s+/gu, ' ').trim() : '';
const sameRef = (a, b) => Boolean(a && b && a.evidenceId === b.evidenceId && a.resourceId === b.resourceId && String(a.version) === String(b.version));
const sourceRef = source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version });
const practiceSelected = project => !project.reviewSources || project.design?.components.some(component => ['practice', 'simulation'].includes(component));
const unitRevision = unit => unit?.revision || unit?.updatedAt || null;
function checkDesignRevision(project, expected) {
  if (expected !== undefined && expected !== (project.designRevision || null)) {
    fail(409, 'design_outdated', '다른 화면에서 교육 자료나 목차를 바꿨어요. 프로젝트를 새로고침한 뒤 다시 확인해 주세요.');
  }
}
function retainUnits(project, design, evidence) {
  const byTitle = new Map(Object.values(project.unitsContent || {}).map(unit => [unit.title, unit]));
  const byId = new Map(evidence.map(source => [source.id, sourceRef(source)]));
  const updatedGoal = design?.topic !== project.design?.topic || design?.goal !== project.design?.goal;
  return Object.fromEntries((design?.units || []).flatMap((title, index) => {
    const unit = byTitle.get(title);
    if (!unit) return [];
    const sections = unit.sections.filter(section => design.components.includes(section.component)).map(section => {
      const sourceRefs = refsOf(section).filter(ref => sameRef(ref, byId.get(ref?.evidenceId)));
      return sourceRefs.length === refsOf(section).length ? section : { ...section, sourceRefs, needsSourceReview: true };
    });
    if (!sections.length) return [];
    const unchanged = !updatedGoal && sections.length === unit.sections.length && sections.every((section, i) => section === unit.sections[i]);
    return [[index, unchanged ? unit : { ...unit, sections, revision: randomUUID(), updatedAt: stamp(),
      ...(updatedGoal && { needsDesignReview: true }) }]];
  }));
}
const usableApproval = approval => approval?.read !== false && approval?.transform !== false && approval?.ai !== false;
const relatedSources = project => project?.additionalSources || (project?.additionalSource ? [project.additionalSource] : []);
const sourceIdentity = sources => digest(sources.map(source => [source.connectionId, source.resourceId, source.period || null]).sort());
function sourceInPeriod(item, period) {
  if (!period) return true;
  const timestamp = item.metadata?.modifiedAt || item.metadata?.lastEditedTime || item.metadata?.lastEditDateTime || item.metadata?.progress?.occurredAt;
  const time = typeof timestamp === 'number' ? timestamp : Date.parse(timestamp);
  return Number.isFinite(time) && (period.from == null || time >= period.from) && (period.until == null || time < period.until);
}
const ownerName = value => present(value) ? value.trim() : null;
const gapInScope = (source, code) => !source.gapId || !Array.isArray(source.scope?.codes) || source.scope.codes.includes(code);

/** Company-scoped authoring service. Reading a URL alone never makes it evidence. */
export function createAuthoring({ store, connectors, ai, enqueue = () => null }) {
  const need = (collection, id, companyId) => store.get(collection, id, companyId) || fail(404, 'not_found', '대상을 찾을 수 없습니다.');
  const connectionFor = (companyId, id, resourceId) => {
    const c = need('connections', id, companyId);
    if (!active(c)) fail(409, 'approval_required', '읽기·교육 변환·AI 활용 승인을 확인해 주세요.');
    if (!approvedResource(c, resourceId)) fail(403, 'outside_scope', '회사에서 승인한 위치만 사용할 수 있습니다.');
    return c;
  };
  const checkSourceAccess = (companyId, source) => {
    const c = need('connections', source.connectionId, companyId);
    if (!active(c) || !usableApproval(source.approved)) fail(409, 'approval_required', '원문 활용 승인을 확인해 주세요.');
    if (!approvedResource(c, source.resourceId) && !approvedResource(c, source.metadata?.approvedParent)) {
      fail(403, 'outside_scope', '회사에서 승인한 원문만 사용할 수 있습니다.');
    }
  };
  const projectEvidence = (companyId, projectId) => store.list('evidence', companyId).filter(e => e.projectId === projectId && e.status !== 'revoked' && !e.revoked);
  const projectDrafts = (companyId, projectId) => store.list('tasks', companyId).filter(t => t.projectId === projectId && t.status === 'draft');
  function relatedInput(companyId, input, primary) {
    const sources = relatedSources(input);
    if (sources.length > 8 || new Set([primary, ...sources].filter(Boolean).map(source => digest([source.connectionId, source.resourceId]))).size !==
      sources.length + Number(Boolean(primary))) fail(400, 'duplicate_source', '서로 다른 교육 자료 위치를 최대 9곳 선택해 주세요.');
    for (const source of sources) connectionFor(companyId, source.connectionId, source.resourceId);
    return sources;
  }

  function trainingLocation(companyId, input) {
    if (!present(input?.connectionId) || !present(input?.resourceId)) fail(400, 'training_location_required', '승인된 교육용 위치를 선택해 주세요.');
    const connection = need('connections', input.connectionId, companyId);
    if (connection.status !== 'active' || connection.provider !== 'slack' || connection.trainingResourceId !== input.resourceId ||
      !approvedResource(connection, input.resourceId) || !connection.approved?.read || !connection.approved?.disclose) {
      fail(400, 'training_location_required', '연결 설정에서 승인한 Slack 교육 채널을 선택해 주세요.');
    }
    return { connectionId: connection.id, resourceId: input.resourceId };
  }

  async function createProject(companyId, input = {}) {
    let connectionId = input.connectionId;
    let resourceId = input.resourceId || input.location;
    if ((!connectionId || !resourceId) && connectors.resolve) {
      const resolved = await connectors.resolve(input.location, store.list('connections', companyId));
      connectionId ||= resolved?.connectionId; resourceId = resolved?.resourceId || resourceId;
    }
    if (!connectionId && present(resourceId)) {
      const candidates = store.list('connections', companyId).filter(c => approvedResource(c, resourceId));
      if (candidates.length === 1) connectionId = candidates[0].id;
    }
    if (!present(connectionId) || !present(resourceId)) fail(400, 'location_required', '승인된 연결과 완료 프로젝트 위치를 선택해 주세요.');
    const connection = connectionFor(companyId, connectionId, resourceId);
    const projectWorkflow = input.projectWorkflow === true;
    const additionalSources = projectWorkflow ? relatedInput(companyId, input, { connectionId, resourceId }) : [];
    const existing = store.list('projects', companyId).find(p => p.connectionId === connectionId && p.resourceId === resourceId && p.status !== 'revoked' &&
      Boolean(p.projectWorkflow) === projectWorkflow &&
      (input.reviewSources !== true || !ownerName(input.title) || p.title === ownerName(input.title).slice(0, 120)) &&
      digest(p.period || null) === digest(input.period || null) &&
      Boolean(p.reviewSources) === (input.reviewSources === true) && sourceIdentity(relatedSources(p)) === sourceIdentity(additionalSources));
    if (existing) return existing;
    const runtime = input.runtime ? (projectWorkflow ? trainingLocation(companyId, input.runtime) : structuredClone(input.runtime)) : connection.trainingResourceId
      ? { connectionId: connection.id, resourceId: connection.trainingResourceId } : null;
    if (runtime && !projectWorkflow) connectionFor(companyId, runtime.connectionId, runtime.resourceId);
    const project = {
      id: randomUUID(), companyId, connectionId, resourceId, location: input.location || resourceId,
      title: ownerName(input.title)?.slice(0, 120) || '완료 프로젝트', status: 'queued', createdAt: stamp(), updatedAt: stamp(),
      runtime, handoff: projectWorkflow ? null : input.handoff || null, owner: ownerName(input.owner),
      collection: { read: 0, excluded: 0, errors: [] }, sourceProvider: connection.provider,
      ...(projectWorkflow && { projectWorkflow }),
      ...(projectWorkflow && input.fromOriginal === true && { draftMethod: 'original' }),
      ...(additionalSources.length && { additionalSources }),
      ...(input.period && { period: input.period }),
      ...(projectWorkflow && input.reviewSources === true && { reviewSources: true }),
    };
    store.put('projects', project);
    store.audit(companyId, 'project.created', { projectId: project.id, connectionId, resourceId });
    enqueue('authoring.collect', { projectId: project.id }, companyId, `collect:${project.id}`);
    return project;
  }

  function createFolderProject(companyId, input, folder) {
    const runtime = input.runtime ? trainingLocation(companyId, input.runtime) : null;
    const additionalSources = relatedInput(companyId, input);
    const resourceId = 'folder:' + folder.fingerprint;
    const existing = store.list('projects', companyId).find(p => p.sourceProvider === 'local-folder' && p.resourceId === resourceId && p.status !== 'revoked' &&
      (input.reviewSources !== true || !ownerName(input.title) || p.title === ownerName(input.title).slice(0, 120)) &&
      Boolean(p.reviewSources) === (input.reviewSources === true) && sourceIdentity(relatedSources(p)) === sourceIdentity(additionalSources));
    if (existing) return existing;
    const connectionId = randomUUID();
    const approved = { read: true, transform: true, ai: true, disclose: true };
    const project = { id: randomUUID(), companyId, connectionId, resourceId, sourceProvider: 'local-folder', projectWorkflow: true,
      location: '선택한 프로젝트 폴더', title: ownerName(input.title)?.slice(0, 120) || folder.title,
      status: additionalSources.length ? 'queued' : folder.errors.length ? 'partial' : 'collected', runtime, handoff: null, owner: ownerName(input.owner),
      ...(input.fromOriginal === true && { draftMethod: 'original' }),
      ...(additionalSources.length && { additionalSources, folderErrors: folder.errors, folderExcluded: folder.excluded }),
      ...(input.reviewSources === true && { reviewSources: true }),
      collection: { read: folder.documents.length, excluded: folder.excluded, errors: folder.errors, completedAt: stamp() },
    };
    const entries = folder.documents.map(file => {
      const id = `${resourceId}:${digest(file.path)}`;
      return { id: digest([companyId, project.id, connectionId, id, file.version]), companyId, projectId: project.id,
        connectionId, resourceId: id, version: file.version, title: file.path, text: file.text, contentHash: digest(file.text),
        metadata: { ...file.metadata, path: file.path, approvedParent: resourceId }, approved, collectedAt: stamp(), status: 'collected', kind: 'approved_copy' };
    });
    store.transaction(() => {
      store.put('connections', { id: connectionId, companyId, provider: 'local-folder', status: 'active', approved,
        resourceIds: [resourceId, ...entries.map(entry => entry.resourceId)] });
      store.put('projects', project);
      for (const entry of entries) store.put('evidence', entry);
      store.audit(companyId, 'project.folder_imported', { projectId: project.id, read: entries.length, excluded: folder.excluded, errorCount: folder.errors.length });
      if (additionalSources.length) enqueue('authoring.collect', { projectId: project.id }, companyId, `collect:${project.id}`);
      else if (!project.reviewSources) enqueue('authoring.generate', { projectId: project.id }, companyId, `generate:${project.id}:${folder.fingerprint}`);
    });
    return project;
  }

  function setTrainingLocation(companyId, projectId, input) {
    const project = need('projects', projectId, companyId);
    if (!project.projectWorkflow || ['published', 'revoked'].includes(project.status)) fail(409, 'training_location_locked', '검수 중인 프로젝트만 교육 위치를 바꿀 수 있습니다.');
    const runtime = trainingLocation(companyId, input);
    if (runtime.connectionId === project.connectionId && runtime.resourceId === project.resourceId) {
      fail(409, 'training_location_conflict', '완료 프로젝트와 다른 교육용 위치를 골라 주세요.');
    }
    if (input.workLocation) {
      const target = input.workLocation;
      if (!present(target.connectionId) || !present(target.resourceId)) fail(400, 'work_location_required', '승인된 교육용 작업본을 선택해 주세요.');
      const work = connectionFor(companyId, target.connectionId, target.resourceId);
      const original = store.get('connections', project.connectionId, companyId);
      if (work.provider === original?.provider && (target.resourceId === project.resourceId ||
        projectEvidence(companyId, projectId).some(e => e.resourceId === target.resourceId))) {
        fail(409, 'original_work_location', '원본이 아닌 교육용 작업본을 선택해 주세요.');
      }
      const cap = store.get('capabilities', work.id, companyId);
      const proof = cap?.resources?.length ? cap.resources.find(row => row.resourceId === target.resourceId) : cap;
      if (work.provider === 'slack' || !work.approved.disclose || !cap?.verifiedAt || !proof?.practiceRead) {
        fail(409, 'work_location_unverified', '읽기와 교육 공개가 확인된 문서 또는 표를 작업본으로 선택해 주세요.');
      }
      runtime.workResources = [{ connectionId: work.id, resourceId: target.resourceId }];
    }
    if (runtimeFingerprint(project) === runtimeFingerprint({ ...project, runtime })) return project;
    const evidence = usableEvidence(companyId, projectId);
    const next = { ...project, runtime, ...(evidence.length && { status: 'queued' }) };
    store.transaction(() => {
      store.put('projects', next);
      store.audit(companyId, 'project.training_location_changed', { projectId, ...runtime });
      if (evidence.length && practiceSelected(project)) enqueue('authoring.generate', { projectId }, companyId, `train:${projectId}:${randomUUID()}`);
    });
    return next;
  }

  async function collectProject(companyId, projectId) {
    let project = need('projects', projectId, companyId);
    const folder = project.sourceProvider === 'local-folder';
    const extraSources = relatedSources(project);
    if (folder && !extraSources.length) return project;
    const sources = [folder ? null : project, ...extraSources].filter(Boolean).map(source => ({
      ...source, connection: connectionFor(companyId, source.connectionId, source.resourceId),
    }));
    const runId = randomUUID();
    project = { ...project, status: 'collecting', updatedAt: stamp(), collectionRunId: runId,
      ...(extraSources.length && { collection: { ...project.collection, allSourcesRead: false } }),
    };
    store.put('projects', project);
    try {
      // Adapters may return partial results with errors. Successfully collected originals survive retries.
      const results = await Promise.allSettled(sources.map(source => connectors.collect(source.connection, source.resourceId, {
        known: projectEvidence(companyId, projectId).filter(e => e.connectionId === source.connectionId &&
          (e.resourceId === source.resourceId || e.metadata?.approvedParent === source.resourceId)).map(e => ({ resourceId: e.resourceId, version: e.version })),
        retryResourceIds: project.collection?.errors?.filter(e => e.connectionId === source.connectionId || !e.connectionId)
          .map(e => e.resourceId).filter(id => id && id !== source.resourceId) || [],
      period: source.period,
      })));
      if (results.length === 1 && results[0].status === 'rejected') throw results[0].reason;
      const errors = [...(project.folderErrors || [])];
      let sourceFailure = false;
      const items = results.flatMap((result, index) => {
        const source = sources[index];
        if (result.status === 'rejected') {
          sourceFailure = true;
          errors.push({ resourceId: source.resourceId, connectionId: source.connectionId,
            code: result.reason.code || 'collection_error', message: result.reason.message });
          return [];
        }
        const value = result.value;
        for (const error of value?.errors || []) errors.push({ ...error, connectionId: source.connectionId });
        return (Array.isArray(value) ? value : value?.items || value?.documents || []).map(item => ({ item, source }));
      });
      const latest = need('projects', projectId, companyId);
      if (latest.collectionRunId !== runId || latest.status === 'revoked') return latest;
      project = latest;
      let excluded = project.folderExcluded || 0;
      for (const { item, source } of items) {
        const { connection, resourceId } = source;
        // Child resources must be individually approved by the connector or explicit company scope.
        if (!approvedResource(connection, item.resourceId) && item.metadata?.approvedParent !== resourceId) { excluded++; continue; }
        if (!sourceInPeriod(item, source.period)) { excluded++; continue; }
        if (!present(item.text) || !present(item.resourceId) || !present(String(item.version || ''))) { errors.push({ connectionId: connection.id, resourceId: item.resourceId, code: 'unreadable', message: '원문 또는 버전을 확인하지 못했습니다.' }); continue; }
        const version = String(item.version);
        const id = digest([companyId, projectId, connection.id, item.resourceId, version]);
        const existing = store.get('evidence', id, companyId);
        if (existing && existing.contentHash !== digest(item.text)) {
          errors.push({ connectionId: connection.id, resourceId: item.resourceId, version, code: 'version_conflict', message: '같은 버전의 원문이 변경되어 재확인이 필요합니다.' });
          continue;
        }
        if (!existing) store.put('evidence', {
          id, companyId, projectId, connectionId: connection.id, resourceId: item.resourceId,
          version, text: item.text, title: item.title || item.resourceId,
          url: item.resourceId === resourceId && connection.provider === 'slack' && source.location?.startsWith('https://')
            ? source.location : item.url || null,
          metadata: item.metadata || {}, contentHash: digest(item.text), collectedAt: stamp(), collectionRunId: runId,
          status: 'collected', kind: item.kind || item.metadata?.kind || 'original', approved: structuredClone(connection.approved),
        });
      }
      const evidence = projectEvidence(companyId, projectId);
      const missingSource = sources.some(source => !evidence.some(e => e.connectionId === source.connectionId &&
        (e.resourceId === source.resourceId || e.metadata?.approvedParent === source.resourceId)));
      const allSourcesRead = !sourceFailure && !missingSource && !errors.some(error => error.connectionId);
      const complete = errors.length === 0 && allSourcesRead;
      const firstItem = items[0]?.item;
      project = { ...project, title: project.title === '완료 프로젝트' ? firstItem?.metadata?.projectTitle || firstItem?.title || project.title : project.title,
        status: complete ? 'collected' : evidence.length ? 'partial' : 'collection_failed', updatedAt: stamp(),
        collection: { read: evidence.length, excluded, errors, completedAt: stamp(), ...(extraSources.length && { allSourcesRead }) },
      };
      store.put('projects', project);
      store.audit(companyId, 'project.collected', { projectId, runId, count: evidence.length, excluded, errorCount: errors.length });
      if (!project.reviewSources && evidence.length && (!extraSources.length || allSourcesRead)) {
        enqueue('authoring.generate', { projectId }, companyId, `generate:${projectId}:${digest(evidence.map(e => e.id).sort())}`);
      }
      return project;
    } catch (error) {
      const latest = need('projects', projectId, companyId);
      if (latest.collectionRunId === runId && latest.status !== 'revoked') {
        store.put('projects', { ...latest, status: 'collection_failed', updatedAt: stamp(), collection: { ...latest.collection,
          errors: [{ code: error.code || 'collection_error', message: '자료를 읽지 못했습니다. 연결과 승인 범위를 확인한 뒤 다시 시도해 주세요.' }],
          ...(extraSources.length && { allSourcesRead: false }),
        } });
      }
      store.audit(companyId, 'project.collection_failed', { projectId, code: error.code || 'collection_error' });
      throw error;
    }
  }

  function usableEvidence(companyId, projectId) {
    const project = need('projects', projectId, companyId);
    const selected = project.reviewSources && Array.isArray(project.selectedEvidenceIds) ? new Set(project.selectedEvidenceIds) : null;
    return projectEvidence(companyId, projectId).filter(e => {
      if (selected && !e.gapId && !selected.has(e.id)) return false;
      const c = store.get('connections', e.connectionId, companyId);
      return usableApproval(e.approved) && active(c) && (approvedResource(c, e.resourceId) || approvedResource(c, e.metadata?.approvedParent));
    });
  }

  function sourceDetails(companyId, projectId, evidenceId) {
    need('projects', projectId, companyId);
    const source = projectEvidence(companyId, projectId).find(record => record.id === evidenceId);
    if (!source) fail(404, 'source_missing', '원문을 찾을 수 없습니다.');
    checkSourceAccess(companyId, source);
    return { id: source.id, title: source.title, version: source.version, url: source.url, text: source.text.slice(0, 25000) };
  }

  function removeProjectSource(companyId, projectId, evidenceId, input = {}) {
    return store.transaction(() => {
      const project = need('projects', projectId, companyId);
      const source = need('evidence', evidenceId, companyId);
      if (!project.reviewSources || source.projectId !== projectId || !['collected', 'partial', 'review', 'needs_evidence', 'generation_failed', 'needs_gaps'].includes(project.status) ||
        source.kind !== 'approved_copy' || source.metadata?.approvedParent !== project.resourceId || project.sourceProvider !== 'local-folder') {
        fail(409, 'source_not_removable', '발행 전 프로젝트에서 직접 올린 파일을 제거할 수 있어요.');
      }
      checkDesignRevision(project, input.expectedRevision);
      store.put('evidence', { ...source, status: 'revoked' });
      const evidence = usableEvidence(companyId, projectId).filter(record => !record.gapId);
      store.put('projects', { ...project, ...(project.selectedEvidenceIds && { selectedEvidenceIds: project.selectedEvidenceIds.filter(id => id !== evidenceId) }),
        unitsContent: retainUnits(project, project.design, evidence), designRevision: randomUUID() });
      store.audit(companyId, 'project.upload_removed', { projectId, evidenceId });
      return { removed: true };
    });
  }

  function evidenceSelection(companyId, project, ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 1000 || new Set(ids).size !== ids.length) {
      fail(400, 'selection_required', '교육 제작에 사용할 자료를 한 개 이상 선택해 주세요.');
    }
    const available = new Map(projectEvidence(companyId, project.id).map(source => [source.id, source]));
    return ids.map(id => {
      const source = available.get(id);
      if (!source || source.gapId) fail(409, 'source_unavailable', '사용 승인된 현재 프로젝트의 원문을 선택해 주세요.');
      checkSourceAccess(companyId, source);
      return source;
    });
  }

  function saveDesign(companyId, projectId, input) {
    return store.transaction(() => {
      const project = need('projects', projectId, companyId);
      if (!project.reviewSources || ['published', 'revoked', 'generating', 'collecting', 'queued'].includes(project.status)) {
        fail(409, 'design_locked', '수집이 끝난 발행 전 프로젝트의 목차를 저장할 수 있어요.');
      }
      checkDesignRevision(project, input.expectedRevision);
      const design = educationDesign(input);
      const evidence = evidenceSelection(companyId, project, input.evidenceIds);
      const selectedEvidenceIds = evidence.map(source => source.id).sort();
      if (digest([project.design, [...(project.selectedEvidenceIds || [])].sort()]) === digest([design, selectedEvidenceIds])) return project;
      store.audit(companyId, 'project.design_confirmed', { projectId, sourceCount: selectedEvidenceIds.length, unitCount: design.units.length });
      return store.put('projects', { ...project, design, selectedEvidenceIds, unitsContent: retainUnits(project, design, evidence),
        designRevision: randomUUID() });
    });
  }

  async function recommendDesign(companyId, projectId, input) {
    const project = need('projects', projectId, companyId);
    if (!project.reviewSources || ['published', 'revoked', 'collecting', 'queued'].includes(project.status)) fail(409, 'design_locked', '자료 수집이 끝난 프로젝트를 선택해 주세요.');
    checkDesignRevision(project, input.expectedRevision);
    const evidence = evidenceSelection(companyId, project, input.evidenceIds);
    if (!ai.planEducation) fail(409, 'AI_NOT_CONFIGURED', '교육 목차를 추천하려면 AI 연결을 먼저 설정해 주세요.');
    const recommendation = await ai.planEducation({ companyId, topic: typeof input.topic === 'string' ? input.topic.trim().slice(0, 160) : '', evidence });
    const latest = need('projects', projectId, companyId);
    checkDesignRevision(latest, project.designRevision || null);
    if (['published', 'revoked', 'collecting', 'queued'].includes(latest.status)) fail(409, 'design_locked', '프로젝트 상태가 바뀌었어요. 최신 설계를 확인해 주세요.');
    evidenceSelection(companyId, latest, input.evidenceIds);
    const matches = (Array.isArray(recommendation?.matches) ? recommendation.matches : []).flatMap(match => {
      if (!['procedure', 'example', 'project', 'discussion'].includes(match?.category)) return [];
      return refsOf(match).flatMap(ref => {
        const source = evidence.find(record => sameRef(ref, sourceRef(record)));
        return source ? [{ id: source.id, title: source.title, category: match.category }] : [];
      });
    });
    return { ...recommendation, matches: [...new Map(matches.map(match => [match.id, match])).values()] };
  }

  async function generateUnit(companyId, projectId, index, input = {}) {
    const project = need('projects', projectId, companyId);
    const title = project.design?.units?.[index];
    if (!title || ['published', 'revoked'].includes(project.status)) fail(409, 'unit_locked', '목차를 확정한 발행 전 단원을 선택해 주세요.');
    checkDesignRevision(project, input.expectedDesignRevision);
    const revision = unitRevision(project.unitsContent?.[index]);
    if ((input.expectedTitle !== undefined && input.expectedTitle !== title) ||
      (input.expectedRevision !== undefined && input.expectedRevision !== revision)) {
      fail(409, 'unit_outdated', '단원이 변경되었어요. 단원을 다시 열어 주세요.');
    }
    const evidence = usableEvidence(companyId, projectId).filter(source => !source.gapId);
    if (!evidence.length) fail(409, 'evidence_required', '확인한 원문이 있어야 단원을 만들 수 있어요.');
    if (!ai.generateEducationUnit && !input.sections) fail(409, 'AI_NOT_CONFIGURED', '단원 생성을 위해 AI 연결을 설정해 주세요.');
    const raw = input.sections ? { sections: input.sections } : await ai.generateEducationUnit({ companyId, design: project.design, title, evidence });
    const evidenceRefs = new Map(evidence.map(source => [source.id, sourceRef(source)]));
    const seen = new Set();
    const sections = (Array.isArray(raw?.sections) ? raw.sections : []).map(section => {
      const body = typeof section?.text === 'string' ? section.text.trim() : '';
      const refs = refsOf(section);
      if (!project.design.components.includes(section?.component) || seen.has(section.component) || !body || body.length > 8000 ||
        !refs.length || refs.some(ref => !sameRef(ref, evidenceRefs.get(ref?.evidenceId)))) fail(422, 'UNIT_EVIDENCE', '단원에 쓸 선택 항목과 자료의 원본 버전을 확인해 주세요.');
      seen.add(section.component);
      return { component: section.component, text: body, sourceRefs: [...new Set(refs.map(ref => ref.evidenceId))].map(id => evidenceRefs.get(id)) };
    });
    if (project.design.components.some(component => !seen.has(component))) fail(422, 'UNIT_INCOMPLETE', '선택한 항목의 근거가 부족해요. 자료를 더 선택하거나 교육 구성을 조정해 주세요.');
    return store.transaction(() => {
      const current = need('projects', projectId, companyId);
      checkDesignRevision(current, project.designRevision || null);
      if (['published', 'revoked'].includes(current.status) || digest(current.design) !== digest(project.design) ||
        unitRevision(current.unitsContent?.[index]) !== revision ||
        digest(usableEvidence(companyId, projectId).filter(source => !source.gapId).map(sourceRef)) !== digest(evidence.map(sourceRef))) {
        fail(409, 'unit_outdated', '단원을 작성하는 동안 목차 또는 자료가 바뀌었어요. 다시 시도해 주세요.');
      }
      const unit = { title, sections, revision: randomUUID(), updatedAt: stamp() };
      store.put('projects', { ...current, unitsContent: { ...current.unitsContent, [index]: unit } });
      return unit;
    });
  }

  function buildPracticePlan(companyId, project, raw, evidence) {
    const invalid = () => fail(502, 'invalid_practice_plan', '실습 단계와 업무 기록의 승인 근거를 다시 확인해 주세요.');
    const normalize = (entry, field) => {
      if (!present(entry?.[field]) || entry[field].length > 400 || !refsOf(entry).length) invalid();
      const sourceRefs = refsOf(entry).map(ref => {
        const source = evidence.find(e => gapInScope(e, raw.code) && sameRef(ref, sourceRef(e)));
        return source ? sourceRef(source) : invalid();
      });
      return { stage: entry.stage, [field]: entry[field].trim(), sourceRefs };
    };
    const steps = raw.practiceSteps;
    const history = raw.projectHistory;
    if (!Array.isArray(steps) || steps.length !== practiceStages.length ||
      steps.some((step, index) => step?.stage !== practiceStages[index]) || !Array.isArray(history) ||
      history[0]?.stage !== 'request' || history.at(-1)?.stage !== 'handoff' ||
      history.some((entry, index) => !historyStages.includes(entry?.stage) ||
        (index > 0 && historyStages.indexOf(entry.stage) <= historyStages.indexOf(history[index - 1].stage)))) invalid();
    const connection = project.runtime && store.get('connections', project.runtime.connectionId, companyId);
    const place = connection ? (connection.name || 'Slack 교육 채널') + ' · 배정 카드 스레드' : '교육용 위치 지정 대기';
    const workTarget = project.runtime?.workResources?.[0];
    const work = workTarget && store.get('connections', workTarget.connectionId, companyId);
    const workDestination = work ? [work.name || work.provider, work.sourceLabel || workTarget.resourceId].join(' · ') : '과제 카드의 빈 작업본';
    const destinations = ['과제 카드의 요청과 확인 사항', workDestination, place, workDestination + '을 수정하고 ' + place + '에 재보고',
      place + (present(raw.handoff?.receiver) ? ' → ' + raw.handoff.receiver.trim() : '')];
    return {
      practiceSteps: steps.map((entry, index) => ({ ...normalize(entry, 'instruction'), destination: destinations[index] })),
      projectHistory: history.map(entry => normalize(entry, 'summary')),
    };
  }

  // Unknown source changes are deliberately broad. Only an explicit gap-to-task
  // mapping or an existing source dependency can safely narrow re-generation.
  function generationPlan(companyId, project, evidence) {
    const all = CATALOG.map(t => t.code);
    const snapshot = project.generatedEvidenceSnapshot;
    if (!Array.isArray(snapshot)) return { codes: all, full: true, reason: 'initial' };
    if (project.design && project.generatedDesignHash !== digest(project.design)) return { codes: all, full: true, reason: 'design_changed' };
    if (project.generatedRuntimeHash !== runtimeFingerprint(project)) return { codes: all, full: true, reason: 'runtime_changed' };
    const tasks = store.list('tasks', companyId).filter(t => t.projectId === project.id && ['draft', 'published'].includes(t.status));
    const before = new Map(snapshot.map(e => [e.id, e]));
    const after = new Map(snapshotOf(evidence).map(e => [e.id, e]));
    const changed = [...before.values()].filter(e => !after.has(e.id) || after.get(e.id).contentHash !== e.contentHash);
    changed.push(...[...after.values()].filter(e => !before.has(e.id) || before.get(e.id).contentHash !== e.contentHash));
    const codes = new Set(validCodes(project.pendingGenerationCodes));
    for (const source of changed) {
      if (source.gapId) {
        const gap = store.get('gaps', source.gapId, companyId);
        const affected = validCodes(source.scope?.codes || (gap?.projectId === project.id ? gap.codes || (gap.code ? [gap.code] : []) : []));
        if (!affected.length) return { codes: all, full: true, reason: 'unmapped_gap' };
        affected.forEach(code => codes.add(code));
        continue;
      }
      const affected = tasks.filter(task => taskReferences(task).some(ref => {
        if (ref.evidenceId === source.id) return true;
        const original = store.get('evidence', ref.evidenceId, companyId);
        return ref.resourceId === source.resourceId && original?.connectionId === source.connectionId;
      })).map(task => task.code);
      if (!affected.length) return { codes: all, full: true, reason: 'new_source' };
      affected.forEach(code => codes.add(code));
    }
    return { codes: all.filter(code => codes.has(code)), full: codes.size === all.length, reason: 'source_dependencies' };
  }

  async function generateProject(companyId, projectId, { retryDraft = false, fromOriginal = false } = {}) {
    let project = need('projects', projectId, companyId);
    if (!project.reviewSources && relatedSources(project).length && !project.collection?.allSourcesRead) {
      fail(409, 'sources_incomplete', '등록한 자료를 모두 읽은 뒤 과제를 만들 수 있어요.');
    }
    if (project.reviewSources && (!project.selectedEvidenceIds?.length || !practiceSelected(project))) {
      fail(409, 'design_required', '실습 과제 또는 AI 시뮬레이션을 선택하고 자료와 목차를 먼저 확정해 주세요.');
    }
    const evidence = usableEvidence(companyId, projectId);
    if (!evidence.length) fail(409, 'evidence_required', '읽을 수 있는 승인 자료를 먼저 수집해 주세요.');
    if (!project.runtime) {
      const connection = store.get('connections', project.connectionId, companyId);
      if (connection?.trainingResourceId && approvedResource(connection, connection.trainingResourceId)) {
        project = { ...project, runtime: { connectionId: connection.id, resourceId: connection.trainingResourceId } };
      }
    }
    const inputHash = generationFingerprint(evidence, project);
    const originalDraft = project.projectWorkflow && (fromOriginal || project.draftMethod === 'original');
    let plan = generationPlan(companyId, project, evidence);
    if (fromOriginal && project.draftMethod !== 'original') {
      plan = { codes: CATALOG.map(task => task.code), full: true, reason: 'original_draft' };
    } else if (retryDraft && !plan.codes.length) {
      const codes = validCodes(projectDrafts(companyId, projectId).map(task => task.code));
      if (codes.length) plan = { codes, full: false, reason: 'draft_retry' };
    }
    if (project.generatedInputHash === inputHash && project.generatedAt && !plan.codes.length) {
      const hasDraft = projectDrafts(companyId, projectId).length > 0;
      const hasPublished = store.list('tasks', companyId).some(t => t.projectId === projectId && t.status === 'published');
      const hasOpenGap = store.list('gaps', companyId).some(g => g.projectId === projectId && g.required && g.status === 'open');
      project = { ...project, status: hasOpenGap ? 'needs_evidence' : hasDraft ? 'review' : hasPublished ? 'published' : 'review', updatedAt: stamp() };
      store.put('projects', project);
      return project;
    }
    project = { ...project, status: 'generating', updatedAt: stamp() }; store.put('projects', project);
    try {
      const selectedCodes = new Set(plan.codes);
      const generationEvidence = evidence.filter(source => !source.gapId || plan.codes.some(code => gapInScope(source, code)));
      const data = { catalog: CATALOG.filter(task => selectedCodes.has(task.code)), evidence: generationEvidence, project,
        generationScope: { codes: plan.codes, reason: plan.reason }, companyId };
      const output = originalDraft ? generateOriginalDraft(data) : await ai.generate(data);
      if (!output || !Array.isArray(output.tasks) || !Array.isArray(output.gaps || [])) fail(502, 'invalid_ai_output', '생성 결과의 형식을 확인하지 못했습니다.');
      const seen = new Set();
      const stagedTasks = [];
      for (const raw of output.tasks) {
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sourceRefs) || !Array.isArray(raw.roles) || !Array.isArray(raw.rubric)) {
          fail(502, 'invalid_ai_output', '과제의 출처·역할·검토 기준 형식을 확인하지 못했습니다.');
        }
        const catalogue = CATALOG.find(t => t.code === raw.code);
        if (!catalogue || seen.has(raw.code) || !selectedCodes.has(raw.code)) fail(502, 'invalid_ai_output', '생성 결과에 중복되거나 재검사 범위 밖의 과제 번호가 있습니다.');
        seen.add(raw.code);
        const revisions = store.list('tasks', companyId).filter(t => t.code === raw.code);
        const currentDraft = revisions.find(t => t.projectId === projectId && t.status === 'draft');
        const nextVersion = Math.max(0, ...revisions.map(t => Number(t.version) || 0)) + 1;
        const workflow = project.projectWorkflow ? buildPracticePlan(companyId, project, raw, generationEvidence) : {};
        // New AI output cannot choose company, source project, published status, version or disclosure gates.
        const task = {
          ...structuredClone(raw), ...workflow, id: currentDraft?.id || randomUUID(), companyId, projectId, code: catalogue.code,
          title: catalogue.title, version: currentDraft?.version || nextVersion, schemaVersion: 'ojt-0.7', status: 'draft',
          createdAt: currentDraft?.createdAt || stamp(), updatedAt: stamp(), generationInputHash: inputHash,
          runtime: project.runtime || null,
          roles: raw.roles.map(role => {
            const rule = roleRule(role?.role);
            if (!rule) return role;
            return { ...role, ...roleContract(rule, project.runtime) };
          }),
          handoff: project.handoff || (project.runtime && raw.handoff ? {
            action: raw.handoff.action, pattern: raw.handoff.pattern, receiver: raw.handoff.receiver,
            connectionId: project.runtime.connectionId, resourceId: project.runtime.resourceId,
            ...(project.projectWorkflow && { action: 'message', requiresBody: true, reportBeforeHandoff: true, signal: raw.handoff.pattern }),
          } : null),
          disclosure: { comparison: 'after_first_valid_judgement', successor: 'after_accepted', approved: false },
        };
        task.mentorKnowledge = buildMentorKnowledge(task);
        stagedTasks.push(task);
      }
      const stagedGaps = [];
      const gapsByFingerprint = new Map();
      const priorGaps = store.list('gaps', companyId).filter(g => g.projectId === projectId);
      const priorByFact = new Map(priorGaps.map(g => [textKey(g.fact) || textKey(g.question), g]));
      for (const gap of output.gaps || []) {
        if (!gap || gap.required === false || !present(gap.question)) continue;
        const fact = textKey(gap.fact) || textKey(gap.question);
        const fp = digest([projectId, fact]);
        const returnedCodes = validCodes(gap.codes || (gap.code ? [gap.code] : []));
        if (returnedCodes.some(code => !selectedCodes.has(code))) fail(502, 'invalid_ai_output', '보완 요청에 재검사 범위 밖의 과제가 포함되어 있습니다.');
        const codes = returnedCodes.length ? returnedCodes : plan.codes;
        const declaredRefs = Array.isArray(gap.checkedSourceRefs) ? gap.checkedSourceRefs : refsOf(gap);
        const checkedRefs = declaredRefs.length ? declaredRefs : stagedTasks.filter(task => codes.includes(task.code)).flatMap(refsOf);
        const checkedSourceRefs = generationEvidence.filter(source => codes.some(code => gapInScope(source, code))
          && checkedRefs.some(ref => sameRef(ref, sourceRef(source)))).map(sourceRef);
        const grouped = gapsByFingerprint.get(fp);
        if (grouped) {
          grouped.codes = validCodes([...grouped.codes, ...codes]);
          grouped.checkedSourceRefs = [...new Map([...grouped.checkedSourceRefs, ...checkedSourceRefs].map(ref => [ref.evidenceId, ref])).values()];
          continue;
        }
        const previous = priorByFact.get(fact);
        const preservedCodes = validCodes(previous?.codes).filter(code => !selectedCodes.has(code));
        const projectOwner = ownerName(project.owner);
        const owner = previous?.routing?.source === 'operator' ? ownerName(previous.owner) || projectOwner : projectOwner;
        const routing = owner ? { status: 'assigned', source: projectOwner === owner ? 'project_owner' : 'operator' } : { status: 'needs_owner', source: null };
        const card = { id: previous?.id || randomUUID(), companyId, projectId, fingerprint: fp,
          question: gap.question.trim(), fact, reason: present(gap.reason) ? gap.reason.trim() : null,
          neededEvidence: present(gap.neededEvidence) ? gap.neededEvidence.trim() : fact,
          checkedSourceRefs, status: 'open', required: true, owner, routing,
          createdAt: previous?.createdAt || stamp(), updatedAt: stamp(), codes: validCodes([...preservedCodes, ...codes]),
          evidenceId: previous?.evidenceId || null, evidenceIds: previous?.evidenceIds || (previous?.evidenceId ? [previous.evidenceId] : []),
          ...(previous?.status === 'answered' ? { reopenedAt: stamp(), reopenReason: 'required_fact_still_unconfirmed' }
            : previous?.reopenedAt ? { reopenedAt: previous.reopenedAt, reopenReason: previous.reopenReason } : {}),
        };
        gapsByFingerprint.set(fp, card);
        stagedGaps.push(card);
      }
      // Do not commit output against evidence or settings that changed while the
      // external model was running. A queued answer must never be overwritten.
      const currentProject = need('projects', projectId, companyId);
      if (generationFingerprint(usableEvidence(companyId, projectId), currentProject) !== inputHash) {
        fail(409, 'generation_outdated', '검사 중 새 자료가 도착했습니다. 최신 자료로 다시 확인합니다.');
      }
      store.transaction(() => {
        for (const task of stagedTasks) store.put('tasks', task);
        // Supersede removed drafts; never overwrite published/previously approved versions.
        for (const old of projectDrafts(companyId, projectId)) if (selectedCodes.has(old.code) && !seen.has(old.code)) store.put('tasks', { ...old, status: 'superseded', updatedAt: stamp() });
        for (const gap of stagedGaps) store.put('gaps', gap);
        const stagedGapIds = new Set(stagedGaps.map(gap => gap.id));
        for (const old of priorGaps) {
          if (stagedGapIds.has(old.id) || !['open', 'answered'].includes(old.status)) continue;
          const affected = validCodes(old.codes || (old.code ? [old.code] : []));
          if (!plan.full && (!affected.length || !affected.some(code => selectedCodes.has(code)))) continue;
          const remaining = affected.filter(code => !selectedCodes.has(code));
          store.put('gaps', remaining.length ? { ...old, codes: remaining, updatedAt: stamp() }
            : { ...old, status: 'resolved', resolvedAt: stamp() });
        }
        const openGaps = store.list('gaps', companyId).some(g => g.projectId === projectId && g.required && g.status === 'open');
        const hashes = { ...(project.taskGenerationHashes || {}) };
        for (const task of stagedTasks) hashes[task.code] = inputHash;
        project = { ...currentProject, status: openGaps ? 'needs_evidence' : 'review',
          generatedInputHash: inputHash, generatedAt: stamp(), updatedAt: stamp(), generationError: null,
          ...(project.design && { generatedDesignHash: digest(project.design) }),
          ...(originalDraft && { draftMethod: 'original' }),
          generatedEvidenceSnapshot: snapshotOf(evidence), generatedRuntimeHash: runtimeFingerprint(currentProject),
          taskGenerationHashes: hashes, pendingGenerationCodes: [],
          generationSummary: { mode: plan.full ? 'full' : 'targeted', codes: plan.codes,
            unchangedCodes: CATALOG.map(t => t.code).filter(code => !selectedCodes.has(code)), reason: plan.reason, at: stamp() },
          flow: plan.full ? output.flow || [] : currentProject.flow || [],
          warnings: plan.full ? output.warnings || [] : [...new Map([...(currentProject.warnings || []), ...(output.warnings || [])].map(w => [digest(w), w])).values()],
          draftCount: projectDrafts(companyId, projectId).length,
        };
        store.put('projects', project);
      });
      store.audit(companyId, 'project.generated', { projectId, taskCount: stagedTasks.length, gapCount: stagedGaps.length, codes: plan.codes, mode: plan.full ? 'full' : 'targeted' });
      return project;
    } catch (error) {
      const latestProject = need('projects', projectId, companyId);
      store.put('projects', { ...latestProject, status: error.code === 'generation_outdated' ? 'queued' : 'generation_failed', updatedAt: stamp(),
        generationError: { code: error.code || 'generation_error', message: String(error.code).toLowerCase() === 'ai_not_configured' ? 'AI 연결을 설정하면 과제를 생성할 수 있습니다.' : '과제를 생성하지 못했습니다. AI 연결과 자료 범위를 확인해 주세요.' },
      });
      if (error.code === 'generation_outdated') enqueue('authoring.generate', { projectId }, companyId,
        `generate:${projectId}:${generationFingerprint(usableEvidence(companyId, projectId), latestProject)}`);
      store.audit(companyId, 'project.generation_failed', { projectId, code: error.code || 'generation_error' });
      throw error;
    }
  }

  function validateTask(companyId, task) {
    const blockers = [];
    const project = store.get('projects', task.projectId, companyId);
    const issue = (field, message) => blockers.push({ taskId: task.id, code: task.code, field, message });
    const refs = Array.isArray(task.sourceRefs) ? task.sourceRefs : [];
    const checkRefs = (references, field, disclose = false, original = false) => {
      if (!references.length) { issue(field, '확인 가능한 출처가 필요합니다.'); return; }
      for (const ref of references) {
        if (!ref || !present(ref.evidenceId) || !present(ref.resourceId) || !present(String(ref.version || ''))) {
          issue(field, '출처의 자료 ID·위치·버전 형식을 확인해 주세요.'); continue;
        }
        const e = store.get('evidence', ref.evidenceId, companyId);
        if (!e || e.projectId !== task.projectId || e.status === 'revoked' || e.revoked || e.resourceId !== ref.resourceId || e.version !== String(ref.version)) { issue(field, '자료의 회사·프로젝트·원본 버전을 확인해 주세요.'); continue; }
        if (project?.reviewSources && !e.gapId && !project.selectedEvidenceIds?.includes(e.id)) issue(field, '교육용으로 선택한 원문만 사용할 수 있습니다.');
        const c = store.get('connections', e.connectionId, companyId);
        if (!usableApproval(e.approved) || !active(c) || (!approvedResource(c, e.resourceId) && !approvedResource(c, e.metadata?.approvedParent))) issue(field, '자료의 읽기·교육·AI 활용 승인이 유효하지 않습니다.');
        if (!gapInScope(e, task.code)) issue(field, '보완 근거는 승인된 과제 범위에서만 사용할 수 있습니다.');
        if (disclose && (!c?.approved?.disclose || e.approved?.disclose === false)) issue(field, '학습자에게 공개할 자료의 승인이 필요합니다.');
        if (original && !['original', 'approved_excerpt', 'approved_copy'].includes(e.kind)) issue(field, '실제 산출물은 원본 또는 승인 사본으로 확인해야 합니다.');
      }
    };
    checkRefs(refs, 'sourceRefs');
    if (!present(task.learnerBrief)) issue('learnerBrief', '입사자가 맡을 업무와 시작 조건이 필요합니다.');
    if (!task.starter || !(present(task.starter.template) || present(task.starter.text) || present(task.starter.resourceId))) issue('starter', '신입이 직접 작성할 빈 작업본이 필요합니다.');
    if (task.starter?.containsAnswer !== false) issue('starter', '빈 작업본에 실제 답안이 없음을 확인해 주세요.');
    if (task.starter?.resourceId && refs.some(ref => ref.resourceId === task.starter.resourceId)) issue('starter', '실제 완료본을 빈 작업본으로 연결할 수 없습니다.');
    const earlyMaterials = [task.learnerBrief, task.starter?.template || task.starter?.text];
    const restrictedMaterials = [task.comparison, task.successor].map(value => textKey(value?.text || value?.summary)).filter(Boolean);
    const containsRestrictedMaterial = value => {
      const visible = textKey(value);
      return restrictedMaterials.some(restricted => visible === restricted || (restricted.length >= 16 && visible.includes(restricted)));
    };
    if (earlyMaterials.some(containsRestrictedMaterial)) issue('starter', '작업 시작 자료에서 실제 비교본과 후속 업무를 분리해 주세요.');
    if (store.get('projects', task.projectId, companyId)?.projectWorkflow) {
      if (task.practiceSteps?.length !== practiceStages.length || !task.projectHistory?.length) issue('practiceSteps', '자료 확인부터 최종 인계까지의 실습 순서와 근거가 필요합니다.');
      for (const step of task.practiceSteps || []) {
        checkRefs(refsOf(step), 'practiceSteps');
        if (containsRestrictedMaterial(step.instruction)) issue('practiceSteps', '실습 지시에서 실제 완료본과 후속 업무를 분리해 주세요.');
      }
      for (const entry of task.projectHistory || []) checkRefs(refsOf(entry), 'projectHistory');
    }
    if (refsOf(task.starter).length) checkRefs(refsOf(task.starter), 'starter', true);
    if (task.learnerSourceRefs?.length) checkRefs(task.learnerSourceRefs, 'learnerSourceRefs', true);
    const roles = Array.isArray(task.roles) ? task.roles : [];
    const hasReviewer = roles.some(role => roleRule(role?.role)?.id === 'reviewer');
    const reportPattern = ownerName(task.runtime?.reportPattern) || '중간 보고';
    if (hasReviewer && (reportPattern.startsWith('?') || (present(task.handoff?.pattern) && reportPattern.startsWith(task.handoff.pattern)))) {
      issue('roles', '중간 보고는 도움 요청 및 최종 인계와 구분되는 문구를 사용해 주세요.');
    }
    for (const rule of roleRules) {
      if (rule.id === 'reviewer' && !task.handoff?.reportBeforeHandoff) continue;
      if (!roles.some(role => roleRule(role?.role) === rule && role.trigger === rule.trigger)) issue('roles', `${rule.label} 역할과 해당 발화 조건이 필요합니다.`);
    }
    for (const role of roles) {
      const rule = roleRule(role?.role);
      if (!rule || role.trigger !== rule.trigger || !present(role.text)) {
        issue('roles', '요청 시작·중간 보고·인수 가능에 맞는 교육용 역할과 메시지를 확인해 주세요.'); continue;
      }
      const contract = roleContract(rule, task.runtime);
      if (Object.entries(contract).some(([key, value]) => Object.hasOwn(role, key) && (key === 'destination'
        ? (role.destination?.connectionId !== value?.connectionId || role.destination?.resourceId !== value?.resourceId) : role[key] !== value))) {
        issue('roles', '역할의 공개 시점과 승인된 교육용 게시 위치를 확인해 주세요.');
      }
      if (rule.trigger !== 'accepted' && containsRestrictedMaterial(role.text)) issue('roles', '인수 전 역할 메시지에서 실제 비교본과 후속 업무를 분리해 주세요.');
      checkRefs(refsOf(role), 'roles', true);
    }
    if (!Array.isArray(task.rubric) || !task.rubric.length) issue('rubric', '회사 근거와 연결된 검토 기준이 필요합니다.');
    const ruleIds = new Set();
    for (const rule of Array.isArray(task.rubric) ? task.rubric : []) {
      if (!present(rule?.id) || !present(rule?.label) || ruleIds.has(rule.id)) issue('rubric', '검토 기준의 항목 ID와 내용을 확인해 주세요.');
      if (rule?.id) ruleIds.add(rule.id);
      checkRefs(refsOf(rule), 'rubric');
    }
    for (const field of ['comparison', 'successor']) {
      const value = task[field];
      if (!value || !(present(value.text) || present(value.summary))) issue(field, field === 'comparison' ? '복기에 사용할 실제 결과가 필요합니다.' : '실제 후속 업무와 수신 근거가 필요합니다.');
      checkRefs(refsOf(value), field, true, true);
    }
    if (present(task.exceptionRule?.text)) checkRefs(refsOf(task.exceptionRule), 'exceptionRule', true, true);
    if (task.disclosure?.comparison !== 'after_first_valid_judgement' || task.disclosure?.successor !== 'after_accepted') issue('disclosure', '비교본·후속 업무의 공개 시점을 확인해 주세요.');
    const runtime = task.runtime;
    const handoff = task.handoff;
    if (!runtime?.connectionId || !runtime?.resourceId) issue('runtime', '교육용 업무 위치가 필요합니다.');
    if (!handoff?.connectionId || !handoff?.resourceId || !present(handoff.action) || !present(handoff.pattern) || !present(handoff.receiver)) issue('handoff', '인계 위치·행동·구분 문구·수신 역할이 필요합니다.');
    const checkCapability = (target, required, field) => {
      if (!target?.connectionId || !target?.resourceId) return;
      const c = store.get('connections', target.connectionId, companyId);
      const sourceProject = store.get('projects', task.projectId, companyId);
      if ([sourceProject, ...relatedSources(sourceProject)].some(source => source?.connectionId === target.connectionId &&
        (source.resourceId === target.resourceId || (c?.provider === 'slack' && !source.resourceId.includes(':') && target.resourceId.startsWith(`${source.resourceId}:`))))) {
        issue(field, '완료 프로젝트 원본과 분리된 교육용 위치를 선택해 주세요.'); return;
      }
      if (c?.status !== 'active' || !approvedResource(c, target.resourceId) || !c.approved?.read ||
        (field !== 'workLocation' && !c.approved?.disclose)) {
        issue(field, '교육용 위치의 읽기·게시·공개 승인 범위를 확인해 주세요.'); return;
      }
      const cap = store.list('capabilities', companyId).find(p => (p.connectionId || p.id) === c.id && (!p.resourceId || p.resourceId === target.resourceId));
      const resourceCap = cap?.resources?.find(r => r.resourceId === target.resourceId
        || (c.provider === 'slack' && !r.resourceId.includes(':') && target.resourceId.startsWith(`${r.resourceId}:`))) || cap;
      if (!cap?.verifiedAt || required.some(key => resourceCap?.[key] !== true)) issue(field, '선택한 교육 위치의 읽기·게시·인계 동작을 먼저 검증해 주세요.');
    };
    checkCapability(runtime, ['practiceRead', 'post'], 'runtime');
    checkCapability(handoff, ['practiceRead', 'handoff'], 'handoff');
    for (const file of runtime?.workResources || []) checkCapability(file, ['practiceRead'], 'workLocation');
    return blockers;
  }

  function validatePublish(companyId, projectId) {
    const project = need('projects', projectId, companyId);
    const needsPractice = practiceSelected(project);
    const tasks = needsPractice ? projectDrafts(companyId, projectId) : [];
    const blockers = tasks.flatMap(task => validateTask(companyId, task));
    if (!project.reviewSources && relatedSources(project).length && !project.collection?.allSourcesRead) {
      blockers.push({ field: 'sources', message: '등록한 자료의 수집을 먼저 완료해 주세요.' });
    }
    const currentEvidence = usableEvidence(companyId, projectId);
    const currentHash = generationFingerprint(currentEvidence, project);
    const pending = new Set(generationPlan(companyId, project, currentEvidence).codes);
    for (const task of tasks) if (pending.has(task.code) || task.generationInputHash !== (project.taskGenerationHashes?.[task.code] || currentHash)) {
      blockers.push({ taskId: task.id, code: task.code, field: 'version', message: '자료 또는 교육 위치가 변경되었습니다. 새 자료로 다시 생성해 주세요.' });
    }
    const units = project.reviewSources ? project.design?.units || [] : [];
    const unitSections = units.flatMap((_, index) => project.unitsContent?.[index]?.sections || []);
    const citedSources = new Set([...tasks.flatMap(taskReferences), ...unitSections.flatMap(refsOf)].map(ref => ref?.evidenceId));
    for (const error of project.collection?.errors || []) {
      if (error.code === 'version_conflict' && currentEvidence.some(source => citedSources.has(source.id) && source.resourceId === error.resourceId &&
        (!error.connectionId || error.connectionId === source.connectionId) && (!error.version || error.version === source.version))) {
        blockers.push({ field: 'version', resourceId: error.resourceId, message: '같은 버전의 원문이 변경되었습니다. 연결 자료의 버전을 다시 확인해 주세요.' });
      }
    }
    if (needsPractice && !tasks.length && project.status !== 'published') blockers.push({ field: 'tasks', message: '발행할 과제 초안이 없습니다.' });
    const evidenceById = new Map(currentEvidence.filter(source => !source.gapId).map(source => [source.id, source]));
    const matchesEvidence = ref => {
      const source = evidenceById.get(ref?.evidenceId);
      return source && sameRef(ref, sourceRef(source));
    };
    const hasUnits = units.length && units.every((title, index) => {
      const unit = project.unitsContent?.[index];
      return unit?.title === title && unit.sections.length === project.design.components.length && project.design.components.every(component =>
        unit.sections.some(section => section.component === component && !section.needsSourceReview && present(section.text) && refsOf(section).length &&
          refsOf(section).every(matchesEvidence)));
    });
    if (project.reviewSources && !hasUnits) blockers.push({ field: 'units', message: '확정된 목차의 단원 내용과 출처를 모두 확인해 주세요.' });
    const approvedForLearner = ref => {
      const source = evidenceById.get(ref?.evidenceId);
      const connection = source && store.get('connections', source.connectionId, companyId);
      return source && source.approved?.disclose !== false && connection?.approved?.disclose;
    };
    for (const [index, title] of units.entries()) {
      const unit = project.unitsContent?.[index];
      const sections = unit?.sections || [];
      if (unit?.needsDesignReview) blockers.push({ field: 'units', message: `‘${title}’의 내용을 바뀐 교육 주제와 목표에 맞춰 다시 확인해 주세요.` });
      if (sections.some(section => ['concepts', 'procedure', 'example'].includes(section.component) && refsOf(section).some(ref => !approvedForLearner(ref)))) {
        blockers.push({ field: 'units', message: `‘${title}’의 원문을 입사자에게 공개할 수 있는지 확인해 주세요.` });
      }
    }
    if (project.design?.components.includes('quiz')) {
      for (const [index, title] of units.entries()) {
        if (project.unitsContent?.[index] && !hasCurrentQuizBank(store, companyId, project, index)) {
          blockers.push({ field: 'quiz', message: `‘${title}’ 이해도 평가 문항을 작성해 주세요.` });
        }
      }
    }
    for (const gap of store.list('gaps', companyId).filter(g => g.projectId === projectId && g.required && g.status === 'open')) {
      if (!needsPractice && (gap.code || gap.codes?.length)) continue;
      if (project.projectWorkflow && tasks.length && gap.codes?.length && !tasks.some(task => gap.codes.includes(task.code))) continue;
      blockers.push({ field: 'gap', gapId: gap.id, message: gap.question, codes: gap.codes || [], owner: gap.owner || null,
        routingStatus: gap.routing?.status || 'needs_owner' });
    }
    const published = store.list('tasks', companyId).filter(t => t.status === 'published');
    const reviewRevision = digest({
      design: project.design || null, designRevision: project.designRevision || null, runtime: project.runtime || null, handoff: project.handoff || null,
      units: units.map((_, index) => unitRevision(project.unitsContent?.[index])),
      tasks: tasks.map(task => [task.id, task.version, task.updatedAt, task.generationInputHash]).sort(),
      ...(project.design?.components.includes('quiz') && { quizzes: store.list('educationQuizBanks', companyId)
        .filter(bank => bank.projectId === projectId && units.includes(bank.title)).map(bank => [bank.id, bank.version]).sort() }),
    });
    const taskBlockers = Object.fromEntries(tasks.map(task => [task.id, blockers.filter(blocker =>
      (!blocker.taskId || blocker.taskId === task.id) &&
      (!blocker.codes?.length || blocker.codes.includes(task.code)))]));
    return { ready: blockers.length === 0 && (tasks.length > 0 || Boolean(hasUnits)), blockers, taskBlockers, warnings: project.warnings || [],
      tasks: tasks.map(t => ({ id: t.id, code: t.code, title: t.title, version: t.version })),
      publishedCount: new Set(published.map(t => t.code)).size, requiredCount: CATALOG.length,
      collection: project.collection, reviewRevision,
    };
  }

  function publish(companyId, projectId, input = {}, { test = false } = {}) {
    return store.transaction(() => {
      let project = need('projects', projectId, companyId);
      if (project.projectWorkflow && input.approved !== true) fail(400, 'publish_approval_required', '검수한 실습과 공개 범위의 발행을 승인해 주세요.');
      if (input.reviewMode !== undefined && !['manual', 'ai'].includes(input.reviewMode)) {
        fail(400, 'review_mode', '결과물 평가 방식을 확인해 주세요.');
      }
      const drafts = practiceSelected(project) ? projectDrafts(companyId, projectId) : [];
      const single = input.taskId !== undefined;
      const tasks = single ? drafts.filter(task => task.id === input.taskId) : drafts;
      if (single && tasks.length !== 1) {
        const existing = typeof input.taskId === 'string' && store.get('tasks', input.taskId, companyId);
        if (existing?.projectId === projectId && existing.status === 'published' && (existing.mode === 'demo') === test) {
          return { project, tasks: [existing], alreadyPublished: true };
        }
        fail(409, 'publish_task_required', '이 프로젝트에서 발행할 과제 초안을 선택해 주세요.');
      }
      if (!tasks.length && project.status === 'published') return { project, tasks: store.list('tasks', companyId).filter(t => t.projectId === projectId && t.status === 'published'), alreadyPublished: true };
      const validation = validatePublish(companyId, projectId);
      if (input.expectedReview !== undefined && input.expectedReview !== validation.reviewRevision) {
        fail(409, 'publish_outdated', '확인한 뒤 교육자료나 과제가 바뀌었어요. 최신 내용을 검토한 다음 다시 발행해 주세요.');
      }
      const blockers = single ? validation.taskBlockers[tasks[0].id] : validation.blockers;
      if (single ? blockers.length > 0 : !validation.ready) {
        fail(409, 'publish_blocked', '발행 전에 필요한 항목을 확인해 주세요.', { ...validation, blockers });
      }
      const batchId = randomUUID();
      const reviewMode = test ? 'manual' : input.reviewMode;
      const published = tasks.map(t => ({ ...t, status: 'published', publishedAt: stamp(), publicationBatchId: batchId,
        mentorKnowledge: buildMentorKnowledge(t, project.design),
        ...(reviewMode && { reviewMode }),
        ...(test && { mode: 'demo', projectTestPublication: true }),
        roles: t.roles.map(role => ({ ...role, ...roleContract(roleRule(role.role), t.runtime) })),
        disclosure: { ...t.disclosure, ...(project.reviewSources && { comparison: 'admin_only' }),
          approved: true, approvedAt: stamp(), approvalMethod: 'administrator_publish' },
      }));
      for (const task of published) store.put('tasks', task);
      if (!practiceSelected(project)) {
        for (const task of projectDrafts(companyId, projectId)) store.put('tasks', { ...task, status: 'superseded', updatedAt: stamp() });
      }
      project = { ...project, ...(tasks.length === drafts.length && { status: 'published' }), updatedAt: stamp(), publicationBatchId: batchId, publishedAt: stamp() };
      store.put('projects', project);
      store.audit(companyId, 'project.published', { projectId, batchId, taskIds: published.map(t => t.id) });
      return { project, tasks: published, validation };
    });
  }

  async function answerGap(companyId, projectId, gapId, input = {}) {
    const project = need('projects', projectId, companyId);
    const gap = need('gaps', gapId, companyId);
    if (gap.projectId !== projectId) fail(404, 'not_found', '보완 요청을 찾을 수 없습니다.');
    connectionFor(companyId, project.connectionId, project.resourceId);
    const owner = gap.routing?.status === 'assigned' ? ownerName(gap.owner) : ownerName(project.owner);
    if (input.action === 'assign_owner') {
      const assignee = ownerName(input.owner);
      if (!assignee) fail(400, 'owner_required', '이 근거를 확인할 승인된 자료 담당자를 지정해 주세요.');
      if (gap.status !== 'open' || (owner && owner !== assignee)) fail(409, 'gap_owner_unavailable', '담당자가 정해지지 않은 보완 요청만 배정할 수 있습니다.');
      if (owner === assignee && gap.routing?.status === 'assigned') return gap;
      const updated = { ...gap, owner: assignee, routing: { status: 'assigned', source: owner ? 'project_owner' : 'operator' }, updatedAt: stamp() };
      store.transaction(() => {
        store.put('gaps', updated);
        store.audit(companyId, 'gap.owner_assigned', { projectId, gapId, owner: assignee, source: updated.routing.source });
      });
      return updated;
    }
    if (!present(input.text) || !present(input.confirmedBy) || input.educationApproved !== true) fail(400, 'confirmation_required', '확인 내용·확인자·교육 활용 승인을 남겨 주세요.');
    const confirmedBy = input.confirmedBy.trim();
    if (owner && owner !== confirmedBy) fail(403, 'gap_owner_required', '이 보완 요청에 배정된 자료 담당자의 확인을 남겨 주세요.');
    const codes = validCodes(gap.codes || (gap.code ? [gap.code] : []));
    const scope = { codes: codes.length ? codes : CATALOG.map(t => t.code), description: present(input.scope) ? input.scope.trim() : null };
    const approval = { read: true, transform: true, ai: true, disclose: input.learnerDisclosureApproved === true };
    const text = input.text.trim();
    const sourceUrl = present(input.sourceUrl) ? input.sourceUrl.trim() : null;
    const answerHash = digest([text, confirmedBy, scope, approval, sourceUrl]);
    const prior = gap.evidenceId ? store.get('evidence', gap.evidenceId, companyId) : null;
    if (gap.status !== 'open') {
      if (prior?.answerHash === answerHash) return { gapId, evidenceId: prior.id, status: gap.status };
      fail(409, 'gap_not_open', '답변을 기다리는 보완 요청만 업데이트할 수 있습니다.');
    }
    const id = randomUUID();
    const answeredAt = stamp();
    const evidence = {
      id, companyId, projectId, connectionId: project.connectionId, resourceId: project.resourceId,
      version: `confirmation:${id}`, text, title: gap.question, kind: 'owner_confirmation',
      contentHash: digest(text), answerHash, status: 'collected', confirmedBy, confirmedAt: answeredAt,
      approved: approval, scope, sourceUrl, gapId, collectedAt: answeredAt,
    };
    store.transaction(() => {
      store.put('evidence', evidence);
      store.put('gaps', { ...gap, owner: owner || confirmedBy, routing: gap.routing?.status === 'assigned' ? gap.routing
        : { status: 'assigned', source: owner ? 'project_owner' : 'operator' }, status: 'answered', evidenceId: id,
      evidenceIds: [...(gap.evidenceIds || (prior ? [prior.id] : [])), id], answeredAt, confirmedBy });
      store.put('projects', { ...project, status: 'queued', updatedAt: answeredAt,
        pendingGenerationCodes: validCodes([...(project.pendingGenerationCodes || []), ...scope.codes]),
      });
      store.audit(companyId, 'gap.answered', { projectId, gapId, evidenceId: id, confirmedBy, codes: scope.codes });
    });
    enqueue('authoring.generate', { projectId }, companyId, `generate:${projectId}:${id}`);
    return { gapId, evidenceId: id, status: 'answered' };
  }

  function revoke(companyId, taskId, reason) {
    if (!present(reason)) fail(400, 'reason_required', '중지 사유를 남겨 주세요.');
    const task = need('tasks', taskId, companyId);
    if (!isFinal(task)) fail(409, 'not_published', '발행된 과제만 중지할 수 있습니다.');
    if (task.status === 'revoked') return task;
    const revoked = { ...task, status: 'revoked', revokedAt: stamp(), revocationReason: reason };
    store.put('tasks', revoked);
    // Runtime must check source and task access again before every read and response.
    store.audit(companyId, 'task.revoked', { taskId, reason });
    return revoked;
  }

  return { createProject, createFolderProject, setTrainingLocation, collectProject, generateProject, validatePublish, validateTask, publish, answerGap, revoke,
    sourceDetails, removeProjectSource, saveDesign, recommendDesign, generateUnit };
}
