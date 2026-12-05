import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './mentor.css';
import { Button } from './eli/button';

const endpoint = '/api/mentor';
const labels = { met: '충족', revision: '보완', unknown: '확인 필요' };

async function api(payload, signal) {
  const response = await fetch(endpoint, payload ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  } : { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '요청을 처리하지 못했어요.');
  return data;
}

function Result({ result }) {
  if (!result) return null;
  return <>
    <h2>{result.judgement || '사수의 답변'}</h2>
    <p>{result.feedback || result.answer}</p>
    {result.sources?.length > 0 && <p>참고 근거 {result.sources.join(', ')}</p>}
    {result.checks && <ul>{result.checks.map((check, index) => (
      <li key={`${check.label}-${index}`}><strong>{labels[check.status]} · {check.label}</strong><p>{check.reason}</p></li>
    ))}</ul>}
  </>;
}

function Mentor() {
  const [configured, setConfigured] = useState(null);
  const [status, setStatus] = useState('');
  const [mode, setMode] = useState('question');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const question = mode === 'question';

  async function refresh(signal) {
    setStatus('');
    try { setConfigured(Boolean((await api(null, signal)).configured)); }
    catch (error) { if (!signal?.aborted) { setConfigured(false); setStatus(error.message); } }
  }

  useEffect(() => {
    const request = new AbortController();
    void refresh(request.signal);
    return () => request.abort();
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setResult(null);
    setStatus('사수 AI가 확인하고 있어요…');
    try { setResult(await api({ mode, text: fields.get('text'), demoOnly: fields.has('demoOnly') })); setStatus(''); }
    catch (error) { setStatus(error.message); }
    finally { setBusy(false); }
  }

  return <main className="mentor">
    <a className="text-button" href="/">← OJT 관리자</a>
    <header><p className="muted">OJT-10 · 사내 공지 작성</p><h1>사수 AI</h1><p>막힌 부분은 질문하고, 다 쓴 공지는 최종 검토를 받아보세요.</p></header>
    <p role="status" className="notice" hidden={!status && configured !== null}>{status || '연결 상태를 확인하고 있어요…'}</p>
    {configured === false && <section className="mentor-box">
      <h2>관리자 연결 대기 중</h2><p>관리자가 Gemini를 연결하면 이 페이지에서 바로 질문할 수 있어요.</p>
      <Button variant="outline" color="neutral" icon={null} onClick={() => void refresh()}>연결 다시 확인</Button>
    </section>}
    {configured && <section>
      <details className="mentor-box"><summary>과제와 빈 공지 양식</summary>
        <p>플랫폼운영팀에 기능 변경 공지를 작성하세요. 교육용 시행일은 2026-12-07입니다. 문서와 체크리스트를 확인하고, 기존 지침이 남아 있으면 플랫폼운영 담당자에게 문의하도록 안내하세요.</p>
        <pre>{'제목:\n대상:\n시행일:\n무엇이 바뀌나요?:\n지금 해야 할 일:\n문의처:\n확인한 근거 번호:'}</pre>
      </details>
      <form className="mentor-box" onSubmit={submit} aria-busy={busy}>
        <div className="mentor-modes" role="group" aria-label="요청 종류">
          <Button variant="outline" color="neutral" icon={null} disabled={busy} aria-pressed={question} onClick={() => setMode('question')}>질문하기</Button>
          <Button variant="outline" color="neutral" icon={null} disabled={busy} aria-pressed={!question} onClick={() => setMode('handoff')}>최종 인계 검토</Button>
        </div>
        <div className="field"><label htmlFor="input">{question ? '어떤 부분이 막혔나요?' : '검토할 최종 공지'}</label>
          <textarea id="input" name="text" rows="6" maxLength={8000} required placeholder={question ? '예: 시행일과 문서 반영일을 어떻게 구분해요?' : '최종 공지 본문과 중간 보고·수정 내역을 함께 입력하세요.'} />
        </div>
        <label className="check-line"><input name="demoOnly" type="checkbox" required /><span>공개 자료와 가상 실습 내용만 Gemini에 보냅니다.</span></label>
        <Button type="submit" icon={null} disabled={busy}>{question ? '사수에게 질문' : '최종 인계 검토'}</Button>
      </form>
      <section className="mentor-box mentor-result" aria-live="polite" hidden={!result}><Result result={result} /></section>
    </section>}
  </main>;
}

createRoot(document.getElementById('mentor-root')).render(<Mentor />);
