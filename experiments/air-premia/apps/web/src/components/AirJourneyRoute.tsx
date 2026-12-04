import { useEffect, useRef, useState } from "react";
import "./air-journey-route.css";

export type JourneyStop<Id extends string = string> = {
  id: Id;
  title: string;
  activityLabel: string;
  point: Point;
  totalCount?: number | undefined;
  completedCount?: number | undefined;
  done?: boolean | undefined;
};

type Point = { x: number; y: number };

function segmentPoint(from: Point, to: Point, progress: number): Point {
  const easedY = progress ** 2 * (3 - 2 * progress);
  return {
    x: from.x + progress * (to.x - from.x),
    y: from.y + easedY * (to.y - from.y),
  };
}

function tracePath(points: Point[]) {
  return points.map((point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x} ${point.y}`;
    const segment = (point.x - previous.x) / 3;
    return `C ${previous.x + segment} ${previous.y}, ${point.x - segment} ${point.y}, ${point.x} ${point.y}`;
  }).join(" ");
}

export function AirJourneyRoute<Id extends string>({
  stops,
  selectedId,
  onArrive,
  onViewDetails,
}: {
  stops: readonly JourneyStop<Id>[];
  selectedId: Id;
  onArrive: (id: Id) => void;
  onViewDetails: () => void;
}) {
  const stopsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const shuttle = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const selected = Math.max(0, stops.findIndex((stop) => stop.id === selectedId));
  const [destination, setDestination] = useState<number | null>(null);
  const points = stops.map((stop) => stop.point);
  const point = points[selected]!;
  const current = stops[selected]!;
  const next = stops[selected + 1];
  const path = tracePath(points);
  const completedStopCount = stops.filter((s) => s.done).length;

  useEffect(() => () => animation.current?.cancel(), []);

  useEffect(() => {
    centerStop(selected, "instant", true);
  }, [selected]);

  function centerStop(index: number, behavior: ScrollBehavior, onlyIfHidden = false) {
    const scrollArea = viewport.current;
    const stop = stopsRef.current[index];
    if (!scrollArea || !stop) return;
    const view = scrollArea.getBoundingClientRect();
    const marker = stop.getBoundingClientRect();
    if (onlyIfHidden && marker.left >= view.left + 60 && marker.right <= view.right - 60) return;
    scrollArea.scrollTo({
      left: scrollArea.scrollLeft + (marker.left + marker.right - view.left - view.right) / 2,
      behavior,
    });
  }

  function rideTo(index: number) {
    if (destination !== null || index === selected) return;
    const marker = shuttle.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!marker || reduceMotion || !marker.animate) {
      onArrive(stops[index]!.id);
      return;
    }

    const direction = index > selected ? 1 : -1;
    const legs = Math.abs(index - selected);
    const samplesPerLeg = 16;
    const keyframes = Array.from({ length: legs * samplesPerLeg + 1 }, (_, sample) => {
      const leg = Math.min(legs - 1, Math.floor(sample / samplesPerLeg));
      const from = points[selected + leg * direction]!;
      const to = points[selected + (leg + 1) * direction]!;
      const { x, y } = segmentPoint(from, to, sample / samplesPerLeg - leg);
      return { left: `${x}%`, top: `${y}%` };
    });
    setDestination(index);
    centerStop(index, "smooth");
    const ride = marker.animate(keyframes, {
      duration: Math.min(1400, 600 + (legs - 1) * 135),
      easing: "ease-in-out",
      fill: "forwards",
    });
    animation.current = ride;
    void ride.finished.then(() => {
      animation.current = null;
      onArrive(stops[index]!.id);
      setDestination(null);
      // Keep the final animation frame in place until React commits the new stop.
      window.requestAnimationFrame(() => ride.cancel());
    }).catch(() => {});
  }

  return (
    <section className="gc-shuttle-route" aria-labelledby="gc-shuttle-route-title">
      <header className="gc-shuttle-route-header">
        <div>
          <p>에어프레미아</p>
          <h2 id="gc-shuttle-route-title">에어프레미아 온보딩 여정</h2>
        </div>
        <p>
          완료 정류장 <strong>{completedStopCount}/{stops.length}</strong> ·
          입사 준비에서 공항 여객서비스 OJT를 거쳐 완주까지 이동해요.
        </p>
      </header>
      <div className="gc-shuttle-viewport" ref={viewport}>
        <div className="gc-shuttle-stage" style={{ minWidth: Math.max(760, stops.length * 112) }}>
          <svg className="gc-shuttle-track" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="gc-shuttle-track-shadow" d={path} />
            <path className="gc-shuttle-track-edge" d={path} />
            <path className="gc-shuttle-track-road" d={path} />
            <path className="gc-shuttle-track-center" d={path} />
          </svg>
          <ol className="gc-shuttle-stops" aria-label="입사 준비에서 온보딩 완주까지">
            {stops.map((stop, index) => {
              const position = points[index]!;
              const isStart = index === 0;
              const isEnd = index === stops.length - 1;
              const isDone = Boolean(stop.done);
              const totalCount = stop.totalCount ?? 0;
              const completedCount = stop.completedCount ?? 0;
              const hasProgress = totalCount > 0;
              const statusText = isDone
                ? `완료 ${completedCount}/${totalCount}`
                : completedCount > 0
                  ? `진행 ${completedCount}/${totalCount}`
                  : hasProgress
                    ? `활동 ${totalCount}건`
                    : null;
              const label = isStart ? "출발" : isEnd ? "도착" : `정류장 ${index + 1}`;
              return (
                <li
                  key={stop.id}
                  className={`gc-shuttle-stop${isStart ? " gc-shuttle-stop-start" : ""}${isEnd ? " gc-shuttle-stop-end" : ""}${isDone ? " gc-shuttle-stop-done" : ""}`}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}
                >
                  <button
                    type="button"
                    className="gc-shuttle-stop-button"
                    ref={(element) => { stopsRef.current[index] = element; }}
                    aria-current={selected === index ? "step" : undefined}
                    aria-disabled={destination !== null || undefined}
                    aria-label={`${label}, ${stop.title}, ${stop.activityLabel}${statusText ? `, ${statusText}` : ""}`}
                    onClick={() => {
                      if (destination !== null) return;
                      if (selected === index) onViewDetails();
                      else rideTo(index);
                    }}
                  >
                    <span className="gc-shuttle-stop-pin" aria-hidden="true">
                      {isDone ? "✓" : isEnd ? "★" : isStart ? "●" : index + 1}
                    </span>
                    <span className="gc-shuttle-stop-copy">
                      <strong>{stop.title}</strong>
                      <span>{stop.activityLabel}</span>
                      {statusText && (
                        <em
                          className={`gc-shuttle-stop-badge${isDone ? " gc-shuttle-stop-badge-done" : completedCount > 0 ? " gc-shuttle-stop-badge-progress" : ""}`}
                        >
                          {statusText}
                        </em>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div
            ref={shuttle}
            className={`gc-route-shuttle${destination === null || points[destination]!.x < point.x ? " gc-route-shuttle-back" : ""}`}
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            aria-hidden="true"
          >
            <span className="gc-route-shuttle-name">AIR PREMIA</span>
            <span className="gc-airplane-mark">✈</span>
          </div>
        </div>
      </div>
      <footer className="gc-shuttle-route-footer">
        <p className="gc-shuttle-route-summary">정류장을 눌러 원하는 장소의 활동을 확인할 수 있어요.</p>
        <div className="gc-shuttle-controls">
          <div className="gc-shuttle-arrival" aria-live="polite">
            <span>{destination !== null ? "비행기 이동 중" : next ? "현재 정류장" : "종점 도착"}</span>
            <strong>{destination === null ? current.title : stops[destination]?.title}</strong>
          </div>
          <button type="button" disabled={destination !== null} onClick={onViewDetails}>활동 상세</button>
          {next && (
            <button type="button" disabled={destination !== null} onClick={() => rideTo(selected + 1)}>
              {selected === 0 ? "항로 출발" : `${next.title} 이동`}
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}
