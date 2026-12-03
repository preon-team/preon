import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  isAdminConfirmedPolicy,
  isHireAssigned,
  nextRecommendedActivity,
  resolveActivityMeta,
  reviewStatusLabel,
  summarizeCohort,
  summarizeProgress,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminDashboardView() {
  const { state, setActiveHire } = useDemo();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "in_progress" | "unassigned" | "done"
  >("all");

  const assignedHires = state.hires.filter(isHireAssigned);
  const unassignedHires = state.hires.filter((h) => !isHireAssigned(h));
  const incompleteRequiredCount = assignedHires.filter(
    (h) => !summarizeProgress(h).completedAllRequired,
  ).length;
  const avgProgress = assignedHires.length
    ? Math.round(
        assignedHires.reduce(
          (sum, hire) => sum + summarizeProgress(hire).percent,
          0,
        ) / assignedHires.length,
      )
    : 0;

  const urgentDocs = state.documents.filter(
    (d) =>
      d.reviewStatus === "pending_review" || d.reviewStatus === "scan_failed",
  );
  const waitingContracts = state.hires.flatMap((hire) =>
    hire.checklist
      .filter(
        (item) =>
          item.kind === "external_contract" &&
          item.contractVisited &&
          !item.hrConfirmed,
      )
      .map((item) => ({ hire, item })),
  );
  const pendingAttendanceItems = assignedHires.flatMap((hire) =>
    hire.assignedActivities
      .filter((act) => {
        const meta = resolveActivityMeta(act);
        return (
          isAdminConfirmedPolicy(meta.completionPolicy) &&
          !hire.completions[act.id]
        );
      })
      .map((act) => ({ hire, act })),
  );

  const totalActionItems =
    urgentDocs.length +
    waitingContracts.length +
    unassignedHires.length +
    pendingAttendanceItems.length;

  const filteredHires = state.hires.filter((hire) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      hire.name.toLowerCase().includes(q) ||
      hire.department.toLowerCase().includes(q) ||
      hire.roleTitle.toLowerCase().includes(q) ||
      hire.code.toLowerCase().includes(q);
    if (!matchesQuery) return false;
    const assigned = isHireAssigned(hire);
    const prog = summarizeProgress(hire);
    if (statusFilter === "unassigned") return !assigned;
    if (statusFilter === "done") return assigned && prog.percent === 100;
    if (statusFilter === "in_progress") return assigned && prog.percent < 100;
    return true;
  });

  return (
    <div className="biz-stack">
      <div className="v4-pagehead">
        <div>
          <h1>온보딩 운영 대시보드</h1>
          <p className="v4-pagehead-sub">
            기수별 온보딩 진행 현황, 교육 배정 대기, 오프라인 출석 확인 및 서류
            검수 업무를 실시간으로 관리합니다.
          </p>
        </div>
        <div className="v4-actions-bar">
          <Link className="v4-btn" to="/admin/spaces">
            가상 공간 관리
          </Link>
          <Link className="v4-btn" to="/admin/schedule">
            일정 · 출석 확인
          </Link>
          <Link className="v4-btn v4-btn-primary" to="/admin/journey">
            온보딩 프로그램 편집
          </Link>
        </div>
      </div>

      {/* 4 Real-State KPI Cards (Zero unmeasured ROI / HR time-saved metrics) */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">지금 처리할 운영 업무</span>
          <strong className="kpi-value">{totalActionItems}건</strong>
          <span className="kpi-sub">
            서류 {urgentDocs.length} · 출석 확인 {pendingAttendanceItems.length}{" "}
            · 미배정 {unassignedHires.length}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">배정 입사자 평균 필수 진도</span>
          <strong className="kpi-value">{avgProgress}%</strong>
          <span className="kpi-sub">
            배정 {assignedHires.length}명 중 필수 미완료{" "}
            {incompleteRequiredCount}명 · 평가 미연계
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">출석 · 과제 확인 대기</span>
          <strong className="kpi-value">
            {pendingAttendanceItems.length}건
          </strong>
          <span className="kpi-sub">오프라인 교육·팀 미팅·과제 검토 기준</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">운영 중인 프로그램 · 기수</span>
          <strong className="kpi-value">
            v{state.publishedJourneys[0]?.version ?? 1} · {state.cohorts.length}
            기수
          </strong>
          <span className="kpi-sub">
            등록 프로그램 {state.programs.length}개 · 기존 스냅샷 보존
          </span>
        </div>
      </div>

      {/* Cohort Progress Summary */}
      <section className="v4-panel">
        <header className="v4-panelhead">
          <div>
            <div className="v4-eyebrow">Cohort Overview</div>
            <h2>기수별 온보딩 진행 현황</h2>
          </div>
          <Link to="/admin/hires" className="v4-btn v4-btn-compact">
            입사자 및 기수 관리 →
          </Link>
        </header>
        <div className="v4-pad">
          <div className="table-scroll">
            <table className="v4-table">
              <thead>
                <tr>
                  <th>기수명</th>
                  <th>입사 예정일</th>
                  <th>상태</th>
                  <th>배정 / 전체</th>
                  <th>평균 필수 진도</th>
                </tr>
              </thead>
              <tbody>
                {state.cohorts.map((cohort) => {
                  const sum = summarizeCohort(cohort, state.hires);
                  return (
                    <tr key={cohort.id}>
                      <td>
                        <strong>{cohort.name}</strong>
                      </td>
                      <td>{cohort.startDate}</td>
                      <td>
                        <span
                          className={`v4-badge ${
                            cohort.status === "active"
                              ? "v4-badge-blue"
                              : "v4-badge-green"
                          }`}
                        >
                          {cohort.status === "active" ? "진행 중" : "종료"}
                        </span>
                      </td>
                      <td className="tabular-num">
                        {sum.assignedCount} / {sum.total}명 (대기{" "}
                        {sum.pendingCount}명)
                      </td>
                      <td className="tabular-num">{sum.avgProgress}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Action Queue */}
      <section className="biz-card">
        <div className="card-header">
          <div>
            <h2>지금 처리해야 할 업무</h2>
            <p className="muted">
              서류 검수, 오프라인 출석 확인, 계약 확인 및 최초 프로그램 배정
              대기 항목입니다.
            </p>
          </div>
        </div>

        {totalActionItems === 0 ? (
          <p className="muted">현재 즉시 처리해야 할 대기 업무가 없습니다.</p>
        ) : (
          <ul className="biz-action-queue">
            {pendingAttendanceItems.slice(0, 4).map(({ hire, act }) => (
              <li key={`att-${hire.id}-${act.id}`} className="biz-queue-row">
                <div>
                  <span className="pill pill-success">출석·검토 확인 대기</span>
                  <strong>
                    {hire.name} · {act.title} (배정 v
                    {hire.assignedJourneyVersion})
                  </strong>
                </div>
                <Link className="btn btn-secondary btn-sm" to="/admin/schedule">
                  출석 확인
                </Link>
              </li>
            ))}

            {urgentDocs.map((doc) => {
              const hire = state.hires.find((h) => h.id === doc.hireId);
              return (
                <li key={doc.id} className="biz-queue-row">
                  <div>
                    <span
                      className={`pill ${
                        doc.reviewStatus === "scan_failed"
                          ? "pill-warn"
                          : "pill-brand"
                      }`}
                    >
                      {reviewStatusLabel(doc.reviewStatus)}
                    </span>
                    <strong>
                      {hire?.name ?? doc.hireId} · {doc.title} (v
                      {doc.latestReceivedVersion})
                    </strong>
                  </div>
                  <Link
                    className="btn btn-secondary btn-sm"
                    to="/admin/documents"
                  >
                    검수 열기
                  </Link>
                </li>
              );
            })}

            {waitingContracts.map(({ hire, item }) => (
              <li key={`${hire.id}-${item.id}`} className="biz-queue-row">
                <div>
                  <span className="pill pill-info">계약 체결 확인 대기</span>
                  <strong>
                    {hire.name} · {item.label} (링크 열람 완료)
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    void setActiveHire(hire.id);
                    navigate("/admin/hires");
                  }}
                >
                  체결 확인
                </button>
              </li>
            ))}

            {unassignedHires.map((hire) => (
              <li key={hire.id} className="biz-queue-row">
                <div>
                  <span className="pill pill-warn">프로그램 배정 대기</span>
                  <strong>
                    {hire.name} ({hire.department} · {hire.roleTitle})
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    void setActiveHire(hire.id);
                    navigate("/admin/hires");
                  }}
                >
                  프로그램 배정
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Individual Hire Status Table */}
      <section className="biz-card">
        <div className="card-header">
          <div>
            <h2>입사자별 적응 현황</h2>
            <p className="muted">
              입사자 서비스에서 완료한 학습과 담당자 출석 확인 결과가 실시간으로
              반영됩니다.
            </p>
          </div>
          <div className="biz-filter-bar">
            <input
              type="search"
              className="biz-search-input"
              placeholder="이름, 부서, 직무 검색..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="입사자 검색"
            />
            <div className="biz-filter-chips">
              {(
                [
                  ["all", "전체"],
                  ["in_progress", "진행 중"],
                  ["unassigned", "배정 대기"],
                  ["done", "완료"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn btn-sm ${statusFilter === key ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>입사자</th>
                <th>배정 프로그램</th>
                <th>필수 진행률</th>
                <th>입사 서류</th>
                <th>다음 예정 활동</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {filteredHires.map((hire) => {
                const assigned = isHireAssigned(hire);
                const prog = summarizeProgress(hire);
                const nextAct = nextRecommendedActivity(hire);
                const docs = state.documents.filter(
                  (d) => d.hireId === hire.id,
                );
                const approvedCount = docs.filter(
                  (d) => d.reviewStatus === "approved",
                ).length;
                const pendingCount = docs.filter(
                  (d) => d.reviewStatus === "pending_review",
                ).length;

                return (
                  <tr key={hire.id}>
                    <td>
                      <strong>{hire.name}</strong>
                      <div className="table-sub">
                        {hire.department} · {hire.roleTitle}
                      </div>
                    </td>
                    <td>
                      {assigned ? (
                        <span className="pill pill-muted">
                          v{hire.assignedJourneyVersion}
                        </span>
                      ) : (
                        <span className="pill pill-info">배정 대기</span>
                      )}
                    </td>
                    <td>
                      {assigned ? (
                        <div className="progress-inline">
                          <div className="progress-track" aria-hidden="true">
                            <div
                              className="progress-fill"
                              style={{ width: `${prog.percent}%` }}
                            />
                          </div>
                          <span className="tabular-num">
                            {prog.completedRequiredCount}/{prog.requiredCount} (
                            {prog.percent}%)
                          </span>
                        </div>
                      ) : (
                        <span className="muted">최초 배정 전</span>
                      )}
                    </td>
                    <td>
                      승인 {approvedCount}/{docs.length}
                      {pendingCount > 0 && (
                        <span
                          className="pill pill-warn"
                          style={{ marginLeft: 6 }}
                        >
                          검수대기 {pendingCount}
                        </span>
                      )}
                    </td>
                    <td>
                      {!assigned
                        ? "최초 여정 배정 필요"
                        : nextAct
                          ? nextAct.title
                          : "모든 활동 완료"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          void setActiveHire(hire.id);
                          navigate("/admin/hires");
                        }}
                      >
                        {assigned ? "상세 보기" : "배정하기"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="biz-card">
        <h2>최근 운영 활동 기록</h2>
        <ul className="audit-list">
          {state.auditLogs.slice(0, 10).map((log) => (
            <li key={log.id} className="audit-item">
              <span className="audit-time tabular-num">{log.timestamp}</span>
              <span
                className={`pill ${log.actorRole === "CA" ? "pill-brand" : "pill-success"}`}
              >
                {log.actorRole === "CA" ? "HR" : "입사자"}
              </span>
              <strong>{log.action}</strong>
              <span className="muted">
                {log.actorName} — {log.detail}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
