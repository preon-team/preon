import { useEffect, useRef, useState } from "react";
import { GuideCharacter } from "../components/GuideCharacter";
import { Link } from "react-router-dom";
import {
  AIRPORT_POINTS,
  airportPath,
  type AirportPointId,
} from "../demo/airportMap";
import { useDemo } from "../demo/store";
import { nextRecommendedActivity } from "../demo/helpers";

const DETAILS = {
  counter:
    "제1여객터미널 3층 C 카운터는 3번 출입구 인근에 있습니다. 이 배경의 카운터 수와 배치는 시연용이며 실제 출근 위치는 담당자의 최신 안내를 확인하세요.",
  mentor:
    "담당자와 업무 범위·확인할 자료·보고 대상을 먼저 확인해요. 실제 현장 담당자의 위치와 연락처를 표시하는 기능은 아닙니다.",
  learning:
    "기존에 배정된 교육과 실습을 여정에서 확인하세요. 공간을 둘러보는 것만으로 학습이 이수되지는 않습니다.",
} as const;
type Spot = keyof typeof DETAILS;

export function EmployeeAirportView() {
  const { activeHire } = useDemo();
  const [position, setPosition] = useState<AirportPointId>("entry");
  const current = useRef<AirportPointId>("entry");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [route, setRoute] = useState<AirportPointId[]>([]);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [following, setFollowing] = useState(false);
  const [consent, setConsent] = useState(false);
  const point = AIRPORT_POINTS.find((p) => p.id === position)!;
  const next = nextRecommendedActivity(activeHire);
  function stop() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setRoute([]);
    setFollowing(false);
  }
  useEffect(() => {
    current.current = "entry";
    setPosition("entry");
    setRoute([]);
    setFollowing(false);
    setSpot(null);
    setConsent(false);
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, [activeHire.id]);
  function walk(target: AirportPointId, guide = false) {
    stop();
    setFollowing(guide);
    setConsent(false);
    const path = airportPath(current.current, target);
    setRoute(path);
    const arrive = () => {
      if (target in DETAILS) setSpot(target as Spot);
    };
    if (!path.length) {
      arrive();
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setPosition(target);
      setRoute([]);
      arrive();
      return;
    }
    let index = 0;
    const step = () => {
      const id = path[index++];
      if (!id) {
        setRoute([]);
        timer.current = null;
        arrive();
        return;
      }
      current.current = id;
      setPosition(id);
      setRoute(path.slice(index));
      timer.current = setTimeout(step, 600);
    };
    step();
  }
  if (!activeHire.spaceEnabled)
    return (
      <section className="air-space-fallback">
        <h1>일반 온보딩 여정이 배정되어 있어요</h1>
        <Link to="/employee/journey">온보딩 여정에서 학습하기</Link>
      </section>
    );
  return (
    <section className="air-airport" aria-labelledby="air-airport-title">
      <header className="air-airport-heading">
        <div>
          <h1 id="air-airport-title">인천공항 C 카운터</h1>
          <p>제1여객터미널 3층 · 3번 출입구 인근</p>
        </div>
        <Link to="/employee/journey" className="btn btn-secondary btn-sm">
          온보딩 여정
        </Link>
      </header>
      <div className="air-airport-scroll">
        <div
          className="air-airport-world"
          tabIndex={0}
          role="region"
          aria-label="공항 공간 지도. 방향키 또는 장소 버튼으로 이동"
          onKeyDown={(e) => {
            const directions: Record<string, [number, number]> = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            };
            if (e.target !== e.currentTarget || !directions[e.key]) return;
            e.preventDefault();
            const [dx, dy] = directions[e.key]!;
            const target = AIRPORT_POINTS.filter((p) =>
              (point.neighbors as readonly string[]).includes(p.id),
            ).find((p) => (p.x - point.x) * dx + (p.y - point.y) * dy > 0);
            if (target) walk(target.id);
          }}
        >
          <img
            src="/media/air-spaces/airport.png"
            alt="철골 천장과 흰색 카운터, 셀프백드롭 및 대기선이 있는 시연용 인천공항 공간"
            draggable={false}
          />
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="air-airport-route"
            aria-hidden="true"
          >
            <polyline
              points={[position, ...route]
                .map((id) => {
                  const p = AIRPORT_POINTS.find((p) => p.id === id)!;
                  return `${p.x},${p.y}`;
                })
                .join(" ")}
            />
          </svg>
          {(["counter", "mentor", "learning"] as const).map((id) => {
            const p = AIRPORT_POINTS.find((p) => p.id === id)!;
            return (
              <button
                key={id}
                className="air-airport-pin"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onClick={() => walk(id)}
                aria-pressed={spot === id}
              >
                {p.label}
              </button>
            );
          })}
          <span
            className="air-player"
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            aria-label={`${activeHire.name} 현재 위치: ${point.label}`}
          >
            <b>{activeHire.name.slice(0, 1)}</b>
            <small>나</small>
          </span>
          {following && (
            <span
              className="air-companion"
              style={{
                left: `${Math.max(1, point.x - 3)}%`,
                top: `${point.y}%`,
              }}
              aria-label="Guide 동행 중"
            >
              Guide
            </span>
          )}
        </div>
      </div>
      <div className="air-airport-controls">
        <p role="status">
          {route.length
            ? "통로를 따라 이동 중이에요."
            : `현재 위치: ${point.label}`}{" "}
          {following ? "Guide 동행 중" : "직접 둘러보기"}
        </p>
        <div>
          {AIRPORT_POINTS.filter((p) =>
            ["counter", "mentor", "learning"].includes(p.id),
          ).map((p) => (
            <button key={p.id} onClick={() => walk(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="air-airport-panels">
        <article>
          <h2>
            {spot
              ? AIRPORT_POINTS.find((p) => p.id === spot)!.label
              : "다음 활동"}
          </h2>
          <p>
            {spot
              ? DETAILS[spot]
              : "장소를 선택해 공간 안내를 확인하거나 기존 배정 활동으로 이어가세요."}
          </p>
          <strong>{next?.title ?? "배정 활동은 여정에서 확인하세요"}</strong>
          <Link className="btn btn-primary btn-sm" to="/employee/journey">
            배정된 활동 확인
          </Link>
        </article>
        <aside aria-label="공항 Guide 안내">
          <h2>
            <GuideCharacter size={36} mood={following ? "guiding" : "idle"} />
            PreOn Guide
          </h2>
          <p>C 카운터의 공간과 동선을 함께 살펴볼까요?</p>
          {consent ? (
            <div role="group" aria-label="Guide 동행 동의">
              <p>안내 지점까지 함께 이동합니다. 언제든 중단할 수 있어요.</p>
              <button onClick={() => walk("counter", true)}>
                동의하고 동행 시작
              </button>
              <button onClick={() => setConsent(false)}>취소</button>
            </div>
          ) : (
            <button onClick={() => setConsent(true)}>Guide 동행 요청</button>
          )}
          <button
            onClick={() => {
              stop();
              setConsent(false);
            }}
          >
            {" "}
            {following ? "동행 중단" : "직접 둘러보기"}
          </button>
        </aside>
      </div>
      <p className="air-space-disclaimer">
        시연용 재구성 · 실제 업무 절차 교육 아님 · 실제 승객 정보와 운영
        시스템을 사용하지 않습니다.
      </p>
    </section>
  );
}
