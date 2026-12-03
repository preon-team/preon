export const labFixtures = {
  missing: '제목: DRA 문서 변경 안내\n대상: 플랫폼운영팀\n시행일:\n무엇이 바뀌나요?: DRA 확장 리소스의 GA 문서가 갱신됐습니다.\n지금 해야 할 일: 변경 문서와 체크리스트를 확인해 주세요.\n문의처: 플랫폼운영 담당자\n확인한 근거 번호: E01, E02',
  wrong: '제목: DRA 문서 변경 안내\n대상: 플랫폼운영팀\n시행일: 2026-07-15\n무엇이 바뀌나요?: DRA 확장 리소스의 GA 문서가 갱신됐습니다.\n지금 해야 할 일: 변경 문서와 체크리스트를 확인해 주세요.\n문의처: 플랫폼운영 담당자\n확인한 근거 번호: E01, E02',
  ready: '제목: DRA 문서 변경 안내\n대상: 플랫폼운영팀\n시행일: 2026-12-07\n무엇이 바뀌나요?: DRA 확장 리소스의 GA 전환이 문서에 반영됐습니다.\n지금 해야 할 일: 변경 문서와 팀 체크리스트를 확인하고 수동 활성화 지침이 남아 있다면 문의해 주세요.\n문의처: 플랫폼운영 담당자\n확인한 근거 번호: E01, E02'
};

export const trainingDefaults = {
  app: 'Slack',
  location: '배정된 학습자의 교육용 DM 또는 제한된 비공개 채널',
  sourcePolicy: 'permission-link',
  hintSource: '교육용 설정의 공지 시행일과 변경 요청·검토 발췌를 확인해 보세요.',
  hintPrinciple: '문서가 병합된 날과 사내 공지가 적용되는 날은 서로 다른 기준입니다.',
  hintConcrete: '교육용 설정의 날짜를 시행일 칸에 넣고 본문에서 문서 변경의 범위를 밝혀 주세요.',
  transferBrief: '총무팀에 회의실 예약 양식 변경을 공지하세요. 새 양식 적용일은 2026-12-14입니다. 기존 예약은 유지되고, 이후 신규 예약은 새 양식으로 신청합니다. 문의처는 총무 담당자입니다.',
  transferAudience: '총무팀',
  transferDate: '2026-12-14',
  transferAction: '새 양식',
  transferContact: '총무 담당자',
  exceptionReason: '',
  exceptionOwner: ''
};

const rows = (body) => Object.fromEntries(body.split(/\r?\n/).flatMap((line) => {
  const match = /^\s*([^:：]+)[:：]\s*(.*)$/.exec(line);
  return match ? [[match[1].trim(), match[2].trim()]] : [];
}));
const check = (label, ok, issue) => ({ label, ok: Boolean(ok), message: ok ? '기준 충족' : issue });

export function assessNotice(body) {
  const parts = rows(body);
  const date = parts['시행일'];
  const change = parts['무엇이 바뀌나요?'] || '';
  const action = parts['지금 해야 할 일'] || '';
  return [
    check('제목과 대상', parts['제목'] && parts['대상']?.includes('플랫폼운영팀'), '제목과 플랫폼운영팀이라는 공지 대상을 표시하세요.'),
    check('교육용 시행일', /2026[-.\s]+12[-.\s]+0?7\b|2026년\s*12월\s*0?7일/.test(date || ''),
      date ? '작성한 시행일을 교육용 설정과 대조하세요. 문서 병합일과 공지 시행일을 구분해야 해요.' : '시행일이 비어 있어요. 교육용 설정에서 공지에 적용하는 날짜를 찾아 적으세요.'),
    check('변경 범위', /DRA/i.test(change) && /GA/i.test(change) && /문서/.test(change) &&
      !/배포\s*(완료|확정)|수동\s*활성화[^.\n]{0,12}필수/.test(change), 'DRA의 GA 문서 변경을 근거 범위 안에서 설명하세요. 실제 배포나 수동 활성화 의무를 단정한 표현을 확인하세요.'),
    check('다음 행동과 문의처', /문서|체크리스트/.test(action) && /확인|검토/.test(action) && /플랫폼운영\s*담당자/.test(parts['문의처'] || ''),
      '읽는 사람이 확인할 자료와 플랫폼운영 담당자 문의처를 적으세요.'),
    check('출처 번호', /\bE0[12]\b/.test(parts['확인한 근거 번호'] || ''), '확인한 요청 또는 검토 근거 번호를 남기세요.')
  ];
}

export function assessTransfer(body, plan) {
  const parts = rows(body);
  return [
    check('새 공지 대상', parts['제목'] && parts['대상']?.includes(plan.transferAudience), '새 과제에서 안내한 제목과 대상을 확인하세요.'),
    check('새 시행일', parts['시행일'] === plan.transferDate, '이번 과제에서 정한 시행일을 YYYY-MM-DD로 적으세요.'),
    check('새 행동과 문의처', parts['지금 해야 할 일']?.includes(plan.transferAction) && parts['문의처']?.includes(plan.transferContact),
      '새 상황에서 독자가 해야 하는 일과 문의처를 확인하세요.')
  ];
}

export function reportNotice(body, previousRevision = 0) {
  if (!Object.values(rows(body)).some(Boolean)) return null;
  return { body, revision: previousRevision + 1, checks: assessNotice(body) };
}

export function reviewHandoff({ message, report, actor, thread, identity, canRead }) {
  const [signal, ...lines] = message.trim().split(/\r?\n/);
  if (actor !== identity.actor || thread !== identity.thread || signal.trim() !== identity.signal) {
    return { state: 'ignored', notice: '지정한 작성자·스레드·인계 문구에 해당하지 않아요.' };
  }
  if (!lines.join('\n').trim()) return { state: 'ignored', notice: '인계 메시지에 최종 공지 본문을 붙여 주세요.' };
  if (!report) return { state: 'pending', notice: '초안 본문을 중간 보고하고 검토 결과를 확인해 주세요.' };
  if (!canRead) return { state: 'hold', notice: '인계 원문을 읽을 수 없어 검토를 보류했어요.' };
  const checks = assessNotice(lines.join('\n'));
  if (checks.some((item) => !item.ok)) {
    return { state: 'revise', checks, notice: '본문을 보완하고 같은 위치에서 다시 인계하세요.' };
  }
  return { state: 'accepted', checks, notice: '인계할 내용과 검토 기록을 확인했어요.' };
}

export function reviewException({ reason, owner, revisit }, plan) {
  const complete = Boolean(plan.exceptionReason && plan.exceptionOwner &&
    reason.includes(plan.exceptionReason) && owner.trim() === plan.exceptionOwner &&
    /^\d{4}-\d{2}-\d{2}$/.test(revisit));
  return { complete, comparison: false, successor: false,
    notice: complete ? '회사 기준에 맞게 사유, 담당자, 재검토 시점을 남겨 예외 종료했어요.'
      : '과제에 정의된 중단 사유, 다음 담당자, 재검토 날짜를 확인하세요.' };
}

export function practiceSummary(final, transfer, hintCount) {
  if (final?.state !== 'accepted') return '첫 실무에서 확인 · 최종 공지 작성과 인계';
  if (transfer?.every((item) => item.ok)) {
    return hintCount ? '독립 수행 · 새 공지 작성\n도움을 받아 완료 · 첫 실습의 공지 작성과 인계'
      : '독립 수행 · 새 공지 작성\n완료 · 첫 실습의 공지 작성과 인계';
  }
  const assisted = hintCount ? '도움을 받아 완료' : '완료';
  return assisted + ' · 공지 작성과 인계\n첫 실무에서 확인 · 새 대상·시행일·안내 행동을 적용한 공지 작성';
}
