import { historyStages, practiceStages } from './practice-plan.mjs';

const ref = source => ({ evidenceId: source.id, resourceId: source.resourceId, version: source.version });
const section = (headings, title) => headings.get(title)?.trim() || '';
const entries = (body, pattern) => body.split('\n').flatMap(line => {
  const match = pattern.exec(line.trim());
  return match ? [match[1].trim()] : [];
});
const historyLabels = ['요청', '초안', '검토', '수정·재검토', '인계·종료'];
const unsupported = () => Object.assign(new Error('OJT 번호, 원래 업무 기록, 실습 지시 5단계, 빈 작업본, 검토 기준, 복기용 최종본을 담은 Markdown 원본을 선택해 주세요.'), {
  code: 'ORIGINAL_DRAFT_FORMAT', status: 422, retryable: false,
});

export function generateOriginalDraft({ catalog, evidence }) {
  const candidates = evidence.filter(source => source.kind !== 'owner_confirmation' && /\.md$/i.test(source.title || '') &&
    /^#\s+OJT-\d{2}\b/m.test(source.text));
  if (candidates.length !== 1) throw unsupported();
  const source = candidates[0];
  const markdown = source.text.replace(/\r\n?/g, '\n');
  const pieces = markdown.split(/^#{1,3}\s+(.+)$/m);
  const headings = new Map();
  for (let i = 1; i < pieces.length; i += 2) headings.set(pieces[i].trim(), pieces[i + 1]);
  const code = pieces[1]?.match(/^OJT-\d{2}\b/)?.[0];
  const task = catalog.find(item => item.code === code);
  const instructions = entries(section(headings, '입사자용 실습 지시'), /^\d+\.\s+(.+)$/);
  const starter = section(headings, '빈 작업본');
  const rules = entries(section(headings, '검토 기준'), /^[-*]\s+(.+)$/);
  const comparison = section(headings, '복기용 최종본').split('\n\n')[0];
  const rows = section(headings, '원래 업무 기록').split('\n').filter(line => line.startsWith('|')).map(line => line.split('|').slice(1, -1).map(part => part.trim()));
  const history = historyLabels.map(label => rows.find(([first]) => first.split(/\s+·\s+/)[0] === label));
  if (!task || instructions.length !== practiceStages.length || instructions.some(text => text.length > 400) ||
    !starter || starter.length > 2600 || !starter.split('\n').every(line => /^-\s+[^:\n]+:$/.test(line.trim())) ||
    !rules.length || !comparison || history.some(row => !row?.[1] || row[1].length > 400)) throw unsupported();

  const rootRef = ref(source);
  const conversation = evidence.filter(other => other.id !== source.id && /^Slack\s/.test(other.title || '') &&
    [history[2], history[3]].some(row => (row[2] || '').match(/https:\/\/[^\s)]+/g)?.some(url =>
      other.text.includes(url) || other.metadata?.messages?.some(message => message.blocks?.some(block =>
        block.type === 'context' && block.elements?.some(element => element.text?.includes('<' + url + '|')))))));
  const reviewRefs = [rootRef, ...conversation.map(ref)];
  const receiver = instructions[4].match(/^(.{1,40}?)에게\s/)?.[1] || '교육 담당';
  const sourced = (text, sourceRefs = [rootRef]) => ({ text, sourceRefs });
  return { tasks: [{
    code, title: task.title, sourceRefs: reviewRefs,
    learnerBrief: instructions[0],
    starter: { template: starter, containsAnswer: false },
    roles: [
      { role: '요청자', trigger: 'start', ...sourced('과제의 첫 단계에서 요청과 수정 범위를 확인해 주세요.') },
      { role: '검토자', trigger: 'report', ...sourced('작업본 위치, 수정 이유, 검토를 요청한 내용이 중간 보고에 있는지 확인해 주세요.', reviewRefs) },
      { role: '수신자', trigger: 'accepted', ...sourced('교육용 최종 인계를 확인했습니다.') },
    ],
    rubric: rules.map((label, i) => ({ id: 'criterion-' + (i + 1), label, sourceRefs: [rootRef] })),
    handoff: { action: 'message', pattern: '최종 인계', receiver },
    comparison: sourced(comparison), successor: sourced(history.at(-1)[1]),
    exceptionRule: { text: '', sourceRefs: [] },
    practiceSteps: practiceStages.map((stage, i) => ({ stage, instruction: instructions[i], sourceRefs: i === 3 ? reviewRefs : [rootRef] })),
    projectHistory: historyStages.map((stage, i) => ({ stage, summary: history[i][1], sourceRefs: [2, 3].includes(i) ? reviewRefs : [rootRef] })),
  }], gaps: [] };
}
