import { createHash } from 'node:crypto';
import { CATALOG } from './catalog.mjs';
import { AIR_PREMIA_COURSE_TITLE, AIR_PREMIA_LESSONS } from './air-premia-course.mjs';

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const plain = text => text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '').replace(/[*_`]/g, '').trim();

export function parseDemoCourse(markdown) {
  if (typeof markdown !== 'string' || markdown.length > 100_000) fail('공통 OJT 교육자료 Markdown 파일을 선택해 주세요.');
  const lines = markdown.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  if (lines[0] !== '# GCS9 공통 OJT 교육자료') fail('GCS9 공통 OJT 교육자료 제목을 확인해 주세요.');
  const rows = new Map();
  const examples = new Map();
  let current;
  for (const line of lines) {
    const heading = line.match(/^### (OJT-\d{2}) · (.+)$/);
    if (heading) {
      const [, code, title] = heading;
      if (rows.has(code)) fail(code + ' 과제가 중복됐어요.');
      current = { code, title }; rows.set(code, current);
      continue;
    }
    if (/^#{1,6} /.test(line)) current = null;
    const field = line.match(/^- \*\*(요청|실습·인계|검수)\*\* (.+)$/);
    if (current && field) {
      if (current[field[1]]) fail(current.code + ' 항목이 중복됐어요.');
      current[field[1]] = plain(field[2]);
    }
    const example = line.match(/^\| (OJT-\d{2}) \| ([^|]+) \| ([^|]+) \|$/);
    if (example) examples.set(example[1], plain(example[2]) + ' · ' + plain(example[3]));
  }
  if (rows.size !== CATALOG.length) fail('OJT-01~28 과제가 모두 들어 있어야 해요.');
  return CATALOG.map(({ code, title }) => {
    const row = rows.get(code);
    if (row?.title !== title || ['요청', '실습·인계', '검수'].some(key => !row[key] || row[key].length > 1200)) fail(code + ' 제목, 요청, 실습·인계, 검수 항목을 확인해 주세요.');
    const example = examples.get(code);
    if (example?.length > 1000) fail(code + ' 예제 원문을 1,000자 이하로 줄여 주세요.');
    return { code, title, request: row.요청, action: row['실습·인계'], check: row.검수, example };
  });
}

export function createDemoCourse(store, companyId, markdown) {
  const rows = parseDemoCourse(markdown);
  const id = 'course-demo-' + createHash('sha256').update(JSON.stringify([2, rows])).digest('hex').slice(0, 32);
  const existing = store.get('demoCourses', id, companyId);
  if (existing) return existing;
  return store.transaction(() => {
    const taskIds = rows.map(row => {
      const taskId = id + '-' + row.code;
      const sourceRef = { evidenceId: taskId + '-source', resourceId: row.code, version: '1' };
      store.put('evidence', { id: sourceRef.evidenceId, companyId, resourceId: row.code, version: '1',
        title: row.title, text: [row.request, row.action, row.check, row.example].filter(Boolean).join('\n'), status: 'collected' });
      store.put('tasks', {
        id: taskId, companyId, demoCourseId: id, mode: 'demo', reviewMode: 'manual', code: row.code, title: row.title,
        version: 1, status: 'draft', sourceRefs: [sourceRef],
        learnerBrief: [row.request, row.action, row.example && '연습용 원문 · ' + row.example].filter(Boolean).join('\n\n'),
        starter: { template: '최종 인계\n작업 결과 · …\n확인한 근거 · …\n수신자와 다음 행동 · …', containsAnswer: false },
        roles: [
          { role: '요청자', trigger: 'start', text: row.request, sourceRefs: [sourceRef] },
          { role: '검토자', trigger: 'report', text: `${row.title} 중간 보고를 받았어요. 확인한 근거와 아직 확인할 항목을 구분해 남겨 주세요.`, sourceRefs: [sourceRef] },
          { role: '수신자', trigger: 'accepted', text: `${row.title} 실습 인계를 받았어요. 기록에 적은 다음 담당과 행동을 확인해 주세요.`, sourceRefs: [sourceRef] },
        ],
        rubric: [{ id: row.code + '-review', label: row.check, sourceRefs: [sourceRef] }],
        handoff: { action: 'message', pattern: '최종 인계', signal: '최종 인계', requiresBody: true, reportBeforeHandoff: row.code === 'OJT-10' },
        disclosure: { approved: false },
      });
      return taskId;
    });
    store.audit(companyId, 'demo.course_drafted', { demoCourseId: id, count: taskIds.length });
    return store.put('demoCourses', { id, companyId, formatVersion: 2, status: 'draft', taskIds });
  });
}

export function createAirPremiaCourse(store, companyId) {
  return store.transaction(() => {
    const fingerprint = createHash('sha256').update(JSON.stringify(AIR_PREMIA_LESSONS)).digest('hex');
    const existing = store.list('demoCourses', companyId).find(course => course.sequential);
    if (existing && (existing.status !== 'draft' || existing.fingerprint === fingerprint)) return existing;
    const id = existing?.id || 'course-demo-' + fingerprint.slice(0, 32);
    const taskIds = AIR_PREMIA_LESSONS.map(lesson => {
      const taskId = id + '-' + lesson.code;
      const reference = { evidenceId: taskId + '-source', resourceId: lesson.code, version: '1' };
      store.put('evidence', { id: reference.evidenceId, companyId, resourceId: lesson.code, version: '1',
        title: lesson.source.label, url: lesson.source.url, text: lesson.scenario, status: 'collected' });
      store.put('tasks', {
        id: taskId, companyId, demoCourseId: id, mode: 'demo', reviewMode: 'manual', code: lesson.code,
        title: lesson.title, version: 1, status: 'draft', learnerBrief: lesson.scenario, lessonTools: lesson.tools,
        sourceRefs: [reference], trainingLinks: [lesson.source],
        practiceSteps: lesson.steps.map(step => ({ ...step, sourceRefs: [reference] })),
        starter: { template: lesson.starter, containsAnswer: false },
        roles: [{ role: '검토자', trigger: 'report', text: '중간 보고를 받았어요. 근거 링크와 수정할 내용을 남겨 주세요.', sourceRefs: [reference] }],
        rubric: [{ id: lesson.code + '-review', label: lesson.check, sourceRefs: [reference] }],
        handoff: { action: 'message', pattern: '최종 인계', signal: '최종 인계', receiver: lesson.receiver, requiresBody: true, reportBeforeHandoff: true },
        disclosure: { approved: false },
      });
      return taskId;
    });
    return store.put('demoCourses', { id, companyId, title: AIR_PREMIA_COURSE_TITLE, sequential: true, fingerprint, formatVersion: 2, status: 'draft', taskIds });
  });
}

export function publishDemoCourse(store, companyId, id, connection) {
  const course = store.get('demoCourses', id, companyId);
  if (!course) fail('불러온 교육자료를 찾을 수 없어요.', 404);
  if (course.status === 'published') {
    if (course.connectionId !== connection.id) fail('테스트 발행 시 지정한 Slack 연결을 확인해 주세요.', 409);
    return course;
  }
  return store.transaction(() => {
    const runtime = { connectionId: connection.id, resourceId: connection.trainingResourceId };
    const publishedAt = new Date().toISOString();
    for (const taskId of course.taskIds) {
      const task = store.get('tasks', taskId, companyId);
      if (!task || task.demoCourseId !== id || task.status !== 'draft') fail('28개 데모 초안을 다시 확인해 주세요.', 409);
      store.put('tasks', { ...task, status: 'published', publishedAt, runtime, handoff: { ...task.handoff, ...runtime }, disclosure: { approved: true } });
    }
    store.audit(companyId, 'demo.course_published', { demoCourseId: id, count: course.taskIds.length });
    return store.put('demoCourses', { ...course, status: 'published', publishedAt, connectionId: connection.id });
  });
}
