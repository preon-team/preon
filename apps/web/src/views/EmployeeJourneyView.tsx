import { Link } from "react-router-dom";
import type { StageId } from "../demo/contracts";
import {
  isHireAssigned,
  nextRecommendedActivity,
  stageLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const STAGES: StageId[] = ["day1", "week1", "month1"];

export function EmployeeJourneyView() {
  const { state, activeHire, setActiveHire } = useDemo();
  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);
  const docs = state.documents.filter((d) => d.hireId === activeHire.id);
  const openDocs = docs.filter((d) => d.reviewStatus !== "approved").length;

  return (
    <div className="view-stack">
      <section className="hero-banner hero-em">
        <div>
          <p className="eyebrow">
            입사자 온보딩 여정 · {activeHire.name}
            {assigned
              ? ` · 여정 v${activeHire.assignedJourneyVersion}`
              : " · 배정 대기"}
          </p>
          <h1>
            {!assigned
              ? "온보딩 여정 배정 대기 중입니다"
              : nextAct
                ? `다음 미션: ${nextAct.title}`
                : "필수·선택 온보딩 미션을 모두 완료했습니다!"}
          </h1>
          <p className="muted">
            {assigned
              ? `필수 진행률 ${prog.completedRequiredCount}/${prog.requiredCount} (${prog.percent}%) · 미승인 서류 ${openDocs}건`
              : "HR 관리자 > 입사자·배정·결과 화면에서 최신 여정을 최초 배정하면 학습 미션이 열립니다."}
          </p>
          {assigned && (
            <div
              className="progress-track progress-track-lg"
              style={{ marginTop: 10 }}
            >
              <div
                className="progress-fill"
                style={{ width: `${prog.percent}%` }}
              />
            </div>
          )}
        </div>
        <div className="hero-actions">
          {!assigned ? (
            <Link className="btn btn-primary" to="/admin/hires">
              HR 입사자 배정 화면으로 이동
            </Link>
          ) : (
            <>
              {nextAct && (
                <Link
                  className="btn btn-primary"
                  to={`/employee/learn/${nextAct.id}?channel=journey`}
                >
                  다음 미션 바로 시작
                </Link>
              )}
              <Link className="btn btn-secondary" to="/employee/space">
                {activeHire.spaceEnabled
                  ? "2.5D 가상 회사 탐험하기"
                  : "일반 학습 안내 보기"}
              </Link>
            </>
          )}
        </div>
      </section>

      <div className="card compact-switcher">
        <span>시연 중인 입사자 전환:</span>
        <div className="hire-selector-pills">
          {state.hires.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`btn btn-sm ${h.id === activeHire.id ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setActiveHire(h.id)}
            >
              {h.name}{" "}
              {isHireAssigned(h)
                ? `(${summarizeProgress(h).percent}%)`
                : "(미배정)"}
            </button>
          ))}
        </div>
      </div>

      {assigned &&
        STAGES.map((stage) => {
          const items = activeHire.assignedActivities.filter(
            (a) => a.stageId === stage,
          );
          if (items.length === 0) return null;
          return (
            <section key={stage} className="card">
              <h2>{stageLabel(stage)}</h2>
              <div className="mission-grid">
                {items.map((act) => {
                  const rec = activeHire.completions[act.id];
                  return (
                    <article key={act.id} className="sub-panel mission-card">
                      <div className="mission-item-badges">
                        <span
                          className={`pill ${act.required ? "pill-brand" : "pill-muted"}`}
                        >
                          {act.required ? "필수" : "선택"}
                        </span>
                        <span className="pill pill-muted">유형 {act.kind}</span>
                        {act.ojtCode && (
                          <span className="pill pill-accent">
                            {act.ojtCode}
                          </span>
                        )}
                        {rec ? (
                          <span className="pill pill-success">
                            완료 (
                            {rec.channel === "space"
                              ? "2.5D 공간"
                              : "일반 여정"}
                            )
                          </span>
                        ) : (
                          <span className="pill pill-warn">진행 예정</span>
                        )}
                      </div>
                      <h3>{act.title}</h3>
                      <p className="muted">
                        가상 오피스 연결 구역: {zoneLabel(act.zoneId)}
                      </p>
                      <div className="hero-actions" style={{ marginTop: 10 }}>
                        <Link
                          className={`btn btn-sm ${rec ? "btn-secondary" : "btn-primary"}`}
                          to={`/employee/learn/${act.id}?channel=journey`}
                        >
                          {rec ? "완료됨 · 복습하기" : "일반 화면에서 수행"}
                        </Link>
                        {activeHire.spaceEnabled && (
                          <Link
                            className="btn btn-secondary btn-sm"
                            to="/employee/space"
                          >
                            가상 회사로 이동
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
    </div>
  );
}
