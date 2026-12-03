import { useState } from 'react';
import { Button } from './eli/button';

export function MicrosoftOperations({ connection, busy, post, run, canReply }) {
  const [check, setCheck] = useState(null);
  const [send, setSend] = useState(null);
  const planner = connection.provider === 'planner';
  const statusNames = { received: '인계 근거 확인', awaiting: '기록 대기', held: '검토 보류', accepted: 'Microsoft가 발송 요청을 접수했어요.', sending: '발송 처리 중이에요.', uncertain: '보낸 편지함을 확인해 주세요.', failed: 'Microsoft에서 발송을 거부했어요.' };
  const reasons = {
    PLANNER_TASK_INCOMPLETE: 'Planner에서 아직 완료되지 않았어요.', PLANNER_ASSIGNEE_MISMATCH: '지정한 입사자가 현재 담당자가 아니에요.',
    PLANNER_COMPLETER_MISMATCH: '다른 사용자가 완료했어요.', PLANNER_CHECKLIST_INCOMPLETE: '확인 항목을 완료해 주세요.',
    EXPECTED_PARTICIPANT_ACTION_NOT_FOUND: '지정한 사용자의 발신 또는 참석 수락 기록이 없어요.',
  };
  const resourceId = connection.resourceIds[0];
  return <>
    <p>선택한 교육 자료의 기록과 버전을 확인해요. 결과는 배정 진도와 별도로 표시돼요.</p>
    <form onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      void run(async () => setCheck(await post('/api/microsoft/handoff-check', { connectionId: connection.id, resourceId, actorId: data.get('actorId') })));
    }}>
      <div className="field"><label htmlFor="m365-actor">{planner ? '입사자 Microsoft Entra 사용자 ID' : '확인할 교육 계정 이메일'}</label>
        <input id="m365-actor" name="actorId" type={planner ? 'text' : 'email'} maxLength={254} required /></div>
      <div className="modal-actions"><Button type="submit" icon={null} disabled={busy}>인계 근거 확인</Button></div>
    </form>
    {check && <p className="notice" role="status">{statusNames[check.status]}{check.reason ? ` · ${reasons[check.reason] || '권한과 기록을 확인해 주세요.'}` : ''}</p>}
    {canReply && connection.provider === 'outlook-mail' && <details className="details"><summary>테스트 회신 보내기</summary>
      <form onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        void run(async () => setSend(await post('/api/microsoft/outlook-pilot/reply', { connectionId: connection.id, resourceId, text: fields.get('text'), approved: fields.has('approved') })));
      }}>
        <div className="field"><label htmlFor="m365-reply">교육용 회신</label><textarea id="m365-reply" name="text" maxLength={1300} required /></div>
        <label className="check-line"><input type="checkbox" name="approved" required /> 등록된 교육용 수신자에게만 테스트 답장을 보내요.</label>
        <div className="modal-actions"><Button type="submit" icon={null} disabled={busy || Boolean(send)}>테스트 회신 보내기</Button></div>
      </form>
      {send && <p className="notice" role="status">{statusNames[send.status]}</p>}
    </details>}
  </>;
}
