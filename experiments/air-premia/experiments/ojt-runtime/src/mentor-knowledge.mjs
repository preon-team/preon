import { practiceGuide } from './practice-plan.mjs';

export function buildMentorKnowledge(task, design) {
  return {
    version: String(task.version),
    brief: task.learnerBrief || '',
    steps: (task.practiceSteps || []).map(({ stage, instruction, destination }) => ({ stage, instruction, destination })),
    criteria: (task.rubric || []).map(rule => rule.label),
    ...(design && { course: { topic: design.topic, goal: design.goal, unitTitles: design.units } }),
  };
}

export function mentorEvidence(task) {
  const knowledge = task.mentorKnowledge || buildMentorKnowledge(task);
  const { brief, steps, criteria, version, course } = knowledge;
  return {
    evidenceId: 'rubric:' + task.id, resourceId: task.code, version,
    title: task.code + ' 발행된 실습 안내·검토 기준',
    text: [course && [course.topic, course.goal, ...course.unitTitles].join('\n'), brief, practiceGuide(steps), task.trainingMentorGuide,
      criteria.length ? '검토 기준\n' + criteria.join('\n') : ''].filter(Boolean).join('\n\n'),
  };
}

export function practiceHint(task, item, question, reportPrefix) {
  const { brief, steps, criteria } = task.mentorKnowledge || buildMentorKnowledge(task);
  if (['accepted', 'exception_closed'].includes(item.status)) return '완료했어요. 이 스레드의 완료 회신에서 복기 자료와 후속 업무를 확인하세요.';
  if (item.status === 'manual_pending' || item.status === 'reviewing') return '최종 인계를 받았어요. 이 스레드에서 검토 결과를 기다려 주세요.';
  if (/기준|체크리스트/.test(question) && criteria.length) return '이 과제에서 확인할 기준이에요.\n' + criteria.map(criterion => '• ' + criterion).join('\n');
  let stage = item.reportFeedback?.status === 'sent' ? 'revise' : 'inspect';
  if (/인계|최종본|제출/.test(question)) stage = 'handoff';
  else if (/피드백|재보고|수정본/.test(question)) stage = 'revise';
  else if (/중간|보고/.test(question)) stage = 'report';
  else if (/파일|작업본|초안|문서|어디.*수정/.test(question)) stage = 'edit';
  const step = steps.find(entry => entry.stage === stage);
  const hint = step ? [step.destination, step.instruction].filter(Boolean).join('\n') : brief;
  const next = stage === 'handoff' ? '‘' + task.handoff.pattern + '’로 시작해 주세요.' :
    stage === 'report' ? '‘' + reportPrefix + ': 진행 내용’으로 시작해 주세요.' : '';
  return [hint, next].filter(Boolean).join('\n') || '과제 카드의 실습 안내에서 지금 할 일을 확인하세요.';
}
