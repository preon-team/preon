import { useMemo, useState } from "react";
import {
  activityTypeLabel,
  isHireAssigned,
  resolveActivityMeta,
  summarizeProgress,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

export function AdminOjtView() {
  const { state } = useDemo();
  const [cohortFilter, setCohortFilter] = useState<string>("all");
  const [hireQuery, setHireQuery] = useState<string>("");
  const [ojtFilter, setOjtFilter] = useState<"all" | "phase1" | "catalog_only">(
    "all",
  );

  const filteredOjt = state.ojtCatalog.filter((entry) => {
    if (ojtFilter === "phase1") return entry.phase1Target;
    if (ojtFilter === "catalog_only") return !entry.phase1Target;
    return true;
  });

  const scopedHires = useMemo(() => {
    const cohort =
      cohortFilter === "all"
        ? null
        : state.cohorts.find((c) => c.id === cohortFilter);
    const idSet = cohort ? new Set(cohort.hireIds) : null;
    const q = hireQuery.trim().toLowerCase();
    return state.hires.filter((h) => {
      if (!isHireAssigned(h)) return false;
      if (idSet && !idSet.has(h.id)) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.department.toLowerCase().includes(q) ||
        h.roleTitle.toLowerCase().includes(q)
      );
    });
  }, [cohortFilter, hireQuery, state.cohorts, state.hires]);

  return (
    <div className="biz-stack">
      <div className="v4-pagehead">
        <div>
          <h1>학습 및 OJT 현황</h1>
          <p className="v4-pagehead-sub">
            기수별·입사자별 온라인 교육, 가상 대강의장, 오프라인 출석 및 실무
            OJT 이수 현황과 공통 OJT 28종 카탈로그를 확인합니다.
          </p>
        </div>
        <div className="v4-actions-bar">
          <select
            aria-label="기수별 필터"
            className="v4-select"
            style={{ width: 210 }}
            value={cohortFilter}
            onChange={(e) => setCohortFilter(e.target.value)}
          >
            <option value="all">전체 기수</option>
            {state.cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="search"
            className="v4-input"
            style={{ width: 190 }}
            placeholder="입사자 이름·부서 검색..."
            value={hireQuery}
            onChange={(e) => setHireQuery(e.target.value)}
            aria-label="입사자 검색"
          />
        </div>
      </div>

      <section className="v4-panel">
        <header className="v4-panelhead">
          <div>
            <div className="v4-eyebrow">Completion Matrix</div>
            <h2>입사자별 전체 활동 · OJT 이수 현황 ({scopedHires.length}명)</h2>
          </div>
        </header>
        <div className="v4-pad">
          <div className="table-scroll">
            <table className="v4-table">
              <thead>
                <tr>
                  <th>입사자</th>
                  <th>여정 버전</th>
                  <th>필수 이수</th>
                  <th>대강의장 · 온라인</th>
                  <th>오프라인 · 미팅</th>
                  <th>OJT-01</th>
                  <th>OJT-16</th>
                  <th>OJT-27</th>
                </tr>
              </thead>
              <tbody>
                {scopedHires.map((hire) => {
                  const prog = summarizeProgress(hire);
                  const countByTone = (tone: "online" | "offline") => {
                    const matched = hire.assignedActivities.filter(
                      (a) => resolveActivityMeta(a).categoryTone === tone,
                    );
                    const done = matched.filter((a) =>
                      Boolean(hire.completions[a.id]),
                    ).length;
                    return { done, total: matched.length };
                  };
                  const onStat = countByTone("online");
                  const offStat = countByTone("offline");

                  const statusForOjt = (code: string) => {
                    const act = hire.assignedActivities.find(
                      (a) => a.ojtCode === code,
                    );
                    if (!act) return { label: "미배정", cls: "" };
                    if (hire.completions[act.id]) {
                      return { label: "완료", cls: "v4-badge-green" };
                    }
                    return { label: "진행 예정", cls: "v4-badge-amber" };
                  };
                  const s01 = statusForOjt("OJT-01");
                  const s16 = statusForOjt("OJT-16");
                  const s27 = statusForOjt("OJT-27");

                  return (
                    <tr key={hire.id}>
                      <td>
                        <strong>{hire.name}</strong>
                        <div style={{ fontSize: 11.5, color: "#586c7d" }}>
                          {hire.department}
                        </div>
                      </td>
                      <td>
                        <span className="v4-badge v4-badge-blue">
                          v{hire.assignedJourneyVersion}
                        </span>
                      </td>
                      <td className="tabular-num">
                        <strong>
                          {prog.completedRequiredCount}/{prog.requiredCount} (
                          {prog.percent}%)
                        </strong>
                      </td>
                      <td className="tabular-num">
                        {onStat.done}/{onStat.total}건
                      </td>
                      <td className="tabular-num">
                        {offStat.total > 0
                          ? `${offStat.done}/${offStat.total}건`
                          : "없음"}
                      </td>
                      <td>
                        <span className={`v4-badge ${s01.cls}`}>
                          {s01.label}
                        </span>
                      </td>
                      <td>
                        <span className={`v4-badge ${s16.cls}`}>
                          {s16.label}
                        </span>
                      </td>
                      <td>
                        <span className={`v4-badge ${s27.cls}`}>
                          {s27.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Recent Activity Breakdown by Activity Type */}
      <section className="v4-panel">
        <header className="v4-panelhead">
          <div>
            <div className="v4-eyebrow">Activity Type Breakdown</div>
            <h2>배정 활동 유형별 완료 현황</h2>
          </div>
        </header>
        <div className="v4-pad">
          {scopedHires.length === 0 ? (
            <p className="muted">표시할 배정 입사자가 없습니다.</p>
          ) : (
            <div className="table-scroll">
              <table className="v4-table">
                <thead>
                  <tr>
                    <th>입사자</th>
                    <th>활동명</th>
                    <th>유형</th>
                    <th>이수 상태</th>
                    <th>반영 경로</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedHires.flatMap((hire) =>
                    hire.assignedActivities.map((act) => {
                      const meta = resolveActivityMeta(act);
                      const rec = hire.completions[act.id];
                      const channelLabel = !rec
                        ? "-"
                        : rec.channel === "admin_attendance"
                          ? `담당자 출석 확인 (${rec.confirmedBy ?? "HR"})`
                          : rec.channel === "admin_review"
                            ? `담당자 과제 검토 (${rec.confirmedBy ?? "HR"})`
                            : rec.channel === "space"
                              ? "가상 공간 학습"
                              : "여정 지도 학습";
                      return (
                        <tr key={`${hire.id}-${act.id}`}>
                          <td>{hire.name}</td>
                          <td>
                            <strong>{act.title}</strong>
                          </td>
                          <td>
                            <span className="v4-badge">
                              {activityTypeLabel(meta.activityType)}
                            </span>
                          </td>
                          <td>
                            {rec ? (
                              <span className="v4-badge v4-badge-green">
                                완료 ({rec.completedAt})
                              </span>
                            ) : (
                              <span className="v4-badge v4-badge-amber">
                                미완료
                              </span>
                            )}
                          </td>
                          <td style={{ fontSize: 12.5, color: "#586c7d" }}>
                            {channelLabel}
                          </td>
                        </tr>
                      );
                    }),
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="biz-card">
        <div className="card-header">
          <div>
            <h2>공통 OJT 카탈로그 28종</h2>
            <p className="muted">
              OJT-01·16·27은 기업 승인·게시본이 있을 때 온보딩 프로그램에 배치할
              수 있으며, 나머지 25종은 카탈로그 조회 전용입니다.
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
