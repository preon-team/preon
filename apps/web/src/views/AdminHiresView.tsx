import { useState } from "react";
import { stageLabel, summarizeProgress, zoneLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminHiresView() {
  const {
    state,
    activeHire,
    setActiveHire,
    registerSyntheticHire,
    assignJourneyToHire,
    confirmExternalContractByHr,
  } = useDemo();

  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("프론트엔드 개발자");
  const [newDept, setNewDept] = useState("플랫폼 개발팀");
  const [newJourneyVer, setNewJourneyVer] = useState(
    state.publishedJourneys[0]?.version ?? 1,
  );
  const [newSpaceEnabled, setNewSpaceEnabled] = useState(true);

  const [assignVersion, setAssignVersion] = useState(
    activeHire.assignedJourneyVersion,
  );
  const [assignSpace, setAssignSpace] = useState(activeHire.spaceEnabled);

  const prog = summarizeProgress(activeHire);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);

  return (
    <div className="view-stack">
      <section className="hero-banner hero-ca">
        <div>
          <p className="eyebrow">HR 입사자 관리 · 배정 및 결과 확인</p>
          <h1>입사자 등록·여정 배정·이수 결과</h1>
          <p className="muted">
            게시된 온보딩 여정 버전을 입사자별로 배정하고, 일반 여정과 2.5D 가상
            회사에서 수행한 통합 이수 결과를 확인합니다.
          </p>
        </div>
      </section>

      <div className="two-col-grid">
        <section className="card">
          <h2>합성 입사자 등록 및 즉시 배정</h2>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const res = registerSyntheticHire(
                newName,
                newRole,
                newDept,
                newJourneyVer,
                newSpaceEnabled,
              );
              if (res.ok) setNewName("");
            }}
          >
            <label className="field">
              <span>합성 입사자 이름</span>
              <input
                type="text"
                value={newName}
                placeholder="예: 정다은"
                onChange={(e) => setNewName(e.target.value)}
              />
            </label>
            <div className="two-col-inline">
              <label className="field">
                <span>직무</span>
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                />
              </label>
              <label className="field">
                <span>부서</span>
                <input
                  type="text"
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
              </label>
            </div>
            <div className="two-col-inline">
              <label className="field">
                <span>배정할 게시 여정</span>
                <select
                  value={newJourneyVer}
                  onChange={(e) => setNewJourneyVer(Number(e.target.value))}
                >
                  {state.publishedJourneys.map((j) => (
                    <option key={j.version} value={j.version}>
                      v{j.version} · {j.title} ({j.activities.length}개 활동)
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={newSpaceEnabled}
                  onChange={(e) => setNewSpaceEnabled(e.target.checked)}
                />
                <span>2.5D 가상 회사 모듈 활성</span>
              </label>
            </div>
            <button type="submit" className="btn btn-primary">
              합성 입사자 추가 및 배정
            </button>
          </form>
        </section>

        <section className="card">
          <h2>입사자 선택 및 여정 배정 갱신</h2>
          <div className="hire-selector-pills">
            {state.hires.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn btn-sm ${h.id === activeHire.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => {
                  setActiveHire(h.id);
                  setAssignVersion(h.assignedJourneyVersion);
                  setAssignSpace(h.spaceEnabled);
                }}
              >
                {h.name} ({summarizeProgress(h).percent}%)
              </button>
            ))}
          </div>

          <div className="sub-panel">
            <p>
              선택된 대상: <strong>{activeHire.name}</strong> ({activeHire.code}{" "}
              · {activeHire.department})
            </p>
            <div className="two-col-inline">
              <label className="field">
                <span>게시된 여정 버전 선택</span>
                <select
                  value={assignVersion}
                  onChange={(e) => setAssignVersion(Number(e.target.value))}
                >
                  {state.publishedJourneys.map((j) => (
                    <option key={j.version} value={j.version}>
                      v{j.version} · {j.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={assignSpace}
                  onChange={(e) => setAssignSpace(e.target.checked)}
                />
                <span>2.5D 가상 회사 활성</span>
              </label>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                assignJourneyToHire(activeHire.id, assignVersion, assignSpace)
              }
            >
              선택 입사자에 여정 배정 반영
            </button>
            <p className="muted" style={{ marginTop: 8 }}>
              안내(FR-021): 새 여정으로 배정을 갱신해도 이미 완료한 활동 이수
              이력은 보존됩니다.
            </p>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>
              {activeHire.name} · 상세 교육 진행률 (
              {prog.completedRequiredCount}/{prog.requiredCount} 필수 ·{" "}
              {prog.percent}%)
            </h2>
            <p className="muted">
              현재 배정 여정 v{activeHire.assignedJourneyVersion} · 전체{" "}
              {prog.completedTotalCount}/{prog.totalCount} 활동 완료
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>단계</th>
                <th>구분</th>
                <th>미션 / OJT</th>
                <th>공간 구역</th>
                <th>이수 상태</th>
                <th>진입 경로 · 시도</th>
              </tr>
            </thead>
            <tbody>
              {activeHire.assignedActivities.map((act) => {
                const rec = activeHire.completions[act.id];
                return (
                  <tr key={act.id}>
                    <td>{stageLabel(act.stageId)}</td>
                    <td>
                      <span
                        className={`pill ${act.required ? "pill-brand" : "pill-muted"}`}
                      >
                        {act.required ? "필수" : "선택"}
                      </span>
                    </td>
                    <td>
                      <strong>{act.title}</strong>
                    </td>
                    <td>{zoneLabel(act.zoneId)}</td>
                    <td>
                      {rec ? (
                        <span className="pill pill-success">
                          완료 ({rec.completedAt})
                        </span>
                      ) : (
                        <span className="pill pill-warn">미완료</span>
                      )}
                    </td>
                    <td>
                      {rec
                        ? `${rec.channel === "space" ? "2.5D 가상 회사" : "일반 여정"} · ${rec.attempts}회`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="two-col-grid" style={{ marginTop: 18 }}>
          <div className="sub-panel">
            <h3>입사 준비 & 외부 계약 확인 (FR-019)</h3>
            <ul className="simple-list">
              {activeHire.checklist.map((item) => (
                <li key={item.id} className="checklist-admin-row">
                  <span>
                    {item.label}{" "}
                    <span
                      className={`pill ${item.completed ? "pill-success" : "pill-warn"}`}
                    >
                      {item.completed
                        ? "완료"
                        : item.contractVisited
                          ? "링크 방문됨 · HR 확인 대기"
                          : "미완료"}
                    </span>
                  </span>
                  {item.kind === "external_contract" && !item.hrConfirmed && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        confirmExternalContractByHr(activeHire.id, item.id)
                      }
                    >
                      HR 계약 체결 확인
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="sub-panel">
            <h3>제출 서류 현황 ({hireDocs.length}건)</h3>
            <ul className="simple-list">
              {hireDocs.map((doc) => (
                <li key={doc.id}>
                  <strong>{doc.title}</strong> — 접수 v
                  {doc.latestReceivedVersion} / 검수가능 v
                  {doc.latestReviewableVersion ?? "-"} / 승인 v
                  {doc.latestApprovedVersion ?? "-"}{" "}
                  <span className="pill pill-muted">{doc.reviewStatus}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
