import { importDemoTask } from './demo-task.mjs';
import { validateAssignment } from '../vendor/authoring/revised.mjs';

export function importAuthoringPublication(store, companyId, bundle, connection) {
  const assignment = bundle?.assignment;
  if (assignment?.code !== 'OJT-10' || assignment.publication?.testOnly !== true || validateAssignment(assignment).length) {
    throw Object.assign(new Error('제작기의 유효한 OJT-10 테스트 발행본이 필요합니다.'), { status: 422 });
  }
  const sourceKey = ref => JSON.stringify([ref.evidenceId, ref.resourceId, ref.version]);
  const publicMaterials = new Map(assignment.learnerMaterials.map(material => [sourceKey(material.ref), material.text]));
  const keys = new Map();
  const sources = assignment.sourceRefs.map((ref, index) => {
    const key = 'A' + (index + 1);
    const row = bundle.evidence?.find(evidence => sourceKey(evidence) === sourceKey(ref) && evidence.approved === true);
    if (!row) throw Object.assign(new Error('발행본의 승인 근거와 버전이 일치하지 않습니다.'), { status: 422 });
    keys.set(sourceKey(ref), key);
    const visible = publicMaterials.has(sourceKey(ref));
    return { key, stage: visible ? 'learner' : 'review', summary: visible ? publicMaterials.get(sourceKey(ref)) : row.text };
  });
  const material = ({ sourceRefs, ...value }) => ({ ...value, sourceKeys: sourceRefs.map(ref => keys.get(sourceKey(ref))) });
  const document = {
    format: 'ojt-demo-material-v1', mode: 'demo', handover: { reviewMode: 'manual' },
    publicationId: assignment.id, sources,
    task: {
      code: assignment.code, title: assignment.title, version: assignment.version, learnerBrief: assignment.learnerBrief, starter: assignment.starter,
      roles: assignment.roles.map(material), rubric: assignment.rubric.map(material), handoff: assignment.handoff,
      comparison: material(assignment.comparison), successor: material(assignment.successor),
    },
  };
  return store.transaction(() => {
    const task = importDemoTask(store, companyId, document, connection);
    return store.put('tasks', {
      ...task, authoringPublication: { id: assignment.id, code: assignment.code, version: assignment.version },
      handoff: { ...task.handoff, signal: assignment.handoff.signal, requiresBody: true, reportBeforeHandoff: true },
    });
  });
}
