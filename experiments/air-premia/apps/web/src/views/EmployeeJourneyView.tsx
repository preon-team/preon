import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useGuide } from "../components/GuideContext";
import { airWorkbooks } from "../demo/air-workbook";
import type {
  JourneyActivity,
  LearningContent,
  StageId,
  TeamMemberProfile,
} from "../demo/contracts";
import {
  addDaysToIsoDate,
  checkpointKey,
  completionPolicyLabel,
  contentKindLabel,
  deliveryModeLabel,
  formatKoreanDate,
  isAdminConfirmedPolicy,
  isHireAssigned,
  resolveActivityMeta,
  resolveHireStages,
  summarizePreboardingDocs,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { SPACE_ROOMS, type SpaceRoom } from "../demo/spaceMap";
import { useDemo } from "../demo/store";
import { EmployeeOjtEntry } from "../ojt/OjtEntry";
import { getOjtStop, OjtFlightMap, type JourneyMilestone, type JourneyStopId } from "../ojt/OjtFlightMap";
import { opensOjtPractice } from "../ojt/integration";

type JourneyNodeKind = "preboarding" | "activity" | "finish";

interface MapNode {
  id: string;
  kind: JourneyNodeKind;
  title: string;
  stageTag: string;
  stageId?: StageId | undefined;
  purpose: string;
  learnings: string[];
  estimatedMinutes: number | null;
  status: "done" | "current" | "upcoming";
  required: boolean;
  activity?: JourneyActivity | undefined;
  content?: LearningContent | undefined;
  room?: SpaceRoom | undefined;
  colleague?: TeamMemberProfile | undefined;
  guideTip: string;
}

const STAGE_ORDER: Record<StageId, number> = {
  day1: 0,
  week1: 1,
  month1: 2,
};

interface RuntimeAssignment {
  id: string;
  items: { code: string; available: boolean; status: string }[];
}

const OJT_ENABLED = import.meta.env.VITE_PREON_EMBEDDED_OJT === "true";

function cleanDisplayTitle(title: string): string {
  return title.replace(/^OJT-\d+\s*·\s*/i, "").trim();
}

function getNodeCode(node: MapNode) {
  return node.activity?.ojtCode ?? node.content?.ojtCode;
}

export function EmployeeJourneyView() {
  const { state, activeHire, setPreboardingStep } = useDemo();
  const { setJourneyBridge } = useGuide();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const stop = searchParams.get("stop");
  const selectedStop = stop && Object.hasOwn(airWorkbooks, stop) ? stop as JourneyStopId : null;

  const [viewMode, setViewMode] = useState<"map" | "list">("map");
  const [hasViewedDetail, setHasViewedDetail] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [runtimeProgress, setRuntimeProgress] = useState<{
    hireId: string;
    assignments: RuntimeAssignment[];
  } | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const otherActivitiesRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!OJT_ENABLED || !activeHire.offerAccepted || activeHire.onboardingPhase !== "onboarding") return;
    const controller = new AbortController();
    void fetch("/ojt-runtime/api/learner/assignments", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((assignments: RuntimeAssignment[] | null) => {
        if (!controller.signal.aborted && Array.isArray(assignments)) {
          setRuntimeProgress({ hireId: activeHire.id, assignments });
        }
      })
      .catch(() => { /* The journey still shows PreOn activities when the OJT session is unavailable. */ });
    return () => controller.abort();
  }, [activeHire.id, activeHire.offerAccepted, activeHire.onboardingPhase]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  const assigned = isHireAssigned(activeHire);
  const progress = summarizeProgress(activeHire);

  const contentById = useMemo(
    () => new Map(state.contents.map((c) => [c.id, c])),
    [state.contents],
  );
  const memberById = useMemo(
    () => new Map(state.preboardingConfig.teamMembers.map((m) => [m.id, m])),
    [state.preboardingConfig.teamMembers],
  );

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

  const nodes = useMemo<MapNode[]>(() => {
    const preDone = activeHire.preboardingFinished || activeHire.offerAccepted;
    const hrMember = state.preboardingConfig.teamMembers.find(
      (m) => m.relation === "인사 담당자",
    );
    const lobbyRoom = SPACE_ROOMS.find((r) => r.id === "lobby");

    const raw: Omit<MapNode, "status">[] = [
      {
        id: "milestone-preboarding",
        kind: "preboarding",
        title: "입사 전 안내",
        stageTag: "입사 준비",
        purpose:
          "합격 축하부터 입사 제안 수락, 조직도·동료 확인, 필수 서류와 첫 출근 동선까지 입사 전 준비를 마치는 단계예요.",
        learnings: [
          `${state.companyName}의 미션·비전과 내 소속 팀(${activeHire.department}) 역할 이해`,
          "첫날 만날 팀장·사수·버디·인사 담당자 프로필과 첫 출근 일정 확인",
          "필수·조건부 입사 서류 제출과 전자근로계약 진행 상태 확인",
        ],
        estimatedMinutes: 10,
        required: true,
        room: lobbyRoom,
        colleague: hrMember,
        guideTip: preDone
          ? "입사 전 준비를 잘 마치셨어요! 언제든 다시 열어 일정을 확인할 수 있어요."
          : "아직 확인하지 않은 프리보딩 단계가 있다면 여기서 이어서 살펴볼 수 있어요.",
      },
      ...sortedActivities.map((act) => {
        const content = contentById.get(act.contentId);
        const room = SPACE_ROOMS.find((r) => r.zoneId === act.zoneId);
        const colleague = room?.npcId ? memberById.get(room.npcId) : undefined;
        const cleanTitle = cleanDisplayTitle(act.title);
        const meta = resolveActivityMeta(act);
        const stop = getOjtStop(act.ojtCode ?? content?.ojtCode);
        const scheduledIso = addDaysToIsoDate(
          activeHire.startDate,
          meta.dayOffset,
        );
        const scheduledLabel = `${formatKoreanDate(scheduledIso)} ${meta.startTime}`;
        const estMin = meta.durationMinutes;
        const isOfflineAdmin = meta.completionPolicy === "admin_attendance";
        const isProjectReview = meta.completionPolicy === "admin_review";
        const purpose =
          act.description ||
          (isOfflineAdmin
            ? `${scheduledLabel} · ${meta.locationLabel}에서 진행되는 오프라인 일정입니다. 참석 후 담당자 확인을 통해 이수가 반영됩니다.`
            : isProjectReview
              ? "실무 과제를 정리해 제출한 뒤 담당자 검토 확인을 거쳐 완료되는 활동이에요."
              : act.kind === "A"
                ? `${state.companyName}에서 첫날부터 일하는 핵심 기준과 협업 원칙을 익히는 단계예요.`
                : act.kind === "B"
                  ? "실제 팀 협업 상황에서 안전한 의사결정과 공유 방식을 연습하는 단계예요."
                  : "실무 메신저·요청 상황을 직접 체험하며 업무 요청 해석과 인계 감각을 익히는 단계예요.");

        return {
          id: act.id,
          kind: "activity" as const,
          title: cleanTitle,
          stageTag: stop ? `${stop.title} OJT` : "입사 활동",
          stageId: act.stageId,
          purpose,
          learnings: [
            `일정 · 장소: ${scheduledLabel} · ${meta.locationLabel} (${deliveryModeLabel(meta.deliveryMode)})`,
            `담당자 · 완료 기준: ${meta.ownerName} · ${completionPolicyLabel(meta.completionPolicy)}`,
            ...(opensOjtPractice(act, content)
              ? ["OJT에서 업무 요청, 실습 순서와 보고·인계 방법을 확인하세요."]
              : (content?.summaryCards.slice(0, 2) ?? [
                  `${contentKindLabel(act.kind)} 과정을 통해 실무 기준을 확인해요.`,
                ])),
          ],
          estimatedMinutes: estMin,
          required: act.required,
          activity: act,
          content,
          room,
          colleague:
            colleague ??
            (act.zoneId === "auditorium"
              ? memberById.get("mem-hr")
              : undefined),
          guideTip: opensOjtPractice(act, content)
            ? "OJT 실습을 열면 배정된 과제와 지금 할 일을 확인할 수 있어요."
            : meta.activityType === "auditorium" || act.zoneId === "auditorium"
              ? "이 공통교육은 ‘가상 대강의장’에서 진행돼요. 대강의장에 입장해 지정 좌석에 착석한 뒤 대형 스크린으로 교육을 경험해 보세요."
              : isOfflineAdmin
                ? `이 활동은 ${scheduledLabel}에 ‘${meta.locationLabel}’에서 진행되는 오프라인 일정이에요. 참석 후 담당자(${meta.ownerName})의 출석 확인으로 완료가 반영돼요.`
                : isProjectReview
                  ? `과제 요약을 제출하면 담당자(${meta.ownerName})가 검토 후 완료를 반영해 드려요.`
                  : room
                    ? `이 활동은 가상 오피스의 ‘${room.label}’과 연결되어 있어요. 바로 시작하거나 오피스에서 동료와 함께 진행해 보세요.`
                    : "단계를 클릭해 내용을 살펴본 뒤 준비되면 바로 시작해 보세요.",
        };
      }),
      {
        id: "milestone-finish",
        kind: "finish",
        title: "온보딩 완주",
        stageTag: "완주",
        purpose:
          "배정된 필수 온보딩 활동을 모두 완료하고 내 학습·탐험 기록을 한눈에 확인하는 단계예요.",
        learnings: [
          `필수 온보딩 활동 ${progress.requiredCount}건 완주 및 복습 기록 보관`,
          "가상 오피스 6개 공간 탐험 및 동료 프로필 확인",
        ],
        estimatedMinutes: null,
        required: true,
        guideTip:
          progress.completedAllRequired && assigned
            ? "모든 필수 온보딩을 완주하셨어요! 정말 축하드려요!"
            : "필수 활동을 모두 마치면 완주 배지가 열려요.",
      },
    ];

    let foundCurrent = false;
    return raw.map((item) => {
      let isDone = false;
      if (item.kind === "preboarding") {
        isDone = preDone;
      } else if (item.kind === "activity" && item.activity) {
        isDone = Boolean(activeHire.completions[item.activity.id]);
      } else if (item.kind === "finish") {
        isDone = assigned && progress.completedAllRequired;
      }

      let status: MapNode["status"] = "upcoming";
      if (isDone) {
        status = "done";
      } else if (!foundCurrent) {
        status = "current";
        foundCurrent = true;
      }

      return {
        ...item,
        status,
      };
    });
  }, [
    activeHire.completions,
    activeHire.department,
    activeHire.offerAccepted,
    activeHire.preboardingFinished,
    activeHire.startDate,
    assigned,
    contentById,
    memberById,
    progress.completedAllRequired,
    progress.requiredCount,
    sortedActivities,
    state.companyName,
    state.preboardingConfig.teamMembers,
  ]);

  const currentNode =
    nodes.find((n) => n.status === "current") ?? nodes[nodes.length - 1]!;
  const [selectedId, setSelectedId] = useState<string>(currentNode.id);

  const activeNode = nodes.find((n) => n.id === selectedId) ?? currentNode;

  const sameStageActivities = useMemo(() => {
    if (!activeNode.stageId) return [];
    return sortedActivities.filter((a) => a.stageId === activeNode.stageId);
  }, [activeNode.stageId, sortedActivities]);

  const isAuditoriumNode =
    activeNode.activity?.zoneId === "auditorium" ||
    activeNode.activity?.activityType === "auditorium";

  const handleEnterVirtualOffice = useCallback(() => {
    if (
      activeNode.activity?.zoneId === "auditorium" ||
      activeNode.activity?.activityType === "auditorium"
    ) {
      navigate(
        `/employee/space/auditorium?activityId=${activeNode.activity.id}`,
      );
      return;
    }
    const spotParam = activeNode.activity?.zoneId
      ? `?spot=${activeNode.activity.zoneId}&from=journey`
      : "?from=journey";
    navigate(`/employee/space${spotParam}`);
  }, [activeNode.activity, navigate]);

  useEffect(() => {
    setJourneyBridge({
      selectedStageLabel: activeNode.stageTag,
      selectedTitle: activeNode.title,
      hasViewedDetail,
      spaceEnabled: activeHire.spaceEnabled,
      onEnterVirtualOffice: activeHire.spaceEnabled
        ? handleEnterVirtualOffice
        : null,
    });
    return () => setJourneyBridge(null);
  }, [
    activeHire.spaceEnabled,
    activeNode.stageTag,
    activeNode.title,
    handleEnterVirtualOffice,
    hasViewedDetail,
    setJourneyBridge,
  ]);

  function selectNode(node: MapNode) {
    setSelectedId(node.id);
    setHasViewedDetail(true);
    setMobileSheetOpen(true);
  }

  function startNodeAction(node: MapNode) {
    const isAud =
      node.activity &&
      !opensOjtPractice(node.activity, node.content) &&
      (node.activity.zoneId === "auditorium" ||
        node.activity.activityType === "auditorium");
    const dest =
      node.kind === "preboarding"
        ? "/employee/preboarding"
        : node.kind === "activity" && node.activity
          ? isAud && activeHire.spaceEnabled
            ? `/employee/space/auditorium?activityId=${node.activity.id}`
            : `/employee/learn/${node.activity.id}?channel=journey`
          : "/employee/profile";

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || viewMode === "list" || !getNodeCode(node)) {
      navigate(dest);
      return;
    }

    if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(() => {
      navigate(dest);
    }, 340);
  }

  const routeAssignments = new Map<string, { completion: boolean; start: () => void }>();
  for (const node of nodes) {
    const code = getNodeCode(node);
    if (!code) continue;
    const existing = routeAssignments.get(code);
    if (!existing || (existing.completion && node.status !== "done")) {
      routeAssignments.set(code, {
        completion: node.status === "done",
        start: () => startNodeAction(node),
      });
    }
  }
  if (runtimeProgress?.hireId === activeHire.id) {
    const runtimeByCode = new Map<string, { completion: boolean; start: () => void }>();
    for (const assignment of runtimeProgress.assignments) {
      for (const item of assignment.items) {
        if (!item.available || !getOjtStop(item.code)) continue;
        const completion = item.status === "accepted" || item.status === "exception_closed";
        if (runtimeByCode.get(item.code)?.completion === false) continue;
        const taskKey = `${encodeURIComponent(assignment.id)}/${item.code}`;
        runtimeByCode.set(item.code, {
          completion,
          start: () => navigate(`/employee/ojt#${taskKey}`),
        });
      }
    }
    for (const [code, task] of runtimeByCode) routeAssignments.set(code, task);
  }
  const otherNodes = nodes.filter((node) => !getNodeCode(node));
  const documents = summarizePreboardingDocs(state, activeHire.id);
  const otherActivities = otherNodes.filter((node) => node.kind === "activity");
  const requiredOther = otherActivities.filter((node) => node.required);
  const otherDone = requiredOther.filter((node) => node.status === "done").length;
  const pendingOjt = nodes.some((node) => {
    const code = getNodeCode(node);
    return node.required && code && !routeAssignments.get(code)?.completion;
  }) || [...routeAssignments.values()].some((task) => !task.completion);

  async function openPreboardingStep(step: number) {
    const result = await setPreboardingStep(activeHire.id, step);
    if (result.ok) navigate("/employee/preboarding");
  }

  const milestones: JourneyMilestone[] = [
    {
      id: "prep",
      title: "입사 준비",
      done: activeHire.offerAccepted && (activeHire.preboardingFinished || activeHire.preboardingCompletedSteps.includes(2)),
      summary: "합격 안내와 입사 제안을 확인하고 회사와 팀을 살펴보세요.",
      action: "입사 안내 열기",
      onOpen: () => openPreboardingStep(activeHire.offerAccepted ? 2 : Math.min(activeHire.preboardingStep, 1)),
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
      done: activeHire.preboardingFinished || activeHire.preboardingCompletedSteps.includes(4),
      summary: "첫 출근 시간과 장소, 당일 일정을 확인하세요.",
      action: "첫 출근 안내 열기",
      onOpen: () => openPreboardingStep(4),
    },
  ];
  if (otherActivities.length > 0) {
    milestones.push({
      id: "activities",
      title: "입사 활동",
      done: otherDone === requiredOther.length,
      summary: `오리엔테이션과 팀 활동을 확인하세요. 필수 활동 ${otherDone}/${requiredOther.length} 완료`,
      action: "입사 활동 보기",
      onOpen: () => {
        const details = otherActivitiesRef.current;
        if (!details) return;
        details.open = true;
        details.querySelector("summary")?.focus({ preventScroll: true });
        details.scrollIntoView({ block: "start" });
      },
    });
  }
  const journeyDone = assigned && activeHire.preboardingFinished &&
    milestones.every((stop) => stop.done) && !pendingOjt;
  const finish: JourneyMilestone = {
    id: "finish",
    title: "여정 완료",
    done: journeyDone,
    summary: journeyDone
      ? "필수 온보딩을 마쳤어요. 내 온보딩 기록을 확인해 보세요."
      : "입사 전 안내, 필수 활동, 배정된 OJT를 마치면 여정이 완료돼요.",
    action: "내 온보딩 기록 보기",
    onOpen: () => navigate("/employee/profile"),
  };

  const activeActMeta = activeNode.activity
    ? resolveActivityMeta(activeNode.activity)
    : null;

  const isOjtNode = Boolean(
    activeNode.activity &&
    opensOjtPractice(activeNode.activity, activeNode.content),
  );
  const hasCheckpoint =
    !isOjtNode && activeNode.activity
      ? Boolean(
          state.learningCheckpoints[
            checkpointKey(activeHire.id, activeNode.activity.id)
          ],
        )
      : false;

  const primaryActionLabel =
    activeNode.kind === "preboarding"
      ? "입사 전 안내 열기 →"
      : activeNode.kind === "finish"
        ? "내 온보딩 기록 보기 →"
        : isOjtNode
          ? "OJT 실습 열기"
          : isAuditoriumNode && activeHire.spaceEnabled
            ? activeNode.status === "done"
              ? "가상 대강의장 다시 입장 →"
              : "가상 대강의장 입장하기 →"
            : activeActMeta?.completionPolicy === "admin_attendance"
              ? activeNode.status === "done"
                ? "참석 완료된 일정 안내 보기 →"
                : "오프라인 일정 안내 보기 →"
              : activeActMeta?.completionPolicy === "admin_review"
                ? activeNode.status === "done"
                  ? "검토 완료된 과제 보기 →"
                  : "과제 안내 및 제출 열기 →"
                : activeNode.status === "done"
                  ? "다시 복습하기 →"
                  : hasCheckpoint
                    ? "이어서 진행하기 →"
                    : "이 활동 시작하기 →";

  const detailPanelContent = (
    <div className="jm-detail-inner">
      <div className="jm-detail-head">
        <div className="pb-doc-title-line">
          <span className="pill pill-brand">{activeNode.stageTag}</span>
          {activeNode.kind === "activity" && activeActMeta && (
            <span
              className={`pill ${
                activeActMeta.deliveryMode === "offline"
                  ? "pill-success"
                  : activeActMeta.deliveryMode === "hybrid"
                    ? "pill-warn"
                    : "pill-brand"
              }`}
            >
              {deliveryModeLabel(activeActMeta.deliveryMode)}
            </span>
          )}
          {activeNode.kind === "activity" && (
            <span
              className={`pill ${activeNode.required ? "pill-info" : "pill-neutral"}`}
            >
              {activeNode.required ? "필수 활동" : "선택 활동"}
            </span>
          )}
          {activeNode.kind === "activity" &&
            activeActMeta &&
            isAdminConfirmedPolicy(activeActMeta.completionPolicy) &&
            activeNode.status !== "done" && (
              <span className="pill pill-warn">
                {activeActMeta.completionPolicy === "admin_review"
                  ? "담당자 검토 대기"
                  : "담당자 출석 확인 필요"}
              </span>
            )}
          <span
            className={`pill ${
              activeNode.status === "done"
                ? "pill-success"
                : activeNode.status === "current"
                  ? "pill-warn"
                  : "pill-neutral"
            }`}
          >
            {activeNode.status === "done"
              ? "완료"
              : activeNode.status === "current"
                ? "진행 중"
                : "예정"}
          </span>
          {activeNode.estimatedMinutes !== null && (
            <span className="jm-time-chip">
              약 {activeNode.estimatedMinutes}분
            </span>
          )}
        </div>
        <h2>{activeNode.title}</h2>
        <p className="jm-detail-purpose">{activeNode.purpose}</p>
      </div>

      <div className="jm-detail-block">
        <span className="jm-block-label">이 단계에서 배우는 내용</span>
        <ul className="jm-learning-list">
          {activeNode.learnings.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      {sameStageActivities.length > 0 && (
        <div className="jm-detail-block">
          <span className="jm-block-label">
            이 단계의 전체 활동 ({sameStageActivities.length}개)
          </span>
          <div className="jm-stage-act-list">
            {sameStageActivities.map((act) => {
              const isDone = Boolean(activeHire.completions[act.id]);
              const isCurrentSel = act.id === activeNode.id;
              return (
                <button
                  key={act.id}
                  type="button"
                  className={`jm-stage-act-row ${isCurrentSel ? "jm-stage-act-active" : ""}`}
                  onClick={() => {
                    const matched = nodes.find((n) => n.id === act.id);
                    if (matched) selectNode(matched);
                  }}
                >
                  <span
                    className={`jm-mini-check ${isDone ? "done" : ""}`}
                    aria-hidden="true"
                  >
                    {isDone ? "✓" : "•"}
                  </span>
                  <span className="jm-stage-act-title">
                    {cleanDisplayTitle(act.title)}
                  </span>
                  <span
                    className={`pill ${act.required ? "pill-brand" : "pill-neutral"}`}
                  >
                    {act.required ? "필수" : "선택"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(activeNode.room || activeNode.colleague) && (
        <div className="jm-detail-block jm-context-card">
          {activeNode.colleague && (
            <div className="jm-colleague-row">
              <img
                src={activeNode.colleague.photo}
                alt={activeNode.colleague.name}
              />
              <div>
                <strong>
                  {activeNode.colleague.name} · {activeNode.colleague.relation}
                </strong>
                <span>
                  {isAuditoriumNode
                    ? "가상 대강의장"
                    : activeNode.room
                      ? `가상 오피스 · ${activeNode.room.label}`
                      : activeNode.colleague.department}
                </span>
              </div>
            </div>
          )}
          {!activeNode.colleague && activeNode.room && (
            <div className="jm-colleague-row">
              <div>
                <strong>가상 오피스 연결 공간</strong>
                <span>{activeNode.room.label}</span>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="jm-guide-note">
        <strong>PreOn Guide 안내</strong>
        <p>{activeNode.guideTip}</p>
      </div>

      <div className="jm-detail-actions">
        <button
          type="button"
          className="btn btn-primary jm-btn-full"
          onClick={() => startNodeAction(activeNode)}
        >
          {primaryActionLabel}
        </button>

        {activeHire.spaceEnabled && (
          <button
            type="button"
            className="btn btn-secondary jm-btn-full jm-office-cta"
            onClick={handleEnterVirtualOffice}
          >
            {isAuditoriumNode
              ? "가상 대강의장 입장하기 →"
              : "가상 오피스 입장하기 →"}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="jm-root jm-root-v31">
      {/* Compact Slim Top Header */}
      <header className="jm-header jm-header-v31">
        <div className="jm-header-copy">
          <h1>{activeHire.name}님의 온보딩 여정</h1>
          <p>입사 준비부터 실습과 여정 완료까지, 항로에서 다음 할 일을 확인하세요.</p>
          <Link className="btn btn-secondary btn-sm" to="/employee/space/auditorium?lesson=onboarding">대강의실 교육 영상 보기</Link>
        </div>

        <div className="jm-header-right">
          <div className="jm-progress-pill">
            <span>필수 진도</span>
            <strong>
              {progress.completedRequired}/{progress.requiredCount} (
              {progress.percent}%)
            </strong>
          </div>
          <div
            className="jm-mode-toggle ojt-journey-mode"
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
              여정 지도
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
          <EmployeeOjtEntry
            hire={activeHire}
            contents={state.contents}
            toInbox
          />
          {activeHire.spaceEnabled && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleEnterVirtualOffice}
            >
              가상 오피스 입장하기 →
            </button>
          )}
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

      <OjtFlightMap
        catalog={state.ojtCatalog}
        assignments={routeAssignments}
        milestones={milestones}
        finish={finish}
        selected={selectedStop}
        onSelect={(id) => {
          const next = new URLSearchParams(searchParams);
          next.set("stop", id);
          setSearchParams(next, { replace: true });
        }}
        showMap={viewMode === "map"}
      />

      {hasViewedDetail && (
        <aside className="jm-detail-aside" aria-label="선택한 활동 상세">
          {detailPanelContent}
        </aside>
      )}

      {/* Mobile Bottom Sheet for Selected Stage Detail */}
      {mobileSheetOpen && (
        <div
          className="jm-sheet-backdrop"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="jm-mobile-sheet"
            role="dialog"
            aria-label={`${activeNode.title} 상세 정보`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="jm-sheet-handle-bar">
              <span className="jm-sheet-handle" aria-hidden="true" />
              <button
                type="button"
                className="guide-icon-btn"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="상세 시트 닫기"
              >
                ×
              </button>
            </div>
            {detailPanelContent}
          </div>
        </div>
      )}

      <details className="ojt-journey-other" ref={otherActivitiesRef}>
        <summary>입사 활동 상세 목록</summary>
        <div className="pb-hairline-list">
          {otherActivities.map((node, idx) => (
            <div key={node.id} className="pb-hairline-row jm-list-row">
              <span
                className={`jm-list-badge jm-list-badge-${node.status}`}
                aria-hidden="true"
              >
                {node.status === "done" ? "✓" : idx + 1}
              </span>
              <div className="jm-list-main">
                <div className="pb-doc-title-line">
                  <span className="pill pill-neutral">{node.stageTag}</span>
                  {node.kind === "activity" && (
                    <span
                      className={`pill ${node.required ? "pill-brand" : "pill-neutral"}`}
                    >
                      {node.required ? "필수" : "선택"}
                    </span>
                  )}
                </div>
                <h3>{node.title}</h3>
                <p>
                  {node.activity
                    ? zoneLabel(node.activity.zoneId)
                    : node.purpose}
                </p>
              </div>
              <div className="jm-list-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => selectNode(node)}
                >
                  상세
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${node.status === "done" ? "btn-secondary" : "btn-primary"}`}
                  onClick={() => startNodeAction(node)}
                >
                  {node.activity &&
                  opensOjtPractice(node.activity, node.content)
                    ? "OJT 실습 열기"
                    : node.status === "done"
                      ? "복습"
                      : "시작"}
                </button>
              </div>
            </div>
          ))}
        </div>

        {activeHire.spaceEnabled && (
          <div style={{ marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-primary jm-btn-full"
              onClick={handleEnterVirtualOffice}
            >
              가상 오피스 입장하기 →
            </button>
          </div>
        )}
      </details>
    </div>
  );
}
