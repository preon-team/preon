import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { OnboardingPlan, PlanItem, PlanItemKind } from "../demo/onboarding-plan";
import "./air-onboarding.css";

export const KIND_LABEL: Record<PlanItemKind, string> = {
  required: "필수 교육",
  optional: "선택 활동",
  explore: "공간 탐색",
};

export function StatusMark({ item }: { item: PlanItem }) {
  const symbol =
    item.status === "done"
      ? "✓"
      : item.status === "in_progress"
        ? "◐"
        : item.status === "waiting"
          ? "⏱"
          : "";
  return (
    <span className={`aob-mark aob-mark-${item.status}`} aria-hidden="true">
      {symbol}
    </span>
  );
}

export function PlanRecords({ plan }: { plan: OnboardingPlan }) {
  return (
    <div className="aob-records" aria-label="온보딩 진행 기록">
      <div className="aob-record aob-record-main">
        <span>필수 교육 이수</span>
        <strong>
          {plan.requiredDone}
          <small>/{plan.requiredTotal}</small>
        </strong>
        <div
          className="aob-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={plan.percent}
          aria-label="필수 교육 진행률"
        >
          <i style={{ width: `${plan.percent}%` }} />
        </div>
        <em>{plan.percent}% · 기존 완료 기준으로 집계</em>
      </div>
      <div className="aob-record">
        <span>가상 본사 방문</span>
        <strong>
          {plan.hqVisited}
          <small>/{plan.hqTotal}곳</small>
        </strong>
        <em>방문 기록 · 필수 교육 이수와 별개</em>
      </div>
      <p className="aob-records-note">
        가상 공간 방문은 탐색 기록으로만 남고, 필수 교육 이수율에는 포함되지 않아요.
      </p>
    </div>
  );
}

export function PlanItemRow({
  item,
  isNext,
  action,
}: {
  item: PlanItem;
  isNext: boolean;
  action?: ReactNode;
}) {
  return (
    <li className={`aob-item aob-item-${item.status} ${isNext ? "aob-item-next" : ""}`}>
      <StatusMark item={item} />
      <div className="aob-item-body">
        <div className="aob-item-tags">
          <span className={`aob-tag aob-tag-${item.kind}`}>{KIND_LABEL[item.kind]}</span>
          {item.kind !== "explore" && (
            <span className={`aob-tag ${item.required ? "aob-tag-req" : "aob-tag-opt"}`}>
              {item.required ? "필수" : "선택"}
            </span>
          )}
          {isNext && <span className="aob-tag aob-tag-now">지금 할 일</span>}
        </div>
        <h4>{item.title}</h4>
        <p>
          {item.place} · {item.meta}
        </p>
        <p className="aob-item-record">
          <b>{item.statusLabel}</b> · {item.recordLabel}
        </p>
      </div>
      {action ?? (
        <Link
          className={`aob-btn ${
            item.status === "done" || item.status === "waiting"
              ? "aob-btn-quiet"
              : "aob-btn-outline"
          }`}
          to={item.to}
          aria-label={`${item.title} ${item.ctaLabel}`}
        >
          {item.ctaLabel}
        </Link>
      )}
    </li>
  );
}

export function PlanLegList({ plan }: { plan: OnboardingPlan }) {
  const next = plan.next;
  return (
    <ol className="aob-legs" id="aob-legs" aria-label="온보딩 단계">
      {plan.legs.map((leg) => {
        const countable = leg.items.filter((item) => item.kind !== "explore");
        const done = countable.filter((item) => item.status === "done").length;
        return (
          <li key={leg.id} className="aob-leg">
            <header>
              <span className="aob-leg-code">{leg.code}</span>
              <div>
                <h3>{leg.title}</h3>
                <p>{leg.subtitle}</p>
              </div>
              {countable.length > 0 && (
                <span className="aob-leg-count">
                  {done}/{countable.length} 완료
                </span>
              )}
            </header>
            <ul>
              {leg.items.map((item) => (
                <PlanItemRow key={item.id} item={item} isNext={next?.id === item.id} />
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
