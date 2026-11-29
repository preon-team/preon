import { useState } from "react";
import { isHireAssigned, summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminOjtView() {
  const { state } = useDemo();
  const [ojtFilter, setOjtFilter] = useState<"all" | "phase1" | "catalog_only">(
    "all",
  );

  const filteredOjt = state.ojtCatalog.filter((entry) => {
    if (ojtFilter === "phase1") return entry.phase1Target;
    if (ojtFilter === "catalog_only") return !entry.phase1Target;
    return true;
  });

  const assignedHires = state.hires.filter(isHireAssigned);

  return (
    <div className="biz-stack">
      <section className="biz-page-header">
        <div>
          <h1>학습 및 공통 OJT 현황</h1>
          <p className="muted">
            입사자별 교육·OJT 이수 현황과 공통 직무 OJT 28개 카탈로그(Phase 1
            활성 3종)를 관리합니다.
          </p>
        </div>
      </section>

      <section className="biz-card">
        <h2>입사자별 학습 · OJT 이수 매트릭스</h2>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>입사자</th>
                <th>여정 버전</th>
                <th>필수 이수</th>
                <th>OJT-01</th>
                <th>OJT-16</th>
                <th>OJT-27</th>
              </tr>
            </thead>
            <tbody>
              {assignedHires.map((hire) => {
                const prog = summarizeProgress(hire);
                const statusForOjt = (code: string) => {
                  const act = hire.assignedActivities.find(
                    (a) => a.ojtCode === code,
                  );
                  if (!act) return { label: "미배정", cls: "pill-muted" };
                  if (hire.completions[act.id]) {
                    return { label: "완료", cls: "pill-success" };
                  }
                  return { label: "진행 예정", cls: "pill-warn" };
                };
                const s01 = statusForOjt("OJT-01");
                const s16 = statusForOjt("OJT-16");
                const s27 = statusForOjt("OJT-27");
                return (
                  <tr key={hire.id}>
                    <td>
                      <strong>{hire.name}</strong>
                      <div className="table-sub">{hire.department}</div>
                    </td>
                    <td>v{hire.assignedJourneyVersion}</td>
                    <td className="tabular-num">
                      {prog.completedRequiredCount}/{prog.requiredCount} (
                      {prog.percent}%)
                    </td>
                    <td>
                      <span className={`pill ${s01.cls}`}>{s01.label}</span>
                    </td>
                    <td>
                      <span className={`pill ${s16.cls}`}>{s16.label}</span>
                    </td>
                    <td>
                      <span className={`pill ${s27.cls}`}>{s27.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="biz-card">
        <div className="card-header">
          <div>
            <h2>공통 OJT 카탈로그 28종</h2>
            <p className="muted">
              OJT-01·16·27은 기업 승인·게시본이 있을 때 온보딩 여정에 배정할 수
              있으며, 나머지 25종은 카탈로그 조회 전용입니다.
            </p>
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className={`btn btn-sm ${ojtFilter === "all" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOjtFilter("all")}
            >
              전체 28종
            </button>
            <button
              type="button"
              className={`btn btn-sm ${ojtFilter === "phase1" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOjtFilter("phase1")}
            >
              Phase 1 활성 3종
            </button>
            <button
              type="button"
              className={`btn btn-sm ${ojtFilter === "catalog_only" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setOjtFilter("catalog_only")}
            >
              카탈로그 전용 25종
            </button>
          </div>
        </div>

        <div className="ojt-grid">
          {filteredOjt.map((entry) => (
            <div key={entry.code} className="sub-panel">
              <div className="mission-item-badges">
                <span className="pill pill-accent">{entry.code}</span>
                {entry.phase1Target ? (
                  <span className="pill pill-success">배정 가능 (게시됨)</span>
                ) : (
                  <span className="pill pill-muted">카탈로그 전용</span>
                )}
              </div>
              <strong>{entry.title}</strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
