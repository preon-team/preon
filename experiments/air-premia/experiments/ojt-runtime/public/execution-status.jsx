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

function ExecutionStatus({ assignments, events, ready, localMvp, actions, timestamp }) {
  const formal = (assignments || []).filter(assignment => assignment.mode !== 'integration-test' || assignment.airPremiaPilot);
  const done = formal.filter(assignment => complete(assignment.status)).length;
  const reviewOwners = new Map(formal.filter(assignment => assignment.status !== 'revoked')
    .flatMap(assignment => (assignment.items || []).filter(item => item.status === 'manual_pending')
      .map(item => [item.currentEventId, assignment.learnerName || assignment.learnerId || '입사자'])));
  const pending = (events || []).filter(event => event.status === 'manual_pending' && reviewOwners.has(event.id));
  const held = (events || []).filter(event => event.judgement === 'held' || event.status === 'held' || event.feedbackError || event.error).slice(-8).reverse();
  return <>
    <div className="page-heading"><div><h1>교육 현황</h1><p>입사자의 배정과 인계 결과를 확인해요.</p></div>
      <Button icon={null} onClick={actions.assign} disabled={!localMvp && ready < 28}>입사자에게 배정</Button>
    </div>
    {pending.length > 0 && <section className="section"><div className="section-heading"><h2>지금 검토할 인계</h2></div>{pending.map(event => <article className="project-row" key={event.id}>
      <div className="row-main"><h3>{event.code}</h3><p>{reviewOwners.get(event.id)}</p></div>
      <Button size="medium" variant="outline" color="neutral" icon={null} onClick={() => actions.manualReview(event.id)}>수동 검토</Button>
    </article>)}</section>}
    {localMvp && <p className="muted">교육 과제와 자료 링크를 Slack과 내 교육용 메일로 보내요. 다시 누르면 재발송해요.</p>}
    {!localMvp && ready < 28 && <div className="notice info"><strong>{ready}/28 과제가 준비됐어요</strong><p>모든 과제가 발행되고 업무앱 연결을 확인하면 배정할 수 있어요.</p><button type="button" className="text-button" onClick={actions.review}>과제 준비 상태 보기</button></div>}
    <div className="summary-line"><span>교육 중<strong>{formal.length - done}명</strong></span><span>과정 완료<strong>{done}명</strong></span></div>
    <section><div className="section-heading"><h2>입사자 진행 상황</h2></div>
      {formal.length ? formal.map(assignment => {
        const progress = Number(assignment.completedCount ?? assignment.completed ?? (assignment.items || assignment.tasks || []).filter(task => task.status === 'accepted').length);
        const scoped = assignment.airPremiaPilot;
        const total = scoped ? (assignment.items?.length || 1) : 28;
        const learner = assignment.learnerName || assignment.learnerId || '입사자';
        const context = scoped ? assignment.items?.[0]?.title : assignment.slackUserId;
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
