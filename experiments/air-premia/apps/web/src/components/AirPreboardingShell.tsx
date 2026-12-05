import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PreboardingConfig, SyntheticHire } from "../demo/contracts";
import { formatKoreanDate } from "../demo/helpers";
import {
  dDayLabel,
  type PreboardingStatus,
  type PreboardingTone,
} from "../demo/preboarding-status";
import { AirBrand } from "./AirBrand";
import { GuideCharacter } from "./GuideCharacter";

const toneText: Record<PreboardingTone, string> = {
  done: "완료",
  action: "필요",
  todo: "할 일",
  waiting: "대기",
  info: "안내",
  off: "",
};

export function workplaceName(location: string): string {
  return location.split(" · ")[0] ?? location;
}

/** Boarding-pass style summary of the hire's personal joining details. */
export function AirBoardingPass({
  hire,
  config,
  status,
  variant = "panel",
}: {
  hire: SyntheticHire;
  config: PreboardingConfig;
  status: PreboardingStatus;
  variant?: "panel" | "hero";
}) {
  return (
    <section
      className={`apb-pass apb-pass-${variant}`}
      aria-label={`${hire.name}님의 입사 정보`}
    >
      <header className="apb-pass-head">
        <span>WELCOME ABOARD</span>
        <strong>{dDayLabel(status.daysUntilStart)}</strong>
      </header>
      <div className="apb-pass-body">
        <div className="apb-pass-name">
          <span>입사자</span>
          <strong>{hire.name}</strong>
        </div>
        <dl className="apb-pass-grid">
          <div>
            <dt>소속</dt>
            <dd>{hire.department}</dd>
          </div>
          <div>
            <dt>직무</dt>
            <dd>{hire.roleTitle}</dd>
          </div>
          <div>
            <dt>입사일</dt>
            <dd>
              <time dateTime={hire.startDate}>{formatKoreanDate(hire.startDate)}</time>
            </dd>
          </div>
          <div>
            <dt>집결</dt>
            <dd>{config.firstDayTime}</dd>
          </div>
        </dl>
      </div>
      <footer className="apb-pass-foot">
        <span aria-hidden="true" className="apb-pass-route">
          <b>합격</b>
          <i />
          <b>첫 출근</b>
        </span>
        <span className="apb-pass-place">{workplaceName(config.firstDayLocation)}</span>
      </footer>
    </section>
  );
}

function StepList({
  status,
  current,
  available,
  onSelect,
}: {
  status: PreboardingStatus;
  current: number;
  available: number;
  onSelect: (step: number) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  // Keep the current step visible in the horizontally scrolling mobile list.
  useEffect(() => {
    const root = list.current;
    const scroller = root?.parentElement;
    const target = root?.querySelector<HTMLElement>(".apb-step.is-current");
    if (!root || !scroller || !target || scroller.scrollWidth <= scroller.clientWidth) return;
    scroller.scrollLeft = Math.max(0, target.offsetLeft - (scroller.clientWidth - target.offsetWidth) / 2);
  }, [current]);
  return (
    <ol className="apb-steps" ref={list}>
      {status.steps.map((step) => {
        const locked = step.index > available;
        const isCurrent = step.index === current;
        return (
          <li key={step.key}>
            <button
              type="button"
              className={`apb-step apb-tone-${step.tone}${isCurrent ? " is-current" : ""}`}
              aria-current={isCurrent ? "step" : undefined}
              disabled={locked}
              onClick={() => onSelect(step.index)}
            >
              <span className="apb-step-num" aria-hidden="true">
                {step.tone === "done" ? "✓" : String(step.index + 1).padStart(2, "0")}
              </span>
              <span className="apb-step-text">
                <strong>{step.label}</strong>
                <small>
                  {locked ? "입사 제안 서명 후 열려요" : step.state}
                </small>
              </span>
              {step.isTask && !locked && (
                <span className={`apb-step-badge apb-tone-${step.tone}`}>
                  {toneText[step.tone]}
                </span>
              )}
              <span className="apb-sr">
                {locked ? " (잠김)" : isCurrent ? " (현재 단계)" : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function AirHelpCard({
  hire,
}: {
  hire: SyntheticHire;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const faqs = [
    {
      q: "입사 제안 확인과 근로계약은 다른가요?",
      a: "네. 이곳의 서명은 입사 제안을 수락한다는 확인 절차입니다. 세부 근로계약은 인사팀 안내에 따라 별도로 체결합니다.",
    },
    {
      q: "서류 검수 결과는 어디에서 확인하나요?",
      a: "담당자가 확인한 뒤 이 화면의 상태가 ‘승인 완료’ 또는 ‘보완 요청’으로 변경됩니다. 보완 요청 시 사유가 함께 표시됩니다.",
    },
    {
      q: "지나온 단계를 다시 볼 수 있나요?",
      a: "입사 제안을 확인한 뒤에는 왼쪽 단계 목록에서 원하는 단계를 언제든 다시 열 수 있습니다. 입력한 내용은 그대로 저장됩니다.",
    },
  ];
  return (
    <section className="apb-help" aria-labelledby="apb-help-title">
      <h2 id="apb-help-title">도움이 필요하면</h2>
      <p className="apb-help-contact">
        <span>입사 담당</span>
        <strong>{hire.hrContactName}</strong>
      </p>
      <details className="apb-help-faq">
        <summary>자주 묻는 질문 {faqs.length}</summary>
      <ul>
        {faqs.map((item, i) => (
          <li key={item.q}>
            <button
              type="button"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
            >
              {item.q}
              <span aria-hidden="true">{open === i ? "−" : "+"}</span>
            </button>
            {open === i && <p>{item.a}</p>}
          </li>
        ))}
      </ul>
      </details>
    </section>
  );
}

/** Guide speaks only the real next action derived from data, in one place. */
export function AirNextAction({
  status,
  current,
  onGo,
}: {
  status: PreboardingStatus;
  current: number;
  onGo: (step: number) => void;
}) {
  const { next } = status;
  const here = next.step === current;
  return (
    <aside
      className={`apb-next${here ? " is-here" : ""}`}
      aria-label="프리온 가이드 · 지금 할 일"
    >
      <GuideCharacter size={44} mood="guiding" />
      <div>
        <span className="apb-next-eyebrow">
          프리온 가이드 · {here ? "이 화면에서 할 일" : "지금 할 일"}
        </span>
        <strong>{next.title}</strong>
        <p>{next.detail}</p>
      </div>
      {!here && (
        <button type="button" className="apb-btn apb-btn-ghost" onClick={() => onGo(next.step)}>
          바로 가기 <span aria-hidden="true">→</span>
        </button>
      )}
    </aside>
  );
}

export function AirPreboardingShell({
  hire,
  config,
  status,
  current,
  available,
  onSelect,
  embedded = false,
  children,
}: {
  embedded?: boolean;
  hire: SyntheticHire;
  config: PreboardingConfig;
  status: PreboardingStatus;
  current: number;
  available: number;
  onSelect: (step: number) => void;
  children: ReactNode;
}) {
  return (
    <div className={`apb-shell${embedded ? " apb-shell-embedded" : ""}`}>
      <header className="apb-topbar">
        <button
          type="button"
          className="apb-topbar-brand"
          onClick={() => onSelect(0)}
          aria-label="에어프레미아 합격 안내로 이동"
        >
          <AirBrand />
          <span className="apb-topbar-label">입사 준비</span>
        </button>
        <div className="apb-topbar-meta">
          <span className="apb-chip apb-chip-dday">{dDayLabel(status.daysUntilStart)}</span>
          <span className="apb-chip" aria-label={`내 할 일 ${status.tasksTotal}건 중 ${status.tasksDone}건 완료`}>
            내 할 일 <b>{status.tasksDone}/{status.tasksTotal}</b>
          </span>
          <span className="apb-topbar-user">
            <span aria-hidden="true">{hire.name.slice(0, 1)}</span>
            <strong>{hire.name}</strong>
          </span>
        </div>
      </header>

      <nav className="apb-mobile-steps" aria-label="입사 준비 단계">
        <StepList status={status} current={current} available={available} onSelect={onSelect} />
      </nav>

      <div className="apb-layout">
        <aside className="apb-sidebar">
          <AirBoardingPass hire={hire} config={config} status={status} />
          <nav aria-label="입사 준비 단계">
            <StepList status={status} current={current} available={available} onSelect={onSelect} />
          </nav>
          <AirHelpCard hire={hire} />
        </aside>
        <div className="apb-main" id="apb-main">
          <AirNextAction status={status} current={current} onGo={onSelect} />
          {children}
          <div className="apb-mobile-help">
            <AirHelpCard hire={hire} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AirStepNav({
  prevLabel,
  onPrev,
  nextLabel,
  onNext,
  nextDisabledReason,
}: {
  prevLabel?: string | undefined;
  onPrev?: (() => void) | undefined;
  nextLabel?: string | undefined;
  onNext?: (() => void) | undefined;
  nextDisabledReason?: string | undefined;
}) {
  return (
    <div className="apb-stepnav">
      {onPrev ? (
        <button type="button" className="apb-btn apb-btn-secondary" onClick={onPrev}>
          <span aria-hidden="true">←</span> {prevLabel}
        </button>
      ) : (
        <span />
      )}
      {onNext && (
        <div className="apb-stepnav-next">
          {nextDisabledReason && <small>{nextDisabledReason}</small>}
          <button
            type="button"
            className="apb-btn apb-btn-primary"
            onClick={onNext}
            disabled={Boolean(nextDisabledReason)}
          >
            {nextLabel} <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}
