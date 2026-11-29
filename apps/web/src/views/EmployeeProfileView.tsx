import { Link } from "react-router-dom";
import {
  currentStageLabel,
  docStatusBadgeClass,
  docStatusLabel,
  isHireAssigned,
  summarizePreboardingDocs,
  summarizeProgress,
} from "../demo/helpers";
import { SPACE_ROOMS } from "../demo/spaceMap";
import { useDemo } from "../demo/store";

export function EmployeeProfileView() {
  const { state, activeHire } = useDemo();
  const prog = summarizeProgress(activeHire);
  const assigned = isHireAssigned(activeHire);
  const docSummary = summarizePreboardingDocs(state, activeHire.id);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const completions = activeHire.assignedActivities
    .map((act) => ({ act, rec: activeHire.completions[act.id] }))
    .filter((entry) => Boolean(entry.rec));

  return (
    <div className="pb-editorial-section">
      {/* Editorial Profile Header */}
      <div className="pb-section-header em-profile-top">
        <div className="em-profile-head">
          <div className="em-avatar-lg" aria-hidden="true">
            {activeHire.name.slice(0, 1)}
          </div>
          <div>
            <span className="pb-eyebrow">
              {state.companyName} · {activeHire.code} ·{" "}
              {currentStageLabel(activeHire)}
            </span>
            <h1>{activeHire.name}</h1>
            <p>
              {activeHire.department} · {activeHire.roleTitle} · 입사 예정일{" "}
              {activeHire.startDate}
            </p>
          </div>
        </div>
        <div className="em-home-actions">
          <Link to="/employee/preboarding" className="btn btn-secondary btn-sm">
            입사 전 안내 보기
          </Link>
          <Link to="/employee/journey" className="btn btn-primary btn-sm">
            온보딩 여정 지도
          </Link>
        </div>
      </div>

      {/* Hairline Progress Metrics (non-boxy) */}
      <div className="pb-status-strip">
        <div>
          <span>필수 온보딩 진도</span>
          <strong>
            {assigned
              ? `${prog.percent}% (${prog.completedRequired}/${prog.requiredCount})`
              : "여정 배정 대기"}
          </strong>
        </div>
        <div>
          <span>완료한 학습 · OJT</span>
          <strong>
            {prog.completedTotal} / {prog.totalCount}건
          </strong>
        </div>
        <div>
          <span>탐험한 가상 오피스</span>
          <strong>
            {activeHire.discoveredSpaces.length} / {SPACE_ROOMS.length}곳
          </strong>
        </div>
        <div>
          <span>필수 입사 서류 승인</span>
          <strong>
            {docSummary.coreApproved} / {docSummary.coreTotal}건
          </strong>
        </div>
      </div>

      {/* Completions Table */}
      <section className="pb-block">
        <div className="pb-block-head">
          <h2>나의 학습 및 OJT 이수 기록</h2>
          <p>
            온보딩 여정 지도와 2.5D 가상 오피스에서 완료한 모든 활동이 통합
            기록됩니다.
          </p>
        </div>

        {completions.length === 0 ? (
          <p className="pb-muted-line">
            아직 완료한 학습 기록이 없습니다. 온보딩 여정 지도에서 첫 활동을
            시작해 보세요.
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
                        className={`pill ${act.required ? "pill-brand" : "pill-neutral"}`}
                      >
                        {act.required ? "필수" : "선택"}
                      </span>
                    </td>
                    <td>
                      {rec?.channel === "space"
                        ? "2.5D 가상 오피스"
                        : "온보딩 여정"}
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

      {/* Documents Summary */}
      <section className="pb-block">
        <div className="pb-block-head">
          <h2>입사 서류 현황</h2>
          <p>담당자: {activeHire.hrContactName}</p>
        </div>
        <div className="pb-hairline-list">
          {hireDocs.map((doc) => (
            <div key={doc.id} className="pb-hairline-row em-act-row">
              <div className="em-act-info">
                <div className="pb-doc-title-line">
                  <strong>{doc.title}</strong>
                  <span className="pill pill-neutral">
                    {doc.category === "core" ? "필수" : "조건부"}
                  </span>
                </div>
                <p>
                  담당: {doc.ownerLabel} · 기한: {doc.dueLabel}
                </p>
              </div>
              <span className={`pill ${docStatusBadgeClass(doc.reviewStatus)}`}>
                {docStatusLabel(doc.reviewStatus)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
