import { createHash } from 'node:crypto';

const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const readable = ['concepts', 'procedure', 'example'];

export function createEducationEnrollments({ store, quizzes, learnerCourse, featureEnabled }) {
  function publishedCourse(project) {
    return project?.status === 'published' && project.reviewSources && project.publicationBatchId &&
      project.design?.units?.length && !project.design.components.some(component => ['practice', 'simulation'].includes(component));
  }

  function enroll(companyId, project, email) {
    if (!publishedCourse(project)) fail(409, '발행한 공통교육에서 배정해 주세요.');
    const id = hash([companyId, project.id, project.publicationBatchId, email]);
    return store.transaction(() => {
      const existing = store.get('educationEnrollments', id, companyId);
      if (existing?.status === 'active') return { id };
      store.put('educationEnrollments', { ...existing, id, companyId, projectId: project.id, batchId: project.publicationBatchId, email, status: 'active' });
      store.audit(companyId, 'education.enrolled', { enrollmentId: id, projectId: project.id });
      return { id };
    });
  }

  function revoke(companyId, project, id) {
    return store.transaction(() => {
      const row = store.get('educationEnrollments', id, companyId);
      if (!row || row.projectId !== project.id) fail(404, '교육 배정을 찾을 수 없어요.');
      if (row.status !== 'revoked') {
        store.put('educationEnrollments', { ...row, status: 'revoked' });
        store.audit(companyId, 'education.enrollment_revoked', { enrollmentId: row.id, projectId: project.id });
      }
      return { ok: true };
    });
  }

  function authorized(row, identity) {
    return row?.status === 'active' && identity.email && row.email === identity.email && (!row.subject || row.subject === identity.subject);
  }

  function currentProject(companyId, row) {
    const project = store.get('projects', row.projectId, companyId);
    return publishedCourse(project) && project.publicationBatchId === row.batchId ? project : null;
  }

  const completionId = (row, unitIndex) => hash([row.id, row.subject, unitIndex]);
  function getProgress(companyId, row, project, identity) {
    const content = learnerCourse(companyId, project);
    const quizRequired = featureEnabled('quiz') && project.design.components.includes('quiz');
    const banks = quizRequired ? quizzes.learnerQuizzes(companyId, project, { enrollment: row, identity }) : [];
    const requiredSections = project.design.components.filter(component => readable.includes(component));
    return project.design.units.map((title, unitIndex) => {
      const sections = content.units.find(unit => unit.unitIndex === unitIndex)?.sections || [];
      const bank = banks.find(quiz => quiz.unitIndex === unitIndex);
      const available = (sections.length > 0 || Boolean(bank)) &&
        requiredSections.every(component => sections.some(section => section.component === component)) && (!quizRequired || Boolean(bank));
      return { unitIndex, title, sections: available ? sections : [], available,
        completed: available && Boolean(row.subject && store.get('educationUnitCompletions', completionId(row, unitIndex), companyId)),
        quiz: available ? bank : undefined };
    });
  }

  function learnerList(companyId, identity) {
    if (!identity.email) return [];
    return store.list('educationEnrollments', companyId).flatMap(row => {
      if (!authorized(row, identity)) return [];
      const project = currentProject(companyId, row);
      if (!project) return [];
      const units = getProgress(companyId, row, project, identity);
      return [{ id: row.id, title: project.design.topic, total: units.length, completed: units.filter(unit => unit.completed).length }];
    });
  }

  function learnerDetail(companyId, id, identity, action, input) {
    return store.transaction(() => {
      let row = store.get('educationEnrollments', id, companyId);
      const project = authorized(row, identity) && currentProject(companyId, row);
      if (!project) fail(404, '배정된 교육을 찾을 수 없어요.');
      if (!row.subject) row = store.put('educationEnrollments', { ...row, subject: identity.subject });
      const units = getProgress(companyId, row, project, identity);
      if (!action) return { id, title: project.design.topic, goal: project.design.goal, duration: project.design.duration, units };
      const index = input?.unitIndex;
      const unit = Number.isInteger(index) ? units[index] : null;
      if (!unit?.available) fail(409, '이 단원의 자료 공개 상태를 교육 담당자에게 확인해 주세요.');
      if (action === 'quiz') return quizzes.learnerSubmit(companyId, project, { enrollment: row, identity }, input);
      if (!unit.completed) {
        if (unit.quiz && !unit.quiz.lastAttempt?.passed) fail(409, '이해도 확인을 먼저 완료해 주세요.');
        store.put('educationUnitCompletions', { id: completionId(row, index), companyId, enrollmentId: row.id, unitIndex: index });
      }
      return { completed: true };
    });
  }

  function adminList(companyId, project) {
    const completions = store.list('educationUnitCompletions', companyId);
    return store.list('educationEnrollments', companyId).filter(row => row.projectId === project.id)
      .map(({ id, email, status }) => ({ id, email, status, total: project.design?.units?.length || 0,
        completed: completions.filter(record => record.enrollmentId === id).length }));
  }

  return { enroll, revoke, learnerList, learnerDetail, adminList, publishedCourse };
}
