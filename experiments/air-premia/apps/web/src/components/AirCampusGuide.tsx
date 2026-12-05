import { lazy, Suspense } from "react";
import type { PreboardingConfig } from "../demo/contracts";
import { formatKoreanDate } from "../demo/helpers";
import "./air-first-day.css";

const AirHeadquartersMap = lazy(() => import("./AirHeadquartersMap"));

export function AirCampusGuide({
  startDate,
  config,
  contact,
}: {
  startDate: string;
  config: PreboardingConfig;
  contact?: string;
}) {
  const [workplace, ...addressParts] = config.firstDayLocation.split(" · ");
  const isHeadquarters = config.firstDayLocation.includes("공항대로 248");

  return (
    <section className="air-arrival" aria-labelledby="gc-commute-title">
      <div className="air-arrival-info">
        <h1 id="gc-commute-title">첫 출근 안내</h1>
        <dl className="air-arrival-facts">
          <div>
            <dt>집결 일시</dt>
            <dd><time dateTime={startDate}>{formatKoreanDate(startDate)}</time><strong>{config.firstDayTime}</strong></dd>
          </div>
          <div>
            <dt>집결 장소</dt>
            <dd>
              <strong>{workplace}</strong>
              {addressParts.length > 0 && <address>{addressParts.join(" · ")}</address>}
            </dd>
          </div>
          {contact && <div><dt>현장 연락처</dt><dd>{contact}</dd></div>}
          {config.firstDayPrepItems && (
            <div><dt>준비물</dt><dd>{config.firstDayPrepItems}</dd></div>
          )}
        </dl>

      </div>
      <div className="air-arrival-map-card" aria-label="첫 출근 위치 지도">
        <div className="air-arrival-map-heading">
          <h2>집결지 지도</h2>
          {isHeadquarters && <span>서울 강서구 · 대방빌딩</span>}
        </div>
        {isHeadquarters ? (
          <Suspense fallback={<p className="air-arrival-map-empty" role="status">주변 지도 불러오는 중</p>}>
            <AirHeadquartersMap />
          </Suspense>
        ) : (
          <p className="air-arrival-map-empty">{config.firstDayLocation}</p>
        )}
        <div className="air-arrival-map-footer">
          <span>{isHeadquarters ? "드래그해서 이동 · + / −로 확대 및 축소" : "입사 안내에 적힌 집결지를 확인해 주세요."}</span>
        </div>
      </div>
    </section>
  );
}
