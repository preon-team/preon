import { Link, useNavigate } from "react-router-dom";
import {
  isHireAssigned,
  nextRecommendedActivity,
  summarizeProgress,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminDashboardView() {
  const { state, setActiveHire } = useDemo();
  const navigate = useNavigate();

  const publishedContents = state.contents.filter(
    (c) => c.status === "published",
  ).length;
  const pendingDocs = state.documents.filter(
    (d) => d.reviewStatus === "pending_review",
  ).length;
  const assignedHires = state.hires.filter(isHireAssigned);
  const avgProgress = assignedHires.length
    ? Math.round(
        assignedHires.reduce(
          (sum, hire) => sum + summarizeProgress(hire).percent,
          0,
        ) / assignedHires.length,
      )
    : 0;

  return (
    <div className="view-stack">
      <section className="hero-banner hero-ca">
        <div>
          <p className="eyebrow">
            HR 관리자 워크스페이스 · {state.companyName}
          </p>
          <h1>온보딩 운영 현황 대시보드</h1>
          <p className="muted">
            최신 게시 여정 v{state.publishedJourneys[0]?.version ?? 1} · 입사자{" "}
            {state.hires.length}명(배정 완료 {assignedHires.length}명)의
            학습·서류·가상 회사 진행 상황을 실시간 합성 데이터로 확인합니다.
          </p>
        </div>
        <div className="hero-actions">
          <Link className="btn btn-secondary" to="/admin/studio">
            AI 콘텐츠 제작
          </Link>
          <Link className="btn btn-primary" to="/admin/journey">
            여정 편집·게시
          </Link>
        </div>
      </section>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">배정 입사자 평균 필수 이수율</span>
          <strong className="kpi-value">{avgProgress}%</strong>
          <span className="kpi-sub">BR-09 · 인사평가 지표로 사용하지 않음</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">서류 검수 대기</span>
          <strong className="kpi-value">{pendingDocs}건</strong>
          <span className="kpi-sub">
            <Link to="/admin/documents">검수 데스크 바로가기 →</Link>
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">게시된 교육·OJT</span>
          <strong className="kpi-value">{publishedContents}종</strong>
          <span className="kpi-sub">
            공통 카탈로그 28개 중 Phase 1 대상 3개 포함
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">게시된 여정 버전</span>
          <strong className="kpi-value">
            v{state.publishedJourneys[0]?.version ?? 1}
          </strong>
          <span className="kpi-sub">기존 입사자 이수 스냅샷 자동 보존</span>
        </div>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>입사자별 온보딩 진행 현황</h2>
            <p className="muted">
              입사자 화면에서 미션을 완료하거나 서류를 제출하면 이 표에 즉시
              반영됩니다.
            </p>
          </div>
          <Link className="btn btn-secondary btn-sm" to="/admin/hires">
            배정·결과 상세 관리
          </Link>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>입사자 (합성)</th>
                <th>배정 여정</th>
                <th>가상 회사</th>
                <th>필수 진행률</th>
                <th>서류 상태</th>
                <th>다음 권장 미션</th>
                <th>동작</th>
              </tr>
            </thead>
            <tbody>
              {state.hires.map((hire) => {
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
                        `v${hire.assignedJourneyVersion}`
                      ) : (
                        <span className="pill pill-info">배정 대기</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`pill ${hire.spaceEnabled ? "pill-success" : "pill-muted"}`}
                      >
                        {hire.spaceEnabled ? "2.5D 활성" : "일반 학습"}
                      </span>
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
                        ? "여정 최초 배정 필요"
                        : nextAct
                          ? nextAct.title
                          : "모든 활동 완료"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setActiveHire(hire.id);
                          navigate("/admin/hires");
                        }}
                      >
                        {assigned ? "결과 보기" : "최초 배정"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>실시간 시연 활동 로그 (합성 감사 기록)</h2>
            <p className="muted">
              원문·비밀정보·실제 개인정보 없이 행위·결과 메타데이터만
              기록합니다.
            </p>
          </div>
        </div>
        <ul className="audit-list">
          {state.auditLogs.slice(0, 8).map((log) => (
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
