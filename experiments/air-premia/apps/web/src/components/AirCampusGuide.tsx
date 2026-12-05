import { lazy, Suspense } from "react";
import { AIR_PREMIA_HQ_ARRIVAL } from "../demo/air-premia-content";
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
        <span className="apb-eyebrow">STEP 05 · 첫 출근 안내</span>
        <h1 id="gc-commute-title">첫 출근 장소 및 이동 안내</h1>
        <dl className="air-arrival-facts">
          <div>
            <dt>입사 예정일</dt>
            <dd>
              <time dateTime={startDate}>{formatKoreanDate(startDate)}</time>
              <strong>{config.firstDayTime}</strong>
            </dd>
          </div>
          <div>
            <dt>첫 출근 장소</dt>
            <dd>
              <strong>{workplace || AIR_PREMIA_HQ_ARRIVAL.placeName}</strong>
              <address>
                {addressParts.length > 0
                  ? addressParts.join(" · ")
                  : AIR_PREMIA_HQ_ARRIVAL.address}
                {isHeadquarters ? ` (${AIR_PREMIA_HQ_ARRIVAL.buildingName})` : ""}
              </address>
            </dd>
          </div>
          {contact && (
            <div>
              <dt>현장 연락처</dt>
              <dd>{contact}</dd>
            </div>
          )}
          {isHeadquarters && (
            <div>
              <dt>대중교통</dt>
              <dd>{AIR_PREMIA_HQ_ARRIVAL.transitGuide}</dd>
            </div>
          )}
        </dl>
        <div className="apb-arrival-links">
          <a
            className="apb-btn apb-btn-primary apb-btn-sm"
            href={AIR_PREMIA_HQ_ARRIVAL.naverMapUrl}
            target="_blank"
            rel="noreferrer"
          >
            네이버 지도에서 위치 보기 <span aria-hidden="true">↗</span>
          </a>
        </div>
        <p className="air-arrival-note">
          세부 집결 위치와 방문 절차는 인사 담당자의 최신 안내를 확인해 주세요.
        </p>
      </div>
      <div className="air-arrival-map-card" aria-label="첫 출근 위치 지도">
        <div className="air-arrival-map-heading">
          <h2>{AIR_PREMIA_HQ_ARRIVAL.placeName} 위치</h2>
          {isHeadquarters && (
            <span>
              {AIR_PREMIA_HQ_ARRIVAL.buildingName} · {AIR_PREMIA_HQ_ARRIVAL.transitGuide}
            </span>
          )}
        </div>
        {isHeadquarters ? (
          <Suspense
            fallback={
              <div className="air-arrival-map-empty" role="status">
                <p>{AIR_PREMIA_HQ_ARRIVAL.address} ({AIR_PREMIA_HQ_ARRIVAL.buildingName})</p>
                <a
                  href={AIR_PREMIA_HQ_ARRIVAL.naverMapUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  네이버 지도에서 바로 확인 ↗
                </a>
              </div>
            }
          >
            <AirHeadquartersMap />
          </Suspense>
        ) : (
          <p className="air-arrival-map-empty">{config.firstDayLocation}</p>
        )}
        <div className="air-arrival-map-footer">
          <span>
            {isHeadquarters
              ? `${AIR_PREMIA_HQ_ARRIVAL.address} · 드래그 이동 / +·− 확대·축소`
              : "입사 안내에 적힌 집결지를 확인해 주세요."}
          </span>
        </div>
      </div>
    </section>
  );
}
