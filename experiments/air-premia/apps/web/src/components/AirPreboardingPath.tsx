import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AirBrand } from "./AirBrand";

export const preboardingSteps = [
  "합격 안내",
  "입사 제안",
  "회사 · 소속팀",
  "입사 서류",
  "첫 출근",
  "환영 선물",
] as const;

export function AirPreboardingPath({
  current,
  available,
  completed,
  giftEnabled,
  overlay = false,
  showBrand = false,
  onSelect,
}: {
  current: number;
  available: number;
  completed: readonly number[];
  giftEnabled: boolean;
  overlay?: boolean | undefined;
  showBrand?: boolean | undefined;
  onSelect: (step: number) => void;
}) {
  const pillNav = (
    <nav
      className={`gc-pb-pill-stepper ${overlay ? "gc-pb-pill-stepper-float" : "gc-pb-pill-stepper-light"}`}
      aria-label="입사 전 안내 단계"
    >
      <ol>
        {preboardingSteps.map((step, index) => {
          const label = index === 5 && !giftEnabled ? "입사 준비 현황" : step;
          const isCurrent = current === index;
          const isDone = completed.includes(index);
          const isLocked = index > available;
          return (
            <li key={step}>
              <button
                type="button"
                className={`gc-pb-dot-btn${isCurrent ? " is-current" : ""}${isDone ? " is-done" : ""}`}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`${index + 1}단계 ${label}${isDone ? " (확인 완료)" : isCurrent ? " (현재)" : ""}`}
                title={`${index + 1}. ${label}`}
                disabled={isLocked}
                onClick={() => onSelect(index)}
              >
                <span className="gc-pb-dot" aria-hidden="true" />
                {isCurrent && <span className="gc-pb-dot-label">{label}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );

  if (overlay) {
    return <div className="gc-pb-floating-nav">{pillNav}</div>;
  }

  return (
    <header className="gc-pb-slim-header">
      <div className="gc-pb-slim-left">
        {showBrand ? (
          <Link
            to="/employee/preboarding"
            className="gc-pb-slim-brand"
            aria-label="에어프레미아 프리보딩 첫 단계"
            onClick={() => onSelect(0)}
          >
            <AirBrand />
          </Link>
        ) : (
          <span className="gc-pb-slim-tag">입사 전 안내</span>
        )}
      </div>
      <div className="gc-pb-slim-center">{pillNav}</div>
      <div className="gc-pb-slim-right" aria-live="polite">
        <span className="gc-pb-slim-count">
          입사 안내 확인 {new Set(completed).size} / {preboardingSteps.length}
        </span>
      </div>
    </header>
  );
}

export function AirGuideNext({
  children,
  action,
}: {
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <div className="gc-moohan-next" aria-label="프리온 안내">
      <img
        src="/media/guide-avatar.jpg"
        alt="에어프레미아 온보딩 가이드"
        width={65}
        height={65}
      />
      <div className="gc-moohan-copy">
        <strong>프리온</strong>
        <p>{children}</p>
      </div>
      {action}
    </div>
  );
}
