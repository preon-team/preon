import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './mentor.css';
import { Button } from './eli/button';

const SCENARIO_FIELDS = [
  ['learnerBrief', 'brief', '학습자 안내', 4],
  ['template', 'template', '빈 작업 양식', 5],
  ['reviewText', 'review-text', '중간 보고 피드백', 3],
  ['acceptedText', 'accepted-text', '인수 확인 메시지', 3],
  ['receiver', 'receiver', '게시·인수 담당', 1],
  ['criterion', 'criterion', '검토 기준 · 한 줄에 하나씩', 6],
];

async function api(path, method = 'GET', value) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    ...(value ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || '요청을 처리하지 못했어요.');
  return data;
}

const author = (path, method, body) => api('/api/authoring' + path, method, body);

function emptyFormState(data) {
  const draft = data?.draft;
  return {
    projectUrl: draft?.projectUrl || '',
    scenario: Object.fromEntries(SCENARIO_FIELDS.map(([key]) => [key, draft?.scenario?.[key] || ''])),
    evidenceText: JSON.stringify(draft?.evidence || [], null, 2),
    planText: JSON.stringify(draft?.plan || {}, null, 2),
  };
}

function AuthoringApp() {
  const [authenticated, setAuthenticated] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [selectedCode, setSelectedCode] = useState('OJT-10');
  const [taskState, setTaskState] = useState(null);
  const [form, setForm] = useState(() => emptyFormState(null));
  const [materialLocation, setMaterialLocation] = useState('');
  const [selectedVersion, setSelectedVersion] = useState('');
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmAssignment, setConfirmAssignment] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  function applyTaskData(data, preferredVersion) {
    setTaskState(data);
    setForm(emptyFormState(data));
    setDirty(false);
    setConfirmPublish(false);
    const allowed = (data?.versions || []).filter(v => !v.restricted).reverse();
    if (preferredVersion && allowed.some(v => String(v.version) === String(preferredVersion))) {
      setSelectedVersion(String(preferredVersion));
    } else {
      setSelectedVersion(allowed[0] ? String(allowed[0].version) : '');
    }
  }

  async function loadTask(code, preferredVersion) {
    const data = await author('/tasks/' + encodeURIComponent(code));
    applyTaskData(data, preferredVersion);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await api('/api/session');
        if (cancelled) return;
        if (!session.authenticated) {
          setAuthenticated(false);
          setNotice('OJT 관리자 화면에서 로그인한 뒤 과제 제작을 열어 주세요.');
          return;
        }
        const { catalog: items } = await author('/catalog');
        if (cancelled) return;
        setCatalog(items);
        setAuthenticated(true);
        const initialCode = items.some(item => item.code === 'OJT-10') ? 'OJT-10' : (items[0]?.code || 'OJT-10');
        setSelectedCode(initialCode);
        await loadTask(initialCode);
      } catch (error) {
        if (!cancelled) {
          setAuthenticated(false);
          setNotice(error.message);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function run(operation) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      await operation();
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  function buildPayload() {
    let evidence;
    let plan;
    try {
      evidence = JSON.parse(form.evidenceText);
    } catch {
      throw new Error('근거 JSON 형식을 확인해 주세요.');
    }
    try {
      plan = JSON.parse(form.planText);
    } catch {
      throw new Error('실습 운영 설정 JSON 형식을 확인해 주세요.');
    }
    return {
      revision: taskState?.draft?.revision || 0,
      projectUrl: form.projectUrl.trim(),
      evidence,
      plan,
      scenario: { ...form.scenario },
    };
  }

  function updateScenario(key, value) {
    setForm(prev => ({ ...prev, scenario: { ...prev.scenario, [key]: value } }));
    setDirty(true);
    setConfirmPublish(false);
  }

  function updateFormField(key, value) {
    setForm(prev => ({ ...prev, [key]: value }));
    setDirty(true);
    setConfirmPublish(false);
  }

  const isSampleTask = selectedCode === 'OJT-10';
  const draft = taskState?.draft;
  const issues = taskState?.issues || [];
  const allowedVersions = (taskState?.versions || []).filter(v => !v.restricted).reverse();
  const issueLines = issues.length
    ? issues.map(issue => issue.question || issue.label)
    : [draft ? '발행 전 검사 통과' : '먼저 초안을 저장해 주세요.'];

  return (
    <main className="mentor" id="main">
      <a className="text-button" href="/">← OJT 관리자</a>
      <header>
        <h1>과제 제작</h1>
        <p>근거와 초안을 확인한 뒤 발행하고, OJT에서 배정하세요.</p>
      </header>
      <p id="notice" className="notice" role="status" hidden={!notice}>{notice}</p>
      {authenticated && (
        <div id="workspace">
          <section className="mentor-box">
            <div className="field">
              <label htmlFor="task">제작할 과제</label>
              <select
                id="task"
                value={selectedCode}
                disabled={busy}
                onChange={event => {
                  const nextCode = event.target.value;
                  setSelectedCode(nextCode);
                  void run(() => loadTask(nextCode));
                }}
              >
                {catalog.map(item => (
                  <option key={item.code} value={item.code}>{item.code} · {item.title}</option>
                ))}
              </select>
            </div>
            <div className="row-actions">
              <Button
                id="sample"
                variant="solid"
                color="neutral"
                size="medium"
                icon={null}
                disabled={busy || !isSampleTask}
                onClick={() => void run(async () => {
                  if (taskState?.draft && !window.confirm('현재 초안을 OJT-10 예제로 바꿀까요?')) return;
                  const example = await author('/examples/OJT-10');
                  const next = await author('/tasks/OJT-10', 'PUT', {
                    revision: taskState?.draft?.revision || 0,
                    projectUrl: example.projectUrl,
                    loadSample: true,
                  });
                  applyTaskData(next);
                  setNotice('공개 근거와 OJT-10 예제 초안을 불러왔어요.');
                })}
              >
                OJT-10 예제 불러오기
              </Button>
            </div>
          </section>

          <form
            id="material-import"
            className="mentor-box"
            aria-busy={busy}
            onSubmit={event => {
              event.preventDefault();
              void run(async () => {
                const current = selectedCode === 'OJT-10' ? taskState : await author('/tasks/OJT-10');
                const data = await author('/import-location', 'POST', {
                  location: materialLocation,
                  revision: current?.draft?.revision || 0,
                });
                setSelectedCode('OJT-10');
                applyTaskData(data);
                setNotice('파일에서 근거와 실습 설정을 읽어 초안을 저장했어요. 검수 결과를 확인하세요.');
              });
            }}
          >
            <h2>제작 자료 위치</h2>
            <div className="field">
              <label htmlFor="material-location">OJT-10 제작자료 파일 경로</label>
              <input
                id="material-location"
                required
                value={materialLocation}
                onChange={event => setMaterialLocation(event.target.value)}
                placeholder="C:/…/OJT-10-제작자료.json"
              />
            </div>
            <Button type="submit" icon={null} disabled={busy}>자료 읽고 제작 시작</Button>
          </form>

          <form
            id="editor"
            className="mentor-box"
            aria-busy={busy}
            onSubmit={event => {
              event.preventDefault();
              void run(async () => {
                const data = await author('/tasks/' + encodeURIComponent(selectedCode), 'PUT', buildPayload());
                applyTaskData(data);
                setNotice('초안을 저장했어요. 발행 전에 검수 결과를 확인하세요.');
              });
            }}
          >
            <h2>초안 · 근거</h2>
            <div className="field">
              <label htmlFor="project-url">프로젝트 원문 주소</label>
              <input
                type="url"
                id="project-url"
                required
                value={form.projectUrl}
                onChange={event => updateFormField('projectUrl', event.target.value)}
                placeholder="https://"
              />
            </div>
            <div className="field">
              <label htmlFor="brief">학습자 안내</label>
              <textarea
                id="brief"
                rows="4"
                value={form.scenario.learnerBrief}
                onChange={event => updateScenario('learnerBrief', event.target.value)}
              />
            </div>
            <details>
              <summary>빈 양식, 대화, 검토 기준 편집</summary>
              {SCENARIO_FIELDS.slice(1).map(([key, id, label, rows]) => (
                <div className="field" key={key}>
                  <label htmlFor={id}>{label}</label>
                  {rows === 1 ? (
                    <input
                      id={id}
                      value={form.scenario[key]}
                      onChange={event => updateScenario(key, event.target.value)}
                    />
                  ) : (
                    <textarea
                      id={id}
                      rows={rows}
                      value={form.scenario[key]}
                      onChange={event => updateScenario(key, event.target.value)}
                    />
                  )}
                </div>
              ))}
            </details>
            <details>
              <summary>근거, 운영 설정과 Codex 결과</summary>
              <div className="field">
                <label htmlFor="evidence">근거 JSON</label>
                <textarea
                  id="evidence"
                  rows="8"
                  spellCheck={false}
                  value={form.evidenceText}
                  onChange={event => updateFormField('evidenceText', event.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="plan">실습 운영 설정 JSON</label>
                <textarea
                  id="plan"
                  rows="6"
                  spellCheck={false}
                  value={form.planText}
                  onChange={event => updateFormField('planText', event.target.value)}
                />
              </div>
              <div className="row-actions" style={{ marginBottom: '18px' }}>
                <Button
                  id="copy"
                  variant="solid"
                  color="neutral"
                  size="medium"
                  icon={null}
                  disabled={busy}
                  onClick={() => void run(async () => {
                    const { projectUrl, scenario, plan } = buildPayload();
                    await navigator.clipboard.writeText(
                      '승인된 공개 자료만 사용해서 ' + selectedCode + ' 과제의 초안을 검토해줘. 결과는 scenario와 plan을 가진 JSON 객체로 반환해줘. 근거 없는 사실은 추가하지 말고 현재 필드 이름을 유지해줘.\n'
                      + JSON.stringify({ projectUrl, scenario, plan }, null, 2),
                    );
                    setNotice('Codex에 붙여넣을 요청을 복사했어요. 답변 JSON을 이 페이지에 다시 불러오세요.');
                  })}
                >
                  Codex 작성 요청 복사
                </Button>
              </div>
              <div className="field">
                <label htmlFor="result-file">Codex 결과 JSON</label>
                <input
                  id="result-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={event => {
                    const input = event.target;
                    const file = input.files?.[0];
                    if (!file) return;
                    void run(async () => {
                      try {
                        if (file.size > 100000) throw new Error('100KB 이하의 초안 JSON을 선택해 주세요.');
                        const value = JSON.parse(await file.text());
                        if (!value || typeof value.scenario !== 'object' || !value.scenario || Array.isArray(value.scenario)) {
                          throw new Error('scenario가 들어 있는 Codex 결과를 선택해 주세요.');
                        }
                        setForm(prev => {
                          const nextScenario = { ...prev.scenario };
                          for (const [key] of SCENARIO_FIELDS) {
                            if (typeof value.scenario[key] === 'string') nextScenario[key] = value.scenario[key];
                          }
                          return {
                            ...prev,
                            scenario: nextScenario,
                            ...(value.plan && typeof value.plan === 'object' && !Array.isArray(value.plan)
                              ? { planText: JSON.stringify(value.plan, null, 2) }
                              : {}),
                          };
                        });
                        setDirty(true);
                        setConfirmPublish(false);
                        setNotice('Codex 초안을 편집 화면에 넣었어요. 내용을 확인한 뒤 초안 저장을 누르세요.');
                      } finally {
                        input.value = '';
                      }
                    });
                  }}
                />
              </div>
            </details>
            <div className="row-actions" style={{ marginTop: '14px' }}>
              <Button type="submit" icon={null} disabled={busy}>초안 저장</Button>
              <Button
                id="collect"
                variant="solid"
                color="neutral"
                icon={null}
                disabled={busy || !isSampleTask || !draft}
                onClick={() => void run(async () => {
                  const data = await author('/tasks/' + encodeURIComponent(selectedCode) + '/collect', 'POST', {
                    revision: taskState.draft.revision,
                  });
                  applyTaskData(data);
                  setNotice('공개 기록 ' + (data.collected || 0) + '개를 추가했어요. 공개 범위와 승인을 검토하세요.');
                })}
              >
                공개 근거 다시 수집
              </Button>
            </div>
          </form>

          <section className="mentor-box">
            <h2>검수 · 테스트 발행</h2>
            <ul id="issues">
              {issueLines.map((line, index) => (
                <li key={`${line}-${index}`}>{line}</li>
              ))}
            </ul>
            <label className="check-line" style={{ marginBottom: '14px' }}>
              <input
                id="confirm"
                type="checkbox"
                checked={confirmPublish}
                onChange={event => setConfirmPublish(event.target.checked)}
              />
              <span>근거와 학습자 공개 범위를 검수했습니다.</span>
            </label>
            <Button
              id="publish"
              icon={null}
              disabled={busy || dirty || !draft || Boolean(issues.length) || !confirmPublish}
              onClick={() => void run(async () => {
                const { assignment } = await author('/tasks/' + encodeURIComponent(selectedCode) + '/publish', 'POST', {
                  revision: taskState.draft.revision,
                  confirm: true,
                });
                await loadTask(selectedCode, assignment.version);
                setNotice('버전 ' + assignment.version + '을 테스트 발행했어요.');
              })}
            >
              테스트 발행
            </Button>
          </section>

          <section className="mentor-box">
            <h2>발행본을 OJT에 배정</h2>
            <p>현재 OJT-10만 비공개 Slack 테스트 채널에 카드 한 건을 보낼 수 있어요.</p>
            <div className="field">
              <label htmlFor="versions">사용할 발행 버전</label>
              <select
                id="versions"
                value={selectedVersion}
                disabled={busy}
                onChange={event => setSelectedVersion(event.target.value)}
              >
                {allowedVersions.length ? allowedVersions.map(version => (
                  <option key={version.version} value={String(version.version)}>버전 {version.version}</option>
                )) : (
                  <option value="">발행된 버전이 없어요</option>
                )}
              </select>
            </div>
            <label className="check-line" style={{ marginBottom: '14px' }}>
              <input
                id="confirm-assignment"
                type="checkbox"
                checked={confirmAssignment}
                onChange={event => setConfirmAssignment(event.target.checked)}
              />
              <span>비공개 Slack 테스트 채널에 선택한 버전을 배정합니다.</span>
            </label>
            <Button
              id="assign"
              icon={null}
              disabled={busy || !isSampleTask || !selectedVersion}
              onClick={() => void run(async () => {
                if (!confirmAssignment) throw new Error('테스트 채널로 발송할 과제 한 건을 확인해 주세요.');
                await api('/api/authoring-assign', 'POST', {
                  version: Number(selectedVersion),
                  approved: true,
                });
                setNotice('카드 발송을 요청했어요. OJT 관리자에서 데모 배정 상태를 확인하세요.');
              })}
            >
              Slack 테스트 배정
            </Button>
          </section>
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById('authoring-root')).render(<AuthoringApp />);
