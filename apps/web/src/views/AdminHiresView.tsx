import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  isHireAssigned,
  reviewStatusLabel,
  stageLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminHiresView() {
  const {
    state,
    activeHire,
    setActiveHire,
    registerSyntheticHire,
    assignJourneyToHire,
    setHireSpaceEnabled,
    confirmExternalContractByHr,
  } = useDemo();

  const latestPublishedVersion = state.publishedJourneys[0]?.version ?? 1;

  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("프론트엔드 개발자");
  const [newDept, setNewDept] = useState("플랫폼 개발팀");
  const [newJourneyMode, setNewJourneyMode] = useState<string>(
    String(latestPublishedVersion),
  );
  const [newSpaceEnabled, setNewSpaceEnabled] = useState(true);

  const [assignVersion, setAssignVersion] = useState(latestPublishedVersion);
  const [assignSpace, setAssignSpace] = useState(activeHire.spaceEnabled);

  useEffect(() => {
    setNewJourneyMode(String(latestPublishedVersion));
    setAssignVersion(latestPublishedVersion);
  }, [latestPublishedVersion]);

  useEffect(() => {
    setAssignSpace(activeHire.spaceEnabled);
    if (!isHireAssigned(activeHire)) {
      setAssignVersion(latestPublishedVersion);
    } else if (activeHire.assignedJourneyVersion !== null) {
      setAssignVersion(activeHire.assignedJourneyVersion);
    }
  }, [activeHire, latestPublishedVersion]);

  const prog = summarizeProgress(activeHire);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const assigned = isHireAssigned(activeHire);
  const unassignedCount = state.hires.filter((h) => !isHireAssigned(h)).length;

  return (
    <div className="view-stack">
      <section className="hero-banner hero-ca">
        <div>
          <p className="eyebrow">HR 입사자 관리 · 배정 및 결과 확인</p>
          <h1>입사자 등록·최초 여정 배정·이수 결과</h1>
          <p className="muted">
            신규·미배정 입사자에게 최신 게시 여정(v{latestPublishedVersion})을
            최초 배정하고, 이미 배정된 입사자의 기존 스냅샷과 필수 분모는
            보존합니다(BR-04/07 · FR-021).
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/admin">
            운영 대시보드
          </Link>
          <Link className="btn btn-primary" to="/employee">
            선택 입사자 화면으로 이동
          </Link>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>입사자 선택 및 상세 교육 진행률</h2>
            <p className="muted">
              배정 대기 입사자 {unassignedCount}명 · 입사자를 선택하면 상세 이수
              결과와 배정 정책 상태를 바로 확인합니다.
            </p>
          </div>
          <span className="pill pill-info">
            최신 게시 여정: v{latestPublishedVersion}
          </span>
        </div>

        <div className="hire-selector-pills">
          {state.hires.map((h) => {
            const hAssigned = isHireAssigned(h);
            return (
              <button
                key={h.id}
                type="button"
                className={`btn btn-sm ${h.id === activeHire.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setActiveHire(h.id)}
              >
                {h.name}{" "}
                {hAssigned
                  ? `(v${h.assignedJourneyVersion} · ${summarizeProgress(h).percent}%)`
                  : "(미배정 · 최초 배정 대기)"}
              </button>
            );
          })}
        </div>

        <div className="sub-panel" style={{ marginBottom: 16 }}>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <strong>
                {activeHire.name} ({activeHire.code} · {activeHire.department})
              </strong>
              <p className="muted">
                {assigned
                  ? `배정 확정 여정 v${activeHire.assignedJourneyVersion} · 필수 ${prog.completedRequiredCount}/${prog.requiredCount} (${prog.percent}%) · 전체 ${prog.completedTotalCount}/${prog.totalCount} 완료`
                  : `아직 배정된 여정이 없습니다. 최신 게시 여정 v${latestPublishedVersion}을 최초 배정할 수 있습니다.`}
              </p>
            </div>
            {assigned ? (
              <span className="pill pill-brand">
                배정 스냅샷 고정 (v{activeHire.assignedJourneyVersion} · FR-021)
              </span>
            ) : (
              <span className="pill pill-success">
                최신 여정 v{latestPublishedVersion} 최초 배정 가능
              </span>
            )}
          </div>

          {assigned ? (
            <div className="snapshot-lock-box">
              <p className="muted">
                <strong>기존 배정 교체 차단 (BR-04/07 · FR-021):</strong> 이미
                여정 v{activeHire.assignedJourneyVersion}이 배정된 입사자는 예외
                승인 없이 배정 버전이나 필수 분모를 교체할 수 없습니다. 새 여정
                v{latestPublishedVersion}은 ‘미배정’ 입사자나 신규 등록
                입사자에게 최초 배정해 주세요.
              </p>
              <div className="hero-actions" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled
                >
                  기존 배정 교체 비활성화됨 (v
                  {activeHire.assignedJourneyVersion} 고정)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setHireSpaceEnabled(activeHire.id, !activeHire.spaceEnabled)
                  }
                >
                  2.5D 가상 회사 {activeHire.spaceEnabled ? "끄기" : "켜기"}{" "}
                  (스냅샷 유지)
                </button>
              </div>
            </div>
          ) : (
            <div className="form-stack" style={{ marginTop: 10 }}>
              <div className="two-col-inline">
                <label className="field">
                  <span>최초 배정할 게시 여정 (최신 버전 자동 선택)</span>
                  <select
                    value={assignVersion}
                    onChange={(e) => setAssignVersion(Number(e.target.value))}
                  >
                    {state.publishedJourneys.map((j) => (
                      <option key={j.version} value={j.version}>
                        v{j.version} · {j.title} (필수{" "}
                        {j.activities.filter((a) => a.required).length}개 / 전체{" "}
                        {j.activities.length}개)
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
              <div className="hero-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    assignJourneyToHire(
                      activeHire.id,
                      assignVersion,
                      assignSpace,
                    )
                  }
                >
                  선택 입사자에 최초 여정 v{assignVersion} 배정 확정
                </button>
              </div>
            </div>
          )}
        </div>

        {activeHire.assignedActivities.length === 0 ? (
          <div className="alert-banner alert-info">
            현재 선택된 입사자({activeHire.name})는 최초 여정 배정 대기
            상태입니다. 위에서 여정 v{latestPublishedVersion}을 배정하면 활동
            목록이 즉시 생성됩니다.
          </div>
        ) : (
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
        )}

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
                  <span
                    className={`pill ${
                      doc.reviewStatus === "approved"
                        ? "pill-success"
                        : doc.reviewStatus === "pending_review"
                          ? "pill-brand"
                          : doc.reviewStatus === "scan_failed" ||
                              doc.reviewStatus === "changes_requested"
                            ? "pill-warn"
                            : "pill-muted"
                    }`}
                  >
                    {reviewStatusLabel(doc.reviewStatus)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <details className="card collapsible-card">
        <summary className="collapsible-summary">
          <span>+ 신규 합성 입사자 등록 및 최초 배정 열기</span>
          <span className="pill pill-muted">
            최신 여정 v{latestPublishedVersion} 기본 선택
          </span>
        </summary>
        <form
          className="form-stack"
          style={{ marginTop: 14 }}
          onSubmit={(e) => {
            e.preventDefault();
            const parsedVer =
              newJourneyMode === "unassigned" ? null : Number(newJourneyMode);
            const res = registerSyntheticHire(
              newName,
              newRole,
              newDept,
              parsedVer,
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
              <span>최초 배정할 게시 여정</span>
              <select
                value={newJourneyMode}
                onChange={(e) => setNewJourneyMode(e.target.value)}
              >
                {state.publishedJourneys.map((j) => (
                  <option key={j.version} value={String(j.version)}>
                    v{j.version} · {j.title} ({j.activities.length}개 활동)
                  </option>
                ))}
                <option value="unassigned">
                  미배정 상태로 등록 (나중에 최초 배정)
                </option>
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
            합성 입사자 추가
          </button>
        </form>
      </details>
    </div>
  );
}
