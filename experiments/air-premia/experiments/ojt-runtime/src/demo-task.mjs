import { createHash } from 'node:crypto';

export function importDemoTask(store, companyId, document, connection) {
  const bad = message => { throw Object.assign(new Error(message), { status: 400 }); };
  const text = (value, label, max = 4000) => {
    if (typeof value !== 'string' || !value.trim() || value.length > max) bad(label + '을 확인해 주세요.');
    return value.trim();
  };
  if (document?.format !== 'ojt-demo-material-v1' || document.mode !== 'demo' || document.handover?.reviewMode !== 'manual' || document.task?.code !== 'OJT-10') bad('OJT-10 Codex 데모 JSON을 선택해 주세요.');
  const task = document.task;
  if (task.starter?.containsAnswer !== false || task.handoff?.action !== 'message') bad('빈 작업본과 메시지 인계 규칙을 확인해 주세요.');
  if (!Array.isArray(document.sources) || !document.sources.length || document.sources.length > 20 ||
      !Array.isArray(task.rubric) || !task.rubric.length || task.rubric.length > 20 ||
      !Array.isArray(task.roles) || task.roles.length > 12) bad('데모 출처, 검토 기준 또는 역할을 확인해 주세요.');
  const version = Number(task.version);
  if (!Number.isSafeInteger(version) || version < 1) bad('과제 버전을 확인해 주세요.');
  const id = 'demo-' + createHash('sha256').update(JSON.stringify([connection.id, document])).digest('hex').slice(0, 32);
  const existing = store.get('tasks', id, companyId);
  if (existing?.status === 'published') return existing;
  return store.transaction(() => {
    const records = new Map();
    for (const source of document.sources) {
      const key = text(source?.key, '출처 키', 30);
      if (records.has(key)) bad('중복 출처 키가 있어요.');
      const evidenceId = id + ':' + key;
      const summary = text(source.summary, '출처 요약');
      store.put('evidence', { id: evidenceId, companyId, resourceId: key, version: String(version), title: key, text: summary, status: 'collected' });
      records.set(key, { ref: { evidenceId, resourceId: key, version: String(version) }, learner: source.stage === 'learner', summary });
    }
    function refs(keys) {
      if (!Array.isArray(keys) || !keys.length || keys.some(key => !records.has(key))) bad('등록되지 않은 출처를 확인해 주세요.');
      return keys.map(key => records.get(key).ref);
    }
    const rubric = task.rubric.map(rule => ({ id: text(rule?.id, '검토 기준 ID', 60), label: text(rule.label, '검토 기준', 500), sourceRefs: refs(rule.sourceKeys) }));
    if (new Set(rubric.map(rule => rule.id)).size !== rubric.length) bad('검토 기준 ID가 중복됐어요.');
    const roles = task.roles.map(role => {
      if (!['start', 'report', 'accepted'].includes(role?.trigger)) bad('역할 실행 조건을 확인해 주세요.');
      return { role: text(role.role, '역할 이름', 40), trigger: role.trigger, text: text(role.text, '역할 메시지'), sourceRefs: refs(role.sourceKeys) };
    });
    const runtime = { connectionId: connection.id, resourceId: connection.trainingResourceId };
    const materials = [...records.entries()].filter(([, source]) => source.learner).map(([key, source]) => '[' + key + '] ' + source.summary).join('\n');
    return store.put('tasks', {
      id, companyId, code: 'OJT-10', title: text(task.title, '과제명', 150), version, status: 'published', publishedAt: new Date().toISOString(),
      mode: 'demo', reviewMode: 'manual', sourceRefs: [...records.values()].map(source => source.ref),
      learnerBrief: text(task.learnerBrief, '과제 안내', 1800) + '\n\n' + materials.slice(0, 900),
      starter: { template: text(task.starter.template, '빈 양식'), containsAnswer: false },
      roles, rubric, runtime, handoff: { ...runtime, action: 'message', pattern: text(task.handoff.pattern, '인계 문구', 40), receiver: text(task.handoff.receiver, '수신자', 40) },
      comparison: { text: text(task.comparison?.text, '복기 자료'), sourceRefs: refs(task.comparison.sourceKeys) },
      successor: { text: text(task.successor?.text, '후속 업무'), sourceRefs: refs(task.successor.sourceKeys) },
      disclosure: { approved: true, comparison: 'after_first_valid_judgement', successor: 'after_accepted' },
    });
  });
}
