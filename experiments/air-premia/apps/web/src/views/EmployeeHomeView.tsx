import { Link } from "react-router-dom";
import {
  currentStageLabel,
  isHireAssigned,
  stageLabel,
  summarizePreboardingDocs,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";
import { EmployeeOjtEntry } from "../ojt/OjtEntry";
import { EmployeePreboardingView } from "./EmployeePreboardingView";

export function EmployeeHomeView() {
  const { state, activeHire } = useDemo();

  // Newly joining hires in preboarding phase start directly on the editorial hero experience
  if (activeHire.onboardingPhase === "preboarding") {
    return <EmployeePreboardingView />;
  }

  const assigned = isHireAssigned(activeHire);
  const progress = summarizeProgress(activeHire);
  const docSummary = summarizePreboardingDocs(state, activeHire.id);

  const nextActivity =
    activeHire.assignedActivities.find(
      (a) => a.required && !activeHire.completions[a.id],
    ) ??
    activeHire.assignedActivities.find((a) => !activeHire.completions[a.id]);

  const firstName =
    activeHire.name.length >= 3 ? activeHire.name.slice(1) : activeHire.name;

  return (
    <div className="em-editorial-home">
      {/* Editorial Welcome Header (non-boxy, generous whitespace) */}
      <section className="em-home-hero">
        <div className="em-home-hero-copy">
          <div className="em-home-kicker">
            <span>{activeHire.department}</span>
            <span aria-hidden="true">·</span>
            <span>{currentStageLabel(activeHire)}</span>
          </div>
          <h1 className="em-home-title">
            {progress.completedAllRequired && assigned
              ? `${firstName}님, 필수 온보딩을 모두 완주했어요.`
              : `${firstName}님, 오늘의 온보딩을 이어가 볼까요?`}
          </h1>
          <p className="em-home-sub">
            {assigned
              ? nextActivity
                ? `다음 추천 활동은 ‘${nextActivity.title}’입니다. 온보딩 여정 지도나 2.5D 가상 오피스 중 편한 곳에서 시작해 보세요.`
                : "배정된 필수 교육을 모두 마쳤어요. 2.5D 가상 오피스나 선택 활동을 자유롭게 둘러보실 수 있어요."
              : "담당자가 온보딩 여정을 준비하고 있어요. 입사 전 안내와 팀원 소개를 먼저 살펴보실 수 있습니다."}
          </p>

          <div className="em-home-actions">
            {nextActivity ? (
              <Link
                to={`/employee/learn/${nextActivity.id}?channel=journey`}
                className="btn btn-primary"
              >
                {nextActivity.title} 시작하기 →
              </Link>
            ) : (
              <Link to="/employee/journey" className="btn btn-primary">
                온보딩 여정 지도 보기 →
              </Link>
            )}
            {activeHire.spaceEnabled && (
              <Link to="/employee/space" className="btn btn-secondary">
                2.5D 가상 오피스 탐험
              </Link>
            )}
            <EmployeeOjtEntry hire={activeHire} contents={state.contents} />
            <Link to="/employee/preboarding" className="btn btn-ghost">
              입사 전 안내 다시 보기
            </Link>
          </div>
        </div>

        <div className="em-home-meter">
          <div className="em-home-meter-head">
            <span>필수 온보딩 진도</span>
            <strong>{progress.percent}%</strong>
          </div>
          <div className="progress-track progress-track-lg">
            <div
              className="progress-fill"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
          <div className="em-home-meter-meta">
            <span>
              필수 완료 {progress.completedRequired} / {progress.requiredCount}
            </span>
            <span>
              탐험한 오피스 공간 {activeHire.discoveredSpaces.length} / 6
            </span>
            <span>
              필수 서류 승인 {docSummary.coreApproved} / {docSummary.coreTotal}
            </span>
          </div>
        </div>
      </section>

      {/* Two Illustrated Editorial Entrances (NOT boxy KPI cards) */}
      <section className="em-home-portals" aria-label="핵심 체험 이동">
        <Link to="/employee/journey" className="em-portal-feature">
          <div className="em-portal-visual">
            <img
              src="/media/journey-landscape.jpg"
              alt="온보딩 여정 지도 미리보기"
            />
          </div>
          <div className="em-portal-copy">
            <span className="pb-eyebrow">ONBOARDING JOURNEY MAP</span>
            <h2>한눈에 보는 나의 온보딩 여정 지도</h2>
            <p>
              Day 1부터 Month 1까지 HR이 배정한 교육과 OJT 미션 흐름을 일러스트
              여정 맵으로 확인하고 바로 학습하세요.
            </p>
            <span className="em-portal-link">여정 지도 열기 →</span>
          </div>
        </Link>

        {activeHire.spaceEnabled ? (
          <Link to="/employee/space" className="em-portal-feature">
            <div className="em-portal-visual">
              <img
                src="/media/hanbit-office.jpg"
                alt="에어프레미아 2.5D 가상 오피스 미리보기"
              />
            </div>
            <div className="em-portal-copy">
              <span className="pb-eyebrow">2.5D VIRTUAL OFFICE</span>
              <h2>에어프레미아 2.5D 가상 오피스 탐험</h2>
              <p>
                로비·HR 오피스·팀 공간·프로젝트룸을 직접 걸어 다니며 동료들을
                만나고 공간 속 실무 OJT 미션을 수행해 보세요.
              </p>
              <span className="em-portal-link">가상 오피스 입장하기 →</span>
            </div>
          </Link>
        ) : (
          <div className="em-portal-feature em-portal-muted">
            <div className="em-portal-copy">
              <span className="pb-eyebrow">STANDARD JOURNEY</span>
              <h2>표준 여정 중심 온보딩</h2>
              <p>
                현재 배정된 온보딩은 표준 여정 중심으로 구성되어 있어요. 모든
                필수 교육과 OJT를 온보딩 여정 지도에서 바로 완료할 수 있습니다.
              </p>
              <Link to="/employee/journey" className="em-portal-link">
                여정 지도로 이동 →
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Hairline Upcoming Activities List */}
      {assigned && (
        <section className="em-home-list-section">
          <div className="em-home-list-head">
            <div>
              <span className="pb-eyebrow">ASSIGNED ACTIVITIES</span>
              <h2>배정된 온보딩 활동</h2>
            </div>
            <Link to="/employee/journey" className="btn btn-secondary btn-sm">
              여정 지도에서 보기
            </Link>
          </div>
          <div className="pb-hairline-list">
            {activeHire.assignedActivities.map((act) => {
              const done = Boolean(activeHire.completions[act.id]);
              return (
                <div key={act.id} className="pb-hairline-row em-act-row">
                  <span
                    className={`em-act-dot ${done ? "em-act-dot-done" : ""}`}
                    aria-hidden="true"
                  >
                    {done ? "✓" : ""}
                  </span>
                  <div className="em-act-info">
                    <div className="pb-doc-title-line">
                      <strong>{act.title}</strong>
                      <span
                        className={`pill ${act.required ? "pill-brand" : "pill-neutral"}`}
                      >
                        {act.required ? "필수" : "선택"}
                      </span>
                      {act.ojtCode && (
                        <span className="pill pill-info">{act.ojtCode}</span>
                      )}
                    </div>
                    <p>
                      {stageLabel(act.stageId)} · {zoneLabel(act.zoneId)}
                    </p>
                  </div>
                  <Link
                    to={`/employee/learn/${act.id}?channel=journey`}
                    className={`btn btn-sm ${done ? "btn-secondary" : "btn-primary"}`}
                  >
                    {done ? "복습하기" : "시작하기"}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
