import { createRoot } from 'react-dom/client';
import { Button } from './eli/button';

const complete = value => ['complete', 'completed'].includes(value);
const states = { completed: '완료', complete: '완료', assigned: '배정 완료', in_progress: '진행 중', active: '진행 중', held: '보류', failed: '확인 필요', dispatching: '카드 발송 중' };
let root;

export function unmountExecutionStatus() {
  root?.unmount();
  root = undefined;
}

export function showExecutionStatus(element, props) {
  root = createRoot(element);
  root.render(<ExecutionStatus {...props} />);
}

function ExecutionStatus({ assignments, events, ready, airPremia, sequential, sequenceSetup, actions, timestamp }) {
  const formal = (assignments || []).filter(assignment => assignment.status !== 'revoked' &&
    (assignment.mode !== 'integration-test' || assignment.sequential || (!airPremia && assignment.airPremiaPilot)));
  const done = formal.filter(assignment => complete(assignment.status)).length;
  const reviewOwners = new Map(formal.filter(assignment => assignment.status !== 'revoked')
    .flatMap(assignment => (assignment.items || []).filter(item => item.status === 'manual_pending')
      .map(item => [item.currentEventId, assignment.learnerName || assignment.learnerId || '입사자'])));
  const pending = (events || []).filter(event => event.status === 'manual_pending' && reviewOwners.has(event.id));
  const held = (events || []).filter(event => formal.some(assignment => assignment.id === event.assignmentId) &&
    (event.judgement === 'held' || event.status === 'held' || event.feedbackError || event.error)).slice(-8).reverse();
  const current = sequential?.items?.find(item => !['accepted', 'exception_closed'].includes(item.status));
  const delivery = current?.delivery;
  const scheduled = sequential?.schedule?.startsAt && Date.parse(sequential.schedule.startsAt) > Date.now();
  const stage = {
    manual_pending: '인계 검토 대기',
    needs_revision: '입사자 보완 중',
    held: '검토 보류',
  }[current?.status] || (delivery?.status === 'sent' ? '실습 중'
    : delivery?.status === 'failed' ? '발송 실패'
    : delivery?.status === 'uncertain' ? '발송 여부 확인'
    : scheduled ? '시작 예정' : '첫 카드 또는 다음 카드 발송 준비 중');
  return <>
    <div className="page-heading"><div><h1>교육 현황</h1><p>입사자의 배정과 인계 결과를 확인해요.</p></div>
      {airPremia && sequential
        ? <Button icon={null} onClick={() => actions.details(sequential.id)}>과정 상세</Button>
        : <Button icon={null} onClick={actions.assign} disabled={!airPremia && ready < 28}>{airPremia ? '순차 일괄 배정' : '28개 일괄 배정'}</Button>}
    </div>
    {pending.length > 0 && <section className="section"><div className="section-heading"><h2>지금 검토할 인계</h2></div>{pending.map(event => <article className="project-row" key={event.id}>
      <div className="row-main"><h3>{event.code}{event.code === current?.code ? ' · ' + current.title : ''}</h3><p>{reviewOwners.get(event.id)}</p></div>
      <Button size="medium" variant="outline" color="neutral" icon={null} onClick={() => actions.manualReview(event.id)}>인계 검토</Button>
    </article>)}</section>}
    {airPremia && <div className="notice info">
      <strong>{sequential ? `${sequential.completed}/28 완료` : '28개 실습 준비 · 미배정'}</strong>
      <p>{current ? `${current.code} · ${current.title} · ${stage}` : sequential ? '모든 실습을 완료했어요.' : 'OJT-01부터 한 건씩 시작해요. 현재 과제가 완료되면 다음 과제가 자동 발행돼요.'}</p>
      {scheduled && <p>시작 예정 {timestamp(sequential.schedule.startsAt)}</p>}
      {!sequential && !sequenceSetup?.ready && sequenceSetup?.problems?.[0] && <p>{sequenceSetup.problems[0]}</p>}
      {delivery?.error && <p className="error-text">{delivery.error}</p>}
      {delivery?.status === 'failed' && <button type="button" className="btn btn-secondary btn-small" onClick={() => actions.retryDelivery(sequential.id)}>실패한 카드 다시 보내기</button>}
      {delivery?.status === 'uncertain' && <p>중복 발송을 막기 위해 Slack 교육 채널에서 카드를 먼저 확인하세요.</p>}
    </div>}
    {!airPremia && ready < 28 && <div className="notice info"><strong>일괄 배정 준비 {ready}/28</strong><p>한 건씩 배정하려면 검수·발행에서 발행 과제를 선택하세요.</p><button type="button" className="text-button" onClick={actions.review}>발행 과제 보기</button></div>}
    <div className="summary-line"><span>진행 중<strong>{formal.length - done}건</strong></span><span>완료<strong>{done}건</strong></span></div>
    <section><div className="section-heading"><h2>입사자 진행 상황</h2></div>
      {formal.length ? formal.map(assignment => {
        const progress = Number(assignment.completedCount ?? assignment.completed ?? (assignment.items || assignment.tasks || []).filter(task => task.status === 'accepted').length);
        const scoped = assignment.airPremiaPilot || assignment.mode === 'single-task';
        const total = assignment.items?.length || (scoped ? 1 : 28);
        const learner = assignment.learnerName || assignment.learnerId || '입사자';
        const context = assignment.sequential ? '에어프레미아 순차 과정' : scoped ? assignment.items?.[0]?.title : assignment.slackUserId;
        return <article className="assignment-row" key={assignment.id}>
          <div className="row-main"><h3>{learner}</h3><p>{[context, timestamp(assignment.createdAt)].filter(Boolean).join(' · ')}</p>{(assignment.holdReason || assignment.error) && <p className="error-text">{String(assignment.holdReason || assignment.error)}</p>}</div>
          <div className="assignment-progress"><progress value={progress} max={total} aria-label={`${learner} ${progress}/${total} 완료`} /><span>{progress}/{total} 완료</span></div>
          <div className="row-actions"><span className="badge">{states[assignment.status] || '진행 확인'}</span><Button size="medium" variant="ghost" color="neutral" icon={null} onClick={() => actions.details(assignment.id)}>상세</Button></div>
        </article>;
      }) : <div className="empty"><h3>아직 배정한 입사자가 없어요</h3><p>과정이 준비되면 업무앱으로 과제 카드를 보낼 수 있어요.</p></div>}
    </section>
    {held.length > 0 && <section className="section"><div className="section-heading"><h2>연결 확인이 필요한 검토</h2></div>{held.map(event => <article className="project-row" key={event.id}>
      <div className="row-main"><h3>{event.code || '인계 검토'}</h3><p>{String(event.holdReason || event.reason || event.feedbackError || event.error || '원문 접근과 당시 버전을 확인해 주세요.')}</p></div>
      <Button size="medium" variant="outline" color="neutral" icon={null} onClick={() => actions.retry(event.id)}>다시 검토</Button>
    </article>)}</section>}
  </>;
}
