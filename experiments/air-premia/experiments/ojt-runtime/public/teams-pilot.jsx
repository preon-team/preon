import { useState } from 'react';
import { Button } from './eli/button';

const entraUserIdPattern = '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}';

export function canOpenTeamsPilot(connection) {
  return connection?.provider === 'teams' && connection.status === 'active' && Boolean(connection.documentInstallId) &&
    connection.approved?.read === true && connection.approved?.disclose === true &&
    connection.resourceIds?.length > 0;
}

function teamsMessageUrl(webUrl) {
  if (!webUrl) return '';
  try {
    const url = new URL(webUrl);
    if (url.origin === 'https://teams.microsoft.com') return url.href;
  } catch {
    return '';
  }
  return '';
}

const postingStatus = {
  pending: '발송 대기',
  queued: '발송 대기',
  sending: '발송 중',
  sent: '발송 확인',
  failed: '발송 실패',
  uncertain: '발송 결과 미확인',
};

const handoffStatus = {
  awaiting: '인계 대기',
  received: '인계 접수',
  reviewing: '인계 확인 중',
  manual_pending: '운영자 검토 대기',
  needs_revision: '보완 요청',
  held: '검토 보류',
  completed: '완료',
  accepted: '완료',
  revoked: '배정 철회',
};

function TeamsManualReview({ event, task, busy, onSubmit }) {
  return (
    <form onSubmit={(submitEvent) => {
      submitEvent.preventDefault();
      const form = new FormData(submitEvent.currentTarget, submitEvent.nativeEvent.submitter);
      onSubmit({
        judgement: form.get('judgement'),
        feedback: String(form.get('feedback') || '').trim(),
        checked: form.getAll('checked'),
      });
    }}>
      <div className="notice info">
        <strong>Teams 최종 인계</strong>
        <p style={{ whiteSpace: 'pre-wrap' }}>{event.manualReviewText}</p>
      </div>
      {task.rubric.map((rule) => (
        <label className="check-line" key={rule.id}>
          <input type="checkbox" name="checked" value={rule.id} disabled={busy} />
          <span>{rule.label}</span>
        </label>
      ))}
      <div className="field">
        <label htmlFor={`teams-feedback-${event.id}`}>입사자에게 보낼 피드백</label>
        <textarea id={`teams-feedback-${event.id}`} name="feedback" required maxLength={1500} disabled={busy} />
      </div>
      <div className="modal-actions">
        <Button type="submit" name="judgement" value="needs_revision" variant="outline" color="neutral" icon={null} disabled={busy}>보완 요청</Button>
        <Button type="submit" name="judgement" value="accepted" icon={null} disabled={busy}>완료 처리</Button>
      </div>
    </form>
  );
}

export function TeamsPilot({ connection, data, busy, post, runAction, refresh, onBack }) {
  const [result, setResult] = useState(null);
  const [selectedId, setSelectedId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [reviewedEventId, setReviewedEventId] = useState('');

  if (!canOpenTeamsPilot(connection)) {
    return (
      <>
        <p className="notice">Teams에서 채널을 선택하고 읽기·교육용 공개를 승인해 주세요.</p>
        <Button variant="ghost" color="neutral" icon={null} onClick={onBack}>연결 목록</Button>
      </>
    );
  }

  const boundResourceId = connection.teamsPilot?.resourceId;
  const boundActorId = connection.teamsPilot?.actorId;
  const resourceIds = boundResourceId ? connection.resourceIds.filter((id) => id === boundResourceId) : connection.resourceIds;
  const history = (data?.assignments || [])
    .filter((assignment) => assignment.provider === 'teams' && assignment.items?.[0]?.connectionId === connection.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (result?.assignment && !history.some((assignment) => assignment.id === result.assignmentId)) {
    history.unshift(result.assignment);
  }
  const assignment = history.find((record) => record.id === selectedId) || history[0];
  const isCurrentResult = result && assignment?.id === result.assignmentId;
  const item = assignment?.items?.[0];
  const delivery = item?.delivery?.status || (isCurrentResult ? result.posting : '');
  const cardUrl = teamsMessageUrl(item?.delivery?.webUrl);
  const handoff = assignment?.status === 'revoked' ? 'revoked'
    : handoffStatus[item?.status] ? item.status : isCurrentResult ? result.handoff : '';
  const reviewEvent = data?.events?.find((event) => event.id === item?.currentEventId && event.status === 'manual_pending');
  const task = data?.tasks?.find((task) => task.id === item?.taskId);
  const canReview = handoff === 'manual_pending' && reviewEvent?.id && reviewEvent.id !== reviewedEventId && task?.rubric?.length > 0;

  return (
    <>
      <p>승인된 교육 전용 채널에 OJT-10 테스트 카드 한 건을 보내요. 학습자가 카드에 답글로 최종 인계하면 운영자가 직접 검토해요.</p>
      {assignment && !showForm ? (
        <>
          {history.length > 1 && (
            <div className="field" style={{ marginTop: 20 }}>
              <label htmlFor="teams-pilot-assignment">테스트 배정</label>
              <select id="teams-pilot-assignment" value={assignment.id} disabled={busy} onChange={(event) => setSelectedId(event.target.value)}>
                {history.map((record) => (
                  <option key={record.id} value={record.id}>
                    {record.learnerId} · OJT-10{record.items?.[0]?.taskVersion ? ` v${record.items[0].taskVersion}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="notice info" role="status">
            <strong>{assignment.learnerId} · OJT-10</strong>
            <p>채널 읽기 확인 · {postingStatus[delivery] || '발송 미확인'} · {handoffStatus[handoff] || '인계 미확인'}</p>
            {delivery === 'sent' && cardUrl && <p><a href={cardUrl} target="_blank" rel="noopener noreferrer">Teams 카드 열기</a></p>}
            {item?.delivery?.error && <p>{item.delivery.error}</p>}
            {item?.holdReason && <p>{item.holdReason}</p>}
          </div>
          {canReview && (
            <TeamsManualReview
              key={reviewEvent.id}
              event={reviewEvent}
              task={task}
              busy={busy}
              onSubmit={(input) => void runAction(async () => {
                await post(`/api/demo/reviews/${encodeURIComponent(reviewEvent.id)}`, input);
                setReviewedEventId(reviewEvent.id);
                await refresh();
              })}
            />
          )}
          <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
            <Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={onBack}>연결 목록</Button>
            <Button variant="outline" color="neutral" icon={null} disabled={busy} onClick={() => setShowForm(true)}>새 테스트 배정</Button>
            <Button icon={null} disabled={busy} onClick={() => void runAction(refresh)}>상태 새로고침</Button>
          </div>
        </>
      ) : (
        <form onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const resourceId = String(fields.get('resourceId') || '');
          const learnerId = String(fields.get('learnerId') || '').trim();
          const teamsUserId = String(fields.get('teamsUserId') || '').trim();
          const version = Number(fields.get('version'));
          void runAction(async () => {
            if (!resourceIds.includes(resourceId) || !learnerId || !teamsUserId || !fields.has('approved')) {
              throw new Error('교육 채널, 입사자 식별자, Entra 사용자 개체 ID와 발송 승인을 확인해 주세요.');
            }
            const response = await post('/api/teams/pilot', {
              connectionId: connection.id,
              resourceId,
              learnerId,
              teamsUserId,
              approved: true,
              ...(version > 0 ? { version } : {}),
            });
            setResult(response);
            setSelectedId(response.assignmentId);
            setShowForm(false);
            await refresh();
          });
        }}>
          <div className="notice info">
            <p>교육 발송 계정과 입사자 한 명만 참여하는 비공개 채널을 사용하세요. 카드는 연결한 Microsoft 계정의 이름으로 게시돼요.</p>
            <p>Teams 채널 읽기만 승인한 연결은 발송과 멤버 확인 권한을 승인한 교육 발송 계정으로 다시 연결해 주세요.</p>
          </div>
          <div className="field">
            <label htmlFor="teams-pilot-channel">승인된 교육 채널</label>
            <select id="teams-pilot-channel" name="resourceId" defaultValue={resourceIds.length === 1 ? resourceIds[0] : ''} required disabled={busy}>
              {resourceIds.length > 1 && <option value="">채널을 선택하세요</option>}
              {resourceIds.map((id) => (
                <option key={id} value={id}>{resourceIds.length === 1 && connection.sourceLabel ? connection.sourceLabel : id}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="teams-pilot-learner">입사자 식별자</label>
            <input id="teams-pilot-learner" name="learnerId" placeholder="사번 또는 이메일" maxLength={120} required disabled={busy} />
          </div>
          <div className="field">
            <label htmlFor="teams-pilot-user">입사자의 Microsoft Entra 사용자 개체 ID</label>
            <input id="teams-pilot-user" name="teamsUserId" defaultValue={boundActorId} readOnly={Boolean(boundActorId)} autoCapitalize="off" spellCheck={false} pattern={entraUserIdPattern} aria-describedby="teams-pilot-user-help" required disabled={busy} />
            <span id="teams-pilot-user-help" className="help">Entra ID의 사용자 프로필에서 확인할 수 있어요. 카드에 답글을 남긴 사람이 이 입사자인지 확인할 때 사용해요.</span>
          </div>
          <div className="field">
            <label htmlFor="teams-pilot-version">OJT-10 제작 버전 <span className="help">선택</span></label>
            <input id="teams-pilot-version" name="version" type="number" inputMode="numeric" min="1" max={Number.MAX_SAFE_INTEGER} step="1" aria-describedby="teams-pilot-version-help" disabled={busy} />
            <span id="teams-pilot-version-help" className="help">비워두면 기본 데모 과제를 사용해요.</span>
          </div>
          <label className="check-line">
            <input type="checkbox" name="approved" required disabled={busy} />
            <span>선택한 채널이 교육 전용임을 확인했으며, 이 입사자에게 테스트 카드를 보내고 운영자가 인계 답글을 검토하는 데 동의해요.</span>
          </label>
          <div className="modal-actions">
            <Button variant="ghost" color="neutral" icon={null} disabled={busy} onClick={assignment ? () => setShowForm(false) : onBack}>뒤로</Button>
            <Button type="submit" icon={null} disabled={busy}>{busy ? '배정 중…' : '테스트 카드 배정'}</Button>
          </div>
        </form>
      )}
    </>
  );
}
