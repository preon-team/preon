import { useEffect, useState } from "react";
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

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "assigned" | "unassigned">(
    "all",
  );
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

  const filteredHires = state.hires.filter((h) => {
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      h.name.toLowerCase().includes(q) ||
      h.department.toLowerCase().includes(q) ||
      h.code.toLowerCase().includes(q);
    if (!matchesQ) return false;
    if (filter === "assigned") return isHireAssigned(h);
    if (filter === "unassigned") return !isHireAssigned(h);
    return true;
  });

  const prog = summarizeProgress(activeHire);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const assigned = isHireAssigned(activeHire);

  return (
    <div className="biz-stack">
      <section className="biz-page-header">
        <div>
          <h1>입사자 관리 및 여정 배정</h1>
          <p className="muted">
            미배정 입사자에게 최신 게시 여정(v{latestPublishedVersion})을 최초
            배정하고, 입사자별 진행률과 서류·계약 상태를 관리합니다.
          </p>
        </div>
        <span className="pill pill-info">
          최신 게시 여정: v{latestPublishedVersion}
        </span>
      </section>

      <div className="biz-master-detail">
        <section className="biz-card biz-master-pane">
          <div className="form-stack" style={{ marginBottom: 12 }}>
            <input
              type="search"
              className="biz-search-input"
              placeholder="입사자 이름·부서 검색..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="입사자 목록 검색"
            />
            <div className="biz-filter-chips">
              {(
                [
                  ["all", `전체 (${state.hires.length})`],
                  [
                    "assigned",
                    `배정 완료 (${state.hires.filter(isHireAssigned).length})`,
                  ],
                  [
                    "unassigned",
                    `배정 대기 (${state.hires.filter((h) => !isHireAssigned(h)).length})`,
                  ],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-sm ${filter === key ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ul className="biz-list-stack">
            {filteredHires.map((h) => {
              const hAssigned = isHireAssigned(h);
              const hProg = summarizeProgress(h);
              return (
                <li key={h.id}>
                  <button
                    type="button"
                    className={`biz-list-row ${h.id === activeHire.id ? "biz-list-row-active" : ""}`}
                    onClick={() => setActiveHire(h.id)}
                  >
                    <div>
                      <strong>{h.name}</strong>
                      <div className="table-sub">
                        {h.department} · {h.roleTitle}
                      </div>
                    </div>
                    <span
                      className={`pill ${hAssigned ? "pill-brand" : "pill-warn"}`}
                    >
                      {hAssigned
                        ? `v${h.assignedJourneyVersion} · ${hProg.percent}%`
                        : "배정 대기"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="biz-card biz-detail-pane">
          <div className="card-header">
            <div>
              <h2>
                {activeHire.name} ({activeHire.code})
              </h2>
              <p className="muted">
                {activeHire.department} · {activeHire.roleTitle} · 입사일{" "}
                {activeHire.startDate}
              </p>
            </div>
            {assigned ? (
              <span className="pill pill-brand">
                배정 스냅샷 고정 (v{activeHire.assignedJourneyVersion})
              </span>
            ) : (
              <span className="pill pill-success">
                최신 여정 v{latestPublishedVersion} 최초 배정 가능
              </span>
            )}
          </div>

          <div className="sub-panel" style={{ marginBottom: 16 }}>
            {assigned ? (
              <div>
                <p className="muted">
                  <strong>배정 버전 보호 정책:</strong> 이미 여정 v
                  {activeHire.assignedJourneyVersion}이 배정된 입사자는 예외
                  승인 없이 기존 배정 버전이나 필수 활동 분모를 교체할 수
                  없습니다. 새 여정 v{latestPublishedVersion}은 배정 대기 중인
                  입사자나 신규 등록 대상에게 배정해 주세요.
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
                      setHireSpaceEnabled(
                        activeHire.id,
                        !activeHire.spaceEnabled,
                      )
                    }
                  >
                    2.5D 가상 오피스 {activeHire.spaceEnabled ? "끄기" : "켜기"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="form-stack">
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
                          {j.activities.filter((a) => a.required).length}개 /
                          전체 {j.activities.length}개)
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
                    <span>2.5D 가상 오피스 활성</span>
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

          <h3>
            온보딩 활동 진행 현황 ({prog.completedRequiredCount}/
            {prog.requiredCount} 필수 · {prog.percent}%)
          </h3>
          {activeHire.assignedActivities.length === 0 ? (
            <div className="alert-banner alert-info">
              최초 여정 배정 대기 상태입니다. 위에서 여정 v
              {latestPublishedVersion}을 배정하면 상세 활동 표가 생성됩니다.
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>단계</th>
                    <th>구분</th>
                    <th>활동명</th>
                    <th>오피스 구역</th>
                    <th>이수 상태</th>
                    <th>경로 · 시도</th>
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
                            ? `${rec.channel === "space" ? "가상 오피스" : "일반 여정"} · ${rec.attempts}회`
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
              <h3>입사 준비 & 전자계약 확인</h3>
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
                            ? "열람됨 · HR 확인 대기"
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
      </div>

      <details className="biz-card collapsible-card">
        <summary className="collapsible-summary">
          <span>+ 신규 입사자 등록 및 최초 배정</span>
          <span className="pill pill-muted">
            최신 여정 v{latestPublishedVersion} 기본 선택
          </span>
        </summary>
        <form
          className="form-stack"
          style={{ marginTop: 14 }}
          onSubmit={async (e) => {
            e.preventDefault();
            const parsedVer =
              newJourneyMode === "unassigned" ? null : Number(newJourneyMode);
            const res = await registerSyntheticHire(
              newName,
              newRole,
              newDept,
              parsedVer,
              newSpaceEnabled,
            );
            if (res.ok) setNewName("");
          }}
        >
          <div className="two-col-inline">
            <label className="field">
              <span>이름</span>
              <input
                type="text"
                value={newName}
                placeholder="예: 정다은"
                onChange={(e) => setNewName(e.target.value)}
              />
            </label>
            <label className="field">
              <span>직무</span>
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              />
            </label>
          </div>
          <div className="two-col-inline">
            <label className="field">
              <span>부서</span>
              <input
                type="text"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
              />
            </label>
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
                  배정 대기 상태로 등록 (나중에 배정)
                </option>
              </select>
            </label>
          </div>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={newSpaceEnabled}
              onChange={(e) => setNewSpaceEnabled(e.target.checked)}
            />
            <span>2.5D 가상 오피스 모듈 활성</span>
          </label>
          <div>
            <button type="submit" className="btn btn-primary">
              신규 입사자 등록
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}
