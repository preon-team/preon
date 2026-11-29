import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { JourneyActivity, StageId } from "../demo/contracts";
import {
  contentKindLabel,
  isHireAssigned,
  stageLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

type JourneyNodeKind = "preboarding" | "activity" | "finish";

interface MapNode {
  id: string;
  kind: JourneyNodeKind;
  title: string;
  stageTag: string;
  subtitle: string;
  status: "done" | "current" | "upcoming";
  required: boolean;
  activity?: JourneyActivity | undefined;
  x: number;
  y: number;
}

const STAGE_ORDER: Record<StageId, number> = {
  day1: 0,
  week1: 1,
  month1: 2,
};

/**
 * Curated S-curve waypoint anchors tracing the sunlit stone walkway on
 * /media/journey-landscape.jpg (from bottom-left lobby → center studio →
 * mid-right cobalt workshop → upper-right rooftop garden terrace).
 */
function computeCurveCoordinates(count: number): { x: number; y: number }[] {
  const controlPts: { x: number; y: number }[] = [
    { x: 11, y: 72 },
    { x: 26, y: 58 },
    { x: 42, y: 55 },
    { x: 57, y: 47 },
    { x: 73, y: 42 },
    { x: 87, y: 36 },
  ];
  if (count <= 1) return [controlPts[0]!];
  if (count === controlPts.length) return controlPts;

  const result: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const scaled = t * (controlPts.length - 1);
    const seg = Math.min(Math.floor(scaled), controlPts.length - 2);
    const localT = scaled - seg;
    const p0 = controlPts[seg]!;
    const p1 = controlPts[seg + 1]!;
    result.push({
      x: Math.round((p0.x + (p1.x - p0.x) * localT) * 10) / 10,
      y: Math.round((p0.y + (p1.y - p0.y) * localT) * 10) / 10,
    });
  }
  return result;
}

function buildSvgCurvePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
  const parts = [`M ${points[0]!.x} ${points[0]!.y}`];
  for (let i = 0; i < points.length - 1; i += 1) {
    const curr = points[i]!;
    const next = points[i + 1]!;
    const midX = (curr.x + next.x) / 2;
    parts.push(`C ${midX} ${curr.y}, ${midX} ${next.y}, ${next.x} ${next.y}`);
  }
  return parts.join(" ");
}

export function EmployeeJourneyView() {
  const { activeHire } = useDemo();
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const assigned = isHireAssigned(activeHire);
  const progress = summarizeProgress(activeHire);

  const sortedActivities = useMemo(
    () =>
      [...activeHire.assignedActivities].sort(
        (a, b) => STAGE_ORDER[a.stageId] - STAGE_ORDER[b.stageId],
      ),
    [activeHire.assignedActivities],
  );

  const nodes = useMemo<MapNode[]>(() => {
    const preDone = activeHire.preboardingFinished || activeHire.offerAccepted;
    const raw: Omit<MapNode, "x" | "y" | "status">[] = [
      {
        id: "milestone-preboarding",
        kind: "preboarding",
        title: "입사 전 안내",
        stageTag: "Preboarding",
        subtitle: preDone
          ? "입사 제안·팀 소개·첫 출근 안내 완료"
          : "합격 안내·입사 제안·서류 준비",
        required: true,
      },
      ...sortedActivities.map((act) => ({
        id: act.id,
        kind: "activity" as const,
        title: act.title,
        stageTag: stageLabel(act.stageId),
        subtitle: `${contentKindLabel(act.kind)} · ${zoneLabel(act.zoneId)}`,
        required: act.required,
        activity: act,
      })),
      {
        id: "milestone-finish",
        kind: "finish",
        title: "온보딩 완주",
        stageTag: "Complete",
        subtitle:
          progress.completedAllRequired && assigned
            ? "필수 온보딩을 모두 완주했어요!"
            : "필수 활동을 마치면 완주 배지가 열려요",
        required: true,
      },
    ];

    let foundCurrent = false;
    const coords = computeCurveCoordinates(raw.length);
    return raw.map((item, idx) => {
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

      const pt = coords[idx] ?? { x: 50, y: 50 };
      return {
        ...item,
        status,
        x: pt.x,
        y: pt.y,
      };
    });
  }, [
    activeHire.completions,
    activeHire.offerAccepted,
    activeHire.preboardingFinished,
    assigned,
    progress.completedAllRequired,
    sortedActivities,
  ]);

  const currentNode =
    nodes.find((n) => n.status === "current") ?? nodes[nodes.length - 1]!;
  const [selectedId, setSelectedId] = useState<string>(currentNode.id);

  const activeNode = nodes.find((n) => n.id === selectedId) ?? currentNode;

  const doneCountForPath = useMemo(() => {
    let lastDoneIdx = 0;
    nodes.forEach((n, idx) => {
      if (n.status === "done" || n.status === "current") {
        lastDoneIdx = idx;
      }
    });
    return lastDoneIdx;
  }, [nodes]);

  const fullPathD = useMemo(() => buildSvgCurvePath(nodes), [nodes]);
  const completedPathD = useMemo(
    () => buildSvgCurvePath(nodes.slice(0, doneCountForPath + 1)),
    [nodes, doneCountForPath],
  );

  function openNodeAction(node: MapNode) {
    if (node.kind === "preboarding") {
      navigate("/employee/preboarding");
    } else if (node.kind === "activity" && node.activity) {
      navigate(`/employee/learn/${node.activity.id}?channel=journey`);
    } else {
      navigate("/employee/profile");
    }
  }

  return (
    <div className="jm-root">
      {/* Sleek Editorial Top Header */}
      <header className="jm-header">
        <div className="jm-header-copy">
          <span className="pb-eyebrow">
            ONBOARDING JOURNEY MAP
            {activeHire.assignedJourneyVersion
              ? ` · 배정 여정 v${activeHire.assignedJourneyVersion}`
              : ""}
          </span>
          <h1>{activeHire.name}님의 온보딩 여정 지도</h1>
          <p>
            입사 전 안내부터 Day 1 · Week 1 · Month 1까지 배정된 온보딩 흐름을
            한눈에 따라가며 바로 시작해 보세요.
          </p>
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
            className="jm-mode-toggle"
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
        </div>
      </header>

      {!assigned && (
        <div className="jm-unassigned-banner">
          <div>
            <strong>온보딩 여정 배정 대기 중</strong>
            <p>
              담당자가 맞춤 온보딩 여정을 배정하면 Day 1~Month 1 활동 노드가 이
              지도 위에 자동으로 연결됩니다. 그동안 입사 전 안내와 팀 소개를
              먼저 살펴보세요.
            </p>
          </div>
          <Link to="/employee/preboarding" className="btn btn-primary btn-sm">
            입사 전 안내 보기 →
          </Link>
        </div>
      )}

      {/* Illustrated Landscape Map (Desktop & Tablet visual stage) */}
      {viewMode === "map" && (
        <section
          className="jm-stage-section"
          aria-label="일러스트 온보딩 여정 지도"
        >
          <div className="jm-canvas">
            <img
              src="/media/journey-landscape.jpg"
              alt="한빛테크 온보딩 여정 일러스트 풍경"
              className="jm-backdrop"
            />
            <div className="jm-backdrop-veil" aria-hidden="true" />

            {/* SVG S-curve Route */}
            <svg
              className="jm-path-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d={fullPathD} className="jm-path-base" />
              <path d={completedPathD} className="jm-path-done" />
            </svg>

            {/* Dynamic HR-Assigned Journey Nodes */}
            {nodes.map((node, index) => {
              const isSelected = activeNode.id === node.id;
              const isCurrent = node.status === "current";
              const labelAbove =
                !isCurrent &&
                index > 0 &&
                index < nodes.length - 1 &&
                index % 2 === 1;
              return (
                <div
                  key={node.id}
                  className={`jm-node-anchor ${isSelected ? "jm-node-selected" : ""}`}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                >
                  {isCurrent && (
                    <span
                      className="jm-avatar-marker"
                      aria-label="현재 진행 위치"
                    >
                      <span className="jm-avatar-dot">
                        {activeHire.name.slice(0, 1)}
                      </span>
                      <span className="jm-avatar-tag">현재 위치</span>
                    </span>
                  )}

                  <button
                    type="button"
                    className={`jm-node-btn jm-node-${node.status}`}
                    onClick={() => setSelectedId(node.id)}
                    aria-pressed={isSelected}
                  >
                    <span className="jm-node-circle" aria-hidden="true">
                      {node.status === "done"
                        ? "✓"
                        : node.kind === "finish"
                          ? "★"
                          : index + 1}
                    </span>
                    <span
                      className={`jm-node-card ${labelAbove ? "jm-node-card-above" : "jm-node-card-below"}`}
                    >
                      <span className="jm-node-stage">
                        {node.stageTag}
                        {node.kind === "activity" && (
                          <em>{node.required ? " · 필수" : " · 선택"}</em>
                        )}
                      </span>
                      <strong>{node.title}</strong>
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Selected Node Action Bar */}
          <div className="jm-inspector">
            <div className="jm-inspector-info">
              <div className="pb-doc-title-line">
                <span className="pill pill-brand">{activeNode.stageTag}</span>
                {activeNode.kind === "activity" && (
                  <span
                    className={`pill ${activeNode.required ? "pill-info" : "pill-neutral"}`}
                  >
                    {activeNode.required ? "필수 활동" : "선택 활동"}
                  </span>
                )}
                {activeNode.activity?.ojtCode && (
                  <span className="pill pill-brand">
                    {activeNode.activity.ojtCode}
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
                    ? "완료됨"
                    : activeNode.status === "current"
                      ? "지금 추천"
                      : "진행 예정"}
                </span>
              </div>
              <h2>{activeNode.title}</h2>
              <p>{activeNode.subtitle}</p>
            </div>

            <div className="jm-inspector-actions">
              {activeNode.kind === "activity" &&
                activeNode.activity &&
                activeHire.spaceEnabled && (
                  <Link
                    to={`/employee/space?spot=${activeNode.activity.zoneId}`}
                    className="btn btn-secondary"
                  >
                    가상 오피스에서 수행
                  </Link>
                )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openNodeAction(activeNode)}
              >
                {activeNode.kind === "preboarding"
                  ? "입사 전 안내 열기 →"
                  : activeNode.kind === "finish"
                    ? "온보딩 기록 보기 →"
                    : activeNode.status === "done"
                      ? "다시 복습하기 →"
                      : "이 활동 시작하기 →"}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Accessible List View (and Mobile Vertical Timeline) */}
      <section
        className={`jm-list-section ${viewMode === "map" ? "jm-mobile-only-list" : ""}`}
        aria-label="온보딩 여정 단계별 목록"
      >
        <div className="jm-mobile-banner">
          <img
            src="/media/journey-landscape.jpg"
            alt="온보딩 여정 일러스트 배너"
          />
          <div className="jm-mobile-banner-caption">
            <span>전체 진행률 {progress.percent}%</span>
            <strong>{activeHire.name}님의 온보딩 여정</strong>
          </div>
        </div>

        <div className="pb-hairline-list">
          {nodes.map((node, idx) => (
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
                  {node.activity?.ojtCode && (
                    <span className="pill pill-info">
                      {node.activity.ojtCode}
                    </span>
                  )}
                </div>
                <h3>{node.title}</h3>
                <p>{node.subtitle}</p>
              </div>
              <div className="jm-list-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${node.status === "done" ? "btn-secondary" : "btn-primary"}`}
                  onClick={() => openNodeAction(node)}
                >
                  {node.kind === "preboarding"
                    ? "열기"
                    : node.kind === "finish"
                      ? "기록"
                      : node.status === "done"
                        ? "복습"
                        : "시작"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
