import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AirJourneyRoute } from "../components/AirJourneyRoute";
import { airWorkbooks } from "../demo/air-workbook";
import { readWorkbookDraft, workbookStorageKey } from "../demo/air-workbook-storage";
import { useDemo } from "../demo/store";
import type { OjtCatalogEntry } from "../demo/contracts";
import "./OjtFlightMap.css";

export const OJT_STOPS = [
  { id: "requests", title: "요청·연락", first: 1, last: 6 },
  { id: "meetings", title: "회의·문서", first: 7, last: 11 },
  { id: "reporting", title: "표·설문·보고", first: 12, last: 16 },
  { id: "security", title: "공유·보안", first: 17, last: 19 },
  { id: "applications", title: "사내 신청", first: 20, last: 22 },
  { id: "handoff", title: "협조·인계", first: 23, last: 28 },
] as const;

export type OjtStopId = (typeof OJT_STOPS)[number]["id"];

export function getOjtStop(code: string | undefined) {
  if (!code || !/^OJT-\d{2}$/.test(code)) return undefined;
  const number = Number(code.slice(4));
  return OJT_STOPS.find(({ first, last }) => number >= first && number <= last);
}

export type JourneyStopId = OjtStopId | "prep" | "documents" | "first-day" | "activities" | "finish";

export interface JourneyMilestone {
  id: Exclude<JourneyStopId, OjtStopId>;
  title: string;
  summary: string;
  done: boolean;
  action?: string;
  onOpen?: () => void;
}

interface FlightTask {
  completion: boolean;
  start?: () => void;
}

const point = (index: number, count: number) => ({
  x: ((index + 0.5) / count) * 100,
  y: 71 - (42 * index) / (count - 1) - 7 * Math.sin(index * 1.35),
});

function flightPath(count: number) {
  let path = `M ${point(0, count).x} ${point(0, count).y}`;
  for (let i = 1; i < count; i += 1) {
    const from = point(i - 1, count);
    const to = point(i, count);
    const x = (from.x + to.x) / 2;
    path += ` C ${x} ${from.y}, ${x} ${to.y}, ${to.x} ${to.y}`;
  }
  return path;
}

export function OjtFlightMap({
  catalog,
  assignments,
  milestones,
  finish,
  selected,
  flightTarget = null,
  onSelect,
  showMap,
  preview = false,
}: {
  catalog: readonly OjtCatalogEntry[];
  assignments: ReadonlyMap<string, FlightTask>;
  milestones: readonly JourneyMilestone[];
  finish: JourneyMilestone;
  selected: JourneyStopId | null;
  flightTarget?: OjtStopId | null;
  onSelect: (stop: JourneyStopId) => void;
  showMap: boolean;
  preview?: boolean;
}) {
  const ojtStops = OJT_STOPS.map((stop) => {
    const entries = catalog.filter(({ code }) => getOjtStop(code)?.id === stop.id);
    const assigned = entries.filter(({ code }) => assignments.has(code));
    const done = assigned.filter(({ code }) => assignments.get(code)?.completion);
    return {
      kind: "ojt" as const,
      id: stop.id,
      title: `${stop.title} OJT`,
      shortTitle: stop.title,
      entries,
      assigned,
      doneCount: done.length,
      done: assigned.length > 0 && assigned.length === done.length,
      pending: done.length < assigned.length,
    };
  });
  const stops = [
    ...milestones.map((stop) => ({ ...stop, kind: "milestone" as const })),
    ...ojtStops,
    { ...finish, kind: "milestone" as const },
  ];
  const current = stops.find((stop) => stop.kind === "milestone" ? !stop.done : stop.pending) ?? stops[stops.length - 1]!;
  const active = stops.find(({ id }) => id === selected) ?? current;
  const planeStop = stops.find(({ id }) => id === flightTarget) ?? active;
  const plane = point(stops.indexOf(planeStop), stops.length);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;
    const x = viewport.scrollWidth * plane.x / 100;
    if (x < viewport.scrollLeft + 50 || x > viewport.scrollLeft + viewport.clientWidth - 50) {
      viewport.scrollLeft = x - viewport.clientWidth / 2;
    }
  }, [plane.x, preview, showMap]);

  const detailRef = useRef<HTMLDivElement>(null);
  const routeStops = stops.map((stop, index) => ({
    id: stop.id,
    title: stop.kind === "ojt" ? stop.shortTitle : stop.title,
    activityLabel: stop.kind === "ojt" ? "공통 OJT" : "온보딩",
    point: point(index, stops.length),
    totalCount: stop.kind === "ojt" ? stop.assigned.length : 1,
    completedCount: stop.kind === "ojt" ? stop.doneCount : Number(stop.done),
    done: stop.done,
  }));

  return (
    <section className="ojt-flight" aria-label="온보딩 항로">
      {showMap && (
        preview ? (
        <div className="ojt-flight-map">
          <div className="ojt-flight-brand">
            <img src="/ojt-brand/air-premia-logo.png" alt="AIR PREMIA" width="477" height="57" />
            <strong>프로그램 초안</strong>
          </div>
          <div className="ojt-flight-scroll" ref={viewportRef} tabIndex={0} aria-label="항로 지도">
            <div className="ojt-flight-sky">
              <div
                className="ojt-flight-plane"
                role="img"
                aria-label={`에어프레미아 비행기 · ${planeStop.title}`}
                style={{ left: `${plane.x}%`, top: `${plane.y}%` }}
              >
                <i className="ojt-flight-plane-tail" />
                <i className="ojt-flight-plane-wing" />
                <i className="ojt-flight-plane-body"><b>AIR PREMIA</b></i>
              </div>
              <svg className="ojt-flight-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={flightPath(stops.length)} />
              </svg>
              {stops.map((stop, index) => {
                const { x, y } = point(index, stops.length);
                return (
                  <button
                    key={stop.id}
                    type="button"
                    className={`ojt-flight-stop${stop.done ? " is-finished" : ""}`}
                    aria-pressed={active.id === stop.id}
                    aria-label={stop.title}
                    onClick={() => onSelect(stop.id)}
                    style={{ left: `${x}%`, top: `${y}%` }}
                  >
                    <span aria-hidden="true" className="ojt-flight-dot">{stop.done ? "✓" : ""}</span>
                    <span className="ojt-flight-label">{stop.kind === "ojt" ? <>{stop.shortTitle}<small> OJT</small></> : stop.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        ) : (
        <AirJourneyRoute
          stops={routeStops}
          selectedId={active.id}
          onArrive={onSelect}
          onViewDetails={() => detailRef.current?.scrollIntoView({ block: "start" })}
        />
        )
      )}
      <div ref={detailRef} className="air-route-activity">
      {(showMap ? [active] : stops).map((stop) => stop.kind === "milestone" ? (
        <section className="ojt-flight-card ojt-flight-milestone" key={stop.id}>
          <header>
            <h2>{stop.title}</h2>
            {!preview && <span>{stop.done ? "완료" : "미완료"}</span>}
          </header>
          <div>
            <p>{stop.summary}</p>
            {stop.onOpen && <button type="button" className="btn btn-primary btn-sm" onClick={stop.onOpen}>{stop.action}</button>}
          </div>
          {!preview && <WorkbookLink station={stop.id} />}
        </section>
      ) : (
        <section className="ojt-flight-card" key={stop.id} aria-label={`${stop.title} 과제 목록`}>
          <header>
            <h2>{stop.title}</h2>
            <span>
              {stop.entries.length}개 과제
              {preview
                ? ` · 초안에 ${stop.assigned.length}개 포함`
                : stop.assigned.length > 0 && ` · 배정 ${stop.doneCount}/${stop.assigned.length} 완료`}
            </span>
          </header>
          {!preview && <WorkbookLink station={stop.id} />}
          <ul>
            {stop.entries.map(({ code, title }) => {
              const task = assignments.get(code);
              return (
                <li key={code}>
                  <span className="ojt-flight-code">{code}</span>
                  <strong>{title}</strong>
                  {task?.start ? (
                    <button type="button" className="btn btn-sm btn-secondary" onClick={task.start}
                      aria-label={`${title} ${task.completion ? "복습" : "실습 열기"}`}>
                      {task.completion ? "복습" : "실습 열기"}
                    </button>
                  ) : (
                    <span className="ojt-flight-unassigned">{preview ? task ? "포함" : "—" : "미배정"}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      </div>
    </section>
  );
}

function WorkbookLink({ station }: { station: keyof typeof airWorkbooks }) {
  const workbook = airWorkbooks[station];
  const { state, activeHire } = useDemo();
  const saved = readWorkbookDraft(workbookStorageKey(state.resetEpoch, activeHire.id, station), station);
  return (
    <div className="air-stop-workbook">
      <div><strong>{workbook.title}</strong><span>{workbook.deliverable}</span>{saved && <small className="pill pill-success">작성본 저장됨</small>}</div>
      <Link className="btn btn-secondary btn-sm" to={`/employee/workbook/${station}`}>{saved ? "작성본 다시 열기" : "업무 자료와 작성 양식"}</Link>
    </div>
  );
}
