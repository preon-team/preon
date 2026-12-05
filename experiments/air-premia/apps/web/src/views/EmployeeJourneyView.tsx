import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useGuide } from "../components/GuideContext";
import { PlanLegList, PlanRecords } from "../components/OnboardingFlightPlan";
import { WorkbookLink } from "../components/OnboardingFlightMap";
import { OnboardingSkyRoute } from "../components/OnboardingSkyRoute";
import type { StageId } from "../demo/contracts";
import {
  isHireAssigned,
  resolveHireStages,
  summarizePreboardingDocs,
} from "../demo/helpers";
import {
  buildOnboardingRoute,
  type PrepStep,
  type RouteWaypointId,
} from "../demo/onboarding-route";
import { useDemo } from "../demo/store";
import { useOnboardingPlan } from "../demo/useOnboardingPlan";

const STAGE_ORDER: Record<StageId, number> = {
  day1: 0,
  week1: 1,
  month1: 2,
};

export function EmployeeJourneyView() {
  const { state, activeHire, setPreboardingStep } = useDemo();
  const { setJourneyBridge } = useGuide();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const assigned = isHireAssigned(activeHire);
  const plan = useOnboardingPlan(state, activeHire);

  const hireStages = useMemo(
    () => resolveHireStages(activeHire, state),
    [activeHire, state],
  );

  const stageIndexMap = useMemo(
    () => new Map(hireStages.map((s, idx) => [s.id, idx])),
    [hireStages],
  );

  const sortedActivities = useMemo(
    () =>
      [...activeHire.assignedActivities].sort((a, b) => {
        const idxA =
          a.stageKey && stageIndexMap.has(a.stageKey)
            ? stageIndexMap.get(a.stageKey)!
            : STAGE_ORDER[a.stageId];
        const idxB =
          b.stageKey && stageIndexMap.has(b.stageKey)
            ? stageIndexMap.get(b.stageKey)!
            : STAGE_ORDER[b.stageId];
        if (idxA !== idxB) return idxA - idxB;
        return (a.dayOffset ?? 0) - (b.dayOffset ?? 0);
      }),
    [activeHire.assignedActivities, stageIndexMap],
  );

  const nextActivity = useMemo(
    () =>
      sortedActivities.find((act) => !activeHire.completions[act.id]) ??
      sortedActivities[sortedActivities.length - 1],
    [activeHire.completions, sortedActivities],
  );

  const handleEnterVirtualOffice = useCallback(() => {
    if (
      nextActivity?.zoneId === "auditorium" ||
      nextActivity?.activityType === "auditorium"
    ) {
      navigate(`/employee/space/auditorium?activityId=${nextActivity.id}`);
      return;
    }
    const spotParam = nextActivity?.zoneId
      ? `?spot=${nextActivity.zoneId}&from=journey`
      : "?from=journey";
    navigate(`/employee/space${spotParam}`);
  }, [navigate, nextActivity]);

  const documents = summarizePreboardingDocs(state, activeHire.id);

  async function openPreboardingStep(step: number) {
    const result = await setPreboardingStep(activeHire.id, step);
    if (result.ok) navigate("/employee/preboarding");
  }

  const prepSteps: (PrepStep & { action: string; onOpen: () => void })[] = [
    {
      id: "prep",
      title: "입사 준비",
      done:
        activeHire.offerAccepted &&
        (activeHire.preboardingFinished ||
          activeHire.preboardingCompletedSteps.includes(2)),
      summary: "합격 안내와 입사 제안을 확인하고 회사와 팀을 살펴보세요.",
      action: "입사 안내 열기",
      onOpen: () =>
        openPreboardingStep(
          activeHire.offerAccepted ? 2 : Math.min(activeHire.preboardingStep, 1),
        ),
    },
    {
      id: "documents",
      title: "서류 제출",
      done: documents.coreSubmitted === documents.coreTotal,
      summary: `필수 서류 ${documents.coreSubmitted}/${documents.coreTotal} 제출 · ${documents.coreApproved}건 승인`,
      action: "입사 서류 열기",
      onOpen: () => openPreboardingStep(3),
    },
    {
      id: "first-day",
      title: "첫 출근",
      done:
        activeHire.preboardingFinished ||
        activeHire.preboardingCompletedSteps.includes(4),
      summary: "첫 출근 시간과 장소, 당일 일정을 확인하세요.",
      action: "첫 출근 안내 열기",
      onOpen: () => openPreboardingStep(4),
    },
  ];

  const route = buildOnboardingRoute(
    plan,
    prepSteps.map(({ id, title, summary, done }) => ({ id, title, summary, done })),
  );
  const legParam = searchParams.get("leg");
  const selectedLeg = route.waypoints.some((w) => w.id === legParam)
    ? (legParam as RouteWaypointId)
    : null;
  const selectedWaypoint =
    route.waypoints.find((w) => w.id === (selectedLeg ?? route.currentId)) ??
    route.waypoints[0]!;

  useEffect(() => {
    setJourneyBridge({
      selectedStageLabel: selectedWaypoint.title,
      selectedTitle: plan.next?.title ?? selectedWaypoint.title,
      hasViewedDetail: selectedLeg !== null,
      spaceEnabled: activeHire.spaceEnabled,
      onEnterVirtualOffice: activeHire.spaceEnabled
        ? handleEnterVirtualOffice
        : null,
    });
    return () => setJourneyBridge(null);
  }, [
    activeHire.spaceEnabled,
    handleEnterVirtualOffice,
    plan.next?.title,
    selectedLeg,
    selectedWaypoint.title,
    setJourneyBridge,
  ]);

  const passExtras: Partial<Record<RouteWaypointId, ReactNode>> = {
    pre: (
      <div className="asr-workbooks" aria-label="입사 준비 업무 자료">
        {prepSteps.map((step) => (
          <WorkbookLink key={step.id} station={step.id} />
        ))}
      </div>
    ),
    day1: (
      <div className="asr-workbooks" aria-label="공통교육 복습 자료">
        <WorkbookLink station="activities" />
      </div>
    ),
    finish: (
      <div className="asr-workbooks" aria-label="온보딩 마무리 자료">
        <WorkbookLink station="finish" />
      </div>
    ),
  };

  return (
    <div className="jm-root jm-root-v31">
      {/* Compact Slim Top Header */}
      <header className="jm-header jm-header-v31">
        <div className="jm-header-copy">
          <h1>{activeHire.name}님의 온보딩 여정</h1>
          <p>
            {activeHire.department} · {activeHire.roleTitle} — 지금 할 일과 첫날부터
            첫 달까지의 온보딩 흐름을 한곳에서 확인하세요.
          </p>
        </div>

        <div className="jm-header-right">
          <div
            className="jm-mode-toggle onb-journey-mode"
            role="tablist"
            aria-label="여정 보기 방식"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "map"}
              className={`jm-mode-btn ${viewMode === "map" ? "jm-mode-btn-active" : ""}`}
              onClick={() => setViewMode("map")}
            >
              항로 지도
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              className={`jm-mode-btn ${viewMode === "list" ? "jm-mode-btn-active" : ""}`}
              onClick={() => setViewMode("list")}
            >
              목록 보기
            </button>
          </div>
          {activeHire.spaceEnabled && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleEnterVirtualOffice}
            >
              가상 공간 입장하기 →
            </button>
          )}
          <Link
            className="btn btn-secondary btn-sm"
            to="/employee/space/auditorium?lesson=onboarding"
          >
            온보딩 브리핑 영상
          </Link>
        </div>
      </header>

      {!assigned && (
        <div className="jm-unassigned-banner">
          <div>
            <strong>온보딩 여정 배정 대기 중</strong>
            <p>
              담당자가 맞춤 온보딩 여정을 배정하면 단계별 활동이 지도에 자동으로
              열립니다.
            </p>
          </div>
          <Link to="/employee/preboarding" className="btn btn-primary btn-sm">
            입사 전 안내 보기 →
          </Link>
        </div>
      )}

      {assigned && viewMode === "map" && (
        <OnboardingSkyRoute
          route={route}
          plan={plan}
          selectedId={selectedLeg}
          onSelect={(id) => {
            const next = new URLSearchParams(searchParams);
            next.set("leg", id);
            next.delete("stop");
            setSearchParams(next, { replace: true });
          }}
          prepAction={(step) => {
            const source = prepSteps.find((p) => p.id === step.id);
            if (!source) return undefined;
            return (
              <button
                type="button"
                className={`aob-btn ${step.done ? "aob-btn-quiet" : "aob-btn-outline"}`}
                onClick={source.onOpen}
              >
                {source.action}
              </button>
            );
          }}
          passExtras={passExtras}
        />
      )}

      {assigned && viewMode === "list" && (
        <section className="aob-plan" aria-label="온보딩 단계 목록">
          <PlanRecords plan={plan} />
          <PlanLegList plan={plan} />
        </section>
      )}
    </div>
  );
}
