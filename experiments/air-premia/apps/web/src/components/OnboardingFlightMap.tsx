import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { AirJourneyRoute } from "./AirJourneyRoute";
import { airWorkbooks, type AirWorkbookId } from "../demo/air-workbook";
import { readWorkbookDraft, workbookStorageKey } from "../demo/air-workbook-storage";
import { useDemo } from "../demo/store";
import "./OnboardingFlightMap.css";

export type JourneyStopId = "prep" | "documents" | "first-day" | "activities" | "finish";

export interface JourneyMilestone {
  id: JourneyStopId;
  title: string;
  summary: string;
  done: boolean;
  action?: string;
  onOpen?: () => void;
}

const point = (index: number, count: number) => ({
  x: ((index + 0.5) / count) * 100,
  y:
    count <= 1
      ? 50
      : 71 - (42 * index) / (count - 1) - 7 * Math.sin(index * 1.35),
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

export function OnboardingFlightMap({
  milestones,
  finish,
  selected,
  onSelect,
  showMap,
  preview = false,
}: {
  milestones: readonly JourneyMilestone[];
  finish: JourneyMilestone;
  selected: JourneyStopId | null;
  onSelect: (stop: JourneyStopId) => void;
  showMap: boolean;
  preview?: boolean;
}) {
  const stops = [...milestones, finish];
  const current = stops.find((stop) => !stop.done) ?? stops[stops.length - 1]!;
  const active = stops.find(({ id }) => id === selected) ?? current;
  const plane = point(stops.indexOf(active), stops.length);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewport.scrollWidth <= viewport.clientWidth) return;
    const x = (viewport.scrollWidth * plane.x) / 100;
    if (
      x < viewport.scrollLeft + 50 ||
      x > viewport.scrollLeft + viewport.clientWidth - 50
    ) {
      viewport.scrollLeft = x - viewport.clientWidth / 2;
    }
  }, [plane.x, preview, showMap]);

  const detailRef = useRef<HTMLDivElement>(null);
  const routeStops = stops.map((stop, index) => ({
    id: stop.id,
    title: stop.title,
    activityLabel: "온보딩",
    point: point(index, stops.length),
    totalCount: 1,
    completedCount: Number(stop.done),
    done: stop.done,
  }));

  return (
    <section className="onb-flight" aria-label="온보딩 항로">
      {showMap &&
        (preview ? (
          <div className="onb-flight-map">
            <div className="onb-flight-brand">
              <img
                src="/brand/air-premia-logo.png"
                alt="AIR PREMIA"
                width="477"
                height="57"
              />
              <strong>프로그램 초안</strong>
            </div>
            <div
              className="onb-flight-scroll"
              ref={viewportRef}
              tabIndex={0}
              aria-label="항로 지도"
            >
              <div className="onb-flight-sky">
                <div
                  className="onb-flight-plane"
                  role="img"
                  aria-label={`에어프레미아 비행기 · ${active.title}`}
                  style={{ left: `${plane.x}%`, top: `${plane.y}%` }}
                >
                  <i className="onb-flight-plane-tail" />
                  <i className="onb-flight-plane-wing" />
                  <i className="onb-flight-plane-body">
                    <b>AIR PREMIA</b>
                  </i>
                </div>
                <svg
                  className="onb-flight-path"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d={flightPath(stops.length)} />
                </svg>
                {stops.map((stop, index) => {
                  const { x, y } = point(index, stops.length);
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      className={`onb-flight-stop${stop.done ? " is-finished" : ""}`}
                      aria-pressed={active.id === stop.id}
                      aria-label={stop.title}
                      onClick={() => onSelect(stop.id)}
                      style={{ left: `${x}%`, top: `${y}%` }}
                    >
                      <span aria-hidden="true" className="onb-flight-dot">
                        {stop.done ? "✓" : ""}
                      </span>
                      <span className="onb-flight-label">{stop.title}</span>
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
            onViewDetails={() =>
              detailRef.current?.scrollIntoView({ block: "start" })
            }
          />
        ))}
      <div ref={detailRef} className="air-route-activity">
        {(showMap ? [active] : stops).map((stop) => (
          <section className="onb-flight-card onb-flight-milestone" key={stop.id}>
            <header>
              <h2>{stop.title}</h2>
              {!preview && <span>{stop.done ? "완료" : "미완료"}</span>}
            </header>
            <div>
              <p>{stop.summary}</p>
              {stop.onOpen && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={stop.onOpen}
                >
                  {stop.action}
                </button>
              )}
            </div>
            {!preview && stop.id in airWorkbooks && (
              <WorkbookLink station={stop.id as AirWorkbookId} />
            )}
          </section>
        ))}
      </div>
    </section>
  );
}

export function WorkbookLink({ station }: { station: AirWorkbookId }) {
  const workbook = airWorkbooks[station];
  const { state, activeHire } = useDemo();
  const saved = readWorkbookDraft(
    workbookStorageKey(state.resetEpoch, activeHire.id, station),
    station,
  );
  return (
    <div className="air-stop-workbook">
      <div>
        <strong>{workbook.title}</strong>
        <span>{workbook.deliverable}</span>
        {saved && <small className="pill pill-success">작성본 저장됨</small>}
      </div>
      <Link className="btn btn-secondary btn-sm" to={`/employee/workbook/${station}`}>
        {saved ? "작성본 다시 열기" : "업무 자료와 작성 양식"}
      </Link>
    </div>
  );
}
