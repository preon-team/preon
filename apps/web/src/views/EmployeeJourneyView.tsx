import { Link } from "react-router-dom";
import { IconArrowRight, IconCheck, IconOffice } from "../components/Icons";
import type { StageId } from "../demo/contracts";
import {
  isHireAssigned,
  nextRecommendedActivity,
  stageLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const STAGES: { id: StageId; caption: string }[] = [
  { id: "day1", caption: "한빛테크의 일하는 방식과 기본 원칙을 익혀요" },
  {
    id: "week1",
    caption: "팀 협업 방식과 실무 요청 해석 OJT를 직접 수행해요",
  },
  { id: "month1", caption: "업무 인계와 수신 확인으로 자립 기반을 다져요" },
];

export function EmployeeJourneyView() {
  const { state, activeHire } = useDemo();
  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);

  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const approvedDocs = hireDocs.filter(
    (d) => d.reviewStatus === "approved",
  ).length;
  const prepDone =
    activeHire.offerAccepted &&
    activeHire.checklist.every((c) => c.completed) &&
    hireDocs.every((d) => d.reviewStatus === "approved");

  return (
    <div className="em-stack">
      <section className="em-page-hero">
        <div>
          <p className="eyebrow">
            나의 온보딩 여정 ·{" "}
            {assigned
              ? `여정 v${activeHire.assignedJourneyVersion}`
              : "배정 대기 중"}
          </p>
          <h1>
            {!assigned
              ? "맞춤 온보딩 여정이 곧 시작됩니다"
              : nextAct
                ? `다음 성장 단계: ${nextAct.title}`
                : "온보딩 여정을 모두 완주했습니다!"}
          </h1>
          <p className="muted">
            {assigned
              ? `필수 활동 ${prog.completedRequiredCount}/${prog.requiredCount} 완료 (${prog.percent}%) · 전체 ${prog.completedTotalCount}/${prog.totalCount} 완료`
              : "인사 담당자가 온보딩 여정을 배정하면 입사 전부터 첫 달 적응까지의 여정이 자동으로 열립니다."}
          </p>
          {assigned && (
            <div
              className="progress-track progress-track-lg"
              style={{ marginTop: 12 }}
            >
              <div
                className="progress-fill"
                style={{ width: `${prog.percent}%` }}
              />
            </div>
          )}
        </div>
        <div className="hero-actions">
          {nextAct && (
            <Link
              className="btn btn-primary"
              to={`/employee/learn/${nextAct.id}?channel=journey`}
            >
              다음 활동 이어서 하기 <IconArrowRight size={16} />
            </Link>
          )}
          {activeHire.spaceEnabled && assigned && (
            <Link className="btn btn-secondary" to="/employee/space">
              <IconOffice size={16} /> 2.5D 오피스에서 진행
            </Link>
          )}
        </div>
      </section>

      <div className="em-timeline">
        {/* Stage 0: Preboarding */}
        <section className="em-timeline-stage">
          <div className="em-timeline-rail" aria-hidden="true">
            <span
              className={`em-node ${prepDone ? "em-node-done" : "em-node-active"}`}
            >
              {prepDone ? <IconCheck size={14} /> : "0"}
            </span>
            <span className="em-rail-line" />
          </div>
          <div className="em-card em-timeline-body">
            <div className="card-header" style={{ marginBottom: 8 }}>
              <div>
                <span
                  className={`pill ${prepDone ? "pill-success" : "pill-brand"}`}
                >
                  {prepDone ? "완료" : "진행 중"}
                </span>
                <h2 style={{ marginTop: 6 }}>입사 전 준비 (Pre-boarding)</h2>
                <p className="muted">
                  입사 제안 수락 · 체크리스트 · 제출 서류 ({approvedDocs}/
                  {hireDocs.length} 승인)
                </p>
              </div>
              <Link
                className="btn btn-secondary btn-sm"
                to="/employee/preboarding"
              >
                입사 준비 보기
              </Link>
            </div>
          </div>
        </section>

        {!assigned ? (
          <section className="em-timeline-stage">
            <div className="em-timeline-rail" aria-hidden="true">
              <span className="em-node">1</span>
            </div>
            <div className="em-card em-timeline-body">
              <h2>온보딩 여정 배정 대기 중</h2>
              <p className="muted">
                인사 담당자가 {activeHire.name} 님의 직무에 맞는 온보딩 여정을
                배정하면 Day 1부터 Month 1까지의 학습과 OJT 활동이 열립니다.
              </p>
            </div>
          </section>
        ) : (
          STAGES.map((stage, stageIdx) => {
            const items = activeHire.assignedActivities.filter(
              (a) => a.stageId === stage.id,
            );
            if (items.length === 0) return null;
            const stageDone = items.every((a) =>
              Boolean(activeHire.completions[a.id]),
            );
            const stageActive = items.some((a) => a.id === nextAct?.id);
            const isLast = stageIdx === STAGES.length - 1;

            return (
              <section key={stage.id} className="em-timeline-stage">
                <div className="em-timeline-rail" aria-hidden="true">
                  <span
                    className={`em-node ${
                      stageDone
                        ? "em-node-done"
                        : stageActive
                          ? "em-node-active"
                          : ""
                    }`}
                  >
                    {stageDone ? <IconCheck size={14} /> : stageIdx + 1}
                  </span>
                  {!isLast && <span className="em-rail-line" />}
                </div>
                <div className="em-card em-timeline-body">
                  <div className="card-header" style={{ marginBottom: 14 }}>
                    <div>
                      <span
                        className={`pill ${
                          stageDone
                            ? "pill-success"
                            : stageActive
                              ? "pill-brand"
                              : "pill-muted"
                        }`}
                      >
                        {stageDone
                          ? "단계 완료"
                          : stageActive
                            ? "현재 단계"
                            : "예정"}
                      </span>
                      <h2 style={{ marginTop: 6 }}>{stageLabel(stage.id)}</h2>
                      <p className="muted">{stage.caption}</p>
                    </div>
                  </div>

                  <div className="mission-grid">
                    {items.map((act) => {
                      const rec = activeHire.completions[act.id];
                      const isNext = nextAct?.id === act.id;
                      return (
                        <article
                          key={act.id}
                          className={`sub-panel mission-card ${
                            isNext ? "mission-card-next" : ""
                          }`}
                        >
                          <div className="mission-item-badges">
                            <span
                              className={`pill ${act.required ? "pill-brand" : "pill-muted"}`}
                            >
                              {act.required ? "필수" : "선택"}
                            </span>
                            <span className="pill pill-muted">
                              유형 {act.kind}
                            </span>
                            {act.ojtCode && (
                              <span className="pill pill-accent">
                                {act.ojtCode}
                              </span>
                            )}
                            {rec ? (
                              <span className="pill pill-success">
                                완료 (
                                {rec.channel === "space"
                                  ? "가상 오피스"
                                  : "일반 여정"}
                                )
                              </span>
                            ) : isNext ? (
                              <span className="pill pill-brand">다음 추천</span>
                            ) : (
                              <span className="pill pill-warn">진행 예정</span>
                            )}
                          </div>
                          <h3>{act.title}</h3>
                          <p className="muted">
                            오피스 구역: {zoneLabel(act.zoneId)}
                          </p>
                          <div
                            className="hero-actions"
                            style={{ marginTop: 12 }}
                          >
                            <Link
                              className={`btn btn-sm ${rec ? "btn-secondary" : "btn-primary"}`}
                              to={`/employee/learn/${act.id}?channel=journey`}
                            >
                              {rec ? "복습하기" : "활동 시작"}
                            </Link>
                            {activeHire.spaceEnabled && (
                              <Link
                                className="btn btn-secondary btn-sm"
                                to="/employee/space"
                              >
                                오피스에서 보기
                              </Link>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
