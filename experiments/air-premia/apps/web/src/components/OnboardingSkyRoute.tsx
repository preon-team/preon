import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import type { OnboardingPlan, PlanItem } from "../demo/onboarding-plan";
import {
  routePoint,
  type OnboardingRoute,
  type PrepStep,
  type RoutePoint,
  type RouteWaypoint,
  type RouteWaypointId,
} from "../demo/onboarding-route";
import { KIND_LABEL, PlanItemRow, PlanRecords } from "./OnboardingFlightPlan";
import "./air-onboarding.css";
import "./air-sky-route.css";

/* ---------------- Geometry: the same cubic curve as routePath(), evaluated in pixels ---------------- */

interface Sample {
  x: number;
  y: number;
  s: number;
}

const SAMPLES_PER_LEG = 48;

function buildSamples(points: RoutePoint[]): { samples: Sample[]; stops: number[] } {
  const samples: Sample[] = [];
  const stops: number[] = [0];
  let length = 0;
  if (points.length === 0) return { samples, stops };
  samples.push({ ...points[0]!, s: 0 });
  for (let i = 1; i < points.length; i += 1) {
    const p0 = points[i - 1]!;
    const p3 = points[i]!;
    const dx = (p3.x - p0.x) / 2.2;
    const p1 = { x: p0.x + dx, y: p0.y };
    const p2 = { x: p3.x - dx, y: p3.y };
    for (let k = 1; k <= SAMPLES_PER_LEG; k += 1) {
      const t = k / SAMPLES_PER_LEG;
      const u = 1 - t;
      const x =
        u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x;
      const y =
        u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y;
      const prev = samples[samples.length - 1]!;
      length += Math.hypot(x - prev.x, y - prev.y);
      samples.push({ x, y, s: length });
    }
    stops.push(length);
  }
  return { samples, stops };
}

function sampleAt(samples: Sample[], s: number) {
  if (samples.length === 0) return { x: 0, y: 0, angle: 0 };
  const last = samples[samples.length - 1]!;
  const target = Math.max(0, Math.min(s, last.s));
  let i = 1;
  while (i < samples.length - 1 && samples[i]!.s < target) i += 1;
  const a = samples[i - 1]!;
  const b = samples[i]!;
  const f = b.s === a.s ? 0 : (target - a.s) / (b.s - a.s);
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

function partialPath(samples: Sample[], s: number) {
  const pts = samples.filter((p) => p.s <= s);
  const end = sampleAt(samples, s);
  if (pts.length === 0) return "";
  return `M ${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ")} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

const STATUS_TEXT: Record<RouteWaypoint["status"], string> = {
  done: "완료",
  current: "지금 구간",
  open: "남은 항목 있음",
  upcoming: "예정",
};

/* ---------------- Plane: an original side-profile wide-body silhouette ---------------- */

function PlaneGlyph() {
  return (
    <svg viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      <path className="asr-plane-wing-far" d="M58 22 L44 6 L52 6 L74 21 Z" />
      <path
        className="asr-plane-body"
        d="M8 24 C8 19 13 17 20 17 L96 17 C106 17 114 20 117 23 C114 26 106 28 96 28 L20 28 C13 28 8 27 8 24 Z"
      />
      <path className="asr-plane-tail" d="M10 18 L4 3 L13 3 L28 17 Z" />
      <path className="asr-plane-stab" d="M10 25 L2 31 L9 31 L22 26 Z" />
      <path className="asr-plane-wing" d="M54 25 L36 41 L46 41 L76 26 Z" />
      <rect className="asr-plane-engine" x="50" y="29" width="13" height="6" rx="3" />
      <path className="asr-plane-stripe" d="M20 24.5 L100 24.5" />
      <g className="asr-plane-windows">
        {Array.from({ length: 11 }, (_, i) => (
          <circle key={i} cx={30 + i * 6} cy="21" r="1.1" />
        ))}
      </g>
    </svg>
  );
}

/* ---------------- Component ---------------- */

const PHASE: Record<RouteWaypointId, string> = {
  pre: "dusk",
  day1: "dusk",
  week1: "twilight",
  month1: "night",
  finish: "dawn",
};

export function OnboardingSkyRoute({
  route,
  plan,
  selectedId,
  onSelect,
  itemAction,
  prepAction,
  passExtras,
}: {
  route: OnboardingRoute;
  plan: OnboardingPlan;
  selectedId: RouteWaypointId | null;
  onSelect: (id: RouteWaypointId) => void;
  itemAction?: (item: PlanItem) => ReactNode | undefined;
  prepAction?: (step: PrepStep) => ReactNode | undefined;
  passExtras?: Partial<Record<RouteWaypointId, ReactNode>>;
}) {
  const { waypoints, currentId } = route;
  const currentIndex = Math.max(0, waypoints.findIndex((w) => w.id === currentId));
  const selectedIndex = Math.max(
    0,
    waypoints.findIndex((w) => w.id === (selectedId ?? currentId)),
  );
  const selected = waypoints[selectedIndex]!;

  const stageRef = useRef<HTMLDivElement>(null);
  const beaconRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [size, setSize] = useState({ w: 1000, h: 440 });

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setSize({ w: rect.width, h: rect.height });
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, []);

  const percentPoints = useMemo(
    () => waypoints.map((_, i) => routePoint(i, waypoints.length)),
    [waypoints],
  );
  const { samples, stops } = useMemo(
    () =>
      buildSamples(
        percentPoints.map((p) => ({ x: (p.x / 100) * size.w, y: (p.y / 100) * size.h })),
      ),
    [percentPoints, size.w, size.h],
  );
  const fullPath = useMemo(
    () => partialPath(samples, Number.POSITIVE_INFINITY),
    [samples],
  );

  // Positions are tracked as a fraction of the way between waypoints (index space) so they survive resizes.
  const [planeAt, setPlaneAt] = useState(() =>
    prefersReducedMotion() ? selectedIndex : Math.max(0, currentIndex - 1),
  );
  const [trailAt, setTrailAt] = useState(() =>
    prefersReducedMotion() ? currentIndex : Math.max(0, currentIndex - 1),
  );
  const planeRef = useRef(planeAt);
  const frame = useRef<number | null>(null);
  const [flying, setFlying] = useState(false);

  const toLength = (at: number) => {
    const i = Math.floor(at);
    const f = at - i;
    const a = stops[Math.min(i, stops.length - 1)] ?? 0;
    const b = stops[Math.min(i + 1, stops.length - 1)] ?? a;
    return a + (b - a) * f;
  };

  // Fly the plane to the selected waypoint; on first mount the contrail is drawn up to the current one.
  const mounted = useRef(false);
  useEffect(() => {
    const from = planeRef.current;
    const to = selectedIndex;
    const intro = !mounted.current;
    mounted.current = true;
    const trailFrom = intro ? Math.max(0, currentIndex - 1) : currentIndex;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    if (prefersReducedMotion() || (from === to && !intro)) {
      planeRef.current = to;
      setPlaneAt(to);
      setTrailAt(currentIndex);
      return;
    }
    const legs = Math.max(Math.abs(to - from), intro ? 1 : 0);
    const duration = Math.min(1700, 750 + legs * 260);
    const start = performance.now();
    setFlying(true);
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = easeInOut(t);
      const at = from + (to - from) * e;
      planeRef.current = at;
      setPlaneAt(at);
      if (intro) setTrailAt(trailFrom + (currentIndex - trailFrom) * e);
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else {
        frame.current = null;
        setTrailAt(currentIndex);
        setFlying(false);
      }
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [selectedIndex, currentIndex]);

  const plane = sampleAt(samples, toLength(planeAt));
  const ahead = sampleAt(samples, toLength(planeAt) + 2);
  const heading = Math.atan2(ahead.y - plane.y, ahead.x - plane.x);
  const trailPath = partialPath(samples, toLength(trailAt));

  function onBeaconKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const nextIndex = Math.max(0, Math.min(waypoints.length - 1, index + delta));
    onSelect(waypoints[nextIndex]!.id);
    beaconRefs.current[nextIndex]?.focus();
  }

  const next = plan.next;
  const nextWaypoint = next ? waypoints.find((w) => w.id === next.legId) : null;

  return (
    <section className="asr" aria-labelledby="asr-title">
      <div className={`asr-sky asr-phase-${PHASE[currentId]}`}>
        <div className="asr-stars" aria-hidden="true" />
        <div className="asr-horizon" aria-hidden="true" />
        <div className="asr-clouds asr-clouds-far" aria-hidden="true" />
        <div className="asr-clouds asr-clouds-mid" aria-hidden="true" />

        <article className="asr-now" aria-live="polite">
          {next ? (
            <>
              <p className="asr-now-eyebrow">
                <span className="asr-now-dot" aria-hidden="true" />
                NOW BOARDING
                {nextWaypoint ? ` · ${nextWaypoint.flight} ${nextWaypoint.title}` : ""}
              </p>
              <h2 id="asr-title">{next.title}</h2>
              <p className="asr-now-meta">
                {KIND_LABEL[next.kind]} · {next.place} · {next.meta}
              </p>
              <Link className="asr-now-cta" to={next.to}>
                {next.ctaLabel} <span aria-hidden="true">→</span>
              </Link>
            </>
          ) : (
            <>
              <p className="asr-now-eyebrow">
                <span className="asr-now-dot" aria-hidden="true" />
                {plan.allRequiredDone ? "ARRIVED" : "HOLDING"}
              </p>
              <h2 id="asr-title">
                {plan.allRequiredDone
                  ? "필수 온보딩을 모두 마쳤어요"
                  : "담당자 확인을 기다리고 있어요"}
              </h2>
              <p className="asr-now-meta">
                {plan.allRequiredDone
                  ? "입사 준비와 필수 교육을 모두 완주했어요. 기록을 확인하거나 지난 교육을 다시 볼 수 있어요."
                  : "지금 바로 진행할 수 있는 활동은 모두 마쳤어요. 남은 일정은 담당자 확인 후 반영돼요."}
              </p>
              <Link className="asr-now-cta" to="/employee/profile">
                내 온보딩 기록 보기 <span aria-hidden="true">→</span>
              </Link>
            </>
          )}
        </article>

        <div className="asr-stage" ref={stageRef}>
          <svg
            className="asr-route"
            viewBox={`0 0 ${size.w} ${size.h}`}
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient id="asr-trail-grad" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.15" />
                <stop offset="70%" stopColor="#ffe3c7" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
              </linearGradient>
            </defs>
            <path className="asr-track" d={fullPath} />
            {trailPath && (
              <>
                <path className="asr-trail-glow" d={trailPath} />
                <path
                  className="asr-trail-core"
                  d={trailPath}
                  stroke="url(#asr-trail-grad)"
                />
                <path className="asr-trail-spark" d={trailPath} />
              </>
            )}
          </svg>

          <ol className="asr-beacons" aria-label="온보딩 항로 구간">
            {waypoints.map((w, index) => {
              const p = percentPoints[index]!;
              const below = p.y < 45;
              const statusText = STATUS_TEXT[w.status];
              return (
                <li
                  key={w.id}
                  className={`asr-beacon asr-beacon-${w.status}${
                    index === selectedIndex ? " is-selected" : ""
                  }${below ? " is-label-below" : ""}`}
                  style={{ left: `${p.x}%`, top: `${p.y}%` }}
                >
                  <button
                    type="button"
                    ref={(el) => {
                      beaconRefs.current[index] = el;
                    }}
                    aria-current={w.status === "current" ? "step" : undefined}
                    aria-pressed={index === selectedIndex}
                    aria-label={`${w.code} ${w.title} · ${statusText}${
                      w.kind !== "finish" ? ` · ${w.doneCount}/${w.totalCount}` : ""
                    }`}
                    onClick={() => onSelect(w.id)}
                    onKeyDown={(event) => onBeaconKey(event, index)}
                    tabIndex={index === selectedIndex ? 0 : -1}
                  >
                    <span className="asr-beacon-ring" aria-hidden="true">
                      <span className="asr-beacon-core">
                        {w.status === "done"
                          ? "✓"
                          : w.status === "open"
                            ? "!"
                            : w.code === "★"
                              ? "★"
                              : ""}
                      </span>
                    </span>
                    <span className="asr-beacon-label" aria-hidden="true">
                      <b>{w.code === "★" ? "ARR" : w.code}</b>
                      <span>{w.title}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div
            className={`asr-plane${flying ? " is-flying" : ""}`}
            style={{
              transform: `translate(${plane.x}px, ${plane.y}px) translate(-50%, -50%) rotate(${
                (heading * 180) / Math.PI
              }deg)${Math.cos(heading) < 0 ? " scaleY(-1)" : ""}`,
            }}
            aria-hidden="true"
          >
            <PlaneGlyph />
          </div>
        </div>

        <div className="asr-clouds asr-clouds-near" aria-hidden="true" />
        <p className="asr-sky-hint">구간을 눌러 탑승권을 확인하세요 · ← → 키로 이동</p>
      </div>

      <div className="asr-records">
        <PlanRecords plan={plan} />
      </div>

      <BoardingPass
        waypoint={selected}
        previous={waypoints[selectedIndex - 1] ?? null}
        nextId={next?.id ?? null}
        itemAction={itemAction}
        prepAction={prepAction}
        extras={passExtras?.[selected.id]}
      />
    </section>
  );
}

function BoardingPass({
  waypoint,
  previous,
  nextId,
  itemAction,
  prepAction,
  extras,
}: {
  waypoint: RouteWaypoint;
  previous: RouteWaypoint | null;
  nextId: string | null;
  itemAction?: ((item: PlanItem) => ReactNode | undefined) | undefined;
  prepAction?: ((step: PrepStep) => ReactNode | undefined) | undefined;
  extras?: ReactNode;
}) {
  const statusText =
    waypoint.status === "current" ? "탑승 중" : STATUS_TEXT[waypoint.status];
  return (
    <article
      className={`asr-pass asr-pass-${waypoint.status}`}
      aria-live="polite"
      aria-label={`${waypoint.title} 탑승권`}
    >
      <header className="asr-pass-head">
        <div className="asr-pass-brand">
          <span>BOARDING PASS</span>
          <strong>{waypoint.flight}</strong>
        </div>
        <div className="asr-pass-route">
          <div>
            <small>FROM</small>
            <b>{previous ? (previous.code === "★" ? "ARR" : previous.code) : "ICN"}</b>
          </div>
          <span className="asr-pass-arrow" aria-hidden="true">
            ✈
          </span>
          <div>
            <small>TO</small>
            <b>{waypoint.code === "★" ? "ARR" : waypoint.code}</b>
          </div>
        </div>
        <div className="asr-pass-title">
          <h3>{waypoint.title}</h3>
          <p>{waypoint.subtitle}</p>
        </div>
        <div className="asr-pass-seat">
          <small>{waypoint.kind === "finish" ? "STATUS" : "PROGRESS"}</small>
          <b>
            {waypoint.kind === "finish"
              ? statusText
              : `${waypoint.doneCount}/${waypoint.totalCount}`}
          </b>
          <span className={`asr-pass-status asr-pass-status-${waypoint.status}`}>
            {statusText}
          </span>
        </div>
      </header>

      <div className="asr-pass-body">
        {waypoint.kind === "leg" && (
          <ul className="asr-pass-items">
            {waypoint.items.map((item) => (
              <PlanItemRow
                key={item.id}
                item={item}
                isNext={nextId === item.id}
                action={itemAction?.(item)}
              />
            ))}
          </ul>
        )}
        {waypoint.kind === "prep" && (
          <ul className="asr-pass-steps">
            {waypoint.steps.map((step) => (
              <li key={step.id} className={step.done ? "is-done" : ""}>
                <span className="asr-step-mark" aria-hidden="true">
                  {step.done ? "✓" : ""}
                </span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.summary}</p>
                </div>
                {prepAction?.(step)}
              </li>
            ))}
          </ul>
        )}
        {waypoint.kind === "finish" && (
          <div className="asr-pass-finish">
            <p>
              {waypoint.doneCount
                ? "입사 준비와 필수 온보딩 교육을 모두 마쳤어요. 기록은 내 정보에서 언제든 확인할 수 있어요."
                : "입사 준비와 배정된 온보딩 구간을 마치면 이곳에 도착해요."}
            </p>
            <div>
              <Link className="aob-btn aob-btn-outline" to="/employee/profile">
                내 온보딩 기록
              </Link>
              <Link className="aob-btn aob-btn-outline" to="/employee/space">
                가상 근무공간 둘러보기
              </Link>
            </div>
          </div>
        )}
        {extras}
      </div>
    </article>
  );
}
