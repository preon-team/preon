import { Link } from "react-router-dom";
import {
  currentStageLabel,
  isHireAssigned,
  reviewStatusLabel,
  summarizeProgress,
} from "../demo/helpers";
import { SPACE_ROOMS } from "../demo/spaceMap";
import { useDemo } from "../demo/store";

export function EmployeeProfileView() {
  const { state, activeHire } = useDemo();
  const prog = summarizeProgress(activeHire);
  const assigned = isHireAssigned(activeHire);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const approvedDocs = hireDocs.filter(
    (d) => d.reviewStatus === "approved",
  ).length;
  const completions = activeHire.assignedActivities
    .map((act) => ({ act, rec: activeHire.completions[act.id] }))
    .filter((entry) => Boolean(entry.rec));

  return (
    <div className="em-stack">
      <section className="em-page-hero">
        <div className="em-profile-head">
          <div className="em-avatar-lg" aria-hidden="true">
            {activeHire.name.slice(0, 1)}
          </div>
          <div>
            <p className="eyebrow">
              {state.companyName} · {activeHire.code}
            </p>
            <h1>{activeHire.name}</h1>
            <p className="muted">
              {activeHire.department} · {activeHire.roleTitle} · 입사일{" "}
              {activeHire.startDate}
            </p>
          </div>
        </div>
        <div className="em-schedule-chip">
          <span>현재 온보딩 단계</span>
          <strong>{currentStageLabel(activeHire)}</strong>
        </div>
      </section>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">필수 온보딩 진행률</span>
          <strong className="kpi-value">{prog.percent}%</strong>
          <span className="kpi-sub">
            {assigned
              ? `${prog.completedRequiredCount}/${prog.requiredCount} 필수 완료`
              : "여정 배정 대기"}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">완료한 학습 · OJT</span>
          <strong className="kpi-value">{prog.completedTotalCount}건</strong>
          <span className="kpi-sub">전체 배정 {prog.totalCount}건 중</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">탐험한 오피스 공간</span>
          <strong className="kpi-value">
            {activeHire.discoveredSpaces.length}/{SPACE_ROOMS.length}곳
          </strong>
          <span className="kpi-sub">2.5D 가상 오피스 발견 기록</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">입사 서류 승인</span>
          <strong className="kpi-value">
            {approvedDocs}/{hireDocs.length}건
          </strong>
          <span className="kpi-sub">담당자: {activeHire.hrContactName}</span>
        </div>
      </div>

      <section className="em-card">
        <div className="card-header">
          <div>
            <h2>나의 학습 및 OJT 이수 기록</h2>
            <p className="muted">
              일반 여정과 2.5D 가상 오피스에서 완료한 모든 활동이 통합
              기록됩니다.
            </p>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/employee/journey">
            여정으로 이동
          </Link>
        </div>

        {completions.length === 0 ? (
          <p className="muted">
            아직 완료한 학습 기록이 없습니다. 첫 번째 온보딩 활동을 시작해
            보세요!
          </p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>활동명</th>
                  <th>구분</th>
                  <th>진입 경로</th>
                  <th>완료 시각</th>
                  <th>시도 횟수</th>
                </tr>
              </thead>
              <tbody>
                {completions.map(({ act, rec }) => (
                  <tr key={act.id}>
                    <td>
                      <strong>{act.title}</strong>
                    </td>
                    <td>
                      <span
                        className={`pill ${act.required ? "pill-brand" : "pill-muted"}`}
                      >
                        {act.required ? "필수" : "선택"}
                      </span>
                    </td>
                    <td>
                      {rec?.channel === "space"
                        ? "2.5D 가상 오피스"
                        : "일반 여정"}
                    </td>
                    <td className="tabular-num">{rec?.completedAt}</td>
                    <td className="tabular-num">{rec?.attempts}회</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="em-card">
        <h2>제출 서류 요약</h2>
        <ul className="simple-list">
          {hireDocs.map((doc) => (
            <li key={doc.id} className="checklist-admin-row">
              <div>
                <strong>{doc.title}</strong>
                <span className="muted" style={{ marginLeft: 8 }}>
                  기한: {doc.dueLabel}
                </span>
              </div>
              <span
                className={`pill ${
                  doc.reviewStatus === "approved"
                    ? "pill-success"
                    : doc.reviewStatus === "pending_review"
                      ? "pill-brand"
                      : "pill-warn"
                }`}
              >
                {reviewStatusLabel(doc.reviewStatus)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
